/** D2a flexible analysis + threshold results, with the real models.
 * Uploads never auto-analyse; scopes, selection, filters, stop, add to
 * current run, clear-all undo, threshold re-render and export columns. */
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const stock = (name: string) =>
  join(process.cwd(), "apps", "web", "public", "images", "stock", name);
const BEE = stock("bee_closeup.jpg");
const VARROA = stock("varroa.jpg");
const CHALK = stock("chalkbrood.jpg");
const APIARY = stock("beehive_apiary.jpg");
const FLOWER = stock("bee_on_flower.jpg");
const WING = stock("deformed_wing.jpg");
const COMB = stock("honeycomb.jpg");

async function ready(page: import("@playwright/test").Page, path = "/detector/") {
  await page.goto(path);
  await expect(page.locator("#detector-status")).toContainText(/Model ready|Modell bereit|ماڈل تیار/, {
    timeout: 120_000,
  });
}

test("upload arrives as New, selection/filter/scopes work, threshold re-renders, CSV has new columns", async ({ page }) => {
  test.setTimeout(300_000);
  page.on("dialog", (dialog) => void dialog.accept());
  await ready(page);
  await page.setInputFiles("#file-input", [BEE, VARROA, CHALK]);
  await expect(page.locator(".queue-item")).toHaveCount(3);
  await expect(page.locator(".queue-item .chip-new")).toHaveCount(3);
  await expect(page.locator(".chip-just-added")).toHaveCount(3);
  // No auto-analysis on upload.
  await page.waitForTimeout(1500);
  await expect(page.locator(".result-card")).toHaveCount(0);
  await expect(page.locator("#btn-analyse")).toContainText("Analyse new (3)");

  // Filter bar.
  await page.locator('[data-filter="completed"]').click();
  await expect(page.locator(".queue-item")).toHaveCount(0);
  await expect(page.locator("#queue-list")).toContainText("No images with this status.");
  await page.locator('[data-filter="all"]').click();
  await expect(page.locator(".queue-item")).toHaveCount(3);

  // Selection operations.
  await page.locator("#btn-select-all").click();
  await expect(page.locator("[data-select]:checked")).toHaveCount(3);
  await page.locator("#btn-select-invert").click();
  await expect(page.locator("[data-select]:checked")).toHaveCount(0);
  await page.locator("#btn-select-new").click();
  await expect(page.locator("[data-select]:checked")).toHaveCount(3);
  await page.locator("#btn-select-none").click();
  await page.locator("[data-select]").first().check();

  // Split dropdown: counts, disabled at 0, analyse selected only.
  await page.locator("#btn-analyse-menu").click();
  await expect(page.locator('[data-scope="selected"]')).toContainText("Analyse selected (1)");
  await expect(page.locator('[data-scope="retry-failed"]')).toBeDisabled();
  await expect(page.locator('[data-scope="reanalyse-completed"]')).toBeDisabled();
  await page.locator('[data-scope="selected"]').click();
  await expect(page.locator(".result-card")).toHaveCount(1, { timeout: 120_000 });
  await expect(page.locator(".chip-completed")).toHaveCount(1);
  await expect(page.locator(".queue-item .chip-new")).toHaveCount(2);

  // Threshold card: other possibilities, prediction note, tooltip.
  const card = page.locator(".result-card").first();
  await expect(card).toContainText("Model prediction, not a diagnosis");
  await card.locator(".tooltip-btn").click();
  await expect(card.locator(".tooltip-pop")).toContainText(
    /not a medical probability.*mutually exclusive in training/,
  );
  await page.keyboard.press("Escape");
  const before = await card.locator(".other-possibilities li").count();
  await page.locator("#threshold-select").selectOption("0.5");
  await expect(page.locator("#setting-threshold")).toHaveValue("0.5");
  const after = await card.locator(".other-possibilities li").count();
  expect(after).toBeLessThanOrEqual(before);
  await page.locator("#threshold-select").selectOption("0.2");

  // CSV export carries the D2a columns.
  await page.locator("#export-menu-btn").click();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.locator("#btn-export-csv").click(),
  ]);
  const csv = readFileSync((await download.path())!, "utf8");
  expect(csv).toContain("Top prediction,Top score,Classes above threshold,Threshold used");
  expect(csv).toContain("2 Varroa Mite Infestation");
  expect(csv).toContain(",20%,");

  // Both chart counts are always shown as bars; threshold persists.
  await page.locator("#detector-tabs-tab-charts").click();
  await expect(page.locator("#chart-outcomes")).toBeVisible();
  await expect(page.locator("#chart-disease")).toBeVisible();
  await page.locator("#detector-tabs-tab-results").click();
  await page.locator("#threshold-select").selectOption("0.35");
  await page.reload();
  await expect(page.locator("#threshold-select")).toHaveValue("0.35");
  await expect(page.locator("#setting-threshold")).toHaveValue("0.35");

  // Clear all with confirmation, then Undo restores.
  await ready(page);
  await page.setInputFiles("#file-input", [BEE, VARROA, CHALK]);
  await expect(page.locator(".queue-item")).toHaveCount(3);
  await page.locator("#btn-clear-queue").click();
  await expect(page.locator(".queue-item")).toHaveCount(0);
  await page.locator(".toast-action").click();
  await expect(page.locator(".queue-item")).toHaveCount(3);
});

test("stop returns pending to New; upload during run + add to current run", async ({ page }) => {
  test.setTimeout(300_000);
  page.on("dialog", (dialog) => void dialog.accept());
  await ready(page);
  await page.setInputFiles("#file-input", [BEE, VARROA, CHALK, APIARY]);
  await expect(page.locator(".queue-item")).toHaveCount(4);
  await page.locator("#btn-analyse").click();
  await expect(page.locator("#btn-pause")).toBeEnabled({ timeout: 30_000 });
  await page.locator("#btn-pause").click();
  // Upload while the run is active: arrives as New, no error.
  await page.setInputFiles("#file-input", [FLOWER]);
  await expect(page.locator(".queue-item")).toHaveCount(5);
  await expect(page.locator("#btn-add-current")).toBeVisible();
  await page.locator("#btn-add-current").click();
  // Stop: everything not processed goes back to New.
  await page.locator("#btn-stop").click();
  await expect(page.locator("#btn-analyse")).toBeEnabled({ timeout: 120_000 });
  const newCount = await page.locator(".queue-item .chip-new").count();
  expect(newCount).toBeGreaterThan(0);
  await expect(page.locator(".chip-pending")).toHaveCount(0);
  // Finish the rest with Analyse new.
  await page.locator("#btn-analyse").click();
  await expect(page.locator(".chip-completed")).toHaveCount(5, { timeout: 240_000 });
  // Re-analyse all completed via the dropdown.
  await page.locator("#btn-analyse-menu").click();
  await expect(page.locator('[data-scope="reanalyse-completed"]')).toContainText("(5)");
  await page.locator('[data-scope="reanalyse-completed"]').click();
  await expect(page.locator(".result-card").first()).toContainText("Re-analysed at", {
    timeout: 240_000,
  });
});

test("root 404 follows /de/ and /ur/ prefixes", async ({ page }) => {
  await page.goto("/de/this-does-not-exist-d2a");
  await expect(page.locator("#not-found h1")).toContainText("Seite nicht gefunden");
  await expect(page.locator("html")).toHaveAttribute("lang", "de");
  await page.goto("/ur/this-does-not-exist-d2a");
  await expect(page.locator("#not-found h1")).toContainText("صفحہ نہیں ملا");
  await expect(page.locator("html")).toHaveAttribute("lang", "ur");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
});

for (const [path, filterText] of [
  ["/de/detector/", "Ausstehend"],
  ["/ur/detector/", "زیر التوا"],
] as const) {
  test(`detector strings localised: ${path}`, async ({ page }) => {
    await ready(page, path);
    await expect(page.locator("#queue-filters")).toContainText(filterText);
    await expect(page.locator("#detector-retry-wrap")).toBeHidden();
  });
}

for (const theme of ["light", "dark"] as const) {
  for (const path of ["/detector/", "/de/detector/", "/ur/detector/"]) {
    test(`axe ${theme}: ${path} with queue controls`, async ({ page }) => {
      await page.addInitScript((t) => localStorage.setItem("apissight-theme", t), theme);
      await ready(page, path);
      await page.setInputFiles("#file-input", [WING, COMB]);
      await expect(page.locator(".queue-item")).toHaveCount(2);
      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations).toEqual([]);
    });
  }
}

test("auto-analyse setting analyses only the new batch, never the existing collection", async ({ page }) => {
  test.setTimeout(300_000);
  await page.addInitScript(() =>
    localStorage.setItem(
      "apissight-detector-settings",
      JSON.stringify({ autoAnalyse: true, classThreshold: 0.2 }),
    ),
  );
  await ready(page);
  await page.setInputFiles("#file-input", [BEE]);
  await expect(page.locator(".chip-completed")).toHaveCount(1, { timeout: 120_000 });
  // Turn auto off, add one (stays New), turn auto on via settings is not
  // needed: a second upload with auto on must not re-analyse the first.
  const beeCard = page.locator(".result-card").filter({ hasText: "bee_closeup.jpg" }).first();
  const firstCard = await beeCard.textContent();
  await page.setInputFiles("#file-input", [VARROA]);
  await expect(page.locator(".chip-completed")).toHaveCount(2, { timeout: 120_000 });
  await expect(page.locator(".result-card")).toHaveCount(2);
  expect(await beeCard.textContent()).toBe(firstCard);
});
