/**
 * Shared inference types (Phase 2). No model code runs in Phase 1.
 * The two-stage gate and preprocessing come from the working Colab inference
 * code (plan §7.1), NOT from the FYP report. See ml/COLAB_RUNBOOK.md.
 */

/** Raw label as stored in a labels file, e.g. "0 Honey Bee or Beehive". */
export type RawLabel = string;

/** Display label with the leading index stripped, e.g. "Honey Bee or Beehive". */
export function displayLabel(raw: RawLabel): string {
  return raw.replace(/^\d+\s*/, "");
}

/** Stage 1 gate: a photo is valid only when its Stage 1 label starts with "0". */
export function isValidStage1Label(raw: RawLabel): boolean {
  return raw.startsWith("0");
}

export interface StageProbabilities {
  /** Raw label as stored in the labels file, e.g. "0 Honey Bee or Beehive". */
  rawLabel: RawLabel;
  /** Display label with the leading index stripped. */
  label: string;
  probability: number;
}

export interface StageResult {
  /** Raw top label, e.g. "0 Honey Bee or Beehive". */
  rawLabel: RawLabel;
  /** Display top label with the leading index stripped. */
  label: string;
  confidence: number;
  probabilities: StageProbabilities[];
}

export interface InferenceResult {
  stage1: StageResult;
  /** Present only when Stage 1 passed the gate. Never run for invalid images. */
  stage2: StageResult | null;
  /** True when the Stage 1 top label starts with "0". */
  valid: boolean;
  /** True when Stage 2 was skipped because Stage 1 failed the gate. */
  gateSkipped: boolean;
}

/** Index of the largest value; ties keep the earliest index. */
export function topLabelIndex(values: ArrayLike<number>): number {
  let best = 0;
  for (let i = 1; i < values.length; i += 1) {
    if (values[i] > values[best]) best = i;
  }
  return best;
}

function toProbabilities(values: ArrayLike<number>, labels: string[]): StageProbabilities[] {
  return labels.map((raw, index) => ({
    rawLabel: raw,
    label: displayLabel(raw),
    probability: values[index] ?? 0,
  }));
}

/**
 * Assemble an inference result from raw stage outputs, enforcing the gate.
 * Stage 2 is included only when the Stage 1 top label starts with "0" AND
 * Stage 2 values were supplied. Callers must not run the Stage 2 model for
 * invalid images; this function drops Stage 2 data even if it is supplied
 * for a gated-out image, so the gate holds in both layers.
 */
export function assembleInferenceResult(
  stage1Values: ArrayLike<number>,
  stage1Labels: string[],
  stage2Values: ArrayLike<number> | null,
  stage2Labels: string[],
): InferenceResult {
  const stage1Index = topLabelIndex(stage1Values);
  const stage1Raw = stage1Labels[stage1Index];
  const valid = isValidStage1Label(stage1Raw);
  let stage2: StageResult | null = null;
  if (valid && stage2Values !== null) {
    const stage2Index = topLabelIndex(stage2Values);
    const stage2Raw = stage2Labels[stage2Index];
    stage2 = {
      rawLabel: stage2Raw,
      label: displayLabel(stage2Raw),
      confidence: stage2Values[stage2Index],
      probabilities: toProbabilities(stage2Values, stage2Labels),
    };
  }
  return {
    stage1: {
      rawLabel: stage1Raw,
      label: displayLabel(stage1Raw),
      confidence: stage1Values[stage1Index],
      probabilities: toProbabilities(stage1Values, stage1Labels),
    },
    stage2,
    valid,
    gateSkipped: !valid,
  };
}

export interface ModelManifest {
  version: string;
  inputSize: 224;
  inputRange: [-1, 1];
  labels: RawLabel[];
  validPrefix: "0";
  convertedFrom: string;
  parityReport: string | null;
}

/**
 * Inference provider interface. Phase 2 implements a TensorFlow.js provider
 * (browser, on-device) behind this interface. A Python API fallback keeps the
 * same interface if browser parity fails (plan §7.2). No provider is
 * implemented in Phase 1.
 */
export interface InferenceProvider {
  readonly name: string;
  load(): Promise<void>;
  /** Runs Stage 1, then Stage 2 only if Stage 1 passes the gate. */
  classify(image: Blob): Promise<InferenceResult>;
}

/** Detector settings, stored in the browser. Defaults match the dashboard reference. */
export interface DetectorSettings {
  /** Stage 2 labels containing this word (case-insensitive) count as healthy. */
  healthyKeyword: string;
  /** Confidence below this value shows a low-confidence warning. */
  lowConfidenceThreshold: number;
  /** Analyse new uploads automatically when the model is ready. */
  autoAnalyse: boolean;
  /** Stage 2 classes at or above this probability (0.05-0.5) are listed. */
  classThreshold: number;
  /** Disease chart counts the top prediction, or every class above threshold. */
  chartCountMode: "top" | "above-threshold";
  /**
   * Video snapshot limits (D2b). Settings may lower these, never raise
   * them: hard caps are 300 MB, 180 s and 120 frames. Always pass stored
   * settings through clampVideoSettings() (detector/video.ts) before use,
   * because older stored settings may lack these fields entirely.
   */
  maxVideoSizeMb: number;
  maxVideoDurationSec: number;
  maxVideoFrames: number;
  /**
   * Background for exported charts (PNG/SVG/ZIP/PDF). Optional so
   * settings stored before chart exports still load; absent means
   * "light", the default.
   */
  chartExportBackground?: "light" | "current" | "transparent";
  /**
   * Store the 256px JPEG thumbnail with each saved run (IndexedDB).
   * Default on; when off, saved items carry thumbnail: null and their
   * cards render compact with no reserved image area. The current
   * session's cards may still show the in-memory thumbnail.
   */
  saveThumbnails: boolean;
}

export const DEFAULT_SETTINGS: DetectorSettings = {
  healthyKeyword: "healthy",
  lowConfidenceThreshold: 0.7,
  autoAnalyse: false,
  classThreshold: 0.2,
  chartCountMode: "top",
  maxVideoSizeMb: 300,
  maxVideoDurationSec: 180,
  maxVideoFrames: 120,
  chartExportBackground: "light",
  saveThumbnails: true,
};

/** Healthy-keyword rule for the decision tag (see detector/decision.ts). */
export function isHealthyLabel(raw: RawLabel, healthyKeyword: string): boolean {
  return raw.toLowerCase().includes(healthyKeyword.toLowerCase());
}

export type QueueItemStatus =
  | "new"
  | "pending"
  | "processing"
  | "completed"
  | "failed"
  | "duplicate";

export interface QueueItem {
  id: string;
  fileName: string;
  fileSize: number;
  sha1: string;
  /** 256px thumbnail as a data URL, for cards and history. */
  thumbnail: string | null;
  status: QueueItemStatus;
  result: InferenceResult | null;
  error: string | null;
  analysedAt: string | null;
  /** Set when a completed item is analysed again and succeeds. */
  reanalysedAt: string | null;
  selected: boolean;
  /** Upload batch this item arrived in; the latest batch is highlighted. */
  batch: number;
  /** Video snapshots only (D2b): id of the video group they came from. */
  videoGroupId?: string;
  /** Video snapshots only: original video file name, for display/exports. */
  videoGroupName?: string;
  /**
   * Video snapshots only: position in the video in seconds. This is the
   * actual time the browser reached after seeking (video.currentTime),
   * which can differ slightly from the requested snapshot time.
   */
  videoTimestampSec?: number;
}

/** One analysed image, as stored in history and exports. */
export interface HistoryItem {
  file: string;
  analysedAt: string;
  thumbnail: string | null;
  stage1: string;
  stage1Confidence: number;
  valid: boolean;
  stage2: string | null;
  stage2Confidence: number | null;
  stage1Probabilities: StageProbabilities[];
  stage2Probabilities: StageProbabilities[] | null;
  reanalysedAt?: string | null;
  /** Queue item id, so summary cells can scroll to the result card. */
  queueId?: string;
  /** Video snapshots only (D2b): group id/name and actual timestamp. */
  videoGroupId?: string;
  videoGroupName?: string;
  videoTimestampSec?: number;
}

export interface HistoryRun {
  id: string;
  createdAt: string;
  modelVersion: string;
  items: HistoryItem[];
}

/** Preprocessing variant for the detector worker. Must match PreprocessVariant in apps/web/src/lib/detector/preprocess.ts. */
export type PreprocessVariant = "pillow" | "lanczos3" | "canvas" | "passthrough";

/** Messages between the detector UI (main thread) and the inference worker. */
export type WorkerRequest =
  | {
      type: "init";
      stage1ManifestUrl: string;
      stage1ModelUrl: string;
      stage2ManifestUrl: string;
      stage2ModelUrl: string;
      preprocessVariant?: PreprocessVariant;
      /** Test builds only. Production workers force "pillow" and refuse pixels. */
      testHooks?: boolean;
      /** Same-origin folder containing the TF.js WASM backend files. */
      wasmBaseUrl?: string;
    }
  | { type: "classify"; id: string; image: Blob }
  | { type: "pixels"; id: string; image: Blob; bypassSizeLimit?: boolean };

export type WorkerResponse =
  | {
      type: "status";
      status: "loading" | "ready" | "not-loaded";
      reason?: string;
      modelVersion?: string;
      /** 0-100 model-load progress for the detector status banner. */
      progress?: number;
      /** Human-readable load step, e.g. "Loading Stage 1 model". */
      message?: string;
      /** TensorFlow.js backend in use: webgl, wasm, or cpu. */
      backend?: string;
    }
  | { type: "result"; id: string; result: InferenceResult }
  | { type: "pixels-result"; id: string; pixels: Uint8Array }
  | { type: "error"; id: string | null; message: string };
