/** Video snapshot core logic (D2b): limits, intervals, validation,
 * summary, probe/extraction against a fake DOM. */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  HARD_CAPS,
  VIDEO_MEMORY_CAP_BYTES,
  clampVideoSettings,
  classifyProbeError,
  estimateSnapshots,
  extractSnapshots,
  formatTimestamp,
  isVideoFile,
  isWithinMemoryCap,
  memoryCapStatus,
  normalizeIntervalSec,
  probeVideo,
  snapshotFileName,
  snapshotTimestamps,
  suggestedInterval,
  summariseVideo,
  validateVideoMeta,
} from "../../apps/web/src/lib/detector/video.ts";
import { DEFAULT_SETTINGS } from "../../packages/core/src/types.ts";
import {
  historyItemFromQueueItem,
  normalizeHistoryItem,
} from "../../apps/web/src/lib/detector/history.ts";

test("defaults and hard caps are 300MB / 180s / 120 frames", () => {
  assert.deepEqual(HARD_CAPS, {
    maxVideoSizeMb: 300,
    maxVideoDurationSec: 180,
    maxVideoFrames: 120,
  });
  assert.equal(DEFAULT_SETTINGS.maxVideoSizeMb, 300);
  assert.equal(DEFAULT_SETTINGS.maxVideoDurationSec, 180);
  assert.equal(DEFAULT_SETTINGS.maxVideoFrames, 120);
});

test("clampVideoSettings clamps to hard caps and fills missing values", () => {
  assert.deepEqual(
    clampVideoSettings({ maxVideoSizeMb: 9999, maxVideoDurationSec: 9999, maxVideoFrames: 9999 }),
    {
      maxVideoSizeMb: 300,
      maxVideoDurationSec: 180,
      maxVideoFrames: 120,
      maxSizeMb: 300,
      maxDurationSec: 180,
      maxFrames: 120,
    },
  );
  assert.equal(clampVideoSettings({}).maxVideoFrames, 120);
  assert.equal(clampVideoSettings(undefined).maxVideoSizeMb, 300);
  assert.equal(clampVideoSettings({ maxVideoFrames: 10 }).maxFrames, 10);
  assert.equal(clampVideoSettings({ maxVideoFrames: 0 }).maxVideoFrames, 1);
  assert.equal(clampVideoSettings({ maxVideoSizeMb: Number.NaN }).maxVideoSizeMb, 300);
  // Legacy spellings from the partial attempt still clamp.
  assert.equal(clampVideoSettings({ videoMaxFrames: 999 }).maxVideoFrames, 120);
  assert.equal(clampVideoSettings({ maxFrames: 30 }).maxVideoFrames, 30);
});

test("interval timestamps and estimates: 1/2/5/10/custom", () => {
  assert.deepEqual(snapshotTimestamps(10, 1), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.deepEqual(snapshotTimestamps(10, 2), [0, 2, 4, 6, 8]);
  assert.deepEqual(snapshotTimestamps(10, 5), [0, 5]);
  assert.deepEqual(snapshotTimestamps(10, 10), [0]);
  assert.deepEqual(snapshotTimestamps(10, 3), [0, 3, 6, 9]);
  assert.deepEqual(snapshotTimestamps(2.1, 0.7), [0, 0.7, 1.4]);
  assert.equal(estimateSnapshots(30, 2), 15);
  assert.equal(estimateSnapshots(180, 1), 180);
  assert.equal(estimateSnapshots(180, 2), 90);
  assert.deepEqual(snapshotTimestamps(0, 2), []);
  assert.deepEqual(snapshotTimestamps(Number.POSITIVE_INFINITY, 2), []);
  assert.deepEqual(snapshotTimestamps(10, 1, 4), [0, 1, 2, 3], "maxFrames truncates");
  assert.equal(normalizeIntervalSec(0.1), 0.5);
  assert.equal(normalizeIntervalSec(999), 60);
  assert.equal(normalizeIntervalSec(Number.NaN), 2);
});

test("suggested interval fits the frame cap, even past 60s", () => {
  assert.equal(suggestedInterval(180, 120), 1.5);
  assert.equal(suggestedInterval(180, 60), 3);
  assert.equal(suggestedInterval(180, 1), 180);
  for (const cap of [1, 3, 17, 60, 120]) {
    assert.ok(estimateSnapshots(180, suggestedInterval(180, cap)) <= cap);
  }
});

test("timestamp formatting and snapshot file names", () => {
  assert.equal(formatTimestamp(0), "0:00");
  assert.equal(formatTimestamp(12), "0:12");
  assert.equal(formatTimestamp(59.6), "1:00");
  assert.equal(formatTimestamp(65), "1:05");
  assert.equal(formatTimestamp(750), "12:30");
  assert.equal(formatTimestamp(Number.NaN), "0:00");
  assert.equal(snapshotFileName("hive clip.mp4", 12), "hive clip @ 0:12.png");
  assert.equal(snapshotFileName("a/b.webm", 65), "a-b @ 1:05.png");
});

test("validateVideoMeta returns typed error codes", () => {
  const ok = { sizeBytes: 1024, durationSec: 60, width: 1920, height: 1080 };
  assert.equal(validateVideoMeta(ok), null);
  assert.equal(validateVideoMeta({ ...ok, sizeBytes: 301 * 1024 * 1024 }), "too-large");
  assert.equal(validateVideoMeta({ ...ok, durationSec: 181 }), "too-long");
  assert.equal(validateVideoMeta({ ...ok, durationSec: 0 }), "zero-duration");
  assert.equal(
    validateVideoMeta({ ...ok, durationSec: Number.POSITIVE_INFINITY }),
    "infinite-duration",
  );
  assert.equal(validateVideoMeta({ ...ok, durationSec: Number.NaN }), "bad-duration");
  assert.equal(validateVideoMeta({ ...ok, width: 0, height: 0 }), "no-video-track");
  assert.equal(validateVideoMeta({ ...ok, width: 7680, height: 4320 }), "resolution-too-high");
  // Lowered settings apply; raised settings cannot widen the hard caps.
  assert.equal(validateVideoMeta(ok, { maxVideoDurationSec: 30 }), "too-long");
  assert.equal(validateVideoMeta({ ...ok, durationSec: 181 }, { maxVideoDurationSec: 9999 }), "too-long");
});

test("isVideoFile by type and extension", () => {
  assert.equal(isVideoFile({ type: "video/mp4", name: "x.bin" }), true);
  assert.equal(isVideoFile({ type: "", name: "clip.MOV" }), true);
  assert.equal(isVideoFile({ type: "image/jpeg", name: "clip.mp4" }), false);
  assert.equal(isVideoFile({ type: "text/plain", name: "notes.txt" }), false);
});

test("memory cap status", () => {
  assert.equal(VIDEO_MEMORY_CAP_BYTES, 256 * 1024 * 1024);
  assert.deepEqual(memoryCapStatus(100, 250), {
    ok: true,
    totalBytes: 100,
    capBytes: 250,
    remainingBytes: 150,
  });
  assert.equal(isWithinMemoryCap(251, 250), false);
  assert.equal(isWithinMemoryCap(250, 250), true);
});

test("summary counts only, chronological cells, no diagnosis", () => {
  const summary = summariseVideo([
    { videoTimestampSec: 4, valid: true, stage2: "Varroa Mite Infestation", queueId: "c" },
    { videoTimestampSec: 0, valid: true, stage2: "Healthy Honey Bee or Healthy Beehive", queueId: "a" },
    { videoTimestampSec: 2, valid: false, stage2: null, queueId: "b" },
    { videoTimestampSec: 6, valid: true, stage2: "Varroa Mite Infestation", queueId: "d" },
    { videoTimestampSec: 8, status: "new" },
  ]);
  assert.equal(summary.analysed, 4);
  assert.equal(summary.framesAnalysed, 4);
  assert.equal(summary.notHoneybee, 1);
  assert.equal(summary.healthy, 1);
  assert.equal(summary.possibleDisease, 2);
  assert.deepEqual(summary.topClassCounts, [
    { label: "Healthy Honey Bee or Healthy Beehive", count: 1 },
    { label: "Varroa Mite Infestation", count: 2 },
  ]);
  assert.deepEqual(
    summary.cells.map((cell) => [cell.timestampSec, cell.queueId]),
    [[0, "a"], [2, "b"], [4, "c"], [6, "d"]],
  );
  // Queue-item shape (result object) works too.
  const fromQueue = summariseVideo([
    {
      id: "q1",
      videoTimestampSec: 0,
      result: { valid: true, stage2: { label: "Chalkbrood Disease" } },
    },
    { id: "q2", videoTimestampSec: 2, result: { valid: false, stage2: null } },
    { id: "q3", videoTimestampSec: 4, result: null },
  ]);
  assert.equal(fromQueue.analysed, 2);
  assert.equal(fromQueue.possibleDisease, 1);
  assert.equal(fromQueue.cells[0].queueId, "q1");
});

test("probe error classification", () => {
  assert.equal(
    classifyProbeError({ mediaErrorCode: 4, canPlayTypeResult: "", mimeType: "video/x-matroska" }),
    "unsupported-container",
  );
  assert.equal(
    classifyProbeError({ mediaErrorCode: 4, canPlayTypeResult: "", mimeType: "video/mp4" }),
    "unsupported-codec",
  );
  assert.equal(
    classifyProbeError({ mediaErrorCode: 3, canPlayTypeResult: "probably", mimeType: "video/mp4" }),
    "corrupted",
  );
});

test("history preserves video fields and drops bad timestamps", () => {
  const item = historyItemFromQueueItem({
    id: "q1",
    fileName: "clip @ 0:12.png",
    thumbnail: "data:image/jpeg;base64,x",
    analysedAt: "2026-12-09T00:00:00.000Z",
    reanalysedAt: null,
    videoGroupId: "g1",
    videoGroupName: "clip.mp4",
    videoTimestampSec: 12.04,
    result: {
      valid: true,
      stage1: { label: "Honey Bee or Beehive", confidence: 0.9, probabilities: [] },
      stage2: { label: "Varroa Mite Infestation", confidence: 0.6, probabilities: [] },
    },
  });
  assert.equal(item.videoGroupId, "g1");
  assert.equal(item.videoGroupName, "clip.mp4");
  assert.equal(item.videoTimestampSec, 12.04);
  assert.equal(item.queueId, "q1");
  const cleaned = normalizeHistoryItem({ ...item, videoTimestampSec: Number.NaN });
  assert.equal("videoTimestampSec" in cleaned, false);
  assert.equal(cleaned.videoGroupName, "clip.mp4");
});

// --- Fake DOM for probe/extraction ------------------------------------

function installFakeDom(config = {}) {
  const cfg = {
    duration: 10,
    width: 640,
    height: 360,
    canPlay: "probably",
    errorOnLoad: null,
    hangAt: new Set(),
    actualOffset: 0.04,
    pngBytes: 10,
    infiniteFix: null,
    ...config,
  };
  class FakeVideo extends EventTarget {
    constructor() {
      super();
      this.duration = cfg.duration;
      this.videoWidth = cfg.width;
      this.videoHeight = cfg.height;
      this.readyState = 4;
      this.error = null;
      this.muted = false;
      this.playsInline = false;
      this.preload = "";
      this._currentTime = 0;
    }
    set src(_value) {
      queueMicrotask(() => {
        if (cfg.errorOnLoad) {
          this.error = { code: cfg.errorOnLoad };
          this.dispatchEvent(new Event("error"));
        } else {
          this.dispatchEvent(new Event("loadedmetadata"));
        }
      });
    }
    get src() {
      return "";
    }
    removeAttribute() {}
    load() {}
    pause() {}
    canPlayType() {
      return cfg.canPlay;
    }
    get currentTime() {
      return this._currentTime;
    }
    set currentTime(value) {
      if (value > 1e6 && cfg.infiniteFix !== null) {
        this.duration = cfg.infiniteFix;
        queueMicrotask(() => this.dispatchEvent(new Event("durationchange")));
        return;
      }
      if (cfg.hangAt.has(value)) return;
      this._currentTime = value === 0 ? 0 : value + cfg.actualOffset;
      queueMicrotask(() => this.dispatchEvent(new Event("seeked")));
    }
  }
  class FakeCanvas {
    constructor() {
      this.width = 0;
      this.height = 0;
    }
    getContext() {
      return { drawImage() {} };
    }
    toBlob(callback, type) {
      callback(new Blob([new Uint8Array(cfg.pngBytes)], { type }));
    }
    toDataURL() {
      return "data:image/jpeg;base64,fake";
    }
  }
  globalThis.document = {
    createElement: (tag) => (tag === "video" ? new FakeVideo() : new FakeCanvas()),
  };
  return () => {
    delete globalThis.document;
  };
}

const fakeFile = (name = "clip.mp4", type = "video/mp4") =>
  new File(["x"], name, { type });

test("probeVideo reads metadata and fixes infinite duration", async () => {
  let restore = installFakeDom({ duration: Number.POSITIVE_INFINITY, infiniteFix: 42 });
  try {
    const probe = await probeVideo(fakeFile());
    assert.equal(probe.errorCode, null);
    assert.equal(probe.durationSec, 42);
    assert.equal(probe.width, 640);
    assert.equal(probe.canPlayType, "probably");
  } finally {
    restore();
  }
  restore = installFakeDom({ width: 0, height: 0 });
  try {
    assert.equal((await probeVideo(fakeFile())).errorCode, "no-video-track");
  } finally {
    restore();
  }
  restore = installFakeDom({ errorOnLoad: 4, canPlay: "" });
  try {
    const probe = await probeVideo(fakeFile("clip.mkv", "video/x-matroska"));
    assert.equal(probe.errorCode, "unsupported-container");
  } finally {
    restore();
  }
});

test("extractSnapshots captures PNG + thumbnail at actual timestamps", async () => {
  const restore = installFakeDom();
  try {
    const progress = [];
    const result = await extractSnapshots(fakeFile(), [0, 2, 4], {
      onProgress: (p) => progress.push(p.completed),
    });
    assert.equal(result.errorCode, null);
    assert.equal(result.cancelled, false);
    assert.equal(result.snapshots.length, 3);
    assert.equal(result.snapshots[1].timestampSec, 2);
    assert.equal(result.snapshots[1].actualTimestampSec, 2.04);
    assert.equal(result.snapshots[1].pngBlob.type, "image/png");
    assert.match(result.snapshots[1].thumbnail, /^data:image\/jpeg/);
    assert.equal(result.totalPngBytes, 30);
    assert.deepEqual(progress, [0, 1, 2, 3]);
  } finally {
    restore();
  }
});

test("a seek timeout marks one frame failed and extraction continues", async () => {
  const restore = installFakeDom({ hangAt: new Set([2]) });
  try {
    const result = await extractSnapshots(fakeFile(), [0, 2, 4], { seekTimeoutMs: 30 });
    assert.equal(result.failedCount, 1);
    assert.equal(result.snapshots[1].failed, true);
    assert.equal(result.snapshots[1].errorCode, "seek-timeout");
    assert.equal(result.snapshots[1].pngBlob, null);
    assert.equal(result.snapshots[2].failed, false);
  } finally {
    restore();
  }
});

test("abort during a seek cancels immediately and keeps snapshots", async () => {
  const restore = installFakeDom({ hangAt: new Set([2]) });
  try {
    const controller = new AbortController();
    const promise = extractSnapshots(fakeFile(), [0, 2, 4], {
      signal: controller.signal,
      seekTimeoutMs: 5000,
    });
    setTimeout(() => controller.abort(), 20);
    const result = await promise;
    assert.equal(result.cancelled, true);
    assert.equal(result.snapshots.length, 1);
  } finally {
    restore();
  }
});

test("memory cap stops extraction gracefully within the cap", async () => {
  const restore = installFakeDom({ pngBytes: 100 });
  try {
    const result = await extractSnapshots(fakeFile(), [0, 2, 4, 6], {
      memoryCapBytes: 250,
    });
    assert.equal(result.memoryCapReached, true);
    assert.equal(result.snapshots.length, 2);
    assert.equal(result.totalPngBytes, 200);
  } finally {
    restore();
  }
});
