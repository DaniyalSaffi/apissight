/**
 * Detector end-to-end tests with the published real converted models.
 *
 * These run against the production build. Production must ignore
 * ?preprocess= and ?pixels= test hooks and always use Pillow-exact
 * preprocessing. Stub-model gate logic is covered by unit tests; this file
 * proves the shipped detector loads, analyses sample/stock images, shows
 * limitations, enables exports, and caches models for offline use.
 */
import { test, expect, type Page } from "@playwright/test";
import { existsSync } from "node:fs";
import { join } from "node:path";

const BEE_IMAGE = join(process.cwd(), "apps", "web", "public", "images", "stock", "bee_closeup.jpg");
const VARROA_IMAGE = join(process.cwd(), "apps", "web", "public", "images", "stock", "varroa.jpg");

test.beforeAll(() => {
  for (const stage of ["stage1", "stage2"]) {
    const probe = join(process.cwd(), "apps", "web", "dist", "models", stage, "model.json");
    if (!existsSync(probe)) {
      throw new Error(`Published ${stage} model missing from apps/web/dist. Run: npm run build`);
    }
  }
});

function captureDiagnostics(page: Page): void {
  page.on("console", (message) => {
    if (message.type() === "warning" || message.type() === "error") {
      console.log(`[page ${message.type()}] ${message.text()}`);
    }
  });
  page.on("pageerror", (error) => console.log(`[pageerror] ${error.message}`));
}

test("real models: sample gallery analyses and shows limitations", async ({ page }) => {
  captureDiagnostics(page);
  await page.goto("/detector");
  await expect(page.locator("#detector-status")).toContainText("Model ready", { timeout: 120_000 });
  await expect(page.getByText("Stage 2 has no “none of the above” option")).toBeVisible();
  await page.getByRole("button", { name: "Analyse sample" }).first().click();
  const card = page.locator(".result-card").first();
  await expect(card).toBeVisible({ timeout: 120_000 });
  await expect(card).toContainText("Stage 1:");
  await expect(card).toContainText("Limits:");
  await expect(card.getByRole("link", { name: "Report a wrong result" })).toBeVisible();
  await expect(page.locator("#btn-export-csv")).toBeEnabled();
  await expect(page.locator("#btn-export-json")).toBeEnabled();
});

test("real models: uploaded bee and disease stock images produce results", async ({ page }) => {
  captureDiagnostics(page);
  await page.goto("/detector");
  await expect(page.locator("#detector-status")).toContainText("Model ready", { timeout: 120_000 });
  await page.setInputFiles("#file-input", [BEE_IMAGE, VARROA_IMAGE]);
  await expect(page.locator(".queue-item")).toHaveCount(2);
  await page.click("#btn-analyse");
  await expect(page.locator(".result-card")).toHaveCount(2, { timeout: 180_000 });
  await expect(page.locator(".result-card").first()).toContainText("All probabilities");
});

test("production lock: preprocess and pixels hooks are ignored", async ({ page }) => {
  captureDiagnostics(page);
  await page.goto("/detector?preprocess=canvas&pixels=1&models=/models-invalid");
  await expect(page.locator("#detector-status")).toContainText("Model ready", { timeout: 120_000 });
  const exposed = await page.evaluate(
    () => typeof (window as unknown as { __apissightPixels?: unknown }).__apissightPixels,
  );
  expect(exposed).toBe("undefined");
  await page.getByRole("button", { name: "Analyse sample" }).first().click();
  await expect(page.locator(".result-card").first()).toBeVisible({ timeout: 120_000 });
});

test("service worker registers and caches published models", async ({ page }) => {
  captureDiagnostics(page);
  await page.goto("/detector");
  await expect(page.locator("#detector-status")).toContainText("Model ready", { timeout: 120_000 });
  const cacheNames = await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    return caches.keys();
  });
  expect(cacheNames).toContain("apissight-models-1.0.0-converted");
});
