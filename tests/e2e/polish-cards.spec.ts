/** Polish items 1-2: thumbnails + saveThumbnails setting, tag-first
 * cards (no repeated title), stage pill rows, slim saved-run line,
 * Delete saved data, compact summary + two-row results toolbar.
 * Seeded through saved history, except the setting-off save which
 * analyses one uploaded image with the real models. */
import { test, expect, type Page } from "@playwright/test";

const RAW2 = [
  "0 Healthy Honey Bee or Healthy Beehive",
  "1 Deformed Wing Virus (DWV)",
  "2 Varroa Mite Infestation",
  "3 Chalkbrood Disease",
];
const THUMB =
  "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/xAAUAQEAAAAAAAAAAAAAAAAAAAAA/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8AvwH/2Q==";
const probs = (raw: string[], values: number[]) =>
  raw.map((rawLabel, i) => ({
    rawLabel, label: rawLabel.replace(/^\d+\s*/, ""), probability: values[i],
  }));
const item = (
  file: string, values: number[], analysedAt: string,
  thumbnail: string | null,
) => {
  const top = values.indexOf(Math.max(...values));
  return {
    file, analysedAt, thumbnail,
    stage1: "Honey Bee or Beehive", stage1Confidence: 0.99, valid: true,
    stage2: RAW2[top].replace(/^\d+\s*/, ""), stage2Confidence: values[top],
    stage1Probabilities: probs(
      ["0 Honey Bee or Beehive", "1 Not Honey Bee or Not Beehive"], [0.99, 0.01]),
    stage2Probabilities: probs(RAW2, values),
  };
};
const RUN = {
  id: "polish-run", createdAt: "2026-12-09 10:00", modelVersion: "1.0.0-converted",
  items: [
    item("with-thumb.jpg", [0.994, 0.002, 0.002, 0.002], "2026-12-09 10:01", THUMB),
    item("no-thumb.jpg", [0.1, 0.61, 0.2, 0.09], "2026-12-09 10:02", null),
    {
      file: "flower.jpg", analysedAt: "2026-12-09 10:03", thumbnail: null,
      stage1: "Not Honey Bee or Not Beehive", stage1Confidence: 0.93, valid: false,
      stage2: null, stage2Confidence: null,
      stage1Probabilities: probs(
        ["0 Honey Bee or Beehive", "1 Not Honey Bee or Not Beehive"], [0.07, 0.93]),
      stage2Probabilities: null,
    },
  ],
};

async function seed(page: Page, path = "/detector/", run: unknown = RUN) {
  await page.goto(path);
  await page.evaluate(async (run) => {
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open("apissight-detector", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("runs", { keyPath: "id" });
      req.onsuccess = () => {
        const tx = req.result.transaction("runs", "readwrite");
        tx.objectStore("runs").put(run);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      };
      req.onerror = () => reject(req.error);
    });
  }, run);
  await page.reload();
}
async function readRuns(page: Page) {
  return page.evaluate(async () => {
    return new Promise<Array<{ id: string; createdAt: string; items: Array<{ thumbnail: string | null }> }>>(
      (resolve, reject) => {
        const req = indexedDB.open("apissight-detector", 1);
        req.onupgradeneeded = () => req.result.createObjectStore("runs", { keyPath: "id" });
        req.onsuccess = () => {
          const tx = req.result.transaction("runs", "readonly");
          const get = tx.objectStore("runs").getAll();
          get.onsuccess = () => resolve(get.result);
          get.onerror = () => reject(get.error);
        };
        req.onerror = () => reject(req.error);
      });
  });
}
async function viewRun(page: Page) {
  await page.locator("#detector-tabs-tab-history").click();
  await page.locator("[data-view-run]").first().click();
  await expect(page.locator(".result-card")).toHaveCount(3);
}

test("seeded thumb + no-thumb cards, history thumbs, reload, pills at 360", async ({ page }) => {
  await seed(page);
  // History list shows the saved thumbnail; reload keeps it (IndexedDB).
  await page.locator("#detector-tabs-tab-history").click();
  await expect(page.locator(".history-item .history-thumb")).toHaveCount(1);
  await expect(page.locator(".history-item .history-thumb"))
    .toHaveAttribute("src", /^data:image\/jpeg/);
  await page.reload();
  await page.locator("#detector-tabs-tab-history").click();
  await expect(page.locator(".history-item .history-thumb")).toHaveCount(1);
  await viewRun(page);

  const cards = page.locator(".result-card");
  const byFile = (name: string) => cards.filter({ hasText: name }).first();

  // With thumbnail: image area + tag overlay, no repeated title.
  const withThumb = byFile("with-thumb.jpg");
  await expect(withThumb).toHaveAttribute("data-has-thumbnail", "true");
  await expect(withThumb.locator(".card-media img.result-thumb")).toBeVisible();
  await expect(withThumb.locator(".card-media .decision-tag.card-media-tag"))
    .toContainText("Healthy");
  await expect(withThumb.locator(".result-title")).toHaveCount(0);
  await expect(withThumb.locator("h3.result-verdict"))
    .toHaveText("The model found no sign of the three diseases in this photo.");
  await expect(withThumb.locator(".result-file")).toHaveClass(/muted/);

  // Without thumbnail: no reserved image area, tag first with hex icon.
  const noThumb = byFile("no-thumb.jpg");
  await expect(noThumb).toHaveAttribute("data-has-thumbnail", "false");
  await expect(noThumb.locator(".card-media")).toHaveCount(0);
  await expect(noThumb.locator("img")).toHaveCount(0);
  await expect(noThumb.locator(".result-thumb-empty")).toHaveCount(0);
  const firstInBody = noThumb.locator(".card-body > *").first();
  // Tag row leads the body: decision tag first, ⋯ menu beside it
  // (never beside the headline, which keeps the full card width).
  await expect(firstInBody).toHaveClass(/result-tag-row/);
  await expect(firstInBody.locator(".decision-tag")).toHaveClass(/card-tag-first/);
  await expect(firstInBody.locator(".result-menu-btn")).toBeVisible();
  await expect(firstInBody.locator(".card-hex-icon")).toBeVisible();
  await expect(firstInBody).toContainText("Possible disease");
  await expect(noThumb.locator(".result-title")).toHaveCount(0);
  // Headline is the verdict only: exact tag text is not repeated in it
  // (shared word "Possible" is fine).
  const headline = await noThumb.locator("h3.result-verdict").innerText();
  expect(headline).toBe("Possible sign of Deformed Wing Virus (DWV).");
  expect(headline).not.toContain("Possible disease");
  await expect(noThumb.locator(".result-file")).toContainText("no-thumb.jpg");

  // Stage pills: exact format, one row each; skipped pill greyed.
  const pills = noThumb.locator(".stage-pill");
  await expect(pills).toHaveCount(2);
  await expect(pills.nth(0)).toHaveText("Stage 1 · Honeybee · 99.0%");
  await expect(pills.nth(1)).toHaveText("Stage 2 · Deformed Wing Virus (DWV) · 61.0%");
  const flower = byFile("flower.jpg");
  await expect(flower.locator('[data-stage-pill="1"]'))
    .toHaveText("Stage 1 · Not a honeybee · 93.0%");
  const skipped = flower.locator('[data-stage-pill="2"]');
  await expect(skipped).toHaveText("Stage 2 · skipped");
  await expect(skipped).toHaveClass(/flow-skipped/);
  const skippedOpacity = await skipped.evaluate(
    (el) => Number(getComputedStyle(el).opacity));
  expect(skippedOpacity).toBeLessThan(1);

  // 360px: pills stack in rows and nothing overflows horizontally.
  await page.setViewportSize({ width: 360, height: 800 });
  await page.waitForTimeout(150);
  const pillBoxes = await pills.evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      return { top: r.top, left: r.left, right: r.right };
    }));
  expect(pillBoxes[1].top).toBeGreaterThan(pillBoxes[0].top);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

test("slim saved-run line with back button inside; toolbar layout + export tooltip", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await seed(page);
  await viewRun(page);

  // Slim line, not a banner + big button.
  const line = page.locator("#results-note");
  await expect(line).toBeVisible();
  await expect(line).toHaveClass(/saved-run-line/);
  await expect(line).not.toHaveClass(/notice/);
  await expect(line.locator("#results-note-text"))
    .toHaveText("Viewing a saved run from 2026-12-09 10:00 ·");
  const back = line.locator("#btn-back-results");
  await expect(back).toBeVisible();
  await expect(back).toHaveText("Back to current results");
  await expect(back).toHaveClass(/btn-small/);
  await expect(page.locator("#btn-back-results-wrap")).toHaveCount(0);

  // Row 1 summary compact, no "(n images)".
  const analysed = page.locator('[data-summary-bucket="analysed"]');
  await expect(analysed).toContainText("3");
  await expect(analysed).toContainText("Analysed");
  await expect(analysed).not.toContainText("images");
  const summaryBox = await page.locator("#results-summary").boundingBox();
  const toolbarBox = await page.locator(".results-toolbar").boundingBox();
  expect(summaryBox!.y).toBeLessThan(toolbarBox!.y);

  // Row 2: filters left; right group has Sort, icon segmented, Show classes.
  const filtersBox = await page.locator("#decision-filters").boundingBox();
  const rightBox = await page.locator(".results-toolbar-right").boundingBox();
  expect(filtersBox!.x).toBeLessThan(rightBox!.x);
  await expect(page.locator(".results-toolbar-right #results-sort")).toBeVisible();
  await expect(page.locator(".results-toolbar-right #threshold-select")).toBeVisible();
  await expect(page.locator(".results-toolbar-right")).toContainText("Show classes ≥");
  for (const [view, label] of [["cards", "Cards"], ["compact", "Compact"]] as const) {
    const btn = page.locator(`[data-results-view="${view}"]`);
    await expect(btn).toHaveAttribute("aria-label", label);
    await expect(btn).toHaveAttribute("title", label);
    await expect(btn.locator("svg")).toHaveCount(1);
    expect((await btn.innerText()).trim()).toBe("");
  }
  await page.locator('[data-results-view="compact"]').click();
  await expect(page.locator("#results-grid")).toHaveAttribute("data-view", "compact");
  // No-thumb card in compact view still reserves no media column.
  const noThumb = page.locator(".result-card").filter({ hasText: "no-thumb.jpg" }).first();
  await expect(noThumb.locator(".card-media")).toHaveCount(0);
  await page.locator('[data-results-view="cards"]').click();

  // Export helper sentence is a tooltip on the button, not page text.
  await expect(page.locator("#export-menu-btn"))
    .toHaveAttribute("title", "Exports carry the model version and export time.");
  const panelText = await page.locator("#detector-tabs-panel-results").innerText();
  expect(panelText).not.toContain("Exports carry the model version");

  // Mobile: toolbar wraps, no horizontal overflow.
  await page.setViewportSize({ width: 360, height: 800 });
  await page.waitForTimeout(150);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);

  // Back button returns and hides the line.
  await back.click();
  await expect(line).toBeHidden();
});

test("saveThumbnails default on; old settings without the field stay on", async ({ page }) => {
  await page.goto("/detector/");
  await page.locator("#detector-tabs-tab-settings").click();
  await expect(page.locator("#setting-save-thumbnails")).toBeChecked();
  await expect(page.locator("#detector-tabs-panel-settings"))
    .toContainText("Save thumbnails with saved runs");
  await page.evaluate(() => {
    localStorage.setItem(
      "apissight-detector-settings",
      JSON.stringify({ healthyKeyword: "healthy", autoAnalyse: false }));
  });
  await page.reload();
  await page.locator("#detector-tabs-tab-settings").click();
  await expect(page.locator("#setting-save-thumbnails")).toBeChecked();
});

test("setting off strips thumbnail on save; on keeps it", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/detector/");
  await expect(page.locator("#detector-status")).toContainText("Model ready", { timeout: 120_000 });
  await page.setInputFiles("#file-input", {
    name: "strip-check.jpg", mimeType: "image/jpeg",
    buffer: Buffer.from(THUMB.split(",")[1], "base64"),
  });
  await expect(page.locator("#btn-analyse")).toBeEnabled();
  await page.click("#btn-analyse");
  await expect(page.locator(".result-card")).toHaveCount(1, { timeout: 120_000 });
  // Session card shows its thumbnail either way.
  await expect(page.locator(".result-card .card-media img")).toHaveCount(1);

  // Off: saved run in IndexedDB has thumbnail null, history/cards no image.
  await page.locator("#detector-tabs-tab-settings").click();
  await page.locator("#setting-save-thumbnails").uncheck();
  await page.locator("#detector-tabs-tab-history").click();
  await page.locator("#btn-save-run").click();
  await expect(page.locator(".history-item")).toHaveCount(1);
  await expect(page.locator(".history-item .history-thumb")).toHaveCount(0);
  let runs = await readRuns(page);
  expect(runs).toHaveLength(1);
  expect(runs[0].items[0].thumbnail).toBeNull();
  await page.locator("[data-view-run]").first().click();
  await expect(page.locator(".result-card")).toHaveCount(1);
  await expect(page.locator(".result-card .card-media")).toHaveCount(0);
  await expect(page.locator(".result-card .card-tag-first .card-hex-icon")).toBeVisible();
  await page.locator("#btn-back-results").click();

  // On again: a new saved run keeps the thumbnail.
  await page.locator("#detector-tabs-tab-settings").click();
  await page.locator("#setting-save-thumbnails").check();
  await page.locator("#detector-tabs-tab-history").click();
  await page.locator("#btn-save-run").click();
  await expect(page.locator(".history-item")).toHaveCount(2);
  runs = await readRuns(page);
  const withThumb = runs.filter((run) => run.items[0].thumbnail);
  expect(withThumb).toHaveLength(1);
  expect(withThumb[0].items[0].thumbnail).toMatch(/^data:image\/jpeg/);
  await expect(page.locator(".history-item .history-thumb")).toHaveCount(1);
});

test("Delete saved data removes runs incl. thumbnails from IndexedDB", async ({ page }) => {
  await seed(page);
  await page.locator("#detector-tabs-tab-history").click();
  await expect(page.locator(".history-item .history-thumb")).toHaveCount(1);
  const deleteBtn = page.locator("#btn-clear-history");
  await expect(deleteBtn).toContainText("Delete saved data");
  await expect(deleteBtn).toBeEnabled();
  page.once("dialog", (dialog) => {
    expect(dialog.message()).toContain("saved runs and their thumbnails");
    void dialog.accept();
  });
  await deleteBtn.click();
  await expect(page.locator(".history-item")).toHaveCount(0);
  expect(await readRuns(page)).toHaveLength(0);
  await page.reload();
  await page.locator("#detector-tabs-tab-history").click();
  await expect(page.locator(".history-item")).toHaveCount(0);
  await expect(page.locator("#btn-clear-history")).toBeDisabled();
});

test("Other possibilities bars use class colours EN/DE/UR light/dark", async ({ page }) => {
  const run = { ...RUN, id: "colour-run", items: [
    item("a.jpg", [0.3, 0.25, 0.25, 0.2], "2026-12-09 10:01", null),
    item("b.jpg", [0.25, 0.3, 0.25, 0.2], "2026-12-09 10:02", null),
  ]};
  for (const path of ["/detector/", "/de/detector/", "/ur/detector/"]) {
    for (const theme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme: theme as "light" | "dark" });
      await seed(page, path, run);
      await page.evaluate((t) => localStorage.setItem("apissight-theme", t), theme);
      await page.reload();
      await page.locator("#detector-tabs-tab-history").click();
      await page.locator("[data-view-run]").first().click();
      const colours = await page.evaluate(() => {
        const probe = document.createElement("span");
        document.body.append(probe);
        const expected: Record<string, string> = {};
        for (const key of ["healthy", "dwv", "varroa", "chalkbrood"]) {
          probe.style.background = `var(--chart-${key})`;
          expected[key] = getComputedStyle(probe).backgroundColor;
        }
        probe.remove();
        const actual: Record<string, string> = {};
        document.querySelectorAll(".other-possibilities [data-class-key]").forEach((row) => {
          const fill = row.querySelector(".conf-bar span");
          if (fill) actual[row.getAttribute("data-class-key") ?? ""] =
            getComputedStyle(fill).backgroundColor;
        });
        return { expected, actual };
      });
      expect(colours.actual, `${path} ${theme}`).toEqual(colours.expected);
    }
  }
});
