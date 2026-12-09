/**
 * Detector test hooks are build-time opt-in only.
 *
 * Production builds must always use the shipped Pillow-exact preprocessing
 * and must ignore ?preprocess= / ?pixels= entirely. Parity and benchmark
 * builds set PUBLIC_APISSIGHT_TEST_HOOKS=1; only then may the query string
 * select a preprocessing variant or expose the pixel hook.
 */
import { parsePreprocessVariant, type PreprocessVariant } from "./preprocess.ts";

export interface DetectorHookState {
  testHooks: boolean;
  preprocessVariant: PreprocessVariant;
  exposePixels: boolean;
  modelOverrideBase: string | null;
}

export function resolveDetectorHooks(
  params: URLSearchParams,
  testHooksEnabled: boolean,
): DetectorHookState {
  if (!testHooksEnabled) {
    return {
      testHooks: false,
      preprocessVariant: "pillow",
      exposePixels: false,
      modelOverrideBase: null,
    };
  }
  const override = params.get("models");
  return {
    testHooks: true,
    preprocessVariant: parsePreprocessVariant(params.get("preprocess")),
    exposePixels: params.get("pixels") === "1",
    modelOverrideBase: override && /^\/(?!\/)/.test(override) ? override : null,
  };
}
