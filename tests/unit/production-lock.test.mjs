/** Production lock: query-string detector hooks work in test builds only. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveDetectorHooks } from "../../apps/web/src/lib/detector/testHooks.ts";

test("production build ignores preprocess, pixels, and model override hooks", () => {
  const hooks = resolveDetectorHooks(
    new URLSearchParams("preprocess=canvas&pixels=1&models=/models-invalid"),
    false,
  );
  assert.equal(hooks.testHooks, false);
  assert.equal(hooks.preprocessVariant, "pillow");
  assert.equal(hooks.exposePixels, false);
  assert.equal(hooks.modelOverrideBase, null);
});

test("test build honours parity hooks", () => {
  const hooks = resolveDetectorHooks(
    new URLSearchParams("preprocess=lanczos3&pixels=1&models=/models-invalid"),
    true,
  );
  assert.equal(hooks.testHooks, true);
  assert.equal(hooks.preprocessVariant, "lanczos3");
  assert.equal(hooks.exposePixels, true);
  assert.equal(hooks.modelOverrideBase, "/models-invalid");
});

test("test build still rejects external model overrides", () => {
  const hooks = resolveDetectorHooks(
    new URLSearchParams("models=https://example.com/models"),
    true,
  );
  assert.equal(hooks.modelOverrideBase, null);
  assert.equal(hooks.preprocessVariant, "pillow");
});
