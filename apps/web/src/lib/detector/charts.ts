/**
 * Charts for detector results, rendered with Chart.js (loaded on demand).
 *
 * CHARTS round rules: bars/columns/lines only (no doughnut), zero
 * baseline, no 3D/gradient/dual axis, at most 5 series, title + subtitle
 * stating what was counted, axis titles with units, direct value labels,
 * legend only on small screens, a "View as table" toggle with the same
 * numbers, role="img" aria summaries, exact-value tooltips, keyboard
 * focusable bars (arrow keys on the focused chart), LTR plot with
 * Western digits in Urdu, live theme recolour from --chart-* CSS vars,
 * 2px surface gaps, hatched "not a honeybee", hover/keyboard emphasis
 * dimming the other bars to 45%, one 500ms entrance then instant
 * updates, reduced-motion respected.
 *
 * Charts describe only the analysed images; scores are average model
 * scores, never accuracy. Models and the Stage 1 gate are untouched.
 *
 * DOM: ui.ts calls renderCharts()/clearCharts() as before. The three
 * existing canvases (#chart-outcomes, #chart-disease, #chart-confidence)
 * are reused; tiles, subtitles, legends, table toggles and the extra
 * histogram/history figures are injected into the existing .charts-grid
 * until DetectorPage provides dedicated containers (see integration
 * notes in the CHARTS report). New copy comes from ChartLabels: EN
 * defaults below, overridable via options.labels, and future strings.ts
 * keys (chartTopPredictionTitle etc.) are picked up automatically.
 */
import type { HistoryItem, StageProbabilities } from "@apissight/core";
import {
  getDetectorStrings,
  localizeStageLabel,
  type DetectorLang,
} from "./strings.ts";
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
} from "./chartData.ts";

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

/** All chart copy. Templates use {n}, {total}, {threshold}. */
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
  notHoneybeeTile: string;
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
}

export const DEFAULT_CHART_LABELS: ChartLabels = {
  topPredictionTitle: "Results by top prediction",
  topPredictionSubtitle: "{n} images, counted by top prediction",
  aboveThresholdTitle: "Classes above the threshold",
  aboveThresholdSubtitle:
    "{n} images; classes scoring at least {threshold}%; an image can count more than once",
  averageModelScoreTitle: "Average model score",
  averageModelScoreSubtitle:
    "Mean top score across {n} images (Stage 2: {total} images); not accuracy",
  histogramTitle: "Top scores",
  histogramSubtitle: "{n} images by their top model score",
  historyTitle: "Analyses over time",
  historySubtitle: "{n} analyses by day",
  historyTableSubtitle: "{n} analyses; fewer than 7 days, shown as a table",
  classScoresTitle: "Class scores for this image",
  classScoresSubtitle: "Model score per class, 0 to 100%",
  videoScoresTitle: "Stage 2 scores over time",
  videoScoresSubtitle: "{n} snapshots; gaps where Stage 2 did not run",
  healthyTile: "Healthy",
  possibleDiseaseTile: "Possible disease",
  notHoneybeeTile: "Not a honeybee",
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
};

export interface ChartOptions {
  threshold?: number;
  /**
   * Kept for ui.ts compatibility. Both counts are now always shown as
   * bars (top prediction and above-threshold side by side), so this no
   * longer switches anything; the toggle in DetectorPage can be removed.
   */
  countMode?: "top" | "above-threshold";
  /** Localised chart copy overrides (DE/UR until strings.ts carries it). */
  labels?: Partial<ChartLabels>;
  /** Items for the analyses-over-time chart; defaults to the batch.
   * Pass all saved-history items for a true history view. */
  historyItems?: HistoryItem[];
}

export interface StandaloneChartOptions {
  lang?: DetectorLang | string;
  labels?: Partial<ChartLabels>;
  healthyKeyword?: string;
  title?: string;
}

type ChartCtor = typeof import("chart.js").Chart;
type ChartInstance = InstanceType<ChartCtor>;

/* ------------------------------------------------------------------ */
/* Colours: --chart-* vars (CSS round) with the agreed hex fallbacks.  */
/* ------------------------------------------------------------------ */

const FALLBACKS = {
  light: {
    healthy: "#009E73", dwv: "#D55E00", varroa: "#0072B2",
    chalkbrood: "#CC79A7", notbee: "#4A5058", unknown: "#4A5058",
    single: "#B26A00", track: "#EFE3CC", grid: "#D9CCB2",
    axis: "#6B5A47", text: "#2A1D12", surface: "#FFFDF8",
  },
  dark: {
    healthy: "#3DDC97", dwv: "#FF8A3D", varroa: "#4FA3F7",
    chalkbrood: "#F0B4DA", notbee: "#8A8F98", unknown: "#8A8F98",
    single: "#FFB93B", track: "#3A2E1D", grid: "#4A3C28",
    axis: "#B9A98F", text: "#F3E9D7", surface: "#14100B",
  },
} as const;

type Palette = Record<keyof (typeof FALLBACKS)["light"], string>;

function palette(): Palette {
  const dark = document.documentElement.dataset.theme === "dark";
  const fallback = dark ? FALLBACKS.dark : FALLBACKS.light;
  const styles = getComputedStyle(document.documentElement);
  const read = (names: string[], fb: string): string => {
    for (const name of names) {
      const value = styles.getPropertyValue(name).trim();
      if (value) return value;
    }
    return fb;
  };
  return {
    healthy: read(["--chart-healthy"], fallback.healthy),
    dwv: read(["--chart-dwv"], fallback.dwv),
    varroa: read(["--chart-varroa"], fallback.varroa),
    chalkbrood: read(
      ["--chart-chalkbrood", "--chart-chalk"],
      fallback.chalkbrood,
    ),
    notbee: read(
      ["--chart-notbee", "--chart-not-bee", "--chart-invalid"],
      fallback.notbee,
    ),
    unknown: read(["--chart-unknown"], fallback.unknown),
    single: read(["--chart-single", "--chart-fill"], fallback.single),
    track: read(["--chart-track"], fallback.track),
    grid: read(["--chart-grid"], fallback.grid),
    axis: read(["--chart-axis", "--chart-text"], fallback.axis),
    text: read(["--chart-text"], fallback.text),
    surface: read(["--chart-surface", "--surface", "--page"], fallback.surface),
  };
}

function withAlpha(color: string, alpha: number): string {
  const hex = /^#([0-9a-f]{6})$/i.exec(color.trim());
  if (hex) {
    const n = parseInt(hex[1], 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
  }
  const short = /^#([0-9a-f]{3})$/i.exec(color.trim());
  if (short) {
    const [r, g, b] = [...short[1]].map((c) => parseInt(c + c, 16));
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  const rgb = /^rgba?\(([^)]+)\)$/i.exec(color.trim());
  if (rgb) {
    const [r, g, b] = rgb[1].split(",").map((part) => part.trim());
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  return color;
}

/** Diagonal hatch for "not a honeybee" so it never reads as a class. */
function hatchPattern(color: string, track: string): CanvasPattern | string {
  const tile = document.createElement("canvas");
  tile.width = 8;
  tile.height = 8;
  const ctx = tile.getContext("2d");
  if (!ctx) return color;
  ctx.fillStyle = track;
  ctx.fillRect(0, 0, 8, 8);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-2, 10);
  ctx.lineTo(10, -2);
  ctx.moveTo(-2, 2);
  ctx.lineTo(2, -2);
  ctx.moveTo(6, 10);
  ctx.lineTo(10, 6);
  ctx.stroke();
  return ctx.createPattern(tile, "repeat") ?? color;
}

/* ------------------------------------------------------------------ */
/* Labels, numbers (Western digits always; de gets decimal comma).    */
/* ------------------------------------------------------------------ */

function resolveLabels(
  lang: DetectorLang | string,
  overrides?: Partial<ChartLabels>,
): ChartLabels {
  const s = getDetectorStrings(lang) as unknown as Record<string, unknown>;
  const pick = (key: string): string | undefined =>
    typeof s[key] === "string" && s[key] ? (s[key] as string) : undefined;
  const fromStrings: Partial<ChartLabels> = {
    topPredictionTitle: pick("chartTopPredictionTitle"),
    topPredictionSubtitle: pick("chartTopPredictionSubtitle"),
    aboveThresholdTitle: pick("chartAboveThresholdTitle"),
    aboveThresholdSubtitle: pick("chartAboveThresholdSubtitle"),
    averageModelScoreTitle: pick("chartAverageModelScore"),
    averageModelScoreSubtitle: pick("chartAverageModelScoreSubtitle"),
    histogramTitle: pick("chartHistogramTitle"),
    histogramSubtitle: pick("chartHistogramSubtitle"),
    historyTitle: pick("chartHistoryTitle"),
    historySubtitle: pick("chartHistorySubtitle"),
    historyTableSubtitle: pick("chartHistoryTableSubtitle"),
    classScoresTitle: pick("chartClassScoresTitle"),
    classScoresSubtitle: pick("chartClassScoresSubtitle"),
    videoScoresTitle: pick("chartVideoScoresTitle"),
    videoScoresSubtitle: pick("chartVideoScoresSubtitle"),
    healthyTile: pick("chartHealthyTile") ?? pick("chartHealthy"),
    possibleDiseaseTile: pick("chartPossibleDisease"),
    notHoneybeeTile: pick("chartNotHoneybee"),
    imagesAxis: pick("chartImagesAxis") ?? pick("chartImages"),
    topScoreAxis: pick("chartTopScoreAxis"),
    numberOfImagesAxis: pick("chartNumberOfImagesAxis"),
    scoreAxis: pick("chartScoreAxis"),
    dayAxis: pick("chartDayAxis"),
    analysesAxis: pick("chartAnalysesAxis"),
    timeAxis: pick("chartTimeAxis"),
    viewAsTable: pick("chartViewAsTable"),
    hideTable: pick("chartHideTable"),
    classColumn: pick("chartClassColumn") ?? pick("classWord"),
    countColumn: pick("chartCountColumn") ?? pick("chartImages"),
    scoreColumn: pick("chartScoreColumn") ?? pick("scoreWord"),
    binColumn: pick("chartBinColumn"),
    dateColumn: pick("chartDateColumn"),
    noData: pick("chartNoData"),
  };
  const merged = { ...DEFAULT_CHART_LABELS };
  for (const [key, value] of Object.entries(fromStrings)) {
    if (value) merged[key as keyof ChartLabels] = value;
  }
  return { ...merged, ...overrides };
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
  // Urdu keeps Western digits (site rule); German gets its decimal comma.
  return new Intl.NumberFormat(lang === "de" ? "de-DE" : "en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

/* ------------------------------------------------------------------ */
/* Chart registry, theme recolour, injected DOM decoration.           */
/* ------------------------------------------------------------------ */

interface Registered {
  chart: ChartInstance | null;
  rebuild: () => void;
  setActive: (index: number | null) => void;
  activeIndex: number | null;
  itemCount: number;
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
  if (!themeListenerBound) {
    themeListenerBound = true;
    document.addEventListener("apissight:theme", () => {
      // Rebuild every live chart so bars, tracks, patterns, tiles and
      // legend swatches recolour from the new --chart-* values.
      for (const entry of [...registry.values()]) entry.rebuild();
    });
    window.addEventListener("resize", updateLegendVisibility);
  }
  return chartModule.Chart;
}

const reducedMotion = (): boolean =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function entranceMs(id: string, animate: boolean): number {
  if (!animate || reducedMotion() || animatedOnce.has(id)) return 0;
  animatedOnce.add(id);
  return 500;
}

function updateLegendVisibility(): void {
  const small = window.matchMedia("(max-width: 640px)").matches;
  document
    .querySelectorAll<HTMLElement>("[data-chart-legend]")
    .forEach((legend) => {
      legend.style.display = small ? "flex" : "none";
    });
}

function removeInjected(canvas: HTMLCanvasElement): void {
  const id = canvas.id;
  document
    .querySelectorAll(`[data-chart-for="${CSS.escape(id)}"]`)
    .forEach((node) => node.remove());
}

interface Decoration {
  title: string;
  subtitle: string;
  ariaSummary: string;
  legend: Array<{ label: string; color: string; hatched?: boolean }>;
  tableHeaders: string[];
  tableRows: string[][];
  /** History with <7 days: table is the chart, no toggle. */
  tableOnly?: boolean;
  tiles?: Array<{ label: string; value: string; color: string }>;
  onLegendHover: (index: number | null) => void;
}

/** Inject title/subtitle/tiles/legend/table around an existing canvas.
 * Inline styles only (global.css is owned elsewhere); colours come from
 * the palette/CSS vars so themes stay correct. */
function decorate(
  canvas: HTMLCanvasElement,
  labels: ChartLabels,
  deco: Decoration,
): void {
  removeInjected(canvas);
  const parent = canvas.parentElement;
  if (!parent) return;
  const id = canvas.id;
  const mark = (el: HTMLElement): HTMLElement => {
    el.dataset.chartFor = id;
    el.classList.add("chart-injected");
    return el;
  };

  const figure = canvas.closest("figure");
  const caption = figure?.querySelector("figcaption");
  if (caption) {
    caption.textContent = deco.title;
  } else {
    const title = mark(document.createElement("p"));
    title.style.cssText = "font-weight:650;margin:0 0 0.25rem";
    title.textContent = deco.title;
    parent.insertBefore(title, canvas);
  }

  const subtitle = mark(document.createElement("p"));
  subtitle.className += " small muted chart-subtitle";
  subtitle.style.cssText = "margin:0 0 0.5rem";
  subtitle.textContent = deco.subtitle;
  parent.insertBefore(subtitle, canvas);

  if (deco.tiles?.length) {
    const row = mark(document.createElement("div"));
    row.className += " chart-tiles";
    row.style.cssText =
      "display:flex;gap:0.5rem;flex-wrap:wrap;margin:0 0 0.75rem";
    for (const tile of deco.tiles) {
      const cell = document.createElement("div");
      cell.style.cssText =
        `flex:1 1 7rem;border:1px solid var(--border,#D9CCB2);` +
        `border-top:4px solid ${tile.color};border-radius:8px;` +
        "padding:0.5rem 0.75rem;background:var(--surface,transparent)";
      const value = document.createElement("div");
      value.dir = "ltr";
      value.style.cssText = "font-size:1.5rem;font-weight:700;line-height:1.2";
      value.textContent = tile.value;
      const name = document.createElement("div");
      name.className = "small muted";
      name.textContent = tile.label;
      cell.append(value, name);
      row.append(cell);
    }
    parent.insertBefore(row, canvas);
  }

  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", deco.ariaSummary);
  canvas.dir = "ltr";
  canvas.tabIndex = deco.tableOnly ? -1 : 0;
  canvas.style.display = deco.tableOnly ? "none" : "";

  // Legend: small screens only, mirrors hover/keyboard emphasis.
  if (deco.legend.length > 1 && !deco.tableOnly) {
    const legend = mark(document.createElement("ul"));
    legend.dataset.chartLegend = "";
    legend.style.cssText =
      "display:none;gap:0.75rem;flex-wrap:wrap;list-style:none;" +
      "margin:0.5rem 0 0;padding:0;font-size:0.85rem";
    deco.legend.forEach((entry, index) => {
      const item = document.createElement("li");
      item.tabIndex = 0;
      item.dataset.chartLegendItem = String(index);
      item.style.cssText =
        "display:flex;align-items:center;gap:0.35rem;cursor:default";
      const swatch = document.createElement("span");
      swatch.setAttribute("aria-hidden", "true");
      swatch.style.cssText =
        `width:0.9rem;height:0.9rem;border-radius:3px;flex:none;` +
        (entry.hatched
          ? `background:repeating-linear-gradient(45deg, ${entry.color} 0 2px, transparent 2px 6px);border:1px solid ${entry.color}`
          : `background:${entry.color}`);
      const text = document.createElement("span");
      text.textContent = entry.label;
      item.append(swatch, text);
      item.addEventListener("mouseenter", () => deco.onLegendHover(index));
      item.addEventListener("mouseleave", () => deco.onLegendHover(null));
      item.addEventListener("focus", () => deco.onLegendHover(index));
      item.addEventListener("blur", () => deco.onLegendHover(null));
      legend.append(item);
    });
    parent.insertBefore(legend, canvas.nextSibling);
  }

  // View as table: same numbers, cells keyboard-focusable.
  const wrap = mark(document.createElement("div"));
  const table = document.createElement("table");
  table.className = "chart-table";
  table.style.cssText = "border-collapse:collapse;margin-top:0.5rem";
  const head = document.createElement("tr");
  for (const header of deco.tableHeaders) {
    const th = document.createElement("th");
    th.scope = "col";
    th.style.cssText =
      "text-align:start;padding:0.25rem 0.75rem 0.25rem 0;border-bottom:1px solid var(--border,#D9CCB2)";
    th.textContent = header;
    head.append(th);
  }
  const thead = document.createElement("thead");
  thead.append(head);
  const tbody = document.createElement("tbody");
  for (const row of deco.tableRows) {
    const tr = document.createElement("tr");
    row.forEach((cellText, cellIndex) => {
      const td = document.createElement("td");
      td.tabIndex = 0;
      if (cellIndex > 0) td.dir = "ltr";
      td.style.cssText = "padding:0.25rem 0.75rem 0.25rem 0";
      td.textContent = cellText;
      tr.append(td);
    });
    tbody.append(tr);
  }
  table.append(thead, tbody);
  if (deco.tableOnly) {
    wrap.append(table);
    parent.insertBefore(wrap, canvas.nextSibling);
  } else {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn-small chart-table-toggle";
    button.setAttribute("aria-expanded", "false");
    button.textContent = labels.viewAsTable;
    wrap.hidden = true;
    wrap.append(table);
    button.addEventListener("click", () => {
      const open = wrap.hidden;
      wrap.hidden = !open;
      button.setAttribute("aria-expanded", String(open));
      button.textContent = open ? labels.hideTable : labels.viewAsTable;
    });
    const buttonWrap = mark(document.createElement("p"));
    buttonWrap.style.cssText = "margin:0.5rem 0 0";
    buttonWrap.append(button);
    parent.insertBefore(buttonWrap, canvas.nextSibling);
    parent.insertBefore(wrap, buttonWrap.nextSibling);
  }
  updateLegendVisibility();
}

function mirrorLegend(canvas: HTMLCanvasElement, active: number | null): void {
  document
    .querySelectorAll<HTMLElement>(
      `[data-chart-for="${CSS.escape(canvas.id)}"] [data-chart-legend-item]`,
    )
    .forEach((item) => {
      const index = Number(item.dataset.chartLegendItem);
      item.style.opacity =
        active === null || active === index ? "1" : "0.45";
      item.style.fontWeight = active === index ? "700" : "";
    });
}

/** Arrow-key focus across bars/series on the focused canvas. */
function bindKeyboard(canvas: HTMLCanvasElement): void {
  if (canvas.dataset.chartKeyboard) return;
  canvas.dataset.chartKeyboard = "1";
  canvas.addEventListener("keydown", (event) => {
    const entry = registry.get(canvas.id);
    if (!entry || entry.itemCount === 0) return;
    const keys = ["ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft"];
    if (event.key === "Escape") {
      entry.setActive(null);
      return;
    }
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    const step =
      event.key === "ArrowDown" || event.key === "ArrowRight" ? 1 : -1;
    const current = entry.activeIndex ?? (step > 0 ? -1 : 0);
    const next =
      (current + step + entry.itemCount) % entry.itemCount;
    entry.setActive(next);
  });
  canvas.addEventListener("blur", () => {
    registry.get(canvas.id)?.setActive(null);
  });
  canvas.addEventListener("mouseleave", () => {
    registry.get(canvas.id)?.setActive(null);
  });
}

/* ------------------------------------------------------------------ */
/* Bar/column chart builder.                                           */
/* ------------------------------------------------------------------ */

interface BarSpec {
  canvas: HTMLCanvasElement;
  lang: string;
  labels: ChartLabels;
  title: string;
  subtitle: string;
  orientation: "horizontal" | "vertical";
  categories: string[];
  values: Array<number | null>;
  colorKeys: Array<ChartClassKey | "single">;
  formatValue: (value: number) => string;
  valueAxisTitle: string;
  categoryAxisTitle?: string;
  /** Fixed value-axis max (100 for scores); counts get headroom. */
  valueMax?: number;
  integerTicks?: boolean;
  percentTicks?: boolean;
  tableHeaders: string[];
  tiles?: Decoration["tiles"];
}

function buildBarChart(
  Chart: ChartCtor,
  spec: BarSpec,
  animate: boolean,
): void {
  const { canvas } = spec;
  registry.get(canvas.id)?.chart?.destroy();
  const colors = palette();
  const solid = spec.colorKeys.map((key) => colors[key]);
  const display: Array<string | CanvasPattern> = spec.colorKeys.map(
    (key, i) =>
      key === "notbee" ? hatchPattern(solid[i], colors.track) : solid[i],
  );
  const horizontal = spec.orientation === "horizontal";
  const maxValue = Math.max(0, ...spec.values.map((v) => v ?? 0));
  const axisMax =
    spec.valueMax ?? Math.max(1, Math.ceil(maxValue * 1.18));
  const tickStep = spec.integerTicks
    ? Math.max(1, Math.ceil(axisMax / 5))
    : undefined;

  const tableRows = spec.categories.map((category, i) => [
    category,
    spec.values[i] === null ? "\u2014" : spec.formatValue(spec.values[i]!),
  ]);
  const ariaSummary =
    `${spec.title}. ${spec.subtitle}. ` +
    spec.categories
      .map((category, i) => `${category}: ${tableRows[i][1]}`)
      .join("; ");

  let chart: ChartInstance;
  const entry: Registered = {
    chart: null,
    activeIndex: null,
    itemCount: spec.categories.length,
    rebuild: () => buildBarChart(Chart, spec, false),
    setActive: (index) => {
      if (entry.activeIndex === index) return;
      entry.activeIndex = index;
      const dataset = chart.data.datasets[0] as {
        backgroundColor: unknown;
      };
      dataset.backgroundColor = display.map((color, i) =>
        index === null || i === index ? color : withAlpha(solid[i], 0.45),
      );
      mirrorLegend(canvas, index);
      if (index === null) {
        chart.setActiveElements([]);
        chart.tooltip?.setActiveElements([], { x: 0, y: 0 });
      } else {
        const active = [{ datasetIndex: 0, index }];
        chart.setActiveElements(active);
        const element = chart.getDatasetMeta(0).data[index] as unknown as {
          x: number; y: number;
        };
        chart.tooltip?.setActiveElements(active, {
          x: element?.x ?? 0,
          y: element?.y ?? 0,
        });
      }
      chart.update("none");
    },
  };
  registry.set(canvas.id, entry);

  decorate(canvas, spec.labels, {
    title: spec.title,
    subtitle: spec.subtitle,
    ariaSummary,
    legend: spec.categories.map((label, i) => ({
      label,
      color: solid[i],
      hatched: spec.colorKeys[i] === "notbee",
    })),
    tableHeaders: spec.tableHeaders,
    tableRows,
    tiles: spec.tiles,
    onLegendHover: (index) => entry.setActive(index),
  });
  bindKeyboard(canvas);

  const valueScale = {
    beginAtZero: true,
    max: axisMax,
    title: { display: true, text: spec.valueAxisTitle, color: colors.axis },
    grid: { color: colors.grid },
    border: { color: colors.axis },
    ticks: {
      color: colors.axis,
      stepSize: tickStep,
      callback: (value: number | string) =>
        spec.percentTicks
          ? `${numberFormat(spec.lang, 0).format(Number(value))}%`
          : numberFormat(spec.lang, 0).format(Number(value)),
    },
  };
  const categoryScale = {
    title: spec.categoryAxisTitle
      ? { display: true, text: spec.categoryAxisTitle, color: colors.axis }
      : { display: false },
    grid: { display: false },
    border: { color: colors.axis },
    ticks: {
      color: colors.text,
      autoSkip: false,
      maxRotation: horizontal ? 0 : 45,
      font: { size: 11 },
    },
  };

  chart = new Chart(canvas, {
    type: "bar",
    data: {
      labels: spec.categories,
      datasets: [
        {
          label: spec.valueAxisTitle,
          data: spec.values,
          backgroundColor: display,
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
      indexAxis: horizontal ? "y" : "x",
      responsive: true,
      animation: { duration: entranceMs(canvas.id, animate) },
      layout: { padding: { right: horizontal ? 44 : 8, top: horizontal ? 4 : 22 } },
      interaction: { mode: "nearest", intersect: true },
      onHover: (_event: unknown, elements: Array<{ index: number; datasetIndex: number }>) => {
        entry.setActive(elements.length ? elements[0].index : null);
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            title: (items: Array<{ label?: string }>) => items[0]?.label ?? "",
            label: (item: { parsed: Record<string, number | null> }) =>
              item.parsed[horizontal ? "x" : "y"] === null
                ? ""
                : spec.formatValue(
                    Number(item.parsed[horizontal ? "x" : "y"]),
                  ),
          },
        },
      },
      scales: horizontal
        ? { x: valueScale, y: categoryScale }
        : { x: categoryScale, y: valueScale },
    },
    plugins: [
      {
        id: `apissight-track-${canvas.id}`,
        beforeDatasetsDraw(c: ChartInstance) {
          const meta = c.getDatasetMeta(0);
          const scale = horizontal ? c.scales.x : c.scales.y;
          const zero = scale.getPixelForValue(0);
          const end = scale.getPixelForValue(axisMax);
          const ctx = c.ctx;
          ctx.save();
          ctx.fillStyle = colors.track;
          for (const element of meta.data) {
            const bar = element as unknown as {
              x: number; y: number; width: number; height: number;
            };
            if (horizontal) {
              ctx.fillRect(zero, bar.y - bar.height / 2, end - zero, bar.height);
            } else {
              ctx.fillRect(bar.x - bar.width / 2, end, bar.width, zero - end);
            }
          }
          ctx.restore();
        },
      },
      {
        id: `apissight-values-${canvas.id}`,
        afterDatasetsDraw(c: ChartInstance) {
          const meta = c.getDatasetMeta(0);
          const ctx = c.ctx;
          ctx.save();
          ctx.fillStyle = colors.text;
          ctx.font = "600 12px system-ui, sans-serif";
          meta.data.forEach((element: unknown, i: number) => {
            const value = spec.values[i];
            if (value === null) return;
            const bar = element as unknown as { x: number; y: number };
            const text = spec.formatValue(value);
            if (horizontal) {
              ctx.textAlign = "left";
              ctx.textBaseline = "middle";
              ctx.fillText(text, bar.x + 6, bar.y);
            } else {
              ctx.textAlign = "center";
              ctx.textBaseline = "bottom";
              ctx.fillText(text, bar.x, bar.y - 4);
            }
          });
          ctx.restore();
        },
      },
    ],
  } as never);
  entry.chart = chart;
}

/* ------------------------------------------------------------------ */
/* Batch charts (ui.ts entry points, signature unchanged).            */
/* ------------------------------------------------------------------ */

function ensureFigure(
  grid: HTMLElement,
  canvasId: string,
): HTMLCanvasElement {
  const existing = document.getElementById(
    canvasId,
  ) as HTMLCanvasElement | null;
  if (existing) return existing;
  const figure = document.createElement("figure");
  figure.dataset.chartInjectedFigure = canvasId;
  const caption = document.createElement("figcaption");
  const canvas = document.createElement("canvas");
  canvas.id = canvasId;
  canvas.width = 300;
  canvas.height = 220;
  canvas.setAttribute("role", "img");
  figure.append(caption, canvas);
  grid.append(figure);
  return canvas;
}

export async function renderCharts(
  items: HistoryItem[],
  healthyKeyword: string,
  lang: DetectorLang | string = "en",
  options: ChartOptions = {},
): Promise<void> {
  const s = getDetectorStrings(lang);
  const labels = resolveLabels(lang, options.labels);
  const Chart = await loadChartJs();
  const threshold = options.threshold ?? 0.2;
  const countFmt = numberFormat(lang, 0);
  const scoreFmt = numberFormat(lang, 1);
  const asCount = (value: number): string => countFmt.format(value);
  const asScore = (value: number): string => `${scoreFmt.format(value)}%`;
  const className = (key: ChartClassKey, raw: string): string =>
    key === "notbee"
      ? labels.notHoneybeeTile
      : localizeStageLabel(2, raw, lang);

  const outcomesCanvas = document.getElementById(
    "chart-outcomes",
  ) as HTMLCanvasElement | null;
  const diseaseCanvas = document.getElementById(
    "chart-disease",
  ) as HTMLCanvasElement | null;
  const confidenceCanvas = document.getElementById(
    "chart-confidence",
  ) as HTMLCanvasElement | null;
  if (!outcomesCanvas && !diseaseCanvas && !confidenceCanvas) return;
  const grid =
    outcomesCanvas?.closest<HTMLElement>(".charts-grid") ??
    document.querySelector<HTMLElement>(".charts-grid");

  // 1. Results by top prediction (bars, sorted, zeros kept) + tiles.
  if (outcomesCanvas) {
    const counts = topPredictionCounts(items, healthyKeyword);
    const tiles = outcomeTiles(items, healthyKeyword);
    const colors = palette();
    buildBarChart(
      Chart,
      {
        canvas: outcomesCanvas,
        lang,
        labels,
        title: labels.topPredictionTitle,
        subtitle: fill(labels.topPredictionSubtitle, { n: items.length }),
        orientation: "horizontal",
        categories: counts.map((c) => className(c.key, c.label)),
        values: counts.map((c) => c.count),
        colorKeys: counts.map((c) => c.key),
        formatValue: asCount,
        valueAxisTitle: labels.imagesAxis,
        integerTicks: true,
        tableHeaders: [labels.classColumn, labels.countColumn],
        tiles: [
          { label: labels.healthyTile, value: asCount(tiles.healthy), color: colors.healthy },
          { label: labels.possibleDiseaseTile, value: asCount(tiles.possibleDisease), color: colors.dwv },
          { label: labels.notHoneybeeTile, value: asCount(tiles.notHoneybee), color: colors.notbee },
        ],
      },
      true,
    );
  }

  // 2. Above-threshold counts (bars only, never a doughnut).
  if (diseaseCanvas) {
    const counts = aboveThresholdCounts(items, threshold, healthyKeyword);
    buildBarChart(
      Chart,
      {
        canvas: diseaseCanvas,
        lang,
        labels,
        title: labels.aboveThresholdTitle,
        subtitle: fill(labels.aboveThresholdSubtitle, {
          n: items.length,
          threshold: countFmt.format(Math.round(threshold * 100)),
        }),
        orientation: "horizontal",
        categories: counts.map((c) => className(c.key, c.label)),
        values: counts.map((c) => c.count),
        colorKeys: counts.map((c) => c.key),
        formatValue: asCount,
        valueAxisTitle: labels.imagesAxis,
        integerTicks: true,
        tableHeaders: [labels.classColumn, labels.countColumn],
      },
      true,
    );
  }

  // 4. Average model score, 0-100 (never "accuracy").
  if (confidenceCanvas) {
    const averages = averageModelScores(items);
    buildBarChart(
      Chart,
      {
        canvas: confidenceCanvas,
        lang,
        labels,
        title: labels.averageModelScoreTitle,
        subtitle: fill(labels.averageModelScoreSubtitle, {
          n: averages.stage1.count,
          total: averages.stage2.count,
        }),
        orientation: "horizontal",
        categories: [s.chartStage1Avg, s.chartStage2Avg],
        values: [
          averages.stage1.averagePercent,
          averages.stage2.averagePercent,
        ],
        colorKeys: ["single", "single"],
        formatValue: asScore,
        valueAxisTitle: labels.scoreAxis,
        valueMax: 100,
        percentTicks: true,
        tableHeaders: [labels.classColumn, labels.scoreColumn],
      },
      true,
    );
  }

  if (!grid) return;

  // 5. Histogram of top scores, 10 bins over 0-100.
  const histogramCanvas = ensureFigure(grid, "chart-histogram");
  const bins = topScoreHistogram(items, 10);
  buildBarChart(
    Chart,
    {
      canvas: histogramCanvas,
      lang,
      labels,
      title: labels.histogramTitle,
      subtitle: fill(labels.histogramSubtitle, { n: items.length }),
      orientation: "vertical",
      categories: bins.map((bin) => bin.label),
      values: bins.map((bin) => bin.count),
      colorKeys: bins.map(() => "single" as const),
      formatValue: asCount,
      valueAxisTitle: labels.numberOfImagesAxis,
      categoryAxisTitle: labels.topScoreAxis,
      integerTicks: true,
      tableHeaders: [labels.binColumn, labels.countColumn],
    },
    true,
  );

  // 6. Analyses over time (columns/day, table under 7 days).
  const historyCanvas = ensureFigure(grid, "chart-history");
  await renderHistoryChart(historyCanvas, options.historyItems ?? items, {
    lang,
    labels: options.labels,
  });
}

export function clearCharts(): void {
  for (const [id, entry] of registry) {
    entry.chart?.destroy();
    const canvas = document.getElementById(id) as HTMLCanvasElement | null;
    if (canvas) {
      removeInjected(canvas);
      canvas.style.display = "";
      canvas.removeAttribute("aria-label");
    }
  }
  registry.clear();
  document
    .querySelectorAll("[data-chart-injected-figure]")
    .forEach((figure) => figure.remove());
}

/* ------------------------------------------------------------------ */
/* Standalone charts for result cards / history / video (integration).*/
/* ------------------------------------------------------------------ */

/**
 * 3. One image's class scores: horizontal bars, descending, fixed
 * 0-100 axis, value at the end of each bar. Call from a result card
 * with its own <canvas id="..."> (unique id per card).
 */
export async function renderClassScoresChart(
  canvas: HTMLCanvasElement,
  probabilities: StageProbabilities[] | null,
  options: StandaloneChartOptions = {},
): Promise<void> {
  const lang = options.lang ?? "en";
  const labels = resolveLabels(lang, options.labels);
  const Chart = await loadChartJs();
  const scores = classScores(probabilities, options.healthyKeyword);
  const scoreFmt = numberFormat(lang, 1);
  buildBarChart(
    Chart,
    {
      canvas,
      lang,
      labels,
      title: options.title ?? labels.classScoresTitle,
      subtitle: scores.length ? labels.classScoresSubtitle : labels.noData,
      orientation: "horizontal",
      categories: scores.map((score) =>
        localizeStageLabel(2, score.label, lang),
      ),
      values: scores.map((score) => score.scorePercent),
      colorKeys: scores.map((score) => score.key),
      formatValue: (value) => `${scoreFmt.format(value)}%`,
      valueAxisTitle: labels.scoreAxis,
      valueMax: 100,
      percentTicks: true,
      tableHeaders: [labels.classColumn, labels.scoreColumn],
    },
    true,
  );
}

/**
 * 6. Analyses over time into any canvas: columns per day, or a plain
 * table when the span is under 7 days. Returns which was shown.
 */
export async function renderHistoryChart(
  canvas: HTMLCanvasElement,
  items: ChartItem[],
  options: StandaloneChartOptions = {},
): Promise<"table" | "columns"> {
  const lang = options.lang ?? "en";
  const labels = resolveLabels(lang, options.labels);
  const Chart = await loadChartJs();
  const overTime = analysesOverTime(items);
  const countFmt = numberFormat(lang, 0);

  if (overTime.display === "table") {
    registry.get(canvas.id)?.chart?.destroy();
    const subtitle = fill(labels.historyTableSubtitle, {
      n: overTime.total,
    });
    const rows = overTime.days.map((day) => [
      day.date,
      countFmt.format(day.count),
    ]);
    const entry: Registered = {
      chart: null,
      activeIndex: null,
      itemCount: 0,
      rebuild: () => void renderHistoryChart(canvas, items, options),
      setActive: () => {},
    };
    registry.set(canvas.id, entry);
    decorate(canvas, labels, {
      title: options.title ?? labels.historyTitle,
      subtitle: overTime.days.length ? subtitle : labels.noData,
      ariaSummary:
        `${labels.historyTitle}. ${subtitle}. ` +
        rows.map((row) => `${row[0]}: ${row[1]}`).join("; "),
      legend: [],
      tableHeaders: [labels.dateColumn, labels.analysesAxis],
      tableRows: rows,
      tableOnly: true,
      onLegendHover: () => {},
    });
    return "table";
  }

  buildBarChart(
    Chart,
    {
      canvas,
      lang,
      labels,
      title: options.title ?? labels.historyTitle,
      subtitle: fill(labels.historySubtitle, { n: overTime.total }),
      orientation: "vertical",
      categories: overTime.days.map((day) => day.date.slice(5)),
      values: overTime.days.map((day) => day.count),
      colorKeys: overTime.days.map(() => "single" as const),
      formatValue: (value) => countFmt.format(value),
      valueAxisTitle: labels.analysesAxis,
      categoryAxisTitle: labels.dayAxis,
      integerTicks: true,
      tableHeaders: [labels.dateColumn, labels.analysesAxis],
    },
    true,
  );
  return "columns";
}

/**
 * 7. Optional video view: 4 Stage 2 score lines over time with markers
 * and direct end labels, 0-100. The hex strip itself stays in ui.ts;
 * videoStripData() (re-exported above) feeds it.
 */
export async function renderVideoStage2Chart(
  canvas: HTMLCanvasElement,
  items: ChartItem[],
  options: StandaloneChartOptions = {},
): Promise<void> {
  const lang = options.lang ?? "en";
  const labels = resolveLabels(lang, options.labels);
  const Chart = await loadChartJs();
  registry.get(canvas.id)?.chart?.destroy();
  const colors = palette();
  const series = videoStage2Series(items);
  const scoreFmt = numberFormat(lang, 1);
  const timeFmt = numberFormat(lang, 1);
  const title = options.title ?? labels.videoScoresTitle;
  const subtitle = fill(labels.videoScoresSubtitle, { n: items.length });
  const names = series.map((s) => localizeStageLabel(2, s.label, lang));

  let chart: ChartInstance;
  const entry: Registered = {
    chart: null,
    activeIndex: null,
    itemCount: series.length,
    rebuild: () => void renderVideoStage2Chart(canvas, items, options),
    setActive: (index) => {
      if (entry.activeIndex === index) return;
      entry.activeIndex = index;
      chart.data.datasets.forEach((dataset, i) => {
        const solid = colors[series[i].key];
        const dim = index !== null && i !== index;
        (dataset as { borderColor: string }).borderColor = dim
          ? withAlpha(solid, 0.45)
          : solid;
        (dataset as { backgroundColor: string }).backgroundColor = dim
          ? withAlpha(solid, 0.45)
          : solid;
      });
      mirrorLegend(canvas, index);
      chart.update("none");
    },
  };
  registry.set(canvas.id, entry);

  const timestamps = [
    ...new Set(series.flatMap((s) => s.points.map((p) => p.timestampSec))),
  ].sort((a, b) => a - b);
  decorate(canvas, labels, {
    title,
    subtitle,
    ariaSummary:
      `${title}. ${subtitle}. ` +
      series
        .map((s, i) => {
          const last = [...s.points]
            .reverse()
            .find((p) => p.scorePercent !== null);
          return `${names[i]}: ${
            last ? `${scoreFmt.format(last.scorePercent!)}%` : "\u2014"
          }`;
        })
        .join("; "),
    legend: series.map((s, i) => ({ label: names[i], color: colors[s.key] })),
    tableHeaders: [labels.timeAxis, ...names],
    tableRows: timestamps.map((t) => [
      timeFmt.format(t),
      ...series.map((s) => {
        const point = s.points.find((p) => p.timestampSec === t);
        return point?.scorePercent === null || point === undefined
          ? "\u2014"
          : `${scoreFmt.format(point.scorePercent)}%`;
      }),
    ]),
    onLegendHover: (index) => entry.setActive(index),
  });
  bindKeyboard(canvas);

  chart = new Chart(canvas, {
    type: "line",
    data: {
      datasets: series.map((s, i) => ({
        label: names[i],
        data: s.points.map((p) => ({ x: p.timestampSec, y: p.scorePercent })),
        borderColor: colors[s.key],
        backgroundColor: colors[s.key],
        borderWidth: 2,
        pointRadius: 3,
        pointHoverRadius: 5,
        spanGaps: false,
        tension: 0,
      })),
    },
    options: {
      responsive: true,
      animation: { duration: entranceMs(canvas.id, true) },
      layout: { padding: { right: 110, top: 8 } },
      interaction: { mode: "nearest", intersect: false },
      onHover: (_event: unknown, elements: Array<{ index: number; datasetIndex: number }>) => {
        entry.setActive(elements.length ? elements[0].datasetIndex : null);
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            title: (items: Array<{ parsed: { x: number } }>) =>
              `${labels.timeAxis}: ${timeFmt.format(Number(items[0]?.parsed.x ?? 0))}`,
            label: (item: { parsed: { y: number | null }; dataset: { label?: string } }) =>
              item.parsed.y === null
                ? ""
                : `${item.dataset.label}: ${scoreFmt.format(Number(item.parsed.y))}%`,
          },
        },
      },
      scales: {
        x: {
          type: "linear",
          title: { display: true, text: labels.timeAxis, color: colors.axis },
          grid: { color: colors.grid },
          border: { color: colors.axis },
          ticks: {
            color: colors.axis,
            callback: (value: number | string) =>
              numberFormat(lang, 0).format(Number(value)),
          },
        },
        y: {
          beginAtZero: true,
          max: 100,
          title: { display: true, text: labels.scoreAxis, color: colors.axis },
          grid: { color: colors.grid },
          border: { color: colors.axis },
          ticks: {
            color: colors.axis,
            stepSize: 25,
            callback: (value: number | string) =>
              `${numberFormat(lang, 0).format(Number(value))}%`,
          },
        },
      },
    },
    plugins: [
      {
        id: `apissight-direct-labels-${canvas.id}`,
        afterDatasetsDraw(c: ChartInstance) {
          const ctx = c.ctx;
          ctx.save();
          ctx.font = "600 11px system-ui, sans-serif";
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          c.data.datasets.forEach((dataset: { data: unknown }, i: number) => {
            const meta = c.getDatasetMeta(i);
            const points = (dataset.data as Array<{ y: number | null }>)
              .map((point, index) => ({ point, index }))
              .filter(({ point }) => point.y !== null);
            const last = points[points.length - 1];
            if (!last) return;
            const element = meta.data[last.index] as unknown as {
              x: number; y: number;
            };
            ctx.fillStyle = colors[series[i].key];
            ctx.fillText(names[i], element.x + 8, element.y);
          });
          ctx.restore();
        },
      },
    ],
  } as never);
  entry.chart = chart;
}
