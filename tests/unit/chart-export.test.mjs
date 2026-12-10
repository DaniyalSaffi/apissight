/** Chart exports (Stage 1 E): SVG/CSV/ZIP builders, filenames, themes,
 * short/long class names. PNG/PDF painting is covered in e2e. */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildChartCsv,
  buildChartScene,
  buildChartSvg,
  buildStoreZip,
  chartExportFileName,
  crc32,
  DARK_CHART_PALETTE,
  LIGHT_CHART_PALETTE,
  resolveChartExportTheme,
} from "../../apps/web/src/lib/detector/chartExport.ts";
import {
  longStage2Label,
  shortStage2Label,
} from "../../apps/web/src/lib/detector/strings.ts";

const FOOTER =
  "ApisSight · Model v1.0.0-converted · 2026-12-10 12:00 · Model prediction, not a diagnosis";

const chart = {
  name: "top-prediction",
  title: "Results by top prediction",
  subtitle: "5 images, counted by top prediction",
  kind: "bars",
  rows: [
    { label: "Healthy", longLabel: "Healthy Honey Bee or Healthy Beehive", value: 2, valueText: "2", colorKey: "healthy" },
    { label: "Deformed Wing Virus (DWV)", longLabel: "Deformed Wing Virus (DWV)", value: 1, valueText: "1", colorKey: "dwv" },
    { label: "Not a honeybee image", longLabel: "Not a honeybee image", value: 1, valueText: "1", colorKey: "notbee", hatched: true },
  ],
  valueAxisTitle: "Images",
  integerTicks: true,
  tableHeaders: ["Class", "Images"],
  tableRows: [
    ["Healthy Honey Bee or Healthy Beehive", "2"],
    ["Deformed Wing Virus (DWV)", "1"],
    ["Not a honeybee image", "1"],
  ],
};

const lightOptions = {
  lang: "en",
  theme: resolveChartExportTheme("light", DARK_CHART_PALETTE),
  footer: FOOTER,
};

test("short class names EN/DE/UR, long label separate, no index prefix", () => {
  assert.equal(shortStage2Label("0 Healthy Honey Bee or Healthy Beehive", "en"), "Healthy");
  assert.equal(shortStage2Label("1 Deformed Wing Virus (DWV)", "en"), "Deformed Wing Virus (DWV)");
  assert.equal(shortStage2Label("2 Varroa Mite Infestation", "en"), "Varroa Mite Infestation");
  assert.equal(shortStage2Label("3 Chalkbrood Disease", "en"), "Chalkbrood Disease");
  assert.equal(shortStage2Label("0 Healthy Honey Bee or Healthy Beehive", "de"), "Gesund");
  assert.equal(shortStage2Label("3 Chalkbrood Disease", "de"), "Kalkbrut");
  assert.equal(shortStage2Label("0 Healthy Honey Bee or Healthy Beehive", "ur"), "صحت مند");
  assert.equal(longStage2Label("0 Healthy Honey Bee or Healthy Beehive", "en"), "Healthy Honey Bee or Healthy Beehive");
  for (const lang of ["en", "de", "ur"]) {
    for (const raw of ["0 Healthy Honey Bee or Healthy Beehive", "2 Varroa Mite Infestation"]) {
      assert.doesNotMatch(shortStage2Label(raw, lang), /^\d+\s/);
      assert.doesNotMatch(longStage2Label(raw, lang), /^\d+\s/);
    }
  }
});

test("SVG export: title, subtitle, labels, values, footer, font stack", () => {
  const svg = buildChartSvg(chart, lightOptions);
  assert.match(svg, /^<svg /);
  assert.match(svg, /Results by top prediction/);
  assert.match(svg, /5 images, counted by top prediction/);
  assert.match(svg, />Healthy</);
  assert.match(svg, /Healthy Honey Bee or Healthy Beehive/); // long label title
  assert.match(svg, /Model prediction, not a diagnosis/);
  assert.match(svg, /v1\.0\.0-converted/);
  assert.match(svg, /Inter/);
  assert.match(svg, /data-chart-background="true"/);
  assert.doesNotMatch(svg, /foreignObject|https?:\/\/(?!www\.w3\.org)/);
  // Balanced tags (full parse is checked in e2e with DOMParser).
  for (const tag of ["svg", "defs", "pattern"]) {
    assert.equal(
      (svg.match(new RegExp(`<${tag}[\\s>]`, "g")) ?? []).length,
      (svg.match(new RegExp(`</${tag}>`, "g")) ?? []).length,
      tag,
    );
  }
});

test("SVG export: Urdu labels are RTL text, plot stays LTR", () => {
  const urChart = {
    ...chart,
    title: "اعلیٰ پیش گوئی کے مطابق نتائج",
    subtitle: "5 تصاویر، اعلیٰ پیش گوئی کے مطابق گنی گئیں",
    rows: chart.rows.map((row, i) => ({
      ...row,
      label: ["صحت مند", "پروں کی خرابی کا وائرس (DWV)", "شہد کی مکھی کی تصویر نہیں"][i],
    })),
  };
  const svg = buildChartSvg(urChart, { ...lightOptions, lang: "ur" });
  assert.match(svg, /direction="rtl"/);
  assert.match(svg, /صحت مند/);
  assert.match(svg, /Noto Naskh Arabic/);
  const scene = buildChartScene(urChart, { ...lightOptions, lang: "ur" });
  const bars = scene.nodes.filter((n) => n.kind === "rect" && n.h === 20);
  assert.ok(bars.length >= 3);
  // Track starts left of the label column in RTL layout.
  assert.ok(bars[0].x < scene.width / 2);
});

test("background setting: light default, current, transparent", () => {
  const light = resolveChartExportTheme("light", DARK_CHART_PALETTE);
  assert.equal(light.background, LIGHT_CHART_PALETTE.surface);
  assert.equal(light.palette.text, LIGHT_CHART_PALETTE.text);
  const current = resolveChartExportTheme("current", DARK_CHART_PALETTE);
  assert.equal(current.background, DARK_CHART_PALETTE.surface);
  assert.equal(current.palette.single, "#FFB93B");
  const transparent = resolveChartExportTheme("transparent", DARK_CHART_PALETTE);
  assert.equal(transparent.background, null);
  const svg = buildChartSvg(chart, {
    lang: "en",
    theme: transparent,
    footer: FOOTER,
  });
  assert.doesNotMatch(svg, /data-chart-background/);
  // Possible-disease amber tokens.
  assert.equal(LIGHT_CHART_PALETTE.single, "#B26A00");
  assert.equal(DARK_CHART_PALETTE.single, "#FFB93B");
});

test("CSV export: comment header plus exactly the table rows", () => {
  const csv = buildChartCsv(chart, { footer: FOOTER });
  const lines = csv.split("\n");
  assert.equal(lines[0], "# Results by top prediction");
  assert.equal(lines[1], "# 5 images, counted by top prediction");
  assert.equal(lines[2], `# ${FOOTER}`);
  assert.deepEqual(lines.slice(3), [
    "Class,Images",
    "Healthy Honey Bee or Healthy Beehive,2",
    "Deformed Wing Virus (DWV),1",
    "Not a honeybee image,1",
  ]);
});

test("store-only ZIP: magic, entries, CRC32", () => {
  assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
  const zip = buildStoreZip(
    [
      { name: "a.png", data: new Uint8Array([137, 80, 78, 71]) },
      { name: "b.svg", data: new TextEncoder().encode("<svg/>") },
      { name: "c.csv", data: new TextEncoder().encode("Class,Images") },
    ],
    new Date(2026, 11, 10, 12, 30),
  );
  assert.deepEqual([...zip.slice(0, 4)], [0x50, 0x4b, 0x03, 0x04]); // PK..
  const text = new TextDecoder().decode(zip);
  for (const name of ["a.png", "b.svg", "c.csv"]) assert.ok(text.includes(name), name);
  // End of central directory record.
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  assert.equal(view.getUint32(zip.length - 22, true), 0x06054b50);
  assert.equal(view.getUint16(zip.length - 22 + 10, true), 3);
});

test("export filenames follow apissight-chart-<name>-<YYYYMMDD-HHmm>", () => {
  const date = new Date(2026, 11, 10, 9, 5);
  assert.equal(
    chartExportFileName("top-prediction", "png", date),
    "apissight-chart-top-prediction-20261210-0905.png",
  );
  assert.equal(
    chartExportFileName("all-charts", "zip", date),
    "apissight-chart-all-charts-20261210-0905.zip",
  );
  assert.equal(
    chartExportFileName("report", "pdf", date),
    "apissight-chart-report-20261210-0905.pdf",
  );
});

test("columns and line scenes lay out without negative sizes", () => {
  const columns = {
    ...chart, name: "top-scores", kind: "columns",
    rows: chart.rows.map((r) => ({ ...r, label: "0–10" })),
  };
  const line = {
    ...chart, name: "video-stage2-scores", kind: "line", rows: [],
    series: [{
      label: "Healthy", longLabel: "Healthy Honey Bee or Healthy Beehive",
      colorKey: "healthy",
      points: [{ x: 0, y: 80 }, { x: 5, y: null }, { x: 10, y: 60 }],
    }],
    categoryAxisTitle: "Time in video (s)",
  };
  for (const data of [columns, line]) {
    const scene = buildChartScene(data, lightOptions);
    assert.equal(scene.width, 960);
    assert.ok(scene.height > 300);
    for (const node of scene.nodes) {
      if (node.kind === "rect") assert.ok(node.w >= 0 && node.h >= 0);
      if (node.kind === "text") assert.ok(node.x >= 0 && node.x <= scene.width, node.text);
    }
    assert.match(buildChartSvg(data, lightOptions), /Model prediction/);
  }
});

test("average score export: axis labels 0/50/100 only, no axis title", () => {
  const scene = buildChartScene(
    {
      name: "average-model-score",
      title: "Average model score",
      subtitle: "Mean top score; not accuracy",
      kind: "bars",
      rows: [
        { label: "Stage 1", value: 80, valueText: "80.0%", colorKey: "single" },
        { label: "Stage 2", value: 60, valueText: "60.0%", colorKey: "single" },
      ],
      valueAxisTitle: "Model score (%)",
      valueMax: 100,
      percentTicks: true,
      tableHeaders: ["Class", "Model score (%)"],
      tableRows: [["Stage 1", "80.0%"], ["Stage 2", "60.0%"]],
    },
    lightOptions,
  );
  const texts = scene.nodes.filter((n) => n.kind === "text").map((n) => n.text);
  assert.deepEqual(texts.filter((t) => /^\d+%$/.test(t)), ["0%", "50%", "100%"]);
  assert.ok(!texts.includes("Model score (%)"));
});

test("histogram export: x labels 0,20,...,100 and zero value labels hidden", () => {
  const counts = [0, 0, 1, 0, 0, 2, 0, 0, 0, 0];
  const scene = buildChartScene(
    {
      name: "top-scores",
      title: "Top scores",
      subtitle: "3 images by their top model score",
      kind: "columns",
      rows: counts.map((count, i) => ({
        label: `${i * 10}-${i * 10 + 10}`,
        value: count,
        valueText: String(count),
        colorKey: "single",
      })),
      valueAxisTitle: "Number of images",
      categoryAxisTitle: "Top score (%)",
      integerTicks: true,
      tableHeaders: ["Top score (%)", "Images"],
      tableRows: counts.map((count, i) => [`${i * 10}-${i * 10 + 10}`, String(count)]),
    },
    lightOptions,
  );
  const texts = scene.nodes.filter((n) => n.kind === "text").map((n) => n.text);
  // Boundary labels present, bin-range labels and axis titles absent.
  for (const tick of ["0", "20", "40", "60", "80", "100"]) {
    assert.ok(texts.includes(tick), `missing x label ${tick}`);
  }
  assert.ok(!texts.some((t) => /^\d+-\d+$/.test(t)));
  assert.ok(!texts.includes("Top score (%)"));
  assert.ok(!texts.includes("Number of images"));
  // Only the two non-zero value labels ("1", "2") above columns; the
  // two "0" texts are the y-axis tick and x-axis boundary, not values.
  assert.equal(texts.filter((t) => t === "0").length, 2);
  // "1"/"2": one y-axis tick + one value label each.
  assert.equal(texts.filter((t) => t === "1").length, 2);
  assert.equal(texts.filter((t) => t === "2").length, 2);
});
