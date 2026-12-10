/** Stage 1 charts redesign: DOM/SVG bar rows with real long labels in
 * EN/DE/UR at 360/390/768/1280, chart exports (PNG/SVG/CSV/ZIP/PDF),
 * background setting, empty state, dark contrast and axe on the
 * detector with charts visible.
 *
 * Data comes from a seeded saved run in IndexedDB (the same store the
 * History tab reads), so no model run is needed. All results are fake
 * test data, never presented as real predictions outside this spec. */
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";

const LABELS = [
  "Healthy Honey Bee or Healthy Beehive",
  "Deformed Wing Virus (DWV)",
  "Varroa Mite Infestation",
  "Chalkbrood Disease",
];

function probs(values: number[]) {
  return LABELS.map((label, i) => ({
    rawLabel: `${i} ${label}`,
    label,
    probability: values[i],
  }));
}

function item(overrides: Record<string, unknown> = {}) {
  return {
    file: "seed.jpg",
    analysedAt: "2026-12-01T10:00:00.000Z",
    thumbnail: null,
    stage1: "Honey Bee or Beehive",
    stage1Confidence: 0.95,
    valid: true,
    stage2: LABELS[0],
    stage2Confidence: 0.8,
    stage1Probabilities: [
      { rawLabel: "0 Honey Bee or Beehive", label: "Honey Bee or Beehive", probability: 0.95 },
      { rawLabel: "1 Not Honey Bee or Not Beehive", label: "Not Honey Bee or Not Beehive", probability: 0.05 },
    ],
    stage2Probabilities: probs([0.8, 0.1, 0.05, 0.05]),
    ...overrides,
  };
}

const SEED_ITEMS = [
  item(),
  item({ stage2: LABELS[1], stage2Confidence: 0.62, stage2Probabilities: probs([0.1, 0.62, 0.2, 0.08]), analysedAt: "2026-12-02T10:00:00.000Z" }),
  item({ stage2: LABELS[2], stage2Confidence: 0.61, stage2Probabilities: probs([0.03, 0.36, 0.61, 0.0]), analysedAt: "2026-12-04T10:00:00.000Z" }),
  item({ stage2: LABELS[3], stage2Confidence: 0.55, stage2Probabilities: probs([0.1, 0.1, 0.25, 0.55]), analysedAt: "2026-12-06T10:00:00.000Z" }),
  item({
    valid: false, stage2: null, stage2Confidence: null, stage2Probabilities: null,
    stage1: "Not Honey Bee or Not Beehive", stage1Confidence: 0.9,
    analysedAt: "2026-12-08T10:00:00.000Z",
  }),
  // Video snapshots for the Stage 2 line chart (one invalid = a gap).
  item({ videoGroupId: "seed-video", videoGroupName: "seed.mp4", videoTimestampSec: 0, analysedAt: "2026-12-08T11:00:00.000Z" }),
  item({
    videoGroupId: "seed-video", videoGroupName: "seed.mp4", videoTimestampSec: 5,
    valid: false, stage2: null, stage2Confidence: null, stage2Probabilities: null,
    analysedAt: "2026-12-08T11:01:00.000Z",
  }),
  item({
    videoGroupId: "seed-video", videoGroupName: "seed.mp4", videoTimestampSec: 10,
    stage2: LABELS[2], stage2Confidence: 0.7,
    stage2Probabilities: probs([0.1, 0.1, 0.7, 0.1]),
    analysedAt: "2026-12-08T11:02:00.000Z",
  }),
];

async function seedRun(page: Page, route: string): Promise<void> {
  await page.goto(route);
  await page.evaluate(async (items) => {
    const run = {
      id: "charts-redesign-seed",
      createdAt: "2026-12-08T12:00:00.000Z",
      modelVersion: "v1.0.0-converted",
      items,
    };
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open("apissight-detector", 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore("runs", { keyPath: "id" });
      };
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const tx = db.transaction("runs", "readwrite");
        tx.objectStore("runs").put(run);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      };
    });
  }, SEED_ITEMS);
  await page.reload();
  await page.locator("#detector-tabs-tab-history").click();
  await page.locator("[data-view-run='charts-redesign-seed']").click();
  await page.locator("#detector-tabs-tab-charts").click();
  await expect(page.locator("#chart-outcomes .chart-bar-row").first()).toBeVisible();
}

async function labelProblems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const problems: string[] = [];
    const rows = [...document.querySelectorAll<HTMLElement>(".chart-bar-row")];
    for (const row of rows) {
      const label = row.querySelector<HTMLElement>(".chart-bar-label")!;
      const track = row.querySelector<HTMLElement>(".chart-bar-track")!;
      const value = row.querySelector<HTMLElement>(".chart-bar-value")!;
      if (label.scrollWidth > label.clientWidth + 1) {
        problems.push(`clipped label "${label.textContent}" ${label.scrollWidth}>${label.clientWidth}`);
      }
      const lr = label.getBoundingClientRect();
      const tr = track.getBoundingClientRect();
      const vr = value.getBoundingClientRect();
      const overlaps = (a: DOMRect, b: DOMRect) =>
        a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
      if (overlaps(lr, tr)) problems.push(`label overlaps bar "${label.textContent}"`);
      if (overlaps(tr, vr)) problems.push(`bar overlaps value "${label.textContent}"`);
      if (overlaps(lr, vr)) problems.push(`label overlaps value "${label.textContent}"`);
      const font = getComputedStyle(label).fontFamily;
      if (!/Inter|Noto/.test(font)) problems.push(`label font not site font: ${font}`);
      if (/^\d+\s/.test(label.textContent ?? "")) {
        problems.push(`index prefix on label "${label.textContent}"`);
      }
    }
    return problems;
  });
}

const LANGS = [
  { route: "/detector/", healthy: "Healthy", notBee: "Not a honeybee image" },
  { route: "/de/detector/", healthy: "Gesund", notBee: "Kein Honigbienen-Bild" },
  { route: "/ur/detector/", healthy: "صحت مند", notBee: "شہد کی مکھی کی تصویر نہیں" },
];
const WIDTHS = [360, 390, 768, 1280];

for (const lang of LANGS) {
  test(`chart bar labels unclipped ${lang.route} at 360/390/768/1280`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: 1280, height: 1000 });
    await seedRun(page, lang.route);
    // Short names on bars, long label in tooltip/table only.
    const outcomes = page.locator("#chart-outcomes");
    await expect(outcomes.locator(".chart-bar-label", { hasText: lang.healthy }).first()).toBeVisible();
    await expect(outcomes.locator(".chart-bar-label", { hasText: lang.notBee })).toBeVisible();
    const firstRow = outcomes.locator(".chart-bar-row").first();
    await expect(firstRow).toHaveAttribute("title", /Healthy Honey Bee or Healthy Beehive|Gesund|صحت مند/);
    // Equal-width cards: same width for every card in a row at 1280.
    const widths = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>(".charts-grid .chart-card")]
        .slice(0, 3)
        .map((card) => Math.round(card.getBoundingClientRect().width)),
    );
    expect(new Set(widths).size).toBe(1);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 1000 });
      await page.waitForTimeout(250);
      expect(await labelProblems(page), `${lang.route} @${width}`).toEqual([]);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `${lang.route} @${width} overflow`).toBeLessThanOrEqual(0);
    }
    // View as table carries the long labels.
    await outcomes.locator(".chart-table-toggle").click();
    await expect(outcomes.locator(".chart-table")).toContainText(
      lang.route === "/en" ? "Healthy Honey Bee" : /Healthy|Gesund|صحت مند/,
    );
    // Hover emphasis dims the other rows, and leaving restores them.
    // Opacity transitions over --d-fast, so poll for the settled value
    // instead of sampling one frame (headless CI may not have painted
    // the transition yet when hover() resolves).
    await page.setViewportSize({ width: 1280, height: 1000 });
    await firstRow.scrollIntoViewIfNeeded();
    await firstRow.hover();
    const otherOpacities = () =>
      outcomes.evaluate((root) =>
        [...root.querySelectorAll<HTMLElement>(".chart-bar-row")]
          .slice(1)
          .map((row) => Number(getComputedStyle(row).opacity)),
      );
    await expect
      .poll(async () => (await otherOpacities()).every((o) => o < 0.6), { timeout: 10_000 })
      .toBe(true);
    await page.mouse.move(0, 0);
    await expect
      .poll(async () => (await otherOpacities()).every((o) => o === 1), { timeout: 10_000 })
      .toBe(true);
  });
}

test("empty state and disabled export-all with tooltip", async ({ page }) => {
  await page.goto("/detector/");
  await page.locator("#detector-tabs-tab-charts").click();
  await expect(page.locator("#charts-empty")).toHaveText("Analyse an image to see charts");
  await expect(page.locator("#charts-grid")).toBeHidden();
  for (const id of ["#btn-charts-export-zip", "#btn-charts-export-pdf"]) {
    await expect(page.locator(id)).toBeDisabled();
    await expect(page.locator(id)).toHaveAttribute(
      "title",
      "Analyse an image first to export charts",
    );
  }
});

test("chart exports PNG/SVG/CSV, ZIP, PDF and background setting", async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1280, height: 1000 });
  await seedRun(page, "/detector/");
  const outcomes = page.locator("#chart-outcomes");
  const exportButton = outcomes.locator(".chart-export-btn");
  await expect(exportButton).toBeEnabled();

  async function downloadVia(action: () => Promise<void>) {
    const [download] = await Promise.all([page.waitForEvent("download"), action()]);
    const path = await download.path();
    expect(path).toBeTruthy();
    return { name: download.suggestedFilename(), bytes: readFileSync(path!) };
  }

  // PNG at 2x: 960-wide scene -> 1920px PNG with PNG magic.
  const png = await downloadVia(async () => {
    await exportButton.click();
    await outcomes.locator("[data-chart-export-format='png']").click();
  });
  expect(png.name).toMatch(/^apissight-chart-top-prediction-\d{8}-\d{4}\.png$/);
  expect([...png.bytes.slice(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);
  expect(png.bytes.readUInt32BE(16)).toBe(1920);
  expect(png.bytes.length).toBeGreaterThan(1000);
  await expect(page.locator(".toast").last()).toContainText("Chart exported:");

  // SVG parses and carries title/subtitle/footer.
  const svg = await downloadVia(async () => {
    await exportButton.click();
    await outcomes.locator("[data-chart-export-format='svg']").click();
  });
  expect(svg.name).toMatch(/\.svg$/);
  const svgText = svg.bytes.toString("utf8");
  const svgOk = await page.evaluate((text) => {
    const doc = new DOMParser().parseFromString(text, "image/svg+xml");
    return !doc.querySelector("parsererror") && doc.documentElement.tagName === "svg";
  }, svgText);
  expect(svgOk).toBe(true);
  expect(svgText).toContain("Results by top prediction");
  expect(svgText).toContain("images, counted by top prediction");
  expect(svgText).toContain("Model prediction, not a diagnosis");
  expect(svgText).toContain('data-chart-background="true"'); // light default

  // CSV data rows equal the View-as-table rows.
  await outcomes.locator(".chart-table-toggle").click();
  const tableRows = await outcomes.evaluate((root) =>
    [...root.querySelectorAll(".chart-table tbody tr")].map((tr) =>
      [...tr.querySelectorAll("td")].map((td) => td.textContent),
    ),
  );
  const csv = await downloadVia(async () => {
    await exportButton.click();
    await outcomes.locator("[data-chart-export-format='csv']").click();
  });
  const csvLines = csv.bytes.toString("utf8").split("\n").filter((l) => !l.startsWith("#"));
  expect(csvLines[0]).toBe("Class,Images");
  expect(csvLines.slice(1).map((line) => line.split(","))).toEqual(tableRows);

  // ZIP of all charts: PK magic, one PNG+SVG+CSV per chart card.
  const zip = await downloadVia(async () => {
    await page.locator("#btn-charts-export-zip").click();
  });
  expect(zip.name).toMatch(/^apissight-chart-all-charts-\d{8}-\d{4}\.zip$/);
  expect([...zip.bytes.slice(0, 2)]).toEqual([0x50, 0x4b]);
  const zipText = zip.bytes.toString("latin1");
  for (const name of ["top-prediction", "above-threshold", "average-model-score", "top-scores", "analyses-over-time", "video-stage2-scores"]) {
    for (const ext of ["png", "svg", "csv"]) {
      expect(zipText, `${name}.${ext}`).toContain(`apissight-chart-${name}-`);
      expect(zipText).toContain(`.${ext}`);
    }
  }

  // PDF report: %PDF magic, non-trivial size.
  const pdf = await downloadVia(async () => {
    await page.locator("#btn-charts-export-pdf").click();
  });
  expect(pdf.name).toMatch(/^apissight-chart-report-\d{8}-\d{4}\.pdf$/);
  expect(pdf.bytes.slice(0, 4).toString()).toBe("%PDF");
  expect(pdf.bytes.length).toBeGreaterThan(5000);

  // Background setting persists and transparent SVG has no background.
  await page.locator("#detector-tabs-tab-settings").click();
  await page.locator("#setting-chart-export-background").selectOption("transparent");
  const stored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("apissight-detector-settings") ?? "{}"),
  );
  expect(stored.chartExportBackground).toBe("transparent");
  await page.locator("#detector-tabs-tab-charts").click();
  const transparentSvg = await downloadVia(async () => {
    await exportButton.click();
    await outcomes.locator("[data-chart-export-format='svg']").click();
  });
  expect(transparentSvg.bytes.toString("utf8")).not.toContain("data-chart-background");
  await page.reload();
  await page.locator("#detector-tabs-tab-settings").click();
  await expect(page.locator("#setting-chart-export-background")).toHaveValue("transparent");
});

test("dark theme chart title/label contrast and axe with charts visible", async ({ page }) => {
  test.setTimeout(180_000);
  await page.addInitScript(() => localStorage.setItem("apissight-theme", "dark"));
  await page.setViewportSize({ width: 1280, height: 1000 });
  await seedRun(page, "/detector/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  const contrast = await page.evaluate(() => {
    const luminance = (rgb: string) => {
      const [r, g, b] = rgb.match(/\d+(\.\d+)?/g)!.slice(0, 3).map(Number)
        .map((v) => {
          const c = v / 255;
          return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (fg: string, bg: string) => {
      const [hi, lo] = [luminance(fg), luminance(bg)].sort((a, b) => b - a);
      return (hi + 0.05) / (lo + 0.05);
    };
    const card = document.querySelector<HTMLElement>("#detector-tabs-panel-charts .chart-card")!;
    const bg = getComputedStyle(card).backgroundColor;
    const title = getComputedStyle(card.querySelector(".chart-card-title")!).color;
    const label = getComputedStyle(card.querySelector(".chart-bar-label")!).color;
    const subtitle = getComputedStyle(card.querySelector(".chart-subtitle")!).color;
    const tile = card.querySelector<HTMLElement>("[data-tile-color='single']");
    return {
      title: ratio(title, bg),
      label: ratio(label, bg),
      subtitle: ratio(subtitle, bg),
      possibleDiseaseTileBorder: tile ? getComputedStyle(tile).borderTopColor : "",
    };
  });
  expect(contrast.title).toBeGreaterThanOrEqual(4.5);
  expect(contrast.label).toBeGreaterThanOrEqual(4.5);
  expect(contrast.subtitle).toBeGreaterThanOrEqual(4.5);
  // Neutral amber in dark theme, not a disease class colour.
  expect(contrast.possibleDiseaseTileBorder).toBe("rgb(255, 185, 59)");

  const results = await new AxeBuilder({ page })
    .include("#detector-tabs-panel-charts")
    .analyze();
  expect(results.violations).toEqual([]);
});

test("Urdu chart export: RTL SVG, PDF falls back to English", async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1280, height: 1000 });
  await seedRun(page, "/ur/detector/");
  const outcomes = page.locator("#chart-outcomes");
  const [svgDownload] = await Promise.all([
    page.waitForEvent("download"),
    (async () => {
      await outcomes.locator(".chart-export-btn").click();
      await outcomes.locator("[data-chart-export-format='svg']").click();
    })(),
  ]);
  const svgText = readFileSync((await svgDownload.path())!, "utf8");
  expect(svgText).toContain('direction="rtl"');
  expect(svgText).toContain("صحت مند");
  expect(svgText).toContain("Noto Naskh Arabic");
  const [pdfDownload] = await Promise.all([
    page.waitForEvent("download"),
    page.locator("#btn-charts-export-pdf").click(),
  ]);
  const pdfBytes = readFileSync((await pdfDownload.path())!);
  expect(pdfBytes.slice(0, 4).toString()).toBe("%PDF");
  // English fallback text, like the results PDF.
  expect(pdfBytes.toString("latin1")).toContain("Results by top prediction");
});
