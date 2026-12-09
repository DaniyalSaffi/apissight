/**
 * Detector queue: DOM-free state machine for the upload collection. The
 * page UI (ui.ts) renders from this controller and calls its methods; unit
 * tests drive it directly with a stub classifier. No DOM, no storage, no
 * network.
 *
 * Statuses (D2a, Part B): "new" (added, not analysed, not queued),
 * "pending" (queued in a run, waiting), "processing" (being analysed
 * now), "completed" (has a result), "failed" (error, can retry) and
 * "duplicate" (same SHA-1 as an image already in the collection; kept
 * for duplicate detection, never analysed). Uploading never starts
 * analysis by itself; a run is started for an explicit scope, and items
 * can be appended to a running queue. Stopping a run returns unprocessed
 * items to the status they had before they were queued ("new" for fresh
 * uploads). Removing the processing item cancels it: its result is
 * discarded when the classifier returns and the run moves on.
 */
import type { InferenceResult, QueueItem, QueueItemStatus } from "@apissight/core";
import {
  getDetectorStrings,
  normalizeDetectorLang,
  type DetectorLang,
} from "./strings.ts";

export const MAX_FILE_BYTES = 20 * 1024 * 1024;
/** Friendly decoded-size limit. Analysis runs in a worker, one image at a
 * time, but very large photos still cost too much memory on phones. */
export const MAX_IMAGE_PIXELS = 20_000_000;
export const MAX_IMAGE_DIMENSION = 8000;
export const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];

/**
 * Returns a friendly error for decoded dimensions, or null when acceptable.
 * The worker calls this without a language (English) and the client/UI
 * layer maps the message; the page passes its language directly.
 */
export function validateImageDimensions(
  width: number,
  height: number,
  lang: DetectorLang | string = "en",
): string | null {
  const s = getDetectorStrings(lang);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return s.photoUnreadable;
  }
  if (width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION || width * height > MAX_IMAGE_PIXELS) {
    return s.photoTooLarge;
  }
  return null;
}

/** Returns an error reason, or null when the file is acceptable. */
export function validateImageFile(
  file: { type: string; size: number },
  lang: DetectorLang | string = "en",
): string | null {
  const s = getDetectorStrings(lang);
  if (!ACCEPTED_TYPES.includes(file.type)) {
    return s.onlyImageTypes;
  }
  if (file.size > MAX_FILE_BYTES) {
    return s.largerThan20Mb;
  }
  return null;
}

export type Classifier = (blob: Blob) => Promise<InferenceResult>;

/** What a run covers. Counts and eligibility live in scopeItems(). */
export type AnalyseScope =
  | "new"
  | "selected"
  | "not-analysed"
  | "all"
  | "reanalyse-selected"
  | "reanalyse-completed"
  | "retry-failed";

export const ANALYSE_SCOPES: AnalyseScope[] = [
  "new",
  "selected",
  "not-analysed",
  "all",
  "reanalyse-selected",
  "reanalyse-completed",
  "retry-failed",
];

export interface NewQueueFile {
  id: string;
  fileName: string;
  fileSize: number;
  sha1: string;
  thumbnail: string | null;
  blob: Blob;
  /** Upload batch; defaults to a fresh batch per add() call. */
  batch?: number;
  /**
   * Video snapshots (D2b): identical frames are kept, never marked
   * duplicate. Photo duplicate detection is unchanged without this.
   */
  allowDuplicate?: boolean;
  videoGroupId?: string;
  videoGroupName?: string;
  /** Actual snapshot time reached in the video, in seconds. */
  videoTimestampSec?: number;
}

export interface QueueSnapshot {
  items: QueueItem[];
  blobs: Map<string, Blob>;
  pendingIds: string[];
  latestBatch: number;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class QueueController {
  readonly items: QueueItem[] = [];
  running = false;
  paused = false;
  /** Most recent upload batch; its items get a small highlight in the UI. */
  latestBatch = 0;
  /** Called after every state change so the UI can re-render. */
  onChange: () => void = () => {};

  private blobs = new Map<string, Blob>();
  private pendingIds: string[] = [];
  /** Status each pending item returns to if the run stops before it. */
  private statusBeforeQueue = new Map<string, QueueItemStatus>();
  private cancelledIds = new Set<string>();
  private stopRequested = false;
  private batchCounter = 0;
  private lang: DetectorLang;

  /** Language for queue-generated error text; defaults to English. */
  constructor(lang: DetectorLang | string = "en") {
    this.lang = normalizeDetectorLang(lang);
  }

  /** Start a new upload batch and return its id. */
  nextBatch(): number {
    this.batchCounter += 1;
    this.latestBatch = this.batchCounter;
    return this.batchCounter;
  }

  /**
   * Add a file as "new". A SHA-1 already in the collection marks the new
   * item "duplicate" instead. Adding never starts analysis.
   */
  add(file: NewQueueFile): QueueItem {
    const batch = file.batch ?? this.nextBatch();
    if (batch > this.latestBatch) this.latestBatch = batch;
    if (batch > this.batchCounter) this.batchCounter = batch;
    const duplicate =
      !file.allowDuplicate && this.items.some((item) => item.sha1 === file.sha1);
    const item: QueueItem = {
      id: file.id,
      fileName: file.fileName,
      fileSize: file.fileSize,
      sha1: file.sha1,
      thumbnail: file.thumbnail,
      status: duplicate ? "duplicate" : "new",
      result: null,
      error: duplicate ? getDetectorStrings(this.lang).duplicateError : null,
      analysedAt: null,
      reanalysedAt: null,
      selected: false,
      batch,
      ...(file.videoGroupId !== undefined ? { videoGroupId: file.videoGroupId } : {}),
      ...(file.videoGroupName !== undefined
        ? { videoGroupName: file.videoGroupName }
        : {}),
      ...(file.videoTimestampSec !== undefined
        ? { videoTimestampSec: file.videoTimestampSec }
        : {}),
    };
    this.items.push(item);
    this.blobs.set(item.id, file.blob);
    this.onChange();
    return item;
  }

  /**
   * Remove one item. Removing the processing item cancels it cleanly:
   * the in-flight result is discarded and the run continues.
   */
  remove(id: string): boolean {
    const index = this.items.findIndex((item) => item.id === id);
    if (index < 0) return false;
    const [item] = this.items.splice(index, 1);
    this.blobs.delete(id);
    this.pendingIds = this.pendingIds.filter((pendingId) => pendingId !== id);
    this.statusBeforeQueue.delete(id);
    if (item.status === "processing") this.cancelledIds.add(id);
    this.onChange();
    return true;
  }

  /** Remove everything, returning a snapshot for Undo. */
  clearAll(): QueueSnapshot {
    const snapshot: QueueSnapshot = {
      items: [...this.items],
      blobs: new Map(this.blobs),
      pendingIds: [...this.pendingIds],
      latestBatch: this.latestBatch,
    };
    for (const item of this.items) {
      if (item.status === "processing") this.cancelledIds.add(item.id);
      if (item.status === "pending") {
        item.status = this.statusBeforeQueue.get(item.id) ?? "new";
      }
    }
    this.items.length = 0;
    this.blobs.clear();
    this.pendingIds = [];
    this.statusBeforeQueue.clear();
    this.onChange();
    return snapshot;
  }

  /** Undo a clearAll(). Restored pending items rejoin a still-active run. */
  restore(snapshot: QueueSnapshot): void {
    this.items.length = 0;
    this.items.push(...snapshot.items);
    this.blobs = new Map(snapshot.blobs);
    this.latestBatch = snapshot.latestBatch;
    for (const item of this.items) this.cancelledIds.delete(item.id);
    if (this.running) {
      for (const id of snapshot.pendingIds) {
        const item = this.items.find((entry) => entry.id === id);
        if (item && item.status !== "processing" && !this.pendingIds.includes(id)) {
          this.statusBeforeQueue.set(id, item.status);
          item.status = "pending";
          this.pendingIds.push(id);
        }
      }
    }
    this.onChange();
  }

  clear(): void {
    this.clearAll();
  }

  hasBlob(id: string): boolean {
    return this.blobs.has(id);
  }

  /**
   * Drop the stored blob (video snapshots: the full PNG is kept only
   * until analysed or removed, to bound memory). The item and its
   * result stay; it can no longer be (re-)analysed, and enqueue()
   * skips it instead of failing it. Returns true when a blob was held.
   */
  releaseBlob(id: string): boolean {
    return this.blobs.delete(id);
  }

  /** Items belonging to one video group, in collection order. */
  itemsInGroup(videoGroupId: string): QueueItem[] {
    return this.items.filter((item) => item.videoGroupId === videoGroupId);
  }

  /** Release every held blob in a video group; returns how many. */
  releaseGroupBlobs(videoGroupId: string): number {
    let released = 0;
    for (const item of this.itemsInGroup(videoGroupId)) {
      if (this.blobs.delete(item.id)) released += 1;
    }
    return released;
  }

  /**
   * Remove a whole video group (blobs included; a processing member is
   * cancelled like remove()). Returns the removed items.
   */
  removeGroup(videoGroupId: string): QueueItem[] {
    const removed = this.itemsInGroup(videoGroupId);
    for (const item of removed) this.remove(item.id);
    return removed;
  }

  // Selection -----------------------------------------------------------

  setSelected(id: string, selected: boolean): void {
    const item = this.items.find((entry) => entry.id === id);
    if (!item) return;
    item.selected = selected;
    this.onChange();
  }

  selectAll(): void {
    this.items.forEach((item) => (item.selected = true));
    this.onChange();
  }

  selectNone(): void {
    this.items.forEach((item) => (item.selected = false));
    this.onChange();
  }

  invertSelection(): void {
    this.items.forEach((item) => (item.selected = !item.selected));
    this.onChange();
  }

  selectNew(): void {
    this.items.forEach((item) => (item.selected = item.status === "new"));
    this.onChange();
  }

  // Scopes --------------------------------------------------------------

  /** Items a scope would analyse right now, in collection order. */
  scopeItems(scope: AnalyseScope): QueueItem[] {
    const eligible = (item: QueueItem): boolean => {
      if (item.status === "duplicate" || item.status === "pending" || item.status === "processing") {
        return false;
      }
      if (!this.blobs.has(item.id)) return false;
      switch (scope) {
        case "new":
          return item.status === "new";
        case "selected":
          return item.selected && (item.status === "new" || item.status === "failed");
        case "not-analysed":
          return item.status === "new" || item.status === "failed";
        case "all":
          return true;
        case "reanalyse-selected":
          return item.selected && item.status === "completed";
        case "reanalyse-completed":
          return item.status === "completed";
        case "retry-failed":
          return item.status === "failed";
      }
    };
    return this.items.filter(eligible);
  }

  scopeCount(scope: AnalyseScope): number {
    return this.scopeItems(scope).length;
  }

  statusCount(status: QueueItemStatus): number {
    return this.items.filter((item) => item.status === status).length;
  }

  // Run control ---------------------------------------------------------

  pause(): void {
    this.paused = true;
    this.onChange();
  }

  resume(): void {
    this.paused = false;
    this.onChange();
  }

  requestStop(): void {
    this.stopRequested = true;
    this.onChange();
  }

  /**
   * Queue specific items. When a run is active they are appended to it
   * ("Add to current run"); otherwise a new run starts. Returns the
   * number of items queued, or null when a new run was needed but no
   * classifier was supplied.
   */
  enqueue(ids: string[], classify?: Classifier): Promise<"finished" | "stopped"> | number {
    let queued = 0;
    for (const id of ids) {
      const item = this.items.find((entry) => entry.id === id);
      if (!item || item.status === "duplicate" || item.status === "pending" || item.status === "processing") {
        continue;
      }
      // Released snapshot PNGs cannot be analysed again; skip quietly
      // rather than overwriting a completed result with a failure.
      if (!this.blobs.has(id)) continue;
      this.statusBeforeQueue.set(id, item.status);
      item.status = "pending";
      item.error = null;
      this.pendingIds.push(id);
      queued += 1;
    }
    this.onChange();
    if (this.running) return queued;
    if (!classify) return queued;
    if (queued === 0) return Promise.resolve("finished" as const);
    return this.runLoop(classify);
  }

  /** Analyse one scope; appends to the current run when one is active. */
  analyseScope(
    scope: AnalyseScope,
    classify: Classifier,
  ): Promise<"finished" | "stopped"> | number {
    return this.enqueue(
      this.scopeItems(scope).map((item) => item.id),
      classify,
    );
  }

  /**
   * Analyse one image now, or append it to the current run. Works for
   * new, failed (retry) and completed (re-analyse) items.
   */
  analyseSingle(id: string, classify: Classifier): Promise<boolean> | boolean {
    const item = this.items.find((entry) => entry.id === id);
    if (!item || item.status === "duplicate" || item.status === "pending" || item.status === "processing") {
      return false;
    }
    if (!this.blobs.has(id)) return false;
    const outcome = this.enqueue([id], classify);
    if (typeof outcome === "number") return outcome > 0;
    return outcome.then(() => true);
  }

  /** Restart: re-analyse completed and retry failed items. */
  restart(classify?: Classifier): Promise<"finished" | "stopped"> | number {
    const ids = this.items
      .filter(
        (item) =>
          (item.status === "completed" || item.status === "failed") && this.blobs.has(item.id),
      )
      .map((item) => item.id);
    return this.enqueue(ids, classify);
  }

  /**
   * Analyse everything not yet analysed. Honours pause (waits between
   * items) and stop (unprocessed items return to their previous status,
   * "new" for fresh uploads). A failing item is marked "failed" and the
   * run continues. When a run is already active the items are appended
   * and the number queued is returned instead of a promise.
   */
  run(classify: Classifier): Promise<"finished" | "stopped"> | number {
    return this.analyseScope("not-analysed", classify);
  }

  private async runLoop(classify: Classifier): Promise<"finished" | "stopped"> {
    this.running = true;
    this.stopRequested = false;
    this.paused = false;
    this.onChange();
    while (this.pendingIds.length > 0) {
      if (this.stopRequested) break;
      while (this.paused && !this.stopRequested) {
        await sleep(200);
      }
      if (this.stopRequested) break;
      const id = this.pendingIds.shift() as string;
      const item = this.items.find((entry) => entry.id === id);
      if (!item) continue;
      const blob = this.blobs.get(id);
      if (!blob) {
        item.status = "failed";
        item.error = getDetectorStrings(this.lang).fileUnavailable;
        this.statusBeforeQueue.delete(id);
        this.onChange();
        continue;
      }
      const wasCompleted = this.statusBeforeQueue.get(id) === "completed";
      item.status = "processing";
      item.error = null;
      this.onChange();
      try {
        const result = await classify(blob);
        if (!this.cancelledIds.has(id) && this.items.includes(item)) {
          const now = new Date().toISOString();
          item.result = result;
          item.status = "completed";
          item.analysedAt = now;
          if (wasCompleted) item.reanalysedAt = now;
        }
      } catch (error) {
        if (!this.cancelledIds.has(id) && this.items.includes(item)) {
          item.status = "failed";
          item.error = error instanceof Error ? error.message : String(error);
        }
      }
      this.cancelledIds.delete(id);
      this.statusBeforeQueue.delete(id);
      this.onChange();
    }
    if (this.stopRequested) {
      // Unprocessed items go back to the status they had before queueing
      // ("new" for fresh uploads, "completed"/"failed" for re-runs).
      for (const id of this.pendingIds) {
        const item = this.items.find((entry) => entry.id === id);
        if (item && item.status === "pending") {
          item.status = this.statusBeforeQueue.get(id) ?? "new";
        }
        this.statusBeforeQueue.delete(id);
      }
      this.pendingIds = [];
    }
    const outcome = this.stopRequested ? "stopped" : "finished";
    this.running = false;
    this.paused = false;
    this.stopRequested = false;
    this.onChange();
    return outcome;
  }
}
