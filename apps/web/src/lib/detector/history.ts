/**
 * Detector run history, stored locally in IndexedDB. Runs never leave the
 * device. Each run is one saved batch of analysed images.
 *
 * Video snapshots (D2b) are saved as thumbnails and results only: the
 * video and the full snapshot PNGs are not stored, so a saved snapshot
 * cannot be re-analysed. Its videoGroupId/videoGroupName/
 * videoTimestampSec fields are preserved so exports and summaries keep
 * working from history.
 *
 * The database opens lazily on first use, so importing this module (for
 * the pure helpers below) is safe in Node unit tests.
 */
import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { HistoryItem, HistoryRun, QueueItem } from "@apissight/core";

interface DetectorDB extends DBSchema {
  runs: { key: string; value: HistoryRun };
}

let dbPromise: Promise<IDBPDatabase<DetectorDB>> | null = null;

function getDb(): Promise<IDBPDatabase<DetectorDB>> {
  dbPromise ??= openDB<DetectorDB>("apissight-detector", 1, {
    upgrade(db) {
      db.createObjectStore("runs", { keyPath: "id" });
    },
  });
  return dbPromise;
}

/**
 * History record for one analysed queue item, or null when it has no
 * result yet. Video group/timestamp fields carry over when present and
 * are omitted entirely for photos (backwards compatible with runs saved
 * before D2b).
 */
export function historyItemFromQueueItem(
  item: QueueItem,
  options: { saveThumbnails?: boolean } = {},
): HistoryItem | null {
  if (!item.result || !item.analysedAt) return null;
  return {
    file: item.fileName,
    analysedAt: item.analysedAt,
    // Settings saveThumbnails off: strip on save, never store the image.
    thumbnail: options.saveThumbnails === false ? null : item.thumbnail,
    stage1: item.result.stage1.label,
    stage1Confidence: item.result.stage1.confidence,
    valid: item.result.valid,
    stage2: item.result.stage2?.label ?? null,
    stage2Confidence: item.result.stage2?.confidence ?? null,
    stage1Probabilities: item.result.stage1.probabilities,
    stage2Probabilities: item.result.stage2?.probabilities ?? null,
    reanalysedAt: item.reanalysedAt,
    queueId: item.id,
    ...(item.videoGroupId !== undefined ? { videoGroupId: item.videoGroupId } : {}),
    ...(item.videoGroupName !== undefined
      ? { videoGroupName: item.videoGroupName }
      : {}),
    ...(item.videoTimestampSec !== undefined
      ? { videoTimestampSec: item.videoTimestampSec }
      : {}),
  };
}

/**
 * Clean one stored item on load: drop undefined video fields and any
 * non-finite timestamp, keep everything else exactly as stored. Runs
 * saved before D2b (no video fields) pass through unchanged.
 */
export function normalizeHistoryItem(item: HistoryItem): HistoryItem {
  const { videoGroupId, videoGroupName, videoTimestampSec, ...rest } = item;
  return {
    ...rest,
    ...(videoGroupId !== undefined ? { videoGroupId } : {}),
    ...(videoGroupName !== undefined ? { videoGroupName } : {}),
    ...(videoTimestampSec !== undefined && Number.isFinite(videoTimestampSec)
      ? { videoTimestampSec }
      : {}),
  };
}

export function normalizeHistoryRun(run: HistoryRun): HistoryRun {
  return { ...run, items: run.items.map(normalizeHistoryItem) };
}

export async function saveRun(
  run: HistoryRun,
  options: { saveThumbnails?: boolean } = {},
): Promise<void> {
  const db = await getDb();
  const stored =
    options.saveThumbnails === false
      ? { ...run, items: run.items.map((item) => ({ ...item, thumbnail: null })) }
      : run;
  await db.put("runs", normalizeHistoryRun(stored));
}

export async function listRuns(): Promise<HistoryRun[]> {
  const db = await getDb();
  const runs = await db.getAll("runs");
  return runs
    .map(normalizeHistoryRun)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function deleteRun(id: string): Promise<void> {
  const db = await getDb();
  await db.delete("runs", id);
}

export async function clearRuns(): Promise<void> {
  const db = await getDb();
  await db.clear("runs");
}
