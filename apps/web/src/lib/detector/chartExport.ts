/**
 * Chart exports (Stage 1, item E): PNG at 2x, standalone SVG, CSV, a
 * store-only ZIP of all three per chart, and a PDF report.
 *
 * One scene model feeds both renderers: buildChartScene() lays a chart
 * out as rects/lines/texts at 960px wide, sceneToSvg() serialises it
 * (pure SVG text, direction="rtl" for Urdu labels, plot stays LTR), and
 * sceneToPngBlob() paints the same scene on a canvas with the site font
 * stack after document.fonts.ready. No external requests, no new
 * dependency: the ZIP writer is store-only (method 0) with a local
 * CRC32, and the PDF reuses the jsPDF approach from exports.ts (Urdu
 * falls back to English there, like the results PDF).
 *
 * Every export carries the title, the counted subtitle (n / threshold),
 * labels and values, and a footer with model version, date,
 * "Model prediction, not a diagnosis" and ApisSight as the only brand.
 */
import type { ChartClassKey } from "./chartData.ts";

export type ChartExportBackground = "light" | "current" | "transparent";
export type ChartExportFormat = "png" | "svg" | "csv";

export interface ChartExportRow {
  /** Short label drawn on the chart. */
  label: string;
  /** Long label for tooltip/table/CSV; defaults to label. */
  longLabel?: string;
  value: number | null;
  valueText: string;
  colorKey: ChartClassKey | "single";
  hatched?: boolean;
}

export interface ChartExportSeries {
  label: string;
  longLabel?: string;
  colorKey: ChartClassKey | "single";
  points: Array<{ x: number; y: number | null }>;
}

export interface ChartExportData {
  /** Stable slug used in file names, e.g. "top-prediction". */
  name: string;
  title: string;
  subtitle: string;
  kind: "bars" | "columns" | "line";
  rows: ChartExportRow[];
  series?: ChartExportSeries[];
  /** Axis title for the value axis (bars/columns) or y axis (line). */
  valueAxisTitle: string;
  /** Category/x axis title, when the chart has one. */
  categoryAxisTitle?: string;
  /** Fixed value-axis max (100 for scores); counts get headroom. */
  valueMax?: number;
  percentTicks?: boolean;
  integerTicks?: boolean;
  tableHeaders: string[];
  tableRows: string[][];
  /** English twin for the PDF report when the interface is Urdu. */
  pdfData?: ChartExportData;
}

export interface ChartPalette {
  healthy: string;
  dwv: string;
  varroa: string;
  chalkbrood: string;
  notbee: string;
  unknown: string;
  single: string;
  track: string;
  grid: string;
  axis: string;
  text: string;
  surface: string;
}

export const LIGHT_CHART_PALETTE: ChartPalette = {
  healthy: "#009E73", dwv: "#D55E00", varroa: "#0072B2",
  chalkbrood: "#CC79A7", notbee: "#4A5058", unknown: "#4A5058",
  single: "#B26A00", track: "#EFE3CC", grid: "#D9CCB2",
  axis: "#6B5A47", text: "#2A1D12", surface: "#FFFDF8",
};

export const DARK_CHART_PALETTE: ChartPalette = {
  healthy: "#3DDC97", dwv: "#FF8A3D", varroa: "#4FA3F7",
  chalkbrood: "#F0B4DA", notbee: "#8A8F98", unknown: "#8A8F98",
  single: "#FFB93B", track: "#3A2E1D", grid: "#4A3C28",
  axis: "#B9A98F", text: "#F3E9D7", surface: "#14100B",
};

export interface ChartExportTheme {
  /** Null means transparent (no background rect is painted). */
  background: string | null;
  palette: ChartPalette;
}

/**
 * Resolve the export background setting. "light" always paints the light
 * palette on the light surface (the default), "current" uses the live
 * palette (CSS vars, passed in by charts.ts), "transparent" paints no
 * background but keeps the current text/axis colours.
 */
export function resolveChartExportTheme(
  background: ChartExportBackground,
  current: ChartPalette,
): ChartExportTheme {
  if (background === "light") {
    return { background: LIGHT_CHART_PALETTE.surface, palette: LIGHT_CHART_PALETTE };
  }
  if (background === "transparent") {
    return { background: null, palette: current };
  }
  return { background: current.surface, palette: current };
}

export function normalizeChartExportBackground(
  value: unknown,
): ChartExportBackground {
  return value === "current" || value === "transparent" ? value : "light";
}

/** Site font stack for exported text (matches --font-body/--font-urdu). */
export function chartFontStack(lang: string): string {
  return lang === "ur"
    ? '"Noto Naskh Arabic", "Inter", system-ui, -apple-system, "Segoe UI", sans-serif'
    : '"Inter", system-ui, -apple-system, "Segoe UI", sans-serif';
}

/** apissight-chart-<name>-<YYYYMMDD-HHmm>.<ext> in local time. */
export function chartExportFileName(
  name: string,
  ext: string,
  date: Date = new Date(),
): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const stamp =
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}` +
    `-${pad(date.getHours())}${pad(date.getMinutes())}`;
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `apissight-chart-${slug}-${stamp}.${ext}`;
}

/* ------------------------------------------------------------------ */
/* Scene model: one layout, SVG + canvas renderers.                    */
/* ------------------------------------------------------------------ */

export type SceneNode =
  | { kind: "rect"; x: number; y: number; w: number; h: number; fill: string; rx?: number; hatched?: boolean; hatchColor?: string; title?: string }
  | { kind: "line"; x1: number; y1: number; x2: number; y2: number; stroke: string; width?: number; dash?: string }
  | { kind: "polyline"; points: Array<[number, number]>; stroke: string; width?: number }
  | { kind: "circle"; cx: number; cy: number; r: number; fill: string }
  | {
      kind: "text"; x: number; y: number; text: string; size: number;
      fill: string; weight?: number; anchor?: "start" | "middle" | "end";
      dir?: "ltr" | "rtl"; title?: string;
    };

export interface ChartScene {
  width: number;
  height: number;
  background: string | null;
  nodes: SceneNode[];
}

export interface ChartExportOptions {
  lang: string;
  theme: ChartExportTheme;
  /** Footer line: model version + date + notice + ApisSight. */
  footer: string;
}

const SCENE_WIDTH = 960;
const MARGIN = 40;

/** Rough text width estimate for wrapping (no DOM measurement needed). */
function estimateWidth(text: string, size: number): number {
  let width = 0;
  for (const ch of text) {
    width += /[\u0600-\u06FF]/.test(ch) ? size * 0.58 : size * 0.52;
  }
  return width;
}

function wrapText(text: string, size: number, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && estimateWidth(candidate, size) > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

function tickValues(max: number, integer: boolean): number[] {
  if (max === 100) return [0, 50, 100];
  const step = integer ? Math.max(1, Math.ceil(max / 4)) : max / 4;
  const ticks: number[] = [];
  for (let v = 0; v <= max + 0.001; v += step) ticks.push(Math.round(v * 100) / 100);
  return ticks;
}

export function buildChartScene(
  data: ChartExportData,
  options: ChartExportOptions,
): ChartScene {
  const { palette } = options.theme;
  const rtl = options.lang === "ur";
  const nodes: SceneNode[] = [];
  const contentWidth = SCENE_WIDTH - MARGIN * 2;
  let y = MARGIN;

  const text = (
    x: number, yy: number, value: string, size: number, fill: string,
    extra: Partial<Extract<SceneNode, { kind: "text" }>> = {},
  ) => {
    nodes.push({
      kind: "text", x, y: yy, text: value, size, fill,
      anchor: rtl ? "end" : "start", dir: rtl ? "rtl" : "ltr", ...extra,
    });
  };
  const headX = rtl ? SCENE_WIDTH - MARGIN : MARGIN;

  for (const line of wrapText(data.title, 26, contentWidth)) {
    y += 30;
    text(headX, y, line, 26, palette.text, { weight: 700 });
  }
  for (const line of wrapText(data.subtitle, 17, contentWidth)) {
    y += 24;
    text(headX, y, line, 17, palette.axis);
  }
  y += 26;
  const plotTop = y;

  if (data.kind === "bars") {
    const labelW = 300;
    const valueW = 110;
    const trackW = contentWidth - labelW - valueW - 24;
    // Plot stays LTR; in Urdu the label column moves to the right and
    // the value to the left, mirroring the DOM bar rows.
    const labelX = rtl ? SCENE_WIDTH - MARGIN : MARGIN;
    const trackX = rtl ? MARGIN + valueW + 12 : MARGIN + labelW + 12;
    const valueX = rtl ? MARGIN + valueW : SCENE_WIDTH - MARGIN;
    const maxValue = Math.max(0, ...data.rows.map((r) => r.value ?? 0));
    const axisMax = data.valueMax ?? Math.max(1, Math.ceil(maxValue * 1.18));
    const rowH = 44;
    for (const row of data.rows) {
      const labelLines = wrapText(row.label, 17, labelW - 8).slice(0, 2);
      const rowY = y;
      labelLines.forEach((line, i) => {
        text(labelX + (rtl ? 0 : 0), rowY + 22 + i * 20 - (labelLines.length - 1) * 10,
          line, 17, palette.text, {
            anchor: rtl ? "end" : "start",
            title: row.longLabel && row.longLabel !== row.label ? row.longLabel : undefined,
          });
      });
      nodes.push({
        kind: "rect", x: trackX, y: rowY + 6, w: trackW, h: 20,
        fill: palette.track, rx: 4,
      });
      const frac = row.value === null ? 0 : Math.min(1, Math.max(0, row.value / axisMax));
      if (frac > 0) {
        nodes.push({
          kind: "rect", x: trackX, y: rowY + 6, w: Math.max(3, trackW * frac), h: 20,
          fill: palette[row.colorKey], rx: 4,
          hatched: row.hatched, hatchColor: palette.track,
          title: `${row.longLabel ?? row.label}: ${row.valueText}`,
        });
      }
      nodes.push({
        kind: "text", x: valueX, y: rowY + 22, text: row.valueText, size: 17,
        fill: palette.text, weight: 650, anchor: rtl ? "end" : "end", dir: "ltr",
      });
      y += rowH;
    }
    // Axis ticks under the track (LTR plot in every language).
    for (const tick of tickValues(axisMax, Boolean(data.integerTicks))) {
      const tx = trackX + (tick / axisMax) * trackW;
      nodes.push({
        kind: "line", x1: tx, y1: y + 2, x2: tx, y2: y + 8,
        stroke: palette.axis, width: 1,
      });
      nodes.push({
        kind: "text", x: tx, y: y + 26,
        text: data.percentTicks ? `${tick}%` : String(tick),
        size: 14, fill: palette.axis, anchor: "middle", dir: "ltr",
      });
    }
    y += 40;
  } else if (data.kind === "columns") {
    const plotH = 340;
    const axisW = 64;
    const plotX = MARGIN + axisW;
    const plotW = contentWidth - axisW;
    const maxValue = Math.max(0, ...data.rows.map((r) => r.value ?? 0));
    const axisMax = data.valueMax ?? Math.max(1, Math.ceil(maxValue * 1.18));
    for (const tick of tickValues(axisMax, Boolean(data.integerTicks))) {
      const ty = plotTop + plotH - (tick / axisMax) * plotH;
      nodes.push({
        kind: "line", x1: plotX, y1: ty, x2: plotX + plotW, y2: ty,
        stroke: palette.grid, width: 1,
      });
      nodes.push({
        kind: "text", x: plotX - 10, y: ty + 5,
        text: data.percentTicks ? `${tick}%` : String(tick),
        size: 14, fill: palette.axis, anchor: "end", dir: "ltr",
      });
    }
    const slot = plotW / Math.max(1, data.rows.length);
    const barW = Math.min(72, slot * 0.68);
    data.rows.forEach((row, i) => {
      const cx = plotX + slot * i + slot / 2;
      const frac = row.value === null ? 0 : Math.min(1, Math.max(0, row.value / axisMax));
      const h = frac * plotH;
      nodes.push({
        kind: "rect", x: cx - barW / 2, y: plotTop + plotH - h, w: barW, h,
        fill: palette[row.colorKey], rx: 4,
        hatched: row.hatched, hatchColor: palette.track,
        title: `${row.longLabel ?? row.label}: ${row.valueText}`,
      });
      if (row.value !== null && row.value !== 0) {
        nodes.push({
          kind: "text", x: cx, y: plotTop + plotH - h - 8, text: row.valueText,
          size: 15, fill: palette.text, weight: 650, anchor: "middle", dir: "ltr",
        });
      }
      if (data.name === "top-scores") return; // boundary ticks below
      wrapText(row.label, 14, slot - 4).slice(0, 2).forEach((line, li) => {
        nodes.push({
          kind: "text", x: cx, y: plotTop + plotH + 22 + li * 17, text: line,
          size: 14, fill: palette.text, anchor: "middle",
          dir: rtl ? "rtl" : "ltr",
          title: row.longLabel && row.longLabel !== row.label ? row.longLabel : undefined,
        });
      });
    });
    if (data.name === "top-scores") {
      // Score axis boundaries 0,20,...,100 under the bin edges.
      for (let tick = 0; tick <= 100; tick += 20) {
        nodes.push({
          kind: "text", x: plotX + (tick / 100) * plotW,
          y: plotTop + plotH + 22, text: String(tick),
          size: 14, fill: palette.text, anchor: "middle", dir: "ltr",
        });
      }
    }
    y = plotTop + plotH + 44;
  } else {
    // Line chart (video Stage 2 scores over time), gaps preserved.
    const series = data.series ?? [];
    const plotH = 340;
    const axisW = 64;
    const plotX = MARGIN + axisW;
    const plotW = contentWidth - axisW;
    const xs = series.flatMap((s) => s.points.map((p) => p.x));
    const xMax = Math.max(1, ...xs);
    for (const tick of [0, 25, 50, 75, 100]) {
      const ty = plotTop + plotH - (tick / 100) * plotH;
      nodes.push({
        kind: "line", x1: plotX, y1: ty, x2: plotX + plotW, y2: ty,
        stroke: palette.grid, width: 1,
      });
      nodes.push({
        kind: "text", x: plotX - 10, y: ty + 5, text: `${tick}%`,
        size: 14, fill: palette.axis, anchor: "end", dir: "ltr",
      });
    }
    for (const s of series) {
      let segment: Array<[number, number]> = [];
      const flush = () => {
        if (segment.length > 1) {
          nodes.push({
            kind: "polyline", points: segment,
            stroke: palette[s.colorKey], width: 3,
          });
        }
        segment = [];
      };
      for (const point of s.points) {
        if (point.y === null) {
          flush();
          continue;
        }
        const px = plotX + (point.x / xMax) * plotW;
        const py = plotTop + plotH - (Math.min(100, Math.max(0, point.y)) / 100) * plotH;
        segment.push([px, py]);
        nodes.push({ kind: "circle", cx: px, cy: py, r: 4, fill: palette[s.colorKey] });
      }
      flush();
    }
    for (const tick of tickValues(xMax, false)) {
      const tx = plotX + (tick / xMax) * plotW;
      nodes.push({
        kind: "text", x: tx, y: plotTop + plotH + 24, text: String(tick),
        size: 14, fill: palette.axis, anchor: "middle", dir: "ltr",
      });
    }
    y = plotTop + plotH + 52;
    if (data.categoryAxisTitle) {
      text(headX, y, data.categoryAxisTitle, 15, palette.axis);
      y += 24;
    }
    // Legend with short names, wrapping across the width.
    let legendX = rtl ? SCENE_WIDTH - MARGIN : MARGIN;
    for (const s of series) {
      const labelW = estimateWidth(s.label, 15) + 34;
      if (!rtl && legendX + labelW > SCENE_WIDTH - MARGIN) {
        legendX = MARGIN;
        y += 26;
      }
      if (rtl && legendX - labelW < MARGIN) {
        legendX = SCENE_WIDTH - MARGIN;
        y += 26;
      }
      const swatchX = rtl ? legendX - 18 : legendX;
      nodes.push({
        kind: "rect", x: swatchX, y: y - 13, w: 18, h: 14,
        fill: palette[s.colorKey], rx: 3,
      });
      text(rtl ? legendX - 26 : legendX + 26, y, s.label, 15, palette.text, {
        anchor: rtl ? "end" : "start",
        title: s.longLabel && s.longLabel !== s.label ? s.longLabel : undefined,
      });
      legendX += rtl ? -labelW : labelW;
    }
    y += 14;
    text(headX, y + 16, data.valueAxisTitle, 15, palette.axis);
    y += 26;
  }

  y += 18;
  nodes.push({
    kind: "line", x1: MARGIN, y1: y, x2: SCENE_WIDTH - MARGIN, y2: y,
    stroke: palette.grid, width: 1,
  });
  for (const line of wrapText(options.footer, 14, contentWidth)) {
    y += 22;
    text(headX, y, line, 14, palette.axis);
  }
  return {
    width: SCENE_WIDTH,
    height: Math.ceil(y + MARGIN - 8),
    background: options.theme.background,
    nodes,
  };
}

/* ------------------------------------------------------------------ */
/* SVG renderer (pure text, no foreignObject, no external refs).       */
/* ------------------------------------------------------------------ */

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function sceneToSvg(scene: ChartScene, lang: string, title: string): string {
  const rtl = lang === "ur";
  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${scene.width}" height="${scene.height}" viewBox="0 0 ${scene.width} ${scene.height}" role="img" aria-label="${escapeXml(title)}" font-family="${escapeXml(chartFontStack(lang))}">`,
    `<title>${escapeXml(title)}</title>`,
    `<defs><pattern id="apissight-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="transparent"/><rect width="3" height="8" fill="#ffffff" fill-opacity="0.45"/></pattern></defs>`,
  ];
  if (scene.background) {
    parts.push(
      `<rect data-chart-background="true" x="0" y="0" width="${scene.width}" height="${scene.height}" fill="${scene.background}"/>`,
    );
  }
  for (const node of scene.nodes) {
    if (node.kind === "rect") {
      const titleTag = node.title ? `<title>${escapeXml(node.title)}</title>` : "";
      parts.push(
        `<rect x="${node.x}" y="${node.y}" width="${node.w}" height="${node.h}" rx="${node.rx ?? 0}" fill="${node.fill}">${titleTag}</rect>`,
      );
      if (node.hatched) {
        parts.push(
          `<rect x="${node.x}" y="${node.y}" width="${node.w}" height="${node.h}" rx="${node.rx ?? 0}" fill="url(#apissight-hatch)"/>`,
        );
      }
    } else if (node.kind === "line") {
      parts.push(
        `<line x1="${node.x1}" y1="${node.y1}" x2="${node.x2}" y2="${node.y2}" stroke="${node.stroke}" stroke-width="${node.width ?? 1}"${node.dash ? ` stroke-dasharray="${node.dash}"` : ""}/>`,
      );
    } else if (node.kind === "polyline") {
      parts.push(
        `<polyline fill="none" stroke="${node.stroke}" stroke-width="${node.width ?? 2}" points="${node.points.map(([x, yy]) => `${x},${yy}`).join(" ")}"/>`,
      );
    } else if (node.kind === "circle") {
      parts.push(`<circle cx="${node.cx}" cy="${node.cy}" r="${node.r}" fill="${node.fill}"/>`);
    } else {
      const anchor = node.anchor ?? (rtl ? "end" : "start");
      const titleTag = node.title ? `<title>${escapeXml(node.title)}</title>` : "";
      parts.push(
        `<text x="${node.x}" y="${node.y}" font-size="${node.size}" font-weight="${node.weight ?? 400}" fill="${node.fill}" text-anchor="${anchor}" direction="${node.dir ?? (rtl ? "rtl" : "ltr")}" unicode-bidi="plaintext" style="font-variant-numeric: tabular-nums">${titleTag}${escapeXml(node.text)}</text>`,
      );
    }
  }
  parts.push("</svg>");
  return parts.join("\n");
}

export function buildChartSvg(
  data: ChartExportData,
  options: ChartExportOptions,
): string {
  return sceneToSvg(buildChartScene(data, options), options.lang, data.title);
}

/* ------------------------------------------------------------------ */
/* CSV: comment header (title/subtitle/footer) + the table itself.      */
/* ------------------------------------------------------------------ */

function csvCell(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function buildChartCsv(
  data: ChartExportData,
  options: { footer: string },
): string {
  const lines = [
    `# ${data.title}`,
    `# ${data.subtitle}`,
    `# ${options.footer}`,
    data.tableHeaders.map(csvCell).join(","),
    ...data.tableRows.map((row) => row.map(csvCell).join(",")),
  ];
  return lines.join("\n");
}

/* ------------------------------------------------------------------ */
/* PNG: paint the scene on canvas at 2x with the site font stack.      */
/* ------------------------------------------------------------------ */

export async function sceneToPngBlob(
  scene: ChartScene,
  lang: string,
  scale = 2,
): Promise<Blob> {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }
  const canvas = document.createElement("canvas");
  canvas.width = scene.width * scale;
  canvas.height = scene.height * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas context unavailable.");
  ctx.scale(scale, scale);
  if (scene.background) {
    ctx.fillStyle = scene.background;
    ctx.fillRect(0, 0, scene.width, scene.height);
  }
  const fontStack = chartFontStack(lang);
  for (const node of scene.nodes) {
    if (node.kind === "rect") {
      ctx.fillStyle = node.fill;
      ctx.beginPath();
      ctx.roundRect(node.x, node.y, node.w, node.h, node.rx ?? 0);
      ctx.fill();
      if (node.hatched) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(node.x, node.y, node.w, node.h, node.rx ?? 0);
        ctx.clip();
        ctx.strokeStyle = node.hatchColor ?? "#ffffff";
        ctx.lineWidth = 3;
        for (let hx = node.x - node.h; hx < node.x + node.w; hx += 8) {
          ctx.beginPath();
          ctx.moveTo(hx, node.y + node.h);
          ctx.lineTo(hx + node.h, node.y);
          ctx.stroke();
        }
        ctx.restore();
      }
    } else if (node.kind === "line") {
      ctx.strokeStyle = node.stroke;
      ctx.lineWidth = node.width ?? 1;
      ctx.setLineDash(node.dash ? node.dash.split(" ").map(Number) : []);
      ctx.beginPath();
      ctx.moveTo(node.x1, node.y1);
      ctx.lineTo(node.x2, node.y2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (node.kind === "polyline") {
      ctx.strokeStyle = node.stroke;
      ctx.lineWidth = node.width ?? 2;
      ctx.beginPath();
      node.points.forEach(([x, yy], i) => {
        if (i === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      });
      ctx.stroke();
    } else if (node.kind === "circle") {
      ctx.fillStyle = node.fill;
      ctx.beginPath();
      ctx.arc(node.cx, node.cy, node.r, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = node.fill;
      ctx.font = `${node.weight ?? 400} ${node.size}px ${fontStack}`;
      ctx.textAlign =
        node.anchor === "middle" ? "center" : node.anchor === "end" ? "right" : "left";
      ctx.textBaseline = "alphabetic";
      ctx.direction = node.dir ?? (lang === "ur" ? "rtl" : "ltr");
      ctx.fillText(node.text, node.x, node.y);
    }
  }
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("PNG export failed."));
    }, "image/png");
  });
}

export async function buildChartPngBlob(
  data: ChartExportData,
  options: ChartExportOptions,
): Promise<Blob> {
  return sceneToPngBlob(buildChartScene(data, options), options.lang, 2);
}

/* ------------------------------------------------------------------ */
/* Store-only ZIP (no compression, local CRC32, no dependency).        */
/* ------------------------------------------------------------------ */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export interface ZipEntry {
  name: string;
  data: Uint8Array;
}

export function buildStoreZip(
  entries: ZipEntry[],
  date: Date = new Date(),
): Uint8Array {
  const encoder = new TextEncoder();
  const dosTime =
    (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
  const dosDate =
    ((Math.max(1980, date.getFullYear()) - 1980) << 9) |
    ((date.getMonth() + 1) << 5) |
    date.getDate();
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  const push = (chunk: Uint8Array) => {
    chunks.push(chunk);
    offset += chunk.length;
  };
  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const crc = crc32(entry.data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true); // UTF-8 names
    local.setUint16(8, 0, true); // store
    local.setUint16(10, dosTime, true);
    local.setUint16(12, dosDate, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, entry.data.length, true);
    local.setUint32(22, entry.data.length, true);
    local.setUint16(26, nameBytes.length, true);
    local.setUint16(28, 0, true);
    const localOffset = offset;
    push(new Uint8Array(local.buffer));
    push(nameBytes);
    push(entry.data);

    const header = new DataView(new ArrayBuffer(46));
    header.setUint32(0, 0x02014b50, true);
    header.setUint16(4, 20, true);
    header.setUint16(6, 20, true);
    header.setUint16(8, 0x0800, true);
    header.setUint16(10, 0, true);
    header.setUint16(12, dosTime, true);
    header.setUint16(14, dosDate, true);
    header.setUint32(16, crc, true);
    header.setUint32(20, entry.data.length, true);
    header.setUint32(24, entry.data.length, true);
    header.setUint16(28, nameBytes.length, true);
    header.setUint32(42, localOffset, true);
    central.push(new Uint8Array(header.buffer), nameBytes);
  }
  const centralStart = offset;
  for (const chunk of central) push(chunk);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, entries.length, true);
  end.setUint16(10, entries.length, true);
  end.setUint32(12, offset - centralStart, true);
  end.setUint32(16, centralStart, true);
  push(new Uint8Array(end.buffer));

  const out = new Uint8Array(offset);
  let cursor = 0;
  for (const chunk of chunks) {
    out.set(chunk, cursor);
    cursor += chunk.length;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* PDF report: one chart per page, jsPDF like exports.ts.              */
/* ------------------------------------------------------------------ */

export async function buildChartsPdfBytes(
  charts: ChartExportData[],
  options: ChartExportOptions & { reportTitle: string },
): Promise<ArrayBuffer> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentW = pageWidth - margin * 2;
  // Transparent exports sit on the white PDF page: paint them with the
  // light palette so text stays readable.
  const theme: ChartExportTheme = options.theme.background
    ? options.theme
    : { background: "#ffffff", palette: LIGHT_CHART_PALETTE };

  for (let i = 0; i < charts.length; i += 1) {
    const chart = charts[i];
    if (i > 0) doc.addPage();
    let y = 16;
    if (i === 0) {
      doc.setFontSize(16);
      doc.text(options.reportTitle, margin, y);
      y += 8;
    }
    doc.setFontSize(13);
    doc.text(doc.splitTextToSize(chart.title, contentW), margin, y);
    y += 6;
    doc.setFontSize(9);
    const subtitleLines = doc.splitTextToSize(chart.subtitle, contentW);
    doc.text(subtitleLines, margin, y);
    y += 4.5 * subtitleLines.length + 3;

    const scene = buildChartScene(chart, { ...options, theme });
    const png = await sceneToPngBlob(scene, options.lang, 2);
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("PDF export failed."));
      reader.readAsDataURL(png);
    });
    const imageH = (contentW * scene.height) / scene.width;
    doc.addImage(dataUrl, "PNG", margin, y, contentW, imageH);
    y += imageH + 8;

    // The same numbers as the chart table.
    doc.setFontSize(9);
    const colW = contentW / Math.max(1, chart.tableHeaders.length);
    const row = (cells: string[], bold: boolean) => {
      if (y > pageHeight - 18) {
        doc.addPage();
        y = 16;
      }
      doc.setFont("helvetica", bold ? "bold" : "normal");
      cells.forEach((cell, ci) => {
        doc.text(
          doc.splitTextToSize(cell, colW - 3),
          margin + ci * colW,
          y,
        );
      });
      y += 5.5;
    };
    row(chart.tableHeaders, true);
    for (const cells of chart.tableRows) row(cells, false);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(
      doc.splitTextToSize(options.footer, contentW),
      margin,
      pageHeight - 10,
    );
  }
  return doc.output("arraybuffer");
}
