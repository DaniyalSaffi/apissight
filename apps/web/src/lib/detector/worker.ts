/**
 * Inference worker. Runs the two converted TensorFlow.js models off the main
 * thread and applies the two-stage gate exactly as in the master plan (7.1):
 * Stage 2 runs only when Stage 1 returns a label starting with "0".
 *
 * Preprocessing (plan 7.1): the default variant ("pillow") replicates Pillow
 * 10.4.0 exactly — ImageOps.fit's float crop box, then the two-pass
 * fixed-point Lanczos resample from libImaging/Resample.c — followed by
 * normalisation to [-1, 1] as x = (pixel / 127.5) - 1. See preprocess.ts.
 * The other variants ("lanczos3", "canvas", "passthrough") exist only for
 * the parity experiments; the shipped default is "pillow".
 *
 * Decoding uses createImageBitmap with colour-space conversion and alpha
 * premultiplication disabled, and keeps the browser's default EXIF
 * orientation handling ("from-image"): what the user sees is what the model
 * gets. The parity images carry no EXIF orientation, so parity is
 * unaffected. This choice is recorded in the parity report.
 *
 * No predictions are ever invented: if the model files are missing or fail to
 * load, the worker reports "not-loaded" and classify() rejects.
 */
import type {
  InferenceResult,
  ModelManifest,
  PreprocessVariant,
  WorkerRequest,
  WorkerResponse,
} from "@apissight/core";
import { assembleInferenceResult, isValidStage1Label, topLabelIndex } from "@apissight/core";
import { preprocessPixels } from "./preprocess";
import { validateImageDimensions } from "./queue";

type TfModule = typeof import("@tensorflow/tfjs");
type LayersModel = import("@tensorflow/tfjs").LayersModel;

let tf: TfModule | null = null;
let stage1Model: LayersModel | null = null;
let stage2Model: LayersModel | null = null;
let stage1Labels: string[] = [];
let stage2Labels: string[] = [];
let modelVersion = "";
let activeVariant: PreprocessVariant = "pillow";
let testHooksEnabled = false;
let activeBackend = "";

const ctx = self as unknown as {
  postMessage(message: WorkerResponse): void;
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
};

function post(message: WorkerResponse): void {
  ctx.postMessage(message);
}

async function fetchManifest(url: string): Promise<ModelManifest | null> {
  try {
    const response = await fetch(url, { cache: "no-cache" });
    if (!response.ok) return null;
    return (await response.json()) as ModelManifest;
  } catch {
    return null;
  }
}

function progress(progressValue: number, message: string): void {
  post({ type: "status", status: "loading", progress: progressValue, message, backend: activeBackend || undefined });
}

async function selectBackend(tfModule: TfModule, wasmBaseUrl?: string): Promise<string> {
  // Prefer WebGL. If it is unavailable or fails to initialise, fall back to
  // the self-hosted WASM backend, then CPU. The page never freezes either
  // way: inference and preprocessing stay in this worker.
  try {
    if (await tfModule.setBackend("webgl")) {
      await tfModule.ready();
      return tfModule.getBackend();
    }
  } catch {
    /* Fall through to WASM. */
  }
  try {
    const wasm = await import("@tensorflow/tfjs-backend-wasm");
    if (wasmBaseUrl) wasm.setWasmPaths(wasmBaseUrl.endsWith("/") ? wasmBaseUrl : `${wasmBaseUrl}/`);
    if (await tfModule.setBackend("wasm")) {
      await tfModule.ready();
      return tfModule.getBackend();
    }
  } catch {
    /* Fall through to CPU. */
  }
  await tfModule.setBackend("cpu");
  await tfModule.ready();
  return tfModule.getBackend();
}

async function init(message: Extract<WorkerRequest, { type: "init" }>): Promise<void> {
  testHooksEnabled = message.testHooks === true;
  // Production lock: only test builds may select a non-shipped variant.
  activeVariant = testHooksEnabled ? (message.preprocessVariant ?? "pillow") : "pillow";
  progress(5, "Checking model files");
  const [manifest1, manifest2] = await Promise.all([
    fetchManifest(message.stage1ManifestUrl),
    fetchManifest(message.stage2ManifestUrl),
  ]);
  if (!manifest1 || !manifest2) {
    post({
      type: "status",
      status: "not-loaded",
      progress: 0,
      reason: "Model files not found on this site.",
    });
    return;
  }
  try {
    progress(15, "Loading TensorFlow.js");
    tf = await import("@tensorflow/tfjs");
    progress(30, "Choosing the fastest available backend");
    activeBackend = await selectBackend(tf, message.wasmBaseUrl);
    progress(45, `Loading Stage 1 model (${activeBackend})`);
    stage1Model = await tf.loadLayersModel(message.stage1ModelUrl, {
      onProgress: (fraction: number) => progress(45 + Math.round(fraction * 20), "Loading Stage 1 model"),
    });
    progress(70, "Loading Stage 2 model");
    stage2Model = await tf.loadLayersModel(message.stage2ModelUrl, {
      onProgress: (fraction: number) => progress(70 + Math.round(fraction * 25), "Loading Stage 2 model"),
    });
    stage1Labels = manifest1.labels;
    stage2Labels = manifest2.labels;
    modelVersion = manifest1.version;
    post({ type: "status", status: "ready", modelVersion, progress: 100, backend: activeBackend });
  } catch (error) {
    stage1Model = null;
    stage2Model = null;
    post({
      type: "status",
      status: "not-loaded",
      progress: 0,
      backend: activeBackend || undefined,
      reason: `Model files found but failed to load: ${error instanceof Error ? error.message : String(error)}`,
    });
  }
}

/** Decode options shared by classify() and pixels(): no colour conversion, no alpha premultiplication, default EXIF orientation. */
function decodeOptions(): ImageBitmapOptions {
  return {
    colorSpaceConversion: "none",
    imageOrientation: "from-image",
    premultiplyAlpha: "none",
  };
}

/**
 * Prepare one image for the models with the active preprocessing variant,
 * then normalise to [-1, 1] as x = (pixel / 127.5) - 1.
 */
function prepareInput(
  tfModule: TfModule,
  bitmap: ImageBitmap,
): ReturnType<TfModule["tensor"]> {
  const pixels = preprocessPixels(bitmap, activeVariant, 224);
  return tfModule.tidy(() =>
    tfModule.tensor(pixels, [224, 224, 3]).toFloat().div(127.5).sub(1).expandDims(0),
  );
}

async function classify(id: string, image: Blob): Promise<void> {
  if (!tf || !stage1Model || !stage2Model) {
    post({ type: "error", id, message: "Model not loaded." });
    return;
  }
  const currentTf = tf;
  let bitmap: ImageBitmap | null = null;
  let input: ReturnType<TfModule["tensor"]> | null = null;
  try {
    bitmap = await createImageBitmap(image, decodeOptions());
    const sizeProblem = validateImageDimensions(bitmap.width, bitmap.height);
    if (sizeProblem) throw new Error(sizeProblem);
    input = prepareInput(currentTf, bitmap);
    const stage1Output = stage1Model.predict(input) as ReturnType<TfModule["tensor"]>;
    const stage1Values = (await stage1Output.data()) as Float32Array;
    stage1Output.dispose();
    const stage1Top = topLabelIndex(stage1Values);
    const stage1Valid = isValidStage1Label(stage1Labels[stage1Top] ?? "");

    // Stage 2 runs only when Stage 1 passes the gate. The model is never
    // invoked for invalid images.
    let stage2Values: Float32Array | null = null;
    if (stage1Valid) {
      const stage2Output = stage2Model.predict(input) as ReturnType<TfModule["tensor"]>;
      stage2Values = (await stage2Output.data()) as Float32Array;
      stage2Output.dispose();
    }
    const result: InferenceResult = assembleInferenceResult(
      stage1Values,
      stage1Labels,
      stage2Values,
      stage2Labels,
    );
    input.dispose();
    input = null;
    post({ type: "result", id, result });
  } catch (error) {
    if (input) input.dispose();
    post({
      type: "error",
      id,
      message: `Analysis failed: ${error instanceof Error ? error.message : String(error)}`,
    });
  } finally {
    if (bitmap) bitmap.close();
  }
}

/**
 * Parity hook: run the active variant's preprocessing and return the raw
 * 224x224 RGB pixels, without running any model. Used by the parity run
 * (pixel-level test) through the ?pixels=1 page hook. No models needed.
 */
async function pixels(id: string, image: Blob, bypassSizeLimit = false): Promise<void> {
  let bitmap: ImageBitmap | null = null;
  try {
    if (!testHooksEnabled) throw new Error("Pixel hook is available in test builds only.");
    bitmap = await createImageBitmap(image, decodeOptions());
    if (!bypassSizeLimit) {
      const sizeProblem = validateImageDimensions(bitmap.width, bitmap.height);
      if (sizeProblem) throw new Error(sizeProblem);
    }
    const rgb = preprocessPixels(bitmap, activeVariant, 224);
    post({ type: "pixels-result", id, pixels: rgb });
  } catch (error) {
    post({
      type: "error",
      id,
      message: `Preprocessing failed: ${error instanceof Error ? error.message : String(error)}`,
    });
  } finally {
    if (bitmap) bitmap.close();
  }
}

/** Serialize handling so classifications never run concurrently. */
let chain: Promise<void> = Promise.resolve();

ctx.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const message = event.data;
  chain = chain.then(async () => {
    if (message.type === "init") {
      await init(message);
    } else if (message.type === "classify") {
      await classify(message.id, message.image);
    } else if (message.type === "pixels") {
      await pixels(message.id, message.image, message.bypassSizeLimit === true);
    }
  });
};
