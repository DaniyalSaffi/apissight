/**
 * Charts for detector results (Stage 1 redesign).
 *
 * Horizontal bar charts (top prediction, above threshold, average model
 * score, one image's class scores) are DOM/SVG bar rows — label | bar |
 * value — never canvas text, so labels wrap in the site font and cannot
 * clip. Short localised class names sit on the bars; the long label is
 * in the tooltip and the table only, never with an index prefix. The
 * plot stays LTR in Urdu while labels follow the page direction.
 * Histogram, analyses-over-time columns and the video Stage 2 lines stay
 * on Chart.js canvas with the site font and unclipped labels.
 *
 * Every card carries an Export dropdown (PNG 2x / SVG / CSV) and the
 * Charts tab can export all charts as a ZIP or a PDF report; see
 * chartExport.ts. Counts in subtitles go through plurals.ts
 * (Intl.PluralRules). The possible-disease tile is neutral amber
 * (--chart-fill: #B26A00 light / #FFB93B dark); class colours are used
 * only for specific classes.
 *
 * Charts describe only the analysed images; scores are average model
 * scores, never accuracy. Models, preprocessing, the Stage 1 gate and
 * the threshold are untouched.
 */
import type { HistoryItem, StageProbabilities } from "@apissight/core";
import {
  getDetectorStrings,
  longStage2Label,
  normalizeDetectorLang,
  shortStage2Label,
  type DetectorLang,
} from "./strings.ts";
import { formatPlural } from "./plurals.ts";
import { cancelExit, holdOpenExit } from "../motion.ts";
import {
  aboveThresholdCounts,
  analysesOverTime,
  averageModelScores,
  classScores,
  outcomeTiles,
  topPredictionCounts,
  topScoreHistogram,
  videoStage2Series,
  type ChartClassKey,
  type ChartItem,
  type ClassCount,
} from "./chartData.ts";
import {
  buildChartCsv,
  buildChartPngBlob,
  buildChartsPdfBytes,
  buildChartSvg,
  buildStoreZip,
  chartExportFileName,
  DARK_CHART_PALETTE,
  LIGHT_CHART_PALETTE,
  normalizeChartExportBackground,
  resolveChartExportTheme,
  type ChartExportBackground,
  type ChartExportData,
  type ChartExportFormat,
  type ChartExportRow,
  type ChartPalette,
} from "./chartExport.ts";

export {
  aboveThresholdCounts,
  analysesOverTime,
  averageModelScores,
  classScores,
  outcomeTiles,
  topPredictionCounts,
  topScoreHistogram,
  videoStage2Series,
  videoStripData,
  type ChartClassKey,
  type ChartItem,
} from "./chartData.ts";
export type { ChartExportBackground, ChartExportData } from "./chartExport.ts";

/** All chart copy. Subtitle templates use {images}, {analyses},
 * {snapshots}, {totalImages} (pluralised counts) and {threshold}. */
export interface ChartLabels {
  topPredictionTitle: string;
  topPredictionSubtitle: string;
  aboveThresholdTitle: string;
  aboveThresholdSubtitle: string;
  averageModelScoreTitle: string;
  averageModelScoreSubtitle: string;
  histogramTitle: string;
  histogramSubtitle: string;
  historyTitle: string;
  historySubtitle: string;
  historyTableSubtitle: string;
  classScoresTitle: string;
  classScoresSubtitle: string;
  videoScoresTitle: string;
  videoScoresSubtitle: string;
  healthyTile: string;
  possibleDiseaseTile: string;
  uncertainTile: string;
  notHoneybeeTile: string;
  notHoneybeeImage: string;
  imagesAxis: string;
  topScoreAxis: string;
  numberOfImagesAxis: string;
  scoreAxis: string;
  dayAxis: string;
  analysesAxis: string;
  timeAxis: string;
  viewAsTable: string;
  hideTable: string;
  classColumn: string;
  countColumn: string;
  scoreColumn: string;
  binColumn: string;
  dateColumn: string;
  noData: string;
  exportChart: string;
  exportNoData: string;
}

export const DEFAULT_CHART_LABELS: ChartLabels = {
  topPredictionTitle: "Results by top prediction",
  topPredictionSubtitle: "{images}, counted by top prediction",
  aboveThresholdTitle: "Classes above the threshold",
  aboveThresholdSubtitle:
    "{images}; classes scoring at least {threshold}%; an image can count more than once",
  averageModelScoreTitle: "Average model score",
  averageModelScoreSubtitle:
    "Mean top score across {images} (Stage 2: {totalImages}); not accuracy",
  histogramTitle: "Top scores",
  histogramSubtitle: "{images} by their top model score",
  historyTitle: "Analyses over time",
  historySubtitle: "{analyses} by day",
  historyTableSubtitle: "{analyses}; fewer than 7 days, shown as a table",
  classScoresTitle: "Class scores for this image",
  classScoresSubtitle: "Model score per class, 0 to 100%",
  videoScoresTitle: "Stage 2 scores over time",
  videoScoresSubtitle: "{snapshots}; gaps where Stage 2 did not run",
  healthyTile: "Healthy",
  possibleDiseaseTile: "Possible disease",
  uncertainTile: "Uncertain",
  notHoneybeeTile: "Not a honeybee",
  notHoneybeeImage: "Not a honeybee image",
  imagesAxis: "Images",
  topScoreAxis: "Top score (%)",
  numberOfImagesAxis: "Number of images",
  scoreAxis: "Model score (%)",
  dayAxis: "Day",
  analysesAxis: "Analyses",
  timeAxis: "Time in video (s)",
  viewAsTable: "View as table",
  hideTable: "Hide table",
  classColumn: "Class",
  countColumn: "Images",
  scoreColumn: "Model score (%)",
  binColumn: "Top score (%)",
  dateColumn: "Day",
  noData: "No data yet.",
  exportChart: "Export chart",
  exportNoData: "Analyse an image first to export charts",
};

export interface ChartOptions {
  threshold?: number;
  /** Kept for ui.ts compatibility; both counts are always shown. */
  countMode?: "top" | "above-threshold";
  labels?: Partial<ChartLabels>;
  historyItems?: HistoryItem[];
  /** Export background setting (Settings tab); default "light". */
  exportBackground?: ChartExportBackground;
  /** Model version printed in export footers. */
  modelVersion?: string;
  /** Toast sink for export feedback (ui.ts passes its toast). */
  onToast?: (message: string) => void;
}

export interface StandaloneChartOptions {
  lang?: DetectorLang | string;
  labels?: Partial<ChartLabels>;
  healthyKeyword?: string;
  title?: string;
  exportBackground?: ChartExportBackground;
  modelVersion?: string;
  onToast?: (message: string) => void;
}

type ChartCtor = typeof import("chart.js").Chart;
type ChartInstance = InstanceType<ChartCtor>;

/* ------------------------------------------------------------------ */
/* Colours and fonts.                                                  */
/* ------------------------------------------------------------------ */

const COLOR_VARS: Record<ChartClassKey | "single", string> = {
  healthy: "--chart-healthy",
  dwv: "--chart-dwv",
  varroa: "--chart-varroa",
  chalkbrood: "--chart-chalkbrood",
  notbee: "--chart-not-bee",
  unknown: "--chart-not-bee",
  single: "--chart-fill",
};

function isUsableColor(value: string): boolean {
  // A custom property whose value is another var() can come back
  // unresolved from getComputedStyle; that is not a paintable colour
  // (it silently rendered black chart text on dark). Reject it and
  // fall back to the palette hex.
  return /^(#[0-9a-f]{3,8}|rgba?\(|hsla?\()/i.test(value.trim());
}

function palette(): ChartPalette {
  const dark = document.documentElement.dataset.theme === "dark";
  const fallback = dark ? DARK_CHART_PALETTE : LIGHT_CHART_PALETTE;
  const styles = getComputedStyle(document.documentElement);
  const read = (names: string[], fb: string): string => {
    for (const name of names) {
      const value = styles.getPropertyValue(name).trim();
      if (value && isUsableColor(value)) return value;
    }
    return fb;
  };
  return {
    healthy: read(["--chart-healthy"], fallback.healthy),
    dwv: read(["--chart-dwv"], fallback.dwv),
    varroa: read(["--chart-varroa"], fallback.varroa),
    chalkbrood: read(["--chart-chalkbrood", "--chart-chalk"], fallback.chalkbrood),
    notbee: read(["--chart-not-bee", "--chart-notbee"], fallback.notbee),
    unknown: read(["--chart-unknown", "--chart-not-bee"], fallback.unknown),
    single: read(["--chart-fill", "--chart-single"], fallback.single),
    track: read(["--chart-track"], fallback.track),
    grid: read(["--chart-grid"], fallback.grid),
    axis: read(["--chart-axis"], fallback.axis),
    text: read(["--chart-text", "--text"], fallback.text),
    surface: read(["--chart-surface", "--surface", "--page"], fallback.surface),
  };
}

function siteFontFamily(): string {
  return getComputedStyle(document.body).fontFamily || "system-ui, sans-serif";
}

function withAlpha(color: string, alpha: number): string {
  const hex = /^#([0-9a-f]{6})$/i.exec(color.trim());
  if (hex) {
    const n = parseInt(hex[1], 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
  }
  const rgb = /^rgba?\(([^)]+)\)$/i.exec(color.trim());
  if (rgb) {
    const [r, g, b] = rgb[1].split(",").map((part) => part.trim());
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  return color;
}

/* ------------------------------------------------------------------ */
/* Labels, plurals, numbers (Western digits; de decimal comma).       */
/* ------------------------------------------------------------------ */

function resolveLabels(
  lang: DetectorLang | string,
  overrides?: Partial<ChartLabels>,
): ChartLabels {
  const s = getDetectorStrings(lang);
  const fromStrings: ChartLabels = {
    topPredictionTitle: s.chartTopPredictionTitle,
    topPredictionSubtitle: s.chartTopPredictionSubtitle,
    aboveThresholdTitle: s.chartAboveThresholdTitle,
    aboveThresholdSubtitle: s.chartAboveThresholdSubtitle,
    averageModelScoreTitle: s.chartAverageModelScore,
    averageModelScoreSubtitle: s.chartAverageModelScoreSubtitle,
    histogramTitle: s.chartHistogramTitle,
    histogramSubtitle: s.chartHistogramSubtitle,
    historyTitle: s.chartHistoryTitle,
    historySubtitle: s.chartHistorySubtitle,
    historyTableSubtitle: s.chartHistoryTableSubtitle,
    classScoresTitle: s.chartClassScoresTitle,
    classScoresSubtitle: s.chartClassScoresSubtitle,
    videoScoresTitle: s.chartVideoScoresTitle,
    videoScoresSubtitle: s.chartVideoScoresSubtitle,
    healthyTile: s.chartHealthyTile,
    possibleDiseaseTile: s.chartPossibleDisease,
    uncertainTile: s.chartUncertain,
    notHoneybeeTile: s.chartNotHoneybee,
    notHoneybeeImage: s.chartNotHoneybeeImage,
    imagesAxis: s.chartImagesAxis,
    topScoreAxis: s.chartTopScoreAxis,
    numberOfImagesAxis: s.chartNumberOfImagesAxis,
    scoreAxis: s.chartScoreAxis,
    dayAxis: s.chartDayAxis,
    analysesAxis: s.chartAnalysesAxis,
    timeAxis: s.chartTimeAxis,
    viewAsTable: s.chartViewAsTable,
    hideTable: s.chartHideTable,
    classColumn: s.chartClassColumn,
    countColumn: s.chartCountColumn,
    scoreColumn: s.chartScoreColumn,
    binColumn: s.chartBinColumn,
    dateColumn: s.chartDateColumn,
    noData: s.chartNoData,
    exportChart: s.chartExport,
    exportNoData: s.chartExportNoData,
  };
  return { ...fromStrings, ...overrides };
}

function fill(
  template: string,
  values: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (_, key) =>
    String(values[key] ?? `{${key}}`),
  );
}

function numberFormat(lang: string, digits: number): Intl.NumberFormat {
  return new Intl.NumberFormat(lang === "de" ? "de-DE" : "en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

interface Counted {
  images: (n: number) => string;
  analyses: (n: number) => string;
  snapshots: (n: number) => string;
}

function counted(lang: DetectorLang): Counted {
  const s = getDetectorStrings(lang);
  return {
    images: (n) => formatPlural(lang, n, s.pluralImages),
    analyses: (n) => formatPlural(lang, n, s.pluralAnalyses),
    snapshots: (n) => formatPlural(lang, n, s.pluralSnapshots),
  };
}

/* ------------------------------------------------------------------ */
/* Chart specs: export data + rendering hints, built per language.    */
/* ------------------------------------------------------------------ */

interface ChartSpec {
  /** Container/canvas id in the page. */
  id: string;
  data: ChartExportData;
  hasData: boolean;
  /** History under 7 days: the table is the chart in the UI. */
  tableOnly?: boolean;
  tiles?: Array<{ label: string; value: string; colorKey: ChartClassKey | "single" }>;
}

function classRow(
  key: ChartClassKey,
  rawLabel: string,
  value: number | null,
  valueText: string,
  lang: DetectorLang,
  labels: ChartLabels,
): ChartExportRow {
  const isNotBee = key === "notbee";
  return {
    label: isNotBee ? labels.notHoneybeeImage : shortStage2Label(rawLabel, lang),
    longLabel: isNotBee ? labels.notHoneybeeImage : longStage2Label(rawLabel, lang),
    value,
    valueText,
    colorKey: key,
    hatched: isNotBee,
  };
}

function tableFromRows(
  rows: ChartExportRow[],
  headers: [string, string],
): { tableHeaders: string[]; tableRows: string[][] } {
  return {
    tableHeaders: headers,
    tableRows: rows.map((row) => [row.longLabel ?? row.label, row.valueText]),
  };
}

function buildBatchSpecs(
  items: HistoryItem[],
  healthyKeyword: string,
  lang: DetectorLang,
  threshold: number,
  historyItems: HistoryItem[],
  labelOverrides?: Partial<ChartLabels>,
): ChartSpec[] {
  const s = getDetectorStrings(lang);
  const labels = resolveLabels(lang, labelOverrides);
  const count = counted(lang);
  const countFmt = numberFormat(lang, 0);
  const scoreFmt = numberFormat(lang, 1);
  const asCount = (v: number) => countFmt.format(v);
  const asScore = (v: number) => `${scoreFmt.format(v)}%`;
  const specs: ChartSpec[] = [];

  // 1. Results by top prediction + outcome tiles.
  {
    const counts = topPredictionCounts(items, healthyKeyword);
    const tiles = outcomeTiles(items, healthyKeyword);
    const rows = counts.map((c: ClassCount) =>
      classRow(c.key, c.label, c.count, asCount(c.count), lang, labels),
    );
    specs.push({
      id: "chart-outcomes",
      hasData: items.length > 0,
      tiles: [
        { label: labels.healthyTile, value: asCount(tiles.healthy), colorKey: "healthy" },
        // Neutral amber, never a disease class colour.
        { label: labels.possibleDiseaseTile, value: asCount(tiles.possibleDisease), colorKey: "single" },
        { label: labels.uncertainTile, value: asCount(tiles.uncertain), colorKey: "unknown" },
        { label: labels.notHoneybeeTile, value: asCount(tiles.notHoneybee), colorKey: "notbee" },
      ],
      data: {
        name: "top-prediction",
        title: labels.topPredictionTitle,
        subtitle: fill(labels.topPredictionSubtitle, { images: count.images(items.length), n: items.length }),
        kind: "bars",
        rows,
        valueAxisTitle: labels.imagesAxis,
        integerTicks: true,
        ...tableFromRows(rows, [labels.classColumn, labels.countColumn]),
      },
    });
  }

  // 2. Classes above the threshold.
  {
    const counts = aboveThresholdCounts(items, threshold, healthyKeyword);
    const rows = counts.map((c: ClassCount) =>
      classRow(c.key, c.label, c.count, asCount(c.count), lang, labels),
    );
    specs.push({
      id: "chart-disease",
      hasData: items.length > 0,
      data: {
        name: "above-threshold",
        title: labels.aboveThresholdTitle,
        subtitle: fill(labels.aboveThresholdSubtitle, {
          images: count.images(items.length),
          n: items.length,
          threshold: countFmt.format(Math.round(threshold * 100)),
        }),
        kind: "bars",
        rows,
        valueAxisTitle: labels.imagesAxis,
        integerTicks: true,
        ...tableFromRows(rows, [labels.classColumn, labels.countColumn]),
      },
    });
  }

  // 3. Average model score, 0-100 (never "accuracy").
  {
    const averages = averageModelScores(items);
    const rows: ChartExportRow[] = [
      {
        label: s.chartStage1Avg, longLabel: s.chartStage1Avg,
        value: averages.stage1.averagePercent,
        valueText: averages.stage1.averagePercent === null ? "—" : asScore(averages.stage1.averagePercent),
        colorKey: "single",
      },
      {
        label: s.chartStage2Avg, longLabel: s.chartStage2Avg,
        value: averages.stage2.averagePercent,
        valueText: averages.stage2.averagePercent === null ? "—" : asScore(averages.stage2.averagePercent),
        colorKey: "single",
      },
    ];
    specs.push({
      id: "chart-confidence",
      hasData: items.length > 0,
      data: {
        name: "average-model-score",
        title: labels.averageModelScoreTitle,
        subtitle: fill(labels.averageModelScoreSubtitle, {
          images: count.images(averages.stage1.count),
          totalImages: count.images(averages.stage2.count),
          n: averages.stage1.count,
          total: averages.stage2.count,
        }),
        kind: "bars",
        rows,
        valueAxisTitle: labels.scoreAxis,
        valueMax: 100,
        percentTicks: true,
        ...tableFromRows(rows, [labels.classColumn, labels.scoreColumn]),
      },
    });
  }

  // 4. Histogram of top scores, 10 bins over 0-100.
  {
    const bins = topScoreHistogram(items, 10);
    const rows: ChartExportRow[] = bins.map((bin) => ({
      label: bin.label,
      longLabel: bin.label,
      value: bin.count,
      valueText: asCount(bin.count),
      colorKey: "single",
    }));
    specs.push({
      id: "chart-histogram",
      hasData: items.length > 0,
      data: {
        name: "top-scores",
        title: labels.histogramTitle,
        subtitle: fill(labels.histogramSubtitle, { images: count.images(items.length), n: items.length }),
        kind: "columns",
        rows,
        valueAxisTitle: labels.numberOfImagesAxis,
        categoryAxisTitle: labels.topScoreAxis,
        integerTicks: true,
        ...tableFromRows(rows, [labels.binColumn, labels.countColumn]),
      },
    });
  }

  // 5. Analyses over time (columns/day, table under 7 days).
  {
    const overTime = analysesOverTime(historyItems);
    const rows: ChartExportRow[] = overTime.days.map((day) => ({
      label: day.date.slice(5),
      longLabel: day.date,
      value: day.count,
      valueText: asCount(day.count),
      colorKey: "single",
    }));
    const tableOnly = overTime.display === "table";
    specs.push({
      id: "chart-history",
      hasData: overTime.total > 0,
      tableOnly,
      data: {
        name: "analyses-over-time",
        title: labels.historyTitle,
        subtitle: overTime.days.length
          ? fill(tableOnly ? labels.historyTableSubtitle : labels.historySubtitle, {
              analyses: count.analyses(overTime.total),
              n: overTime.total,
            })
          : labels.noData,
        // Exported as bars even when the UI shows the table.
        kind: tableOnly ? "bars" : "columns",
        rows,
        valueAxisTitle: labels.analysesAxis,
        categoryAxisTitle: labels.dayAxis,
        integerTicks: true,
        ...tableFromRows(rows, [labels.dateColumn, labels.analysesAxis]),
      },
    });
  }

  // 6. Video Stage 2 scores over time, when the batch has snapshots.
  const videoSpec = buildVideoSpec(items, lang, labels, "chart-video");
  if (videoSpec) specs.push(videoSpec);

  return specs;
}

function buildVideoSpec(
  items: ChartItem[],
  lang: DetectorLang,
  labels: ChartLabels,
  id: string,
): ChartSpec | null {
  const withTime = items.filter(
    (item) => typeof item.videoTimestampSec === "number",
  ) as Array<ChartItem & { videoGroupId?: string }>;
  if (withTime.length < 2) return null;
  // Largest video group wins when several videos are in the batch.
  const groups = new Map<string, typeof withTime>();
  for (const item of withTime) {
    const key = item.videoGroupId ?? "";
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  const group = [...groups.values()].sort((a, b) => b.length - a.length)[0];
  const count = counted(lang);
  const scoreFmt = numberFormat(lang, 1);
  const timeFmt = numberFormat(lang, 1);
  const series = videoStage2Series(group).map((s) => ({
    label: shortStage2Label(s.label, lang),
    longLabel: longStage2Label(s.label, lang),
    colorKey: s.key as ChartClassKey,
    points: s.points.map((p) => ({ x: p.timestampSec, y: p.scorePercent })),
  }));
  const timestamps = [
    ...new Set(series.flatMap((s) => s.points.map((p) => p.x))),
  ].sort((a, b) => a - b);
  return {
    id,
    hasData: series.some((s) => s.points.some((p) => p.y !== null)),
    data: {
      name: "video-stage2-scores",
      title: labels.videoScoresTitle,
      subtitle: fill(labels.videoScoresSubtitle, {
        snapshots: count.snapshots(group.length),
        n: group.length,
      }),
      kind: "line",
      rows: [],
      series,
      valueAxisTitle: labels.scoreAxis,
      categoryAxisTitle: labels.timeAxis,
      valueMax: 100,
      percentTicks: true,
      tableHeaders: [labels.timeAxis, ...series.map((s) => s.longLabel)],
      tableRows: timestamps.map((t) => [
        timeFmt.format(t),
        ...series.map((s) => {
          const point = s.points.find((p) => p.x === t);
          return point?.y === null || point === undefined
            ? "—"
            : `${scoreFmt.format(point.y)}%`;
        }),
      ]),
    },
  };
}

function buildClassScoresSpec(
  probabilities: StageProbabilities[] | null,
  healthyKeyword: string | undefined,
  lang: DetectorLang,
  labels: ChartLabels,
  title: string | undefined,
  id: string,
): ChartSpec {
  const scores = classScores(probabilities, healthyKeyword);
  const scoreFmt = numberFormat(lang, 1);
  const rows = scores.map((score) =>
    classRow(
      score.key, score.label, score.scorePercent,
      `${scoreFmt.format(score.scorePercent)}%`, lang, labels,
    ),
  );
  return {
    id,
    hasData: scores.length > 0,
    data: {
      name: "class-scores",
      title: title ?? labels.classScoresTitle,
      subtitle: scores.length ? labels.classScoresSubtitle : labels.noData,
      kind: "bars",
      rows,
      valueAxisTitle: labels.scoreAxis,
      valueMax: 100,
      percentTicks: true,
      ...tableFromRows(rows, [labels.classColumn, labels.scoreColumn]),
    },
  };
}

/* ------------------------------------------------------------------ */
/* Export context and download wiring.                                 */
/* ------------------------------------------------------------------ */

interface ExportContext {
  lang: DetectorLang;
  background: ChartExportBackground;
  modelVersion: string;
  onToast?: (message: string) => void;
}

const exportContext: ExportContext = {
  lang: "en",
  background: "light",
  modelVersion: "unknown",
};

/** Settings/model-version updates from ui.ts without a full re-render. */
export function setChartExportContext(update: Partial<ExportContext>): void {
  if (update.lang) exportContext.lang = normalizeDetectorLang(update.lang);
  if (update.background) {
    exportContext.background = normalizeChartExportBackground(update.background);
  }
  if (update.modelVersion) exportContext.modelVersion = update.modelVersion;
  if (update.onToast) exportContext.onToast = update.onToast;
}

function toast(message: string): void {
  if (exportContext.onToast) {
    exportContext.onToast(message);
    return;
  }
  const host = document.getElementById("detector-toasts");
  if (!host) return;
  const element = document.createElement("div");
  element.className = "toast";
  element.setAttribute("role", "status");
  element.textContent = message;
  host.append(element);
  window.setTimeout(() => {
    void holdOpenExit(element, "toast").then((done) => { if (done) element.remove(); });
  }, 5000);
}

function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportFooter(lang: DetectorLang, date: Date): string {
  const s = getDetectorStrings(lang);
  const stamp = date.toISOString().slice(0, 16).replace("T", " ");
  return s.chartExportFooter(exportContext.modelVersion, stamp);
}

function exportOptions(lang: DetectorLang, date: Date) {
  return {
    lang,
    theme: resolveChartExportTheme(exportContext.background, palette()),
    footer: exportFooter(lang, date),
  };
}

async function exportOneChart(
  data: ChartExportData,
  format: ChartExportFormat,
): Promise<void> {
  const lang = exportContext.lang;
  const s = getDetectorStrings(lang);
  const date = new Date();
  try {
    const options = exportOptions(lang, date);
    let blob: Blob;
    if (format === "png") {
      blob = await buildChartPngBlob(data, options);
    } else if (format === "svg") {
      blob = new Blob([buildChartSvg(data, options)], {
        type: "image/svg+xml;charset=utf-8",
      });
    } else {
      const bom = lang === "en" ? "" : "\uFEFF";
      blob = new Blob([bom + buildChartCsv(data, options)], {
        type: "text/csv;charset=utf-8",
      });
    }
    const filename = chartExportFileName(data.name, format, date);
    downloadBlob(filename, blob);
    toast(s.chartExportDone(filename));
  } catch (error) {
    toast(s.chartExportFailed(error instanceof Error ? error.message : String(error)));
  }
}

/** True when at least one rendered chart has data to export. */
export function hasChartExportData(): boolean {
  return [...registry.values()].some((entry) => entry.spec.hasData);
}

/** Charts tab "Export all": ZIP of PNG+SVG+CSV per chart, or PDF report. */
export async function exportAllCharts(kind: "zip" | "pdf"): Promise<boolean> {
  const lang = exportContext.lang;
  const s = getDetectorStrings(lang);
  const specs = [...registry.values()]
    .map((entry) => entry.spec)
    .filter((spec) => spec.hasData);
  if (!specs.length) {
    toast(s.chartExportNoData);
    return false;
  }
  const date = new Date();
  try {
    if (kind === "zip") {
      const options = exportOptions(lang, date);
      const entries = [];
      for (const spec of specs) {
        const png = await buildChartPngBlob(spec.data, options);
        entries.push(
          {
            name: chartExportFileName(spec.data.name, "png", date),
            data: new Uint8Array(await png.arrayBuffer()),
          },
          {
            name: chartExportFileName(spec.data.name, "svg", date),
            data: new TextEncoder().encode(buildChartSvg(spec.data, options)),
          },
          {
            name: chartExportFileName(spec.data.name, "csv", date),
            data: new TextEncoder().encode(
              (lang === "en" ? "" : "\uFEFF") + buildChartCsv(spec.data, options),
            ),
          },
        );
      }
      const filename = chartExportFileName("all-charts", "zip", date);
      downloadBlob(
        filename,
        new Blob([buildStoreZip(entries, date) as BlobPart], {
          type: "application/zip",
        }),
      );
      toast(s.chartExportAllDone(filename));
    } else {
      // Urdu PDF falls back to English, like the results PDF.
      const pdfLang: DetectorLang = lang === "ur" ? "en" : lang;
      const pdfStrings = getDetectorStrings(pdfLang);
      const charts = specs.map((spec) => spec.data.pdfData ?? spec.data);
      const bytes = await buildChartsPdfBytes(charts, {
        ...exportOptions(pdfLang, date),
        reportTitle: `ApisSight — ${pdfStrings.chartExportPdfReport}`,
      });
      const filename = chartExportFileName("report", "pdf", date);
      downloadBlob(filename, new Blob([bytes], { type: "application/pdf" }));
      toast(s.chartExportAllDone(filename));
    }
    return true;
  } catch (error) {
    toast(s.chartExportFailed(error instanceof Error ? error.message : String(error)));
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* Registry, theme recolour.                                           */
/* ------------------------------------------------------------------ */

interface Registered {
  spec: ChartSpec;
  body: HTMLElement;
  labels: ChartLabels;
  chart: ChartInstance | null;
  rebuild: () => void;
}

const registry = new Map<string, Registered>();
const animatedOnce = new Set<string>();
let chartModule: typeof import("chart.js") | null = null;
let themeListenerBound = false;

async function loadChartJs(): Promise<ChartCtor> {
  if (!chartModule) {
    chartModule = await import("chart.js");
    const m = chartModule;
    m.Chart.register(
      m.BarController, m.LineController, m.BarElement, m.LineElement,
      m.PointElement, m.CategoryScale, m.LinearScale, m.Tooltip, m.Legend,
    );
  }
  return chartModule.Chart;
}

function bindThemeListener(): void {
  if (themeListenerBound || typeof document === "undefined") return;
  themeListenerBound = true;
  document.addEventListener("apissight:theme", () => {
    for (const entry of [...registry.values()]) entry.rebuild();
  });
}

const reducedMotion = (): boolean =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function entranceMs(id: string): number {
  if (reducedMotion() || animatedOnce.has(id)) return 0;
  animatedOnce.add(id);
  return 500;
}

/* ------------------------------------------------------------------ */
/* DOM decoration: subtitle, export dropdown, tiles, table.           */
/* ------------------------------------------------------------------ */

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function exportDropdown(spec: ChartSpec, labels: ChartLabels): HTMLElement {
  const wrap = el("div", "chart-export");
  const button = el("button", "btn-small chart-export-btn");
  button.append(document.createTextNode(`${labels.exportChart} `));
  const caret = el("span", "chart-export-caret", "▾");
  caret.setAttribute("aria-hidden", "true");
  button.append(caret);
  button.type = "button";
  button.setAttribute("aria-haspopup", "menu");
  button.setAttribute("aria-expanded", "false");
  button.dataset.chartExportFor = spec.data.name;
  if (!spec.hasData) {
    button.disabled = true;
    button.title = labels.exportNoData;
  }
  const menu = el("div", "chart-export-menu");
  // Footer row sits at the card bottom: open upward so the menu is
  // not clipped by the card / pushed below the fold.
  menu.style.top = "auto";
  menu.style.bottom = "calc(100% + 0.25rem)";
  menu.setAttribute("role", "menu");
  menu.hidden = true;
  const formats: Array<[ChartExportFormat, string]> = [
    ["png", "PNG (2×)"],
    ["svg", "SVG"],
    ["csv", "CSV"],
  ];
  for (const [format, label] of formats) {
    const item = el("button", "chart-export-item", label);
    item.type = "button";
    item.setAttribute("role", "menuitem");
    item.dataset.chartExportFormat = format;
    item.addEventListener("click", () => {
      button.setAttribute("aria-expanded", "false");
      void holdOpenExit(menu, "menu").then((done) => { if (done) menu.hidden = true; });
      void exportOneChart(spec.data, format);
    });
    menu.append(item);
  }
  const close = () => {
    button.setAttribute("aria-expanded", "false");
    if (!menu.hidden) {
      void holdOpenExit(menu, "menu").then((done) => { if (done) menu.hidden = true; });
    }
  };
  button.addEventListener("click", () => {
    const open = button.getAttribute("aria-expanded") !== "true";
    document
      .querySelectorAll<HTMLElement>(".chart-export-menu")
      .forEach((other) => { if (other !== menu) other.hidden = true; });
    if (open) {
      cancelExit(menu);
      menu.hidden = false;
      button.setAttribute("aria-expanded", "true");
    } else close();
  });
  document.addEventListener("click", (event) => {
    if (!wrap.isConnected) return;
    if (!wrap.contains(event.target as Node)) close();
  });
  wrap.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      close();
      button.focus();
    }
  });
  wrap.append(button, menu);
  return wrap;
}

function ariaSummary(spec: ChartSpec): string {
  const { data } = spec;
  const parts =
    data.kind === "line"
      ? (data.series ?? []).map((s) => {
          const last = [...s.points].reverse().find((p) => p.y !== null);
          return `${s.longLabel ?? s.label}: ${last ? `${last.y}%` : "—"}`;
        })
      : data.rows.map(
          (row) => `${row.longLabel ?? row.label}: ${row.valueText}`,
        );
  return `${data.title}. ${data.subtitle}. ${parts.join("; ")}`;
}

interface ChartTableParts {
  /** Hidden table wrapper (always visible when tableOnly). */
  tableWrap: HTMLElement;
  /** "View as table" toggle for the card footer; null when tableOnly. */
  toggle: HTMLButtonElement | null;
}

function chartTable(spec: ChartSpec, labels: ChartLabels): ChartTableParts {
  const wrap = el("div", "chart-table-wrap");
  const table = el("table", "chart-table");
  const thead = el("thead");
  const headRow = el("tr");
  for (const header of spec.data.tableHeaders) {
    const th = el("th", undefined, header);
    th.scope = "col";
    headRow.append(th);
  }
  thead.append(headRow);
  const tbody = el("tbody");
  for (const row of spec.data.tableRows) {
    const tr = el("tr");
    row.forEach((cellText, cellIndex) => {
      const td = el("td", undefined, cellText);
      td.tabIndex = 0;
      if (cellIndex > 0) td.dir = "ltr";
      tr.append(td);
    });
    tbody.append(tr);
  }
  table.append(thead, tbody);
  if (spec.tableOnly) {
    wrap.append(table);
    return { tableWrap: wrap, toggle: null };
  }
  const button = el("button", "btn-small chart-table-toggle", labels.viewAsTable);
  button.type = "button";
  button.setAttribute("aria-expanded", "false");
  const tableWrap = el("div");
  tableWrap.hidden = true;
  tableWrap.append(table);
  button.addEventListener("click", () => {
    const open = tableWrap.hidden;
    tableWrap.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
    button.textContent = open ? labels.hideTable : labels.viewAsTable;
  });
  wrap.append(tableWrap);
  return { tableWrap: wrap, toggle: button };
}

/** Card footer row: [View as table] [Export ▾]. Inline flex so the row
 * works before/without the global.css footer rules (see report). */
function chartFooter(
  spec: ChartSpec,
  labels: ChartLabels,
  toggle: HTMLButtonElement | null,
): HTMLElement {
  const footer = el("div", "chart-card-footer");
  footer.style.display = "flex";
  footer.style.flexWrap = "wrap";
  footer.style.alignItems = "center";
  footer.style.justifyContent = toggle ? "space-between" : "flex-end";
  footer.style.gap = "0.5rem";
  footer.style.marginTop = "auto";
  footer.style.paddingTop = "0.75rem";
  if (toggle) footer.append(toggle);
  footer.append(exportDropdown(spec, labels));
  return footer;
}

function tilesRow(spec: ChartSpec): HTMLElement | null {
  if (!spec.tiles?.length) return null;
  const row = el("div", "chart-tiles");
  for (const tile of spec.tiles) {
    const cell = el("div", "chart-tile");
    cell.style.borderTopColor = `var(${COLOR_VARS[tile.colorKey]})`;
    cell.dataset.tileColor = tile.colorKey;
    const value = el("div", "chart-tile-value", tile.value);
    value.dir = "ltr";
    const name = el("div", "chart-tile-label small muted", tile.label);
    cell.append(value, name);
    row.append(cell);
  }
  return row;
}

/* ------------------------------------------------------------------ */
/* DOM/SVG bar rows.                                                   */
/* ------------------------------------------------------------------ */

function axisTicks(axisMax: number, integer: boolean): number[] {
  // Percent bars: 0/50/100 only, so labels never crowd or overlap in
  // narrow cards; exact values sit at the end of every bar.
  if (axisMax === 100) return [0, 50, 100];
  const step = integer ? Math.max(1, Math.ceil(axisMax / 4)) : axisMax / 4;
  const ticks: number[] = [];
  for (let v = 0; v <= axisMax + 0.001; v += step) {
    ticks.push(Math.round(v * 100) / 100);
  }
  return ticks;
}

function barRows(spec: ChartSpec): HTMLElement {
  const { data } = spec;
  const wrap = el("div", "chart-bars");
  wrap.setAttribute("role", "img");
  wrap.setAttribute("aria-label", ariaSummary(spec));
  const maxValue = Math.max(0, ...data.rows.map((r) => r.value ?? 0));
  const axisMax = data.valueMax ?? Math.max(1, Math.ceil(maxValue * 1.18));
  const patternId = `chart-hatch-${spec.id.replace(/[^a-z0-9-]/gi, "-")}`;

  data.rows.forEach((row, rowIndex) => {
    const rowPatternId = `${patternId}-${rowIndex}`;
    const rowEl = el("div", "chart-bar-row");
    rowEl.tabIndex = 0;
    rowEl.title = `${row.longLabel ?? row.label}: ${row.valueText}`;
    rowEl.dataset.chartBarLabel = row.label;

    const label = el("span", "chart-bar-label", row.label);
    const track = el("span", "chart-bar-track");
    track.dir = "ltr";
    const frac =
      row.value === null ? 0 : Math.min(1, Math.max(0, row.value / axisMax));
    track.innerHTML =
      `<svg class="chart-bar-svg" viewBox="0 0 100 18" preserveAspectRatio="none" aria-hidden="true" focusable="false">` +
      `<defs><pattern id="${rowPatternId}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">` +
      `<rect width="2.5" height="6" fill="var(--chart-track)"/></pattern></defs>` +
      `<rect class="chart-bar-track-rect" x="0" y="1" width="100" height="16" rx="3"/>` +
      (frac > 0
        ? `<rect class="chart-bar-fill" x="0" y="1" width="${Math.max(1.5, frac * 100)}" height="16" rx="3" fill="var(${COLOR_VARS[row.colorKey]})"/>` +
          (row.hatched
            ? `<rect x="0" y="1" width="${Math.max(1.5, frac * 100)}" height="16" rx="3" fill="url(#${rowPatternId})"/>`
            : "")
        : "") +
      `</svg>`;
    const value = el("span", "chart-bar-value", row.valueText);
    value.dir = "ltr";
    const tooltip = el(
      "span",
      "chart-tooltip",
      `${row.longLabel ?? row.label}: ${row.valueText}`,
    );
    tooltip.setAttribute("aria-hidden", "true");
    rowEl.append(label, track, value, tooltip);
    wrap.append(rowEl);
  });

  const axis = el("div", "chart-bar-axis");
  axis.setAttribute("aria-hidden", "true");
  const labelSpacer = el("span", "chart-bar-label chart-bar-axis-spacer");
  const ticks = el("span", "chart-bar-ticks");
  ticks.dir = "ltr";
  for (const tick of axisTicks(axisMax, Boolean(data.integerTicks))) {
    const tickEl = el(
      "span",
      "chart-bar-tick",
      data.percentTicks ? `${tick}%` : String(tick),
    );
    tickEl.style.insetInlineStart = `${(tick / axisMax) * 100}%`;
    if (tick === 0) tickEl.classList.add("chart-bar-tick-first");
    if (tick === axisMax) tickEl.classList.add("chart-bar-tick-last");
    ticks.append(tickEl);
  }
  const valueSpacer = el("span", "chart-bar-value chart-bar-axis-spacer");
  axis.append(labelSpacer, ticks, valueSpacer);
  wrap.append(axis);
  return wrap;
}

/* ------------------------------------------------------------------ */
/* Canvas charts: histogram / history columns, video lines.           */
/* ------------------------------------------------------------------ */

function legendRow(
  entries: Array<{ label: string; colorKey: ChartClassKey | "single"; hatched?: boolean }>,
  onHover: (index: number | null) => void,
): HTMLElement {
  const legend = el("ul", "chart-legend");
  legend.dataset.chartLegend = "";
  entries.forEach((entry, index) => {
    const item = el("li", "chart-legend-item");
    item.tabIndex = 0;
    item.dataset.chartLegendItem = String(index);
    const swatch = el("span", "chart-legend-swatch");
    swatch.setAttribute("aria-hidden", "true");
    swatch.style.background = entry.hatched
      ? `repeating-linear-gradient(45deg, var(${COLOR_VARS[entry.colorKey]}) 0 2px, transparent 2px 6px)`
      : `var(${COLOR_VARS[entry.colorKey]})`;
    item.append(swatch, el("span", undefined, entry.label));
    item.addEventListener("mouseenter", () => onHover(index));
    item.addEventListener("mouseleave", () => onHover(null));
    item.addEventListener("focus", () => onHover(index));
    item.addEventListener("blur", () => onHover(null));
    legend.append(item);
  });
  return legend;
}

function mirrorLegend(body: HTMLElement, active: number | null): void {
  body
    .querySelectorAll<HTMLElement>("[data-chart-legend-item]")
    .forEach((item) => {
      const index = Number(item.dataset.chartLegendItem);
      item.style.opacity = active === null || active === index ? "1" : "0.45";
      item.style.fontWeight = active === index ? "700" : "";
    });
}

async function buildCanvasChart(
  spec: ChartSpec,
  body: HTMLElement,
  canvas: HTMLCanvasElement,
  lang: DetectorLang,
): Promise<ChartInstance> {
  const Chart = await loadChartJs();
  const colors = palette();
  const font = siteFontFamily();
  const { data } = spec;
  const entry = registry.get(spec.id);

  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", ariaSummary(spec));
  canvas.dir = "ltr";
  canvas.tabIndex = 0;
  canvas.classList.add("chart-canvas");

  const tickFont = { family: font, size: 11 };
  const titleFont = { family: font, size: 12 };

  if (data.kind === "line") {
    const series = data.series ?? [];
    const setActive = (index: number | null) => {
      const chart = entry?.chart;
      if (!chart) return;
      chart.data.datasets.forEach((dataset, i) => {
        const solid = colors[series[i].colorKey];
        const dim = index !== null && i !== index;
        (dataset as { borderColor: string }).borderColor = dim ? withAlpha(solid, 0.45) : solid;
        (dataset as { backgroundColor: string }).backgroundColor = dim ? withAlpha(solid, 0.45) : solid;
      });
      mirrorLegend(body, index);
      chart.update("none");
    };
    body.querySelector("[data-chart-legend]")?.remove();
    const legend = legendRow(
      series.map((s) => ({ label: s.label, colorKey: s.colorKey })),
      setActive,
    );
    canvas.after(legend);
    canvas.addEventListener("mouseleave", () => setActive(null));
    canvas.addEventListener("blur", () => setActive(null));

    // Direct end labels need room: pad for the longest short name.
    const longest = Math.max(0, ...series.map((s) => s.label.length));
    const rightPad = Math.min(170, Math.max(70, longest * 7 + 18));
    return new Chart(canvas, {
      type: "line",
      data: {
        datasets: series.map((s) => ({
          label: s.label,
          data: s.points.map((p) => ({ x: p.x, y: p.y })),
          borderColor: colors[s.colorKey],
          backgroundColor: colors[s.colorKey],
          borderWidth: 2,
          pointRadius: 3,
          pointHoverRadius: 5,
          spanGaps: false,
          tension: 0,
        })),
      },
      options: {
        responsive: true,
        animation: { duration: entranceMs(spec.id) },
        layout: { padding: { right: rightPad, top: 8 } },
        interaction: { mode: "nearest", intersect: false },
        onHover: (_e: unknown, elements: Array<{ datasetIndex: number }>) => {
          setActive(elements.length ? elements[0].datasetIndex : null);
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            titleFont: { family: font },
            bodyFont: { family: font },
            callbacks: {
              title: (items: Array<{ parsed: { x: number } }>) =>
                `${data.categoryAxisTitle ?? ""}: ${numberFormat(lang, 1).format(Number(items[0]?.parsed.x ?? 0))}`,
              label: (item: { parsed: { y: number | null }; dataset: { label?: string } }) =>
                item.parsed.y === null
                  ? ""
                  : `${item.dataset.label}: ${numberFormat(lang, 1).format(Number(item.parsed.y))}%`,
            },
          },
        },
        scales: {
          x: {
            type: "linear",
            title: { display: true, text: data.categoryAxisTitle, color: colors.axis, font: titleFont },
            grid: { color: colors.grid },
            border: { color: colors.axis },
            ticks: { color: colors.axis, font: tickFont },
          },
          y: {
            beginAtZero: true,
            max: 100,
            title: { display: true, text: data.valueAxisTitle, color: colors.axis, font: titleFont },
            grid: { color: colors.grid },
            border: { color: colors.axis },
            ticks: {
              color: colors.axis,
              font: tickFont,
              stepSize: 25,
              callback: (value: number | string) => `${value}%`,
            },
          },
        },
      },
      plugins: [
        {
          id: `apissight-direct-labels-${spec.id}`,
          afterDatasetsDraw(c: ChartInstance) {
            const ctx = c.ctx;
            ctx.save();
            ctx.font = `600 11px ${font}`;
            ctx.textAlign = "left";
            ctx.textBaseline = "middle";
            c.data.datasets.forEach((dataset: { data: unknown }, i: number) => {
              const meta = c.getDatasetMeta(i);
              const points = (dataset.data as Array<{ y: number | null }>)
                .map((point, index) => ({ point, index }))
                .filter(({ point }) => point.y !== null);
              const last = points[points.length - 1];
              if (!last) return;
              const element = meta.data[last.index] as unknown as { x: number; y: number };
              ctx.fillStyle = colors[series[i].colorKey];
              ctx.fillText(series[i].label, element.x + 8, element.y);
            });
            ctx.restore();
          },
        },
      ],
    } as never);
  }

  // Columns (histogram / analyses over time). The histogram uses a
  // linear 0-100 score axis (ticks 0,20,...,100, never diagonal bin
  // labels); history keeps day categories.
  const rows = data.rows;
  const isHistogram = data.name === "top-scores";
  const maxValue = Math.max(0, ...rows.map((r) => r.value ?? 0));
  const axisMax = data.valueMax ?? Math.max(1, Math.ceil(maxValue * 1.18));
  const setActive = (index: number | null) => {
    const chart = entry?.chart;
    if (!chart) return;
    const dataset = chart.data.datasets[0] as { backgroundColor: unknown };
    dataset.backgroundColor = rows.map((row, i) =>
      index === null || i === index
        ? colors[row.colorKey]
        : withAlpha(colors[row.colorKey], 0.45),
    );
    chart.update("none");
  };
  canvas.addEventListener("mouseleave", () => setActive(null));
  canvas.addEventListener("blur", () => setActive(null));

  return new Chart(canvas, {
    type: "bar",
    data: {
      labels: isHistogram ? undefined : rows.map((row) => row.label),
      datasets: [
        {
          label: data.valueAxisTitle,
          data: isHistogram
            ? rows.map((row, i) => ({ x: i * 10 + 5, y: row.value }))
            : rows.map((row) => row.value),
          ...(isHistogram
            ? {
                barThickness: (context: {
                  chart: { chartArea?: { width: number } };
                }) =>
                  Math.max(
                    4,
                    ((context.chart.chartArea?.width ?? 300) / 10) * 0.72,
                  ),
              }
            : {}),
          backgroundColor: rows.map((row) => colors[row.colorKey]),
          borderColor: colors.surface,
          borderWidth: 2,
          borderSkipped: false,
          borderRadius: 3,
          categoryPercentage: 0.72,
          barPercentage: 0.92,
        },
      ],
    },
    options: {
      responsive: true,
      animation: { duration: entranceMs(spec.id) },
      layout: { padding: { top: 22, right: 8 } },
      interaction: { mode: "nearest", intersect: true },
      onHover: (_e: unknown, elements: Array<{ index: number }>) => {
        setActive(elements.length ? elements[0].index : null);
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          titleFont: { family: font },
          bodyFont: { family: font },
          callbacks: {
            title: (items: Array<{ dataIndex: number }>) =>
              rows[items[0]?.dataIndex ?? 0]?.longLabel ?? "",
            label: (item: { dataIndex: number }) =>
              rows[item.dataIndex]?.valueText ?? "",
          },
        },
      },
      scales: {
        x: isHistogram
          ? {
              type: "linear",
              min: 0,
              max: 100,
              title: { display: false },
              grid: { display: false },
              border: { color: colors.axis },
              ticks: {
                color: colors.text,
                font: tickFont,
                stepSize: 20,
                autoSkip: false,
                maxRotation: 0,
                minRotation: 0,
                callback: (value: number | string) => String(value),
              },
            }
          : {
              title: { display: false },
              grid: { display: false },
              border: { color: colors.axis },
              ticks: {
                color: colors.text,
                font: tickFont,
                autoSkip: rows.length > 14,
                maxTicksLimit: 14,
                maxRotation: 0,
                minRotation: 0,
              },
            },
        y: {
          beginAtZero: true,
          max: axisMax,
          title: { display: false },
          grid: { color: colors.grid },
          border: { color: colors.axis },
          ticks: {
            color: colors.axis,
            font: tickFont,
            stepSize: data.integerTicks
              ? Math.max(1, Math.ceil(axisMax / 5))
              : undefined,
            callback: (value: number | string) =>
              data.percentTicks ? `${value}%` : String(value),
          },
        },
      },
    },
    plugins: [
      {
        id: `apissight-values-${spec.id}`,
        afterDatasetsDraw(c: ChartInstance) {
          const meta = c.getDatasetMeta(0);
          const ctx = c.ctx;
          ctx.save();
          ctx.fillStyle = colors.text;
          ctx.font = `600 12px ${font}`;
          ctx.textAlign = "center";
          ctx.textBaseline = "bottom";
          meta.data.forEach((element: unknown, i: number) => {
            // Zero columns get no value label (axis + table carry it).
            if (rows[i].value === null || rows[i].value === 0) return;
            const bar = element as unknown as { x: number; y: number };
            ctx.fillText(rows[i].valueText, bar.x, bar.y - 4);
          });
          ctx.restore();
        },
      },
    ],
  } as never);
}

/* ------------------------------------------------------------------ */
/* Rendering a spec into its card body.                                */
/* ------------------------------------------------------------------ */

function cardBody(anchor: HTMLElement): HTMLElement {
  if (anchor.classList.contains("chart-body")) return anchor;
  const figure = anchor.closest("figure");
  const existing = figure?.querySelector<HTMLElement>(":scope > .chart-body");
  if (existing) return existing;
  const body = el("div", "chart-body");
  if (figure) {
    figure.append(body);
  } else {
    anchor.after(body);
  }
  if (anchor instanceof HTMLCanvasElement) body.append(anchor);
  return body;
}

function setCardTitle(body: HTMLElement, title: string): void {
  const figure = body.closest("figure");
  const caption = figure?.querySelector("figcaption");
  if (caption) {
    caption.textContent = title;
    caption.classList.add("chart-card-title");
    return;
  }
  let heading = body.parentElement?.querySelector<HTMLElement>(
    ":scope > .chart-card-title",
  );
  if (!heading) {
    heading = el("p", "chart-card-title");
    body.before(heading);
  }
  heading.textContent = title;
}

async function renderSpec(
  spec: ChartSpec,
  anchor: HTMLElement,
  lang: DetectorLang,
  labels: ChartLabels,
  reuseCanvas?: HTMLCanvasElement,
): Promise<void> {
  bindThemeListener();
  const body = cardBody(anchor);
  const figure = body.closest("figure");
  figure?.classList.add("chart-card");
  if (figure) figure.dataset.chartName = spec.data.name;
  setCardTitle(body, spec.data.title);

  const previous = registry.get(spec.id);
  previous?.chart?.destroy();

  const entry: Registered = {
    spec,
    body,
    labels,
    chart: null,
    rebuild: () => {
      void renderSpec(spec, body, lang, labels, reuseCanvas);
    },
  };
  registry.set(spec.id, entry);

  // Equal-height cards, top-aligned content, footer pinned to the
  // bottom (margin-top:auto in chartFooter). Inline so it holds even
  // before the matching global.css rules land.
  if (figure) {
    figure.style.display = "flex";
    figure.style.flexDirection = "column";
    figure.style.height = "100%";
  }
  body.style.display = "flex";
  body.style.flexDirection = "column";
  body.style.flex = "1 1 auto";
  body.style.minHeight = "0";

  body.innerHTML = "";
  // Header: title (figcaption) + subtitle only. Actions live in the
  // footer row: [View as table] [Export ▾].
  const head = el("div", "chart-card-head");
  head.append(el("p", "chart-subtitle small muted", spec.data.subtitle));
  body.append(head);
  const tiles = tilesRow(spec);
  if (tiles) body.append(tiles);

  const table = chartTable(spec, labels);
  if (spec.tableOnly) {
    body.append(table.tableWrap, chartFooter(spec, labels, null));
    return;
  }
  if (spec.data.kind === "bars") {
    body.append(barRows(spec), table.tableWrap, chartFooter(spec, labels, table.toggle));
    return;
  }
  const canvas = reuseCanvas ?? el("canvas");
  if (body.id === spec.id) body.removeAttribute("id");
  canvas.id = spec.id;
  canvas.width = 300;
  canvas.height = 220;
  body.append(canvas);
  entry.chart = await buildCanvasChart(spec, body, canvas, lang);
  body.append(table.tableWrap, chartFooter(spec, labels, table.toggle));
}

function ensureFigure(grid: HTMLElement, canvasId: string): HTMLElement {
  const existing = document.getElementById(canvasId);
  if (existing) return existing;
  const figure = el("figure", "chart-card");
  figure.dataset.chartInjectedFigure = canvasId;
  const caption = el("figcaption", "chart-card-title");
  const body = el("div", "chart-body");
  body.id = canvasId;
  figure.append(caption, body);
  grid.append(figure);
  return body;
}

function attachPdfTwins(
  specs: ChartSpec[],
  buildEn: () => ChartSpec[],
): void {
  const enByName = new Map(buildEn().map((spec) => [spec.data.name, spec.data]));
  for (const spec of specs) {
    const twin = enByName.get(spec.data.name);
    if (twin) spec.data.pdfData = twin;
  }
}

/* ------------------------------------------------------------------ */
/* Public entry points (ui.ts + standalone cards).                     */
/* ------------------------------------------------------------------ */

export async function renderCharts(
  items: HistoryItem[],
  healthyKeyword: string,
  lang: DetectorLang | string = "en",
  options: ChartOptions = {},
): Promise<void> {
  const code = normalizeDetectorLang(lang);
  setChartExportContext({
    lang: code,
    background: options.exportBackground,
    modelVersion: options.modelVersion,
    onToast: options.onToast,
  });
  const labels = resolveLabels(code, options.labels);
  const threshold = options.threshold ?? 0.2;
  const historyItems = options.historyItems ?? items;
  const specs = buildBatchSpecs(
    items, healthyKeyword, code, threshold, historyItems, options.labels,
  );
  if (code === "ur") {
    attachPdfTwins(specs, () =>
      buildBatchSpecs(items, healthyKeyword, "en", threshold, historyItems),
    );
  }

  const grid = document.querySelector<HTMLElement>(".charts-grid");
  for (const spec of specs) {
    let anchor = document.getElementById(spec.id);
    if (!anchor && grid) anchor = ensureFigure(grid, spec.id);
    if (!anchor) continue;
    await renderSpec(spec, anchor, code, labels);
  }
  // Remove a stale video card when the batch no longer has snapshots.
  if (!specs.some((spec) => spec.id === "chart-video")) {
    document
      .querySelector('[data-chart-injected-figure="chart-video"]')
      ?.remove();
    registry.delete("chart-video");
  }
}

export function clearCharts(): void {
  for (const entry of registry.values()) {
    entry.chart?.destroy();
    entry.body.innerHTML = "";
  }
  registry.clear();
  document
    .querySelectorAll("[data-chart-injected-figure]")
    .forEach((figure) => figure.remove());
}

/**
 * One image's class scores as DOM/SVG bar rows. Pass a container
 * element (or a canvas, kept for compatibility: it is moved into the
 * card body and replaced by the bar rows).
 */
export async function renderClassScoresChart(
  container: HTMLElement,
  probabilities: StageProbabilities[] | null,
  options: StandaloneChartOptions = {},
): Promise<void> {
  const lang = normalizeDetectorLang(options.lang ?? "en");
  setChartExportContext({
    lang,
    background: options.exportBackground,
    modelVersion: options.modelVersion,
    onToast: options.onToast,
  });
  const labels = resolveLabels(lang, options.labels);
  const id = container.id || "chart-class-scores";
  const spec = buildClassScoresSpec(
    probabilities, options.healthyKeyword, lang, labels, options.title, id,
  );
  if (lang === "ur") {
    attachPdfTwins([spec], () => [
      buildClassScoresSpec(
        probabilities, options.healthyKeyword, "en",
        resolveLabels("en"), undefined, id,
      ),
    ]);
  }
  await renderSpec(spec, container, lang, labels);
}

/**
 * Analyses over time into any container/canvas: columns per day, or a
 * plain table when the span is under 7 days.
 */
export async function renderHistoryChart(
  container: HTMLElement,
  items: ChartItem[],
  options: StandaloneChartOptions = {},
): Promise<"table" | "columns"> {
  const lang = normalizeDetectorLang(options.lang ?? "en");
  setChartExportContext({
    lang,
    background: options.exportBackground,
    modelVersion: options.modelVersion,
    onToast: options.onToast,
  });
  const labels = resolveLabels(lang, options.labels);
  const id = container.id || "chart-history";
  const build = (code: DetectorLang): ChartSpec => {
    const specs = buildBatchSpecs(
      items as HistoryItem[], "healthy", code, 0.2, items as HistoryItem[],
    );
    const history = specs.find((spec) => spec.id === "chart-history")!;
    history.id = id;
    if (options.title && code === lang) history.data.title = options.title;
    return history;
  };
  const spec = build(lang);
  if (lang === "ur") attachPdfTwins([spec], () => [build("en")]);
  await renderSpec(
    spec, container, lang, labels,
    container instanceof HTMLCanvasElement ? container : undefined,
  );
  return spec.tableOnly ? "table" : "columns";
}

/** Video Stage 2 score lines over time (gaps where Stage 2 did not run). */
export async function renderVideoStage2Chart(
  container: HTMLElement,
  items: ChartItem[],
  options: StandaloneChartOptions = {},
): Promise<void> {
  const lang = normalizeDetectorLang(options.lang ?? "en");
  setChartExportContext({
    lang,
    background: options.exportBackground,
    modelVersion: options.modelVersion,
    onToast: options.onToast,
  });
  const labels = resolveLabels(lang, options.labels);
  const id = container.id || "chart-video";
  const spec = buildVideoSpec(items, lang, labels, id) ?? {
    id,
    hasData: false,
    data: {
      name: "video-stage2-scores",
      title: options.title ?? labels.videoScoresTitle,
      subtitle: labels.noData,
      kind: "line" as const,
      rows: [],
      series: [],
      valueAxisTitle: labels.scoreAxis,
      categoryAxisTitle: labels.timeAxis,
      tableHeaders: [labels.timeAxis],
      tableRows: [],
    },
  };
  if (options.title) spec.data.title = options.title;
  if (lang === "ur") {
    const enSpec = buildVideoSpec(items, "en", resolveLabels("en"), id);
    if (enSpec) spec.data.pdfData = enSpec.data;
  }
  await renderSpec(
    spec, container, lang, labels,
    container instanceof HTMLCanvasElement ? container : undefined,
  );
}
