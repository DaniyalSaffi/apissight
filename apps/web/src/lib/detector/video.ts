/**
 * Video snapshot core logic (D2b): limits, interval maths, validation,
 * the non-diagnostic summary counts, and the browser extraction engine
 * (probe + seek/canvas snapshot capture). The page UI (ui.ts) owns all
 * rendering and wording; this module returns typed codes, never
 * localised text, so the UI maps codes to strings.ts entries.
 *
 * Snapshots are lossless PNG blobs that go through the existing worker
 * pipeline unchanged. No separate inference path, and the
 * models/preprocessing/gate are untouched.
 *
 * Import safety: there is no top-level DOM access. The pure helpers run
 * in Node unit tests; probeVideo()/extractSnapshots() touch `document`
 * only when called, and report a typed "no-dom" error when it is absent.
 */

/** Hard caps. Settings may lower these, never raise them. */
export const HARD_CAPS = {
  maxVideoSizeMb: 300,
  maxVideoDurationSec: 180,
  maxVideoFrames: 120,
} as const;
export const VIDEO_HARD_MAX_SIZE_MB = HARD_CAPS.maxVideoSizeMb;
export const VIDEO_HARD_MAX_DURATION_SEC = HARD_CAPS.maxVideoDurationSec;
export const VIDEO_HARD_MAX_FRAMES = HARD_CAPS.maxVideoFrames;
/** Resolution cap: frames are kept as full PNGs, so 4K is the ceiling. */
export const VIDEO_MAX_WIDTH = 3840;
export const VIDEO_MAX_HEIGHT = 2160;
/**
 * Total PNG bytes held for one video's snapshots. Extraction stops
 * gracefully (keeping the snapshots already taken) rather than letting
 * a long/high-resolution video exhaust tab memory.
 */
export const VIDEO_MEMORY_CAP_BYTES = 256 * 1024 * 1024;
export const VIDEO_INTERVAL_OPTIONS = [1, 2, 5, 10] as const;
export const VIDEO_DEFAULT_INTERVAL_SEC = 2;
export const VIDEO_MIN_INTERVAL_SEC = 0.5;
export const VIDEO_MAX_INTERVAL_SEC = 60;
/** A frame whose seek does not finish in this time is marked failed. */
export const VIDEO_SEEK_TIMEOUT_MS = 5000;
export const VIDEO_PROBE_TIMEOUT_MS = 15000;
/** Longest edge of the small JPEG thumbnail kept with each snapshot. */
export const VIDEO_THUMBNAIL_MAX_PX = 256;

// ---------------------------------------------------------------------
// Settings / limits
// ---------------------------------------------------------------------

/**
 * Anything that might carry video limits: current DetectorSettings, an
 * older stored settings object missing the fields, or the short
 * VideoLimits shape. The videoMax* spellings are accepted as a legacy
 * alias so a settings object written by an earlier build still clamps.
 */
export interface VideoSettingsInput {
  maxVideoSizeMb?: number;
  maxVideoDurationSec?: number;
  maxVideoFrames?: number;
  videoMaxSizeMb?: number;
  videoMaxDurationSec?: number;
  videoMaxFrames?: number;
  maxSizeMb?: number;
  maxDurationSec?: number;
  maxFrames?: number;
}

/** Short limit names, as used by the partial D2b attempt. */
export interface VideoLimits {
  maxSizeMb: number;
  maxDurationSec: number;
  maxFrames: number;
}

/**
 * Clamped limits carrying both spellings, so callers can use whichever
 * they already have. The two spellings always hold the same value.
 */
export interface ClampedVideoSettings extends VideoLimits {
  maxVideoSizeMb: number;
  maxVideoDurationSec: number;
  maxVideoFrames: number;
}

function clamp(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

/**
 * Clamp user settings to the hard caps. Missing/non-finite values fall
 * back to the cap itself (the DEFAULT_SETTINGS value); values below a
 * sane floor are raised to it (1 MB / 5 s / 1 frame) so a corrupt stored
 * setting cannot refuse every video.
 */
export function clampVideoSettings(
  settings: VideoSettingsInput | null | undefined,
): ClampedVideoSettings {
  const s = settings ?? {};
  const maxVideoSizeMb = Math.round(
    clamp(
      s.maxVideoSizeMb ?? s.videoMaxSizeMb ?? s.maxSizeMb ?? HARD_CAPS.maxVideoSizeMb,
      1,
      HARD_CAPS.maxVideoSizeMb,
      HARD_CAPS.maxVideoSizeMb,
    ),
  );
  const maxVideoDurationSec = Math.round(
    clamp(
      s.maxVideoDurationSec ??
        s.videoMaxDurationSec ??
        s.maxDurationSec ??
        HARD_CAPS.maxVideoDurationSec,
      5,
      HARD_CAPS.maxVideoDurationSec,
      HARD_CAPS.maxVideoDurationSec,
    ),
  );
  const maxVideoFrames = Math.round(
    clamp(
      s.maxVideoFrames ?? s.videoMaxFrames ?? s.maxFrames ?? HARD_CAPS.maxVideoFrames,
      1,
      HARD_CAPS.maxVideoFrames,
      HARD_CAPS.maxVideoFrames,
    ),
  );
  return {
    maxVideoSizeMb,
    maxVideoDurationSec,
    maxVideoFrames,
    maxSizeMb: maxVideoSizeMb,
    maxDurationSec: maxVideoDurationSec,
    maxFrames: maxVideoFrames,
  };
}

/** Alias matching the partial D2b attempt's name. */
export const normalizeVideoLimits = clampVideoSettings;

/** Clamp a user-typed custom interval to the offered 0.5-60 s range. */
export function normalizeIntervalSec(value: number): number {
  return clamp(value, VIDEO_MIN_INTERVAL_SEC, VIDEO_MAX_INTERVAL_SEC, VIDEO_DEFAULT_INTERVAL_SEC);
}

// ---------------------------------------------------------------------
// Interval maths
// ---------------------------------------------------------------------

function usableInterval(intervalSec: number): number {
  // Deliberately NOT clamped to VIDEO_MAX_INTERVAL_SEC: a suggested
  // interval for a tiny frame cap can legitimately exceed 60 s, and it
  // must still fit the cap when used. Custom user input is clamped by
  // normalizeIntervalSec() before it reaches here.
  if (!Number.isFinite(intervalSec) || intervalSec <= 0) return VIDEO_DEFAULT_INTERVAL_SEC;
  return Math.max(0.05, intervalSec);
}

/**
 * Snapshot timestamps for a duration/interval: start at 0, step by the
 * interval, never seek to the exact end (often a black frame). A 10 s
 * video every 2 s gives 0,2,4,6,8 (5 snapshots). When maxFrames is
 * given the list is truncated to it; callers that must refuse instead
 * of truncating should compare estimateSnapshots() with the cap first.
 */
export function snapshotTimestamps(
  durationSec: number,
  intervalSec: number,
  maxFrames?: number,
): number[] {
  if (!Number.isFinite(durationSec) || durationSec <= 0) return [];
  const interval = usableInterval(intervalSec);
  const count = Math.max(1, Math.ceil(durationSec / interval - 1e-9));
  const last = Math.max(0, durationSec - 0.05);
  const timestamps: number[] = [];
  for (let i = 0; i < count; i += 1) {
    // Round to milliseconds so 0.7 s steps do not drift (2.0999999...).
    const t = Math.round(Math.min(i * interval, last) * 1000) / 1000;
    if (timestamps.length === 0 || t > timestamps[timestamps.length - 1]) {
      timestamps.push(t);
    }
  }
  if (maxFrames !== undefined && Number.isFinite(maxFrames)) {
    return timestamps.slice(0, Math.max(0, Math.floor(maxFrames)));
  }
  return timestamps;
}

/** How many snapshots a duration/interval would produce. */
export function estimateSnapshots(durationSec: number, intervalSec: number): number {
  return snapshotTimestamps(durationSec, intervalSec).length;
}

/** Alias matching the partial D2b attempt's name. */
export const estimateSnapshotCount = estimateSnapshots;

/**
 * Smallest interval (0.5 s steps) whose snapshot count fits maxFrames,
 * for a "Use N s instead" offer. The result can exceed
 * VIDEO_MAX_INTERVAL_SEC when the frame cap is very small (e.g. 180 s
 * at 1 frame suggests 180 s); it always fits the cap when used.
 */
export function suggestedInterval(durationSec: number, maxFrames: number): number {
  if (!Number.isFinite(durationSec) || durationSec <= 0 || !Number.isFinite(maxFrames) || maxFrames < 1) {
    return VIDEO_DEFAULT_INTERVAL_SEC;
  }
  const raw = durationSec / Math.floor(maxFrames);
  const stepped = Math.ceil(raw / 0.5 - 1e-9) * 0.5;
  return Math.max(VIDEO_MIN_INTERVAL_SEC, stepped);
}

/** Alias matching the partial D2b attempt's name. */
export const suggestedIntervalSec = suggestedInterval;

/** "0:12", "1:05", "12:30" — Western digits in every language. */
export function formatTimestamp(sec: number): string {
  const total = Number.isFinite(sec) ? Math.max(0, Math.round(sec)) : 0;
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

/**
 * Queue/export file name for a snapshot, e.g. "hive clip @ 0:12.png".
 * Path separators in the video name are replaced so the name stays a
 * plain file name in exports.
 */
export function snapshotFileName(videoName: string, timestampSec: number): string {
  const base =
    videoName
      .replace(/\.[^.]+$/, "")
      .replace(/[\\/]/g, "-")
      .trim() || "video";
  return `${base} @ ${formatTimestamp(timestampSec)}.png`;
}

// ---------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------

export type VideoValidationErrorCode =
  | "too-large"
  | "too-long"
  | "zero-duration"
  | "infinite-duration"
  | "bad-duration"
  | "no-video-track"
  | "resolution-too-high";

/** Alias matching the partial D2b attempt's name (now never null). */
export type VideoProblem = VideoValidationErrorCode;

export interface VideoMeta {
  sizeBytes: number;
  durationSec: number;
  width: number;
  height: number;
}

/**
 * Check size/duration/resolution before any extraction work starts.
 * Returns a typed code, or null when the video is acceptable. Settings
 * are clamped to the hard caps first, so an over-cap stored setting
 * cannot widen the limits. Zero, infinite and unreadable durations get
 * distinct codes; the UI may map all three to one message.
 */
export function validateVideoMeta(
  meta: VideoMeta,
  settings?: VideoSettingsInput | null,
): VideoValidationErrorCode | null {
  const limits = clampVideoSettings(settings);
  if (meta.sizeBytes > limits.maxVideoSizeMb * 1024 * 1024) return "too-large";
  if (meta.durationSec === Number.POSITIVE_INFINITY) return "infinite-duration";
  if (meta.durationSec === 0) return "zero-duration";
  if (!Number.isFinite(meta.durationSec) || meta.durationSec < 0) return "bad-duration";
  if (meta.durationSec > limits.maxVideoDurationSec) return "too-long";
  if (!meta.width || !meta.height) return "no-video-track";
  if (meta.width > VIDEO_MAX_WIDTH || meta.height > VIDEO_MAX_HEIGHT) {
    return "resolution-too-high";
  }
  return null;
}

/** Is this file a video (by type, or by extension when type is empty)? */
export function isVideoFile(file: { type: string; name: string }): boolean {
  if (file.type.startsWith("video/")) return true;
  if (file.type) return false;
  return /\.(mp4|m4v|mov|webm|ogv|3gp)$/i.test(file.name);
}

// ---------------------------------------------------------------------
// Memory cap
// ---------------------------------------------------------------------

export interface MemoryCapStatus {
  ok: boolean;
  totalBytes: number;
  capBytes: number;
  remainingBytes: number;
}

/** Where a running PNG total stands against the memory cap. */
export function memoryCapStatus(
  totalBytes: number,
  capBytes: number = VIDEO_MEMORY_CAP_BYTES,
): MemoryCapStatus {
  const cap = Number.isFinite(capBytes) && capBytes > 0 ? capBytes : VIDEO_MEMORY_CAP_BYTES;
  const total = Number.isFinite(totalBytes) && totalBytes > 0 ? totalBytes : 0;
  return {
    ok: total <= cap,
    totalBytes: total,
    capBytes: cap,
    remainingBytes: Math.max(0, cap - total),
  };
}

export function isWithinMemoryCap(
  totalBytes: number,
  capBytes: number = VIDEO_MEMORY_CAP_BYTES,
): boolean {
  return memoryCapStatus(totalBytes, capBytes).ok;
}

// ---------------------------------------------------------------------
// Non-diagnostic summary
// ---------------------------------------------------------------------

/**
 * One snapshot outcome, in whichever shape the caller has: a queue item
 * (result + videoTimestampSec), a history item (valid + stage2), or the
 * plain outcome shape from the partial attempt. Unanalysed items (no
 * result and no valid flag) are ignored.
 */
export interface VideoFrameOutcome {
  timestampSec?: number;
  videoTimestampSec?: number;
  valid?: boolean;
  /** Stage 2 top label (display), or null when invalid/not analysed. */
  stage2Label?: string | null;
  stage2?: string | null;
  stage2Confidence?: number | null;
  result?: {
    valid: boolean;
    stage2: { label: string; confidence?: number } | null;
  } | null;
  id?: string;
  queueId?: string;
  status?: string;
}

export interface VideoSummaryCell {
  timestampSec: number;
  /** Stage 2 top label, or null for a not-honeybee frame. */
  label: string | null;
  valid: boolean;
  /** Queue item id when known, so the UI can scroll to the card. */
  queueId: string | null;
}

export interface VideoSummary {
  /** Frames with a result. */
  analysed: number;
  /** Alias of analysed, matching the partial attempt's field name. */
  framesAnalysed: number;
  notHoneybee: number;
  /** Decision bucket: healthy top at 50% or above. */
  healthy: number;
  /** Decision bucket: disease top at 50% or above ("Possible disease"). */
  possibleDisease: number;
  /** Decision bucket: top score under 50%. */
  uncertain: number;
  /** Count per Stage 2 top label, in chronological first-seen order. */
  topClassCounts: Array<{ label: string; count: number }>;
  /** One cell per analysed frame, chronological, for the summary strip. */
  cells: VideoSummaryCell[];
}

/**
 * Non-diagnostic summary: counts only. There is deliberately no overall
 * "video diagnosis" — each snapshot keeps its own result.
 */
export function summariseVideo(
  items: VideoFrameOutcome[],
  healthyKeyword = "healthy",
): VideoSummary {
  const analysed = items.filter(
    (item) => item.result != null || typeof item.valid === "boolean",
  );
  const ordered = [...analysed].sort(
    (a, b) =>
      (a.videoTimestampSec ?? a.timestampSec ?? 0) -
      (b.videoTimestampSec ?? b.timestampSec ?? 0),
  );
  const counts = new Map<string, number>();
  const cells: VideoSummaryCell[] = [];
  let notHoneybee = 0;
  let healthy = 0;
  let possibleDisease = 0;
  let uncertain = 0;
  const keyword = healthyKeyword.toLowerCase();
  for (const item of ordered) {
    const valid = item.result ? item.result.valid : (item.valid as boolean);
    const label = valid
      ? (item.result?.stage2?.label ?? item.stage2Label ?? item.stage2 ?? null)
      : null;
    if (!valid) {
      notHoneybee += 1;
    } else if (label) {
      counts.set(label, (counts.get(label) ?? 0) + 1);
      const score = item.result?.stage2?.confidence ?? item.stage2Confidence ?? null;
      if (score !== null && score < 0.5) uncertain += 1;
      else if (keyword && label.toLowerCase().includes(keyword)) healthy += 1;
      else possibleDisease += 1;
    }
    cells.push({
      timestampSec: item.videoTimestampSec ?? item.timestampSec ?? 0,
      label,
      valid,
      queueId: item.queueId ?? item.id ?? null,
    });
  }
  return {
    analysed: ordered.length,
    framesAnalysed: ordered.length,
    notHoneybee,
    healthy,
    possibleDisease,
    uncertain,
    topClassCounts: [...counts.entries()].map(([label, count]) => ({ label, count })),
    cells,
  };
}

/** Aliases (US spelling / partial attempt's name). */
export const summarizeVideo = summariseVideo;
export const summarizeVideoFrames = summariseVideo;

// ---------------------------------------------------------------------
// Probe + extraction (browser only; guarded, no top-level DOM access)
// ---------------------------------------------------------------------

export type VideoProbeErrorCode =
  | "unsupported-codec"
  | "unsupported-container"
  | "corrupted"
  | "no-video-track"
  | "zero-duration"
  | "infinite-duration"
  | "bad-duration"
  | "probe-timeout"
  | "no-dom";

export interface VideoProbe {
  fileName: string;
  sizeBytes: number;
  type: string;
  /** Seconds; 0/Infinity/NaN when unreadable (see errorCode). */
  durationSec: number;
  width: number;
  height: number;
  /** Raw canPlayType() answer for the file type: "", "maybe" or "probably". */
  canPlayType: string;
  /** Null when metadata was read and a video track is present. */
  errorCode: VideoProbeErrorCode | null;
}

/**
 * Classify a media-element error. MediaError codes: 1 aborted,
 * 2 network, 3 decode, 4 src-not-supported. A type the browser says it
 * cannot play at all points at the codec/container; a decode failure
 * on a playable type points at a damaged file. Pure, for unit tests.
 */
export function classifyProbeError(input: {
  mediaErrorCode: number | null | undefined;
  canPlayTypeResult: string;
  mimeType: string;
}): VideoProbeErrorCode {
  const { mediaErrorCode, canPlayTypeResult, mimeType } = input;
  if (mediaErrorCode === 3) return "corrupted";
  if (mediaErrorCode === 2) return "corrupted";
  if (mediaErrorCode === 4 || mediaErrorCode == null) {
    if (mimeType && !canPlayTypeResult) {
      // The browser rejects the declared type outright: an unknown
      // container (e.g. video/x-matroska) vs a known container whose
      // codec it cannot decode cannot always be told apart from the
      // type alone; container-ish types get their own code.
      return /matroska|quicktime|x-msvideo|avi|wmv|flv/i.test(mimeType)
        ? "unsupported-container"
        : "unsupported-codec";
    }
    return "unsupported-codec";
  }
  return "corrupted";
}

function abortError(): Error {
  const error = new Error("Video operation aborted");
  error.name = "AbortError";
  return error;
}

function hasDom(): boolean {
  return typeof document !== "undefined" && typeof URL !== "undefined";
}

interface WaitOptions {
  signal?: AbortSignal;
  timeoutMs: number;
}

/**
 * Wait for one of `events` on the video element. Resolves with the
 * event name, or "timeout"/"error"/"aborted". Listeners and the timer
 * are always cleaned up.
 */
function waitForVideoEvent(
  video: HTMLVideoElement,
  events: string[],
  { signal, timeoutMs }: WaitOptions,
): Promise<string> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (outcome: string) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      for (const event of [...events, "error"]) {
        video.removeEventListener(event, onEvent);
      }
      resolve(outcome);
    };
    const onEvent = (event: Event) => finish(event.type);
    const onAbort = () => finish("aborted");
    const timer = setTimeout(() => finish("timeout"), timeoutMs);
    if (signal?.aborted) {
      finish("aborted");
      return;
    }
    signal?.addEventListener("abort", onAbort, { once: true });
    for (const event of [...events, "error"]) {
      video.addEventListener(event, onEvent);
    }
  });
}

function makeHiddenVideo(url: string): HTMLVideoElement {
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = url;
  return video;
}

function releaseVideo(video: HTMLVideoElement, url: string): void {
  try {
    video.pause();
  } catch {
    /* already stopped */
  }
  video.removeAttribute("src");
  try {
    video.load();
  } catch {
    /* element is being discarded anyway */
  }
  URL.revokeObjectURL(url);
}

export interface ProbeVideoOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
}

/**
 * Read a video file's metadata in a hidden element. Resolves with a
 * typed errorCode for unsupported/corrupted/trackless files instead of
 * throwing; rejects only on abort. Some containers (recorded WebM)
 * report Infinity until a seek forces the real duration, so that is
 * tried once before an infinite duration is reported. Size/duration/
 * resolution limits are NOT applied here — run validateVideoMeta() on
 * the result.
 */
export async function probeVideo(
  file: File,
  options: ProbeVideoOptions = {},
): Promise<VideoProbe> {
  const base: VideoProbe = {
    fileName: file.name,
    sizeBytes: file.size,
    type: file.type,
    durationSec: Number.NaN,
    width: 0,
    height: 0,
    canPlayType: "",
    errorCode: null,
  };
  if (options.signal?.aborted) throw abortError();
  if (!hasDom()) return { ...base, errorCode: "no-dom" };

  const url = URL.createObjectURL(file);
  const video = makeHiddenVideo(url);
  try {
    base.canPlayType = file.type ? video.canPlayType(file.type) : "";
    const outcome = await waitForVideoEvent(video, ["loadedmetadata"], {
      signal: options.signal,
      timeoutMs: options.timeoutMs ?? VIDEO_PROBE_TIMEOUT_MS,
    });
    if (outcome === "aborted") throw abortError();
    if (outcome === "timeout") return { ...base, errorCode: "probe-timeout" };
    if (outcome === "error") {
      return {
        ...base,
        errorCode: classifyProbeError({
          mediaErrorCode: video.error?.code,
          canPlayTypeResult: base.canPlayType,
          mimeType: file.type,
        }),
      };
    }
    if (!Number.isFinite(video.duration)) {
      // Force the real duration out of containers that report Infinity.
      const waiting = waitForVideoEvent(video, ["durationchange"], {
        signal: options.signal,
        timeoutMs: 2500,
      });
      try {
        video.currentTime = 1e7;
      } catch {
        /* the wait below times out and Infinity is reported */
      }
      const forced = await waiting;
      if (forced === "aborted") throw abortError();
    }
    base.durationSec = video.duration;
    base.width = video.videoWidth;
    base.height = video.videoHeight;
    if (!base.width || !base.height) base.errorCode = "no-video-track";
    else if (base.durationSec === Number.POSITIVE_INFINITY) base.errorCode = "infinite-duration";
    else if (base.durationSec === 0) base.errorCode = "zero-duration";
    else if (!Number.isFinite(base.durationSec) || base.durationSec < 0) {
      base.errorCode = "bad-duration";
    }
    return base;
  } finally {
    releaseVideo(video, url);
  }
}

export type SnapshotErrorCode =
  | "seek-timeout"
  | "seek-error"
  | "capture-failed"
  | "no-video-track";

export interface ExtractedSnapshot {
  /** Requested snapshot time in seconds. */
  timestampSec: number;
  /** Same as timestampSec, spelled out. */
  requestedTimestampSec: number;
  /** Actual time reached after seeking (video.currentTime). */
  actualTimestampSec: number;
  /** Full-size lossless PNG; null when the frame failed. */
  pngBlob: Blob | null;
  /** Small JPEG thumbnail data URL; null when unavailable/failed. */
  thumbnail: string | null;
  width: number;
  height: number;
  failed: boolean;
  errorCode?: SnapshotErrorCode;
}

export interface ExtractProgress {
  /** Frames finished so far (captured + failed). */
  completed: number;
  total: number;
  /** Requested time of the frame just finished, or null at the start. */
  timestampSec: number | null;
  snapshot: ExtractedSnapshot | null;
}

export interface ExtractSnapshotsOptions {
  onProgress?: (progress: ExtractProgress) => void;
  signal?: AbortSignal;
  seekTimeoutMs?: number;
  metadataTimeoutMs?: number;
  memoryCapBytes?: number;
  thumbnailMaxPx?: number;
}

export interface ExtractSnapshotsResult {
  snapshots: ExtractedSnapshot[];
  /** True when the AbortSignal stopped extraction; snapshots are kept. */
  cancelled: boolean;
  /**
   * True when extraction stopped because the next PNG would exceed the
   * memory cap. That frame is discarded, so kept snapshots always stay
   * within the cap.
   */
  memoryCapReached: boolean;
  totalPngBytes: number;
  failedCount: number;
  /** Set when the video could not be opened at all (no snapshots). */
  errorCode: VideoProbeErrorCode | null;
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality?: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), type, quality);
    } catch {
      resolve(null);
    }
  });
}

/** Yield to the UI between frames so progress/cancel stay responsive. */
function yieldToUi(): Promise<void> {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (!done) {
        done = true;
        resolve();
      }
    };
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(finish);
      // rAF does not fire in a hidden tab; do not stall extraction.
      setTimeout(finish, 100);
    } else {
      setTimeout(finish, 0);
    }
  });
}

/**
 * Extract PNG snapshots at the given timestamps from a hidden video
 * element: seek, wait for "seeked" (5 s timeout marks that frame
 * failed and extraction continues), draw at the displayed orientation
 * (videoWidth/videoHeight; the browser applies phone rotation), record
 * the actual time reached. Cancellation via AbortSignal is checked
 * between frames and during every seek/metadata wait, and keeps the
 * snapshots taken so far. The object URL is always revoked.
 */
export async function extractSnapshots(
  file: File,
  timestamps: number[],
  options: ExtractSnapshotsOptions = {},
): Promise<ExtractSnapshotsResult> {
  const wanted = timestamps.filter((t) => Number.isFinite(t) && t >= 0);
  const result: ExtractSnapshotsResult = {
    snapshots: [],
    cancelled: false,
    memoryCapReached: false,
    totalPngBytes: 0,
    failedCount: 0,
    errorCode: null,
  };
  const report = (snapshot: ExtractedSnapshot | null) => {
    options.onProgress?.({
      completed: result.snapshots.length,
      total: wanted.length,
      timestampSec: snapshot ? snapshot.timestampSec : null,
      snapshot,
    });
  };
  if (options.signal?.aborted) {
    result.cancelled = true;
    return result;
  }
  if (!hasDom()) {
    result.errorCode = "no-dom";
    return result;
  }
  report(null);

  const url = URL.createObjectURL(file);
  const video = makeHiddenVideo(url);
  const seekTimeoutMs = options.seekTimeoutMs ?? VIDEO_SEEK_TIMEOUT_MS;
  const capBytes = options.memoryCapBytes ?? VIDEO_MEMORY_CAP_BYTES;
  try {
    const outcome = await waitForVideoEvent(video, ["loadedmetadata"], {
      signal: options.signal,
      timeoutMs: options.metadataTimeoutMs ?? VIDEO_PROBE_TIMEOUT_MS,
    });
    if (outcome === "aborted") {
      result.cancelled = true;
      return result;
    }
    if (outcome !== "loadedmetadata") {
      result.errorCode =
        outcome === "timeout"
          ? "probe-timeout"
          : classifyProbeError({
              mediaErrorCode: video.error?.code,
              canPlayTypeResult: file.type ? video.canPlayType(file.type) : "",
              mimeType: file.type,
            });
      return result;
    }

    const canvas = document.createElement("canvas");
    const thumbCanvas = document.createElement("canvas");
    const thumbnailMaxPx = options.thumbnailMaxPx ?? VIDEO_THUMBNAIL_MAX_PX;

    for (const requested of wanted) {
      if (options.signal?.aborted) {
        result.cancelled = true;
        break;
      }
      const snapshot: ExtractedSnapshot = {
        timestampSec: requested,
        requestedTimestampSec: requested,
        actualTimestampSec: requested,
        pngBlob: null,
        thumbnail: null,
        width: video.videoWidth,
        height: video.videoHeight,
        failed: false,
      };
      const alreadyThere =
        Math.abs(video.currentTime - requested) < 0.01 && video.readyState >= 2;
      if (!alreadyThere) {
        const seeking = waitForVideoEvent(video, ["seeked"], {
          signal: options.signal,
          timeoutMs: seekTimeoutMs,
        });
        try {
          video.currentTime = requested;
        } catch {
          snapshot.failed = true;
          snapshot.errorCode = "seek-error";
        }
        if (!snapshot.failed) {
          const seekOutcome = await seeking;
          if (seekOutcome === "aborted") {
            result.cancelled = true;
            break;
          }
          if (seekOutcome !== "seeked") {
            snapshot.failed = true;
            snapshot.errorCode = seekOutcome === "timeout" ? "seek-timeout" : "seek-error";
          }
        }
      }
      if (!snapshot.failed) {
        snapshot.actualTimestampSec = video.currentTime;
        snapshot.width = video.videoWidth;
        snapshot.height = video.videoHeight;
        if (!snapshot.width || !snapshot.height) {
          snapshot.failed = true;
          snapshot.errorCode = "no-video-track";
        } else {
          canvas.width = snapshot.width;
          canvas.height = snapshot.height;
          const context = canvas.getContext("2d");
          if (!context) {
            snapshot.failed = true;
            snapshot.errorCode = "capture-failed";
          } else {
            context.drawImage(video, 0, 0, canvas.width, canvas.height);
            const png = await canvasToBlob(canvas, "image/png");
            if (!png) {
              snapshot.failed = true;
              snapshot.errorCode = "capture-failed";
            } else if (!isWithinMemoryCap(result.totalPngBytes + png.size, capBytes)) {
              // Bounded memory: discard this frame and stop, keeping
              // everything captured so far within the cap.
              result.memoryCapReached = true;
              break;
            } else {
              snapshot.pngBlob = png;
              result.totalPngBytes += png.size;
              try {
                const scale = Math.min(
                  1,
                  thumbnailMaxPx / Math.max(canvas.width, canvas.height),
                );
                thumbCanvas.width = Math.max(1, Math.round(canvas.width * scale));
                thumbCanvas.height = Math.max(1, Math.round(canvas.height * scale));
                thumbCanvas
                  .getContext("2d")
                  ?.drawImage(canvas, 0, 0, thumbCanvas.width, thumbCanvas.height);
                snapshot.thumbnail = thumbCanvas.toDataURL("image/jpeg", 0.8);
              } catch {
                snapshot.thumbnail = null;
              }
            }
          }
        }
      }
      if (snapshot.failed) result.failedCount += 1;
      result.snapshots.push(snapshot);
      report(snapshot);
      await yieldToUi();
    }
    return result;
  } finally {
    releaseVideo(video, url);
  }
}
