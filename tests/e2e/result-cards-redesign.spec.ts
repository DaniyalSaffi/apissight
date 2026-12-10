/** Stage 2 redesign: decision tags/verdicts, ring, menu keyboard,
 * filters/sort/toggle, plurals, Details mobile, privacy chip, video
 * summary hex + Stage 2 line. Seeded through saved history. */
import { test, expect, type Page } from "@playwright/test";

const RAW2 = [
  "0 Healthy Honey Bee or Healthy Beehive",
  "1 Deformed Wing Virus (DWV)",
  "2 Varroa Mite Infestation",
  "3 Chalkbrood Disease",
];
const probs = (raw: string[], values: number[]) =>
  raw.map((rawLabel, i) => ({
    rawLabel, label: rawLabel.replace(/^\d+\s*/, ""), probability: values[i],
  }));
const item = (file: string, values: number[], analysedAt: string, extra = {}) => {
  const top = values.indexOf(Math.max(...values));
  return {
    file, analysedAt, thumbnail: null,
    stage1: "Honey Bee or Beehive", stage1Confidence: 0.99, valid: true,
    stage2: RAW2[top].replace(/^\d+\s*/, ""), stage2Confidence: values[top],
    stage1Probabilities: probs(
      ["0 Honey Bee or Beehive", "1 Not Honey Bee or Not Beehive"], [0.99, 0.01]),
    stage2Probabilities: probs(RAW2, values),
    ...extra,
  };
};
const RUN = {
  id: "redesign-run", createdAt: "2026-12-09 10:00", modelVersion: "1.0.0-converted",
  items: [
    item("healthy-strong.jpg", [0.994, 0.002, 0.002, 0.002], "2026-12-09 10:01"),
    item("healthy-possible.jpg", [0.65, 0.1, 0.15, 0.1], "2026-12-09 10:02"),
    item("varroa-strong.jpg", [0.03, 0.05, 0.87, 0.05], "2026-12-09 10:03"),
    item("dwv-possible.jpg", [0.1, 0.61, 0.2, 0.09], "2026-12-09 10:04"),
    item("varroa-uncertain.jpg", [0.3, 0.2, 0.41, 0.09], "2026-12-09 10:05"),
    {
      file: "flower.jpg", analysedAt: "2026-12-09 10:06", thumbnail: null,
      stage1: "Not Honey Bee or Not Beehive", stage1Confidence: 0.93, valid: false,
      stage2: null, stage2Confidence: null,
      stage1Probabilities: probs(
        ["0 Honey Bee or Beehive", "1 Not Honey Bee or Not Beehive"], [0.07, 0.93]),
      stage2Probabilities: null,
    },
    item("hive.mp4 @ 0s", [0.9, 0.03, 0.04, 0.03], "2026-12-09 10:07",
      { videoGroupId: "vid1", videoGroupName: "hive.mp4", videoTimestampSec: 0 }),
    item("hive.mp4 @ 5s", [0.1, 0.1, 0.7, 0.1], "2026-12-09 10:08",
      { videoGroupId: "vid1", videoGroupName: "hive.mp4", videoTimestampSec: 5 }),
  ],
};

async function seed(page: Page, path = "/detector/") {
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
  }, RUN);
  await page.reload();
}
async function viewRun(page: Page) {
  await page.locator("#detector-tabs-tab-history").click();
  await page.locator("[data-view-run]").first().click();
  await expect(page.locator(".result-card")).toHaveCount(8);
}

test("decision tags, verdicts, ring, summary, filters, sort, toggle", async ({ page }) => {
  await seed(page);
  // History: plural run count + decision counts, no banned wording.
  await page.locator("#detector-tabs-tab-history").click();
  await expect(page.locator("#history-runs-count")).toContainText("1 run");
  const historyText = await page.locator("#detector-tabs-panel-history").innerText();
  expect(historyText).toContain("8 images");
  expect(historyText).toContain("Possible disease: 3");
  expect(historyText).not.toMatch(/diseased|inspector|extra caution/i);
  await viewRun(page);

  const cards = page.locator(".result-card");
  const byFile = (name: string) => cards.filter({ hasText: name }).first();
  await expect(byFile("healthy-strong.jpg").locator(".decision-tag")).toHaveText("Healthy");
  await expect(byFile("healthy-strong.jpg").locator(".result-verdict"))
    .toHaveText("The model found no sign of the three diseases in this photo.");
  await expect(byFile("healthy-possible.jpg").locator(".decision-tag")).toHaveText("Possibly healthy");
  await expect(byFile("varroa-strong.jpg").locator(".decision-tag"))
    .toHaveText("Signs of Varroa Mite Infestation");
  await expect(byFile("varroa-strong.jpg").locator(".result-verdict"))
    .toHaveText("Strong signal for Varroa Mite Infestation.");
  await expect(byFile("dwv-possible.jpg").locator(".decision-tag")).toHaveText("Possible disease");
  await expect(byFile("dwv-possible.jpg").locator(".result-verdict"))
    .toHaveText("Possible sign of Deformed Wing Virus (DWV).");
  await expect(byFile("varroa-uncertain.jpg").locator(".decision-tag")).toHaveText("Uncertain");
  await expect(byFile("varroa-uncertain.jpg").locator(".result-verdict"))
    .toHaveText("The model is not sure. Closest: Varroa Mite Infestation (41.0%).");
  await expect(byFile("flower.jpg").locator(".decision-tag")).toHaveText("Not a honeybee");
  await expect(byFile("flower.jpg").locator(".result-verdict"))
    .toHaveText("Stage 1 did not recognise a honeybee or beehive, so Stage 2 was skipped.");
  await expect(byFile("flower.jpg").locator(".flow-skipped")).toBeVisible();

  // Ring % equals the top score; low-confidence tag + exact tooltip.
  const ring = byFile("varroa-strong.jpg").locator(".score-ring");
  await expect(ring).toHaveAttribute("data-ring-percent", "87.0");
  await expect(ring.locator(".ring-percent")).toHaveText("87.0%");
  await expect(ring.locator(".ring-score-word")).toHaveText("score");
  const low = byFile("dwv-possible.jpg").locator(".low-confidence-tag");
  await expect(low).toBeVisible();
  await expect(low).toHaveAttribute("title", "The model's top score is below 70%");
  await expect(byFile("healthy-strong.jpg").locator(".low-confidence-tag")).toHaveCount(0);
  await expect(byFile("healthy-strong.jpg")).toContainText("Model prediction, not a diagnosis");

  // Summary strip + plural counts.
  await expect(page.locator('[data-summary-bucket="analysed"]')).toContainText("8");
  await expect(page.locator('[data-summary-bucket="analysed"]')).not.toContainText("images");
  await expect(page.locator('[data-summary-bucket="healthy"]')).toContainText("3");
  await expect(page.locator('[data-summary-bucket="possible-disease"]')).toContainText("3");
  await expect(page.locator('[data-summary-bucket="uncertain"]')).toContainText("1");
  await expect(page.locator('[data-summary-bucket="not-bee"]')).toContainText("1");

  // No banned wording on result surfaces.
  const resultsText = await page.locator("#detector-tabs-panel-results").innerText();
  expect(resultsText).not.toMatch(/\bdiseased\b|inspector|lab result|extra caution/i);

  // Filters with counts.
  await page.locator('[data-decision-filter="healthy"]').click();
  await expect(cards).toHaveCount(3);
  await page.locator('[data-decision-filter="uncertain"]').click();
  await expect(cards).toHaveCount(1);
  await page.locator('[data-decision-filter="not-bee"]').click();
  await expect(cards).toHaveCount(1);
  await page.locator('[data-decision-filter="all"]').click();
  await expect(cards).toHaveCount(8);

  // Sort: newest first by default, then highest, then class.
  await expect(cards.first()).toContainText("hive.mp4 @ 5s");
  await page.locator("#results-sort").selectOption("highest");
  await expect(cards.first()).toContainText("healthy-strong.jpg");
  await page.locator("#results-sort").selectOption("class");
  await expect(cards.first().locator(".decision-tag")).toContainText(/Healthy|Possibly healthy/);
  await page.locator("#results-sort").selectOption("newest");

  // Compact toggle persists across reload.
  await page.locator('[data-results-view="compact"]').click();
  await expect(page.locator("#results-grid")).toHaveAttribute("data-view", "compact");
  await page.reload();
  await viewRun(page);
  await expect(page.locator("#results-grid")).toHaveAttribute("data-view", "compact");
  await page.locator('[data-results-view="cards"]').click();
  await expect(page.locator("#results-grid")).toHaveAttribute("data-view", "cards");

  // Video group summary: hex strip, decision counts, Stage 2 line chart.
  const summary = page.locator(".video-summary").first();
  await expect(summary).toContainText("2 frames analysed");
  await expect(summary).toContainText("Stage 2: 2 images");
  await expect(summary).toContainText("Possible disease: 1");
  await expect(summary.locator(".hex-cell")).toHaveCount(2);
  await expect(summary.locator("[data-video-stage2-chart] canvas")).toBeVisible({ timeout: 15_000 });
});

test("⋯ menu keyboard: arrows, Home/End, Esc focus return", async ({ page }) => {
  await seed(page);
  await viewRun(page);
  const card = page.locator(".result-card").first();
  const btn = card.locator(".result-menu-btn");
  await btn.focus();
  await page.keyboard.press("ArrowDown");
  const menu = card.locator(".result-menu");
  await expect(menu).toBeVisible();
  await expect(menu.locator('[role="menuitem"]').first()).toBeFocused();
  await expect(menu).toContainText("Download this result (JSON)");
  await page.keyboard.press("End");
  await expect(menu.locator('[role="menuitem"]').last()).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Home");
  await expect(menu.locator('[role="menuitem"]').first()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(btn).toBeFocused();
});

test("tag contrast >= 4.5 in light and dark; privacy chip exactly one", async ({ page }) => {
  await seed(page);
  await viewRun(page);
  await expect(page.locator(".chip-privacy")).toHaveCount(1);
  await expect(page.locator(".chip-privacy")).toContainText("Runs on your device");
  for (const theme of ["light", "dark"]) {
    await page.evaluate((t) => {
      document.documentElement.dataset.theme = t;
    }, theme);
    const ratios = await page.evaluate(() => {
      const parse = (c: string) => c.match(/\d+(\.\d+)?/g)!.slice(0, 3).map(Number);
      const lum = (rgb: number[]) => {
        const [r, g, b] = rgb.map((v) => {
          const s = v / 255;
          return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      return [...document.querySelectorAll(".result-card .decision-tag")].map((tag) => {
        const style = getComputedStyle(tag);
        const [hi, lo] = [lum(parse(style.color)), lum(parse(style.backgroundColor))]
          .sort((a, b) => b - a);
        return (hi + 0.05) / (lo + 0.05);
      });
    });
    expect(ratios.length).toBeGreaterThan(0);
    for (const ratio of ratios) expect(ratio, theme).toBeGreaterThanOrEqual(4.5);
  }
});

test("Details under 600px: model label column dropped, inline second line", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seed(page);
  await viewRun(page);
  const card = page.locator(".result-card").filter({ hasText: "varroa-strong.jpg" }).first();
  await card.locator("details.result-details > summary").click();
  const table = card.locator(".details-table").nth(1);
  await expect(table.locator("td.details-model-label").first()).toBeHidden();
  await expect(table.locator(".details-model-label-inline").first()).toBeVisible();
  await expect(table.locator(".details-model-label-inline").first())
    .toContainText("2 Varroa Mite Infestation");
  const rowHeights = await table.evaluate((el) =>
    [...el.querySelectorAll("tbody tr")].map((tr) => tr.getBoundingClientRect().height));
  for (const height of rowHeights) expect(height).toBeLessThanOrEqual(64);
});

test("DE and UR decision wording", async ({ page }) => {
  await seed(page, "/de/detector/");
  await viewRun(page);
  await expect(page.locator(".decision-tag", { hasText: "Gesund" }).first()).toBeVisible();
  await expect(page.locator(".decision-tag", { hasText: "Anzeichen von" }).first()).toBeVisible();
  await expect(page.locator(".decision-tag", { hasText: "Unsicher" }).first()).toBeVisible();
  await expect(page.locator(".chip-privacy")).toHaveCount(1);
  await page.goto("/ur/detector/");
  await viewRun(page);
  await expect(page.locator(".decision-tag", { hasText: "صحت مند" }).first()).toBeVisible();
  await expect(page.locator(".decision-tag", { hasText: "ممکنہ بیماری" }).first()).toBeVisible();
  await expect(page.locator(".decision-tag", { hasText: "غیر یقینی" }).first()).toBeVisible();
  await expect(page.locator(".chip-privacy")).toHaveCount(1);
});

test("new queue item shows a state card in Results", async ({ page }) => {
  await page.goto("/detector/");
  await page.setInputFiles("#file-input", {
    name: "new-bee.jpg", mimeType: "image/jpeg",
    buffer: Buffer.from(
      "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/xAAUAQEAAAAAAAAAAAAAAAAAAAAA/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8AvwH/2Q==",
      "base64"),
  });
  await page.locator("#detector-tabs-tab-results").click();
  const state = page.locator(".result-state-card").first();
  await expect(state).toBeVisible();
  await expect(state.locator(".card-media-tag, .card-tag-first").first()).toContainText(/New|Ready/);
  await expect(state.locator(".result-title")).toHaveCount(0);
});
