/**
 * Exports for detector results. Every export carries the model version and
 * the export timestamp, and states that results are decision support only.
 * Spreadsheet and PDF libraries load on demand, only when used.
 *
 * The build* functions return file contents without touching the DOM, so
 * tests can check export contents exactly. The export* functions download
 * those contents in the browser.
 *
 * Localisation (D3): headers, notices, sheet names and Yes/No follow the
 * page language (optional last argument, English by default). Raw model
 * labels are preserved unchanged in every format. The PDF is the one
 * exception for Urdu: jsPDF's standard Helvetica is WinAnsi-encoded with
 * no Arabic shaping, so Urdu text renders as mojibake (verified by
 * generating a PDF and extracting its text). Urdu pages therefore export
 * the PDF in English, and DetectorPage shows a visible Urdu note saying
 * so. German umlauts are in WinAnsi and render correctly, so the German
 * PDF is fully localised (localised label name plus the raw label).
 */
import type { HistoryItem } from "@apissight/core";
import {
  getDetectorStrings,
  localizeStageLabel,
  normalizeDetectorLang,
  type DetectorLang,
} from "./strings.ts";
import { classesAboveThreshold, normalizeThreshold } from "./threshold.ts";
import { decisionFor } from "./decision.ts";
import { formatTimestamp, snapshotFileName } from "./video.ts";

/** Snapshot queue/export file name ("clip @ 0:12.png"); see video.ts. */
export { snapshotFileName };

/**
 * Video column headers. These keys belong in strings.ts (next D2b step);
 * until they land there, exports fall back to the translations below so
 * German/Urdu exports are already correct. Once strings.ts defines
 * exportVideo / exportVideoTimestamp / exportPdfVideo, those values win
 * automatically and this fallback can be deleted.
 */
interface VideoExportStrings {
  exportVideo?: string;
  exportVideoTimestamp?: string;
  exportPdfVideo?: (name: string, time: string) => string;
}
const VIDEO_EXPORT_FALLBACK: Record<DetectorLang, Required<VideoExportStrings>> = {
  en: {
    exportVideo: "Video",
    exportVideoTimestamp: "Video timestamp",
    exportPdfVideo: (name, time) => `Video: ${name} at ${time}`,
  },
  de: {
    exportVideo: "Video",
    exportVideoTimestamp: "Video-Zeitpunkt",
    exportPdfVideo: (name, time) => `Video: ${name} bei ${time}`,
  },
  ur: {
    exportVideo: "ویڈیو",
    exportVideoTimestamp: "ویڈیو کا وقت",
    exportPdfVideo: (name, time) => `ویڈیو: ${name}، ${time} پر`,
  },
};
function videoExportStrings(lang: DetectorLang | string): Required<VideoExportStrings> {
  const normalized = normalizeDetectorLang(lang);
  const fromStrings = getDetectorStrings(normalized) as VideoExportStrings;
  const fallback = VIDEO_EXPORT_FALLBACK[normalized];
  return {
    exportVideo: fromStrings.exportVideo ?? fallback.exportVideo,
    exportVideoTimestamp:
      fromStrings.exportVideoTimestamp ?? fallback.exportVideoTimestamp,
    exportPdfVideo: fromStrings.exportPdfVideo ?? fallback.exportPdfVideo,
  };
}

/** Stage 2 raw labels, for stable probability columns even in a batch of
 * invalid images (which have no Stage 2 probabilities). */
export const STAGE2_RAW_LABELS = [
  "0 Healthy Honey Bee or Healthy Beehive",
  "1 Deformed Wing Virus (DWV)",
  "2 Varroa Mite Infestation",
  "3 Chalkbrood Disease",
];

/** One export row, keyed by the localised column header. */
export type ExportRow = Record<string, string>;

export function rowsFromItems(
  items: HistoryItem[],
  lang: DetectorLang | string = "en",
  threshold = 0.2,
): ExportRow[] {
  const s = getDetectorStrings(lang);
  const video = videoExportStrings(lang);
  const t = normalizeThreshold(threshold);
  return items.map((item) => {
    const above = classesAboveThreshold(item.stage2Probabilities, t);
    const row: ExportRow = {
      [s.exportFile]: item.file,
      [s.exportAnalysed]: item.analysedAt,
      [s.exportStage1Label]: item.stage1,
      [s.exportStage1Confidence]: item.stage1Confidence.toFixed(3),
      [s.exportValidImage]: item.valid ? s.exportYes : s.exportNo,
      [s.exportStage2Label]: item.stage2 ?? s.exportSkippedInvalid,
      [s.exportStage2Confidence]:
        item.stage2Confidence === null ? "" : item.stage2Confidence.toFixed(3),
      // D2a: top prediction stays the official result; the threshold list
      // is display information with the threshold that produced it.
      [s.exportTopPrediction]: item.stage2 ?? item.stage1,
      [s.exportTopScore]: (item.stage2Confidence ?? item.stage1Confidence).toFixed(3),
      [s.exportClassesAbove]: above
        .map((entry) => `${entry.rawLabel} ${(entry.probability * 100).toFixed(1)}%`)
        .join("; "),
      [s.exportThresholdUsed]: `${Math.round(t * 100)}%`,
      [s.exportDecision]: decisionFor(item, lang).tag,
      [s.exportVerdict]: decisionFor(item, lang).verdict,
      // D2b: video group + actual snapshot timestamp. Columns are always
      // present (stable spreadsheet schema) and empty for photos.
      [video.exportVideo]: item.videoGroupName ?? "",
      [video.exportVideoTimestamp]:
        item.videoTimestampSec === undefined
          ? ""
          : formatTimestamp(item.videoTimestampSec),
    };
    for (const rawLabel of STAGE2_RAW_LABELS) {
      const entry = item.stage2Probabilities?.find((e) => e.rawLabel === rawLabel);
      row[rawLabel] = entry ? entry.probability.toFixed(3) : "";
    }
    return row;
  });
}

function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function stamp(modelVersion: string): string {
  return new Date().toISOString().replace(/[:.]/g, "-");
}

function csvCell(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function buildCsvText(
  items: HistoryItem[],
  modelVersion: string,
  lang: DetectorLang | string = "en",
  threshold = 0.2,
): string {
  const s = getDetectorStrings(lang);
  const rows = rowsFromItems(items, lang, threshold);
  const header = Object.keys(rows[0] ?? { [s.exportFile]: "" });
  const lines = [
    s.exportCsvTitle(modelVersion, new Date().toISOString()),
    `# ${s.exportNotice}`,
    header.map(csvCell).join(","),
    ...rows.map((row) => header.map((key) => csvCell(String(row[key]))).join(",")),
  ];
  return lines.join("\n");
}

export function exportCsv(
  items: HistoryItem[],
  modelVersion: string,
  lang: DetectorLang | string = "en",
  threshold = 0.2,
): void {
  downloadBlob(
    `apissight-results-${stamp(modelVersion)}.csv`,
    // BOM only for localised CSVs, so spreadsheet apps detect UTF-8
    // (umlauts/Urdu) instead of mangling it; English bytes are unchanged.
    new Blob([(normalizeDetectorLang(lang) === "en" ? "" : "\uFEFF") + buildCsvText(items, modelVersion, lang, threshold)], {
      type: "text/csv;charset=utf-8",
    }),
  );
}

export function buildJsonText(
  items: HistoryItem[],
  modelVersion: string,
  lang: DetectorLang | string = "en",
  threshold = 0.2,
): string {
  const s = getDetectorStrings(lang);
  const t = normalizeThreshold(threshold);
  // Top-level keys are localised; the items themselves (including raw
  // labels and full probabilities) are exported exactly as stored, plus
  // the D2a above_threshold list and the threshold that produced it.
  const payload = {
    [s.exportJsonToolKey]: s.exportTool,
    [s.exportJsonModelKey]: modelVersion,
    [s.exportJsonExportedKey]: new Date().toISOString(),
    [s.exportJsonNoticeKey]: s.exportNotice,
    [s.exportJsonItemsKey]: items.map((item) => ({
      ...item,
      // D2b: keep the machine-readable group/timestamp fields explicit
      // (absent entirely for photos), plus a formatted timestamp.
      ...(item.videoGroupId !== undefined
        ? { videoGroupId: item.videoGroupId }
        : {}),
      ...(item.videoGroupName !== undefined
        ? { videoGroupName: item.videoGroupName }
        : {}),
      ...(item.videoTimestampSec !== undefined
        ? {
            videoTimestampSec: item.videoTimestampSec,
            videoTimestamp: formatTimestamp(item.videoTimestampSec),
          }
        : {}),
      decision: decisionFor(item, lang).tag,
      verdict: decisionFor(item, lang).verdict,
      above_threshold: classesAboveThreshold(item.stage2Probabilities, t).map(
        (entry) => ({ label: entry.rawLabel, probability: entry.probability }),
      ),
      threshold: t,
    })),
  };
  return JSON.stringify(payload, null, 2);
}

export function exportJson(
  items: HistoryItem[],
  modelVersion: string,
  lang: DetectorLang | string = "en",
  threshold = 0.2,
): void {
  downloadBlob(
    `apissight-results-${stamp(modelVersion)}.json`,
    new Blob([buildJsonText(items, modelVersion, lang, threshold)], {
      type: "application/json",
    }),
  );
}

export async function buildXlsxBytes(
  items: HistoryItem[],
  modelVersion: string,
  lang: DetectorLang | string = "en",
  threshold = 0.2,
): Promise<Uint8Array> {
  const s = getDetectorStrings(lang);
  const loaded = await import("exceljs");
  const ExcelJS = (loaded as unknown as { default?: typeof loaded }).default ?? loaded;
  const workbook = new ExcelJS.Workbook();
  const rows = rowsFromItems(items, lang, threshold);
  const results = workbook.addWorksheet(s.exportSheetResults);
  results.columns = Object.keys(rows[0] ?? { [s.exportFile]: "" }).map((header) => ({
    header,
    key: header,
    width: 24,
  }));
  results.addRows(rows);
  const meta = workbook.addWorksheet(s.exportSheetAbout);
  meta.addRows([
    [s.exportMetaTool, s.exportTool],
    [s.exportMetaModel, modelVersion],
    [s.exportMetaExported, new Date().toISOString()],
    [s.exportMetaNotice, s.exportNotice],
  ]);
  const buffer = (await workbook.xlsx.writeBuffer()) as ArrayBuffer;
  return new Uint8Array(buffer);
}

export async function exportXlsx(
  items: HistoryItem[],
  modelVersion: string,
  lang: DetectorLang | string = "en",
  threshold = 0.2,
): Promise<void> {
  const bytes = await buildXlsxBytes(items, modelVersion, lang, threshold);
  downloadBlob(
    `apissight-results-${stamp(modelVersion)}.xlsx`,
    new Blob([bytes as BlobPart], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
  );
}

/** Raw label (with leading index) for a stored display label, if known. */
function rawLabelFor(
  probabilities: HistoryItem["stage1Probabilities"] | null,
  displayLabel: string,
): string {
  return (
    probabilities?.find((entry) => entry.label === displayLabel)?.rawLabel ??
    displayLabel
  );
}

/**
 * Label as printed in the PDF: the localised name with the raw label kept
 * alongside it. English (and unknown labels) print exactly as before.
 */
function pdfLabel(
  stage: 1 | 2,
  item: HistoryItem,
  lang: DetectorLang,
): string {
  const display = stage === 1 ? item.stage1 : (item.stage2 ?? "");
  const localised = localizeStageLabel(stage, display, lang);
  if (localised === display) return display;
  const raw = rawLabelFor(
    stage === 1 ? item.stage1Probabilities : item.stage2Probabilities,
    display,
  );
  return `${localised} (${raw})`;
}

export async function buildPdfBytes(
  items: HistoryItem[],
  modelVersion: string,
  lang: DetectorLang | string = "en",
  threshold = 0.2,
): Promise<ArrayBuffer> {
  // Urdu falls back to English: jsPDF standard fonts cannot shape Arabic
  // script (see the file header). DetectorPage tells Urdu readers this.
  const pdfLang: DetectorLang = normalizeDetectorLang(lang) === "ur" ? "en" : normalizeDetectorLang(lang);
  const s = getDetectorStrings(pdfLang);
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  let y = 16;
  doc.setFontSize(16);
  doc.text(s.exportPdfTitle, margin, y);
  y += 7;
  doc.setFontSize(9);
  doc.text(s.exportPdfModelExported(modelVersion, new Date().toISOString()), margin, y);
  y += 5;
  const noticeLines = doc.splitTextToSize(s.exportNotice, pageWidth - margin * 2);
  doc.text(noticeLines, margin, y);
  y += 8 + (noticeLines.length - 1) * 4.5;
  for (const item of items) {
    if (y > 250) {
      doc.addPage();
      y = 16;
    }
    if (item.thumbnail) {
      try {
        doc.addImage(item.thumbnail, "JPEG", margin, y, 28, 28);
      } catch {
        /* Thumbnail is decorative in the export; continue without it. */
      }
    }
    const textX = margin + 32;
    doc.setFontSize(11);
    doc.text(doc.splitTextToSize(item.file, pageWidth - textX - margin), textX, y + 5);
    doc.setFontSize(9);
    const stage1Line = s.exportPdfStage1(
      pdfLabel(1, item, pdfLang),
      (item.stage1Confidence * 100).toFixed(1),
      item.valid,
    );
    const stage1Lines = doc.splitTextToSize(stage1Line, pageWidth - textX - margin);
    doc.text(stage1Lines, textX, y + 12);
    const stage2Line =
      item.stage2 === null
        ? s.exportPdfStage2Skipped
        : s.exportPdfStage2(
            pdfLabel(2, item, pdfLang),
            ((item.stage2Confidence ?? 0) * 100).toFixed(1),
          );
    const stage2Y = y + 18 + (stage1Lines.length - 1) * 4.5;
    const stage2Lines = doc.splitTextToSize(stage2Line, pageWidth - textX - margin);
    doc.text(stage2Lines, textX, stage2Y);
    let cursorY = stage2Y + 6 + (stage2Lines.length - 1) * 4.5;
    const decision = decisionFor(item, pdfLang);
    const decisionLines = doc.splitTextToSize(
      `${s.exportDecision}: ${decision.tag}. ${decision.verdict}`,
      pageWidth - textX - margin,
    );
    doc.text(decisionLines, textX, cursorY);
    cursorY += 6 + (decisionLines.length - 1) * 4.5;
    const above = classesAboveThreshold(item.stage2Probabilities, threshold);
    if (above.length > 0) {
      const list = above
        .map(
          (entry) =>
            `${localizeStageLabel(2, entry.label, pdfLang)} ${(entry.probability * 100).toFixed(1)}%`,
        )
        .join("; ");
      const aboveLines = doc.splitTextToSize(
        s.exportPdfClassesAbove(String(Math.round(normalizeThreshold(threshold) * 100)), list),
        pageWidth - textX - margin,
      );
      doc.text(aboveLines, textX, cursorY);
      cursorY += 6 + (aboveLines.length - 1) * 4.5;
    }
    doc.text(s.exportPdfAnalysed(item.analysedAt), textX, cursorY);
    if (item.videoGroupName !== undefined || item.videoTimestampSec !== undefined) {
      cursorY += 6;
      const videoLine = videoExportStrings(pdfLang).exportPdfVideo(
        item.videoGroupName ?? "",
        item.videoTimestampSec === undefined
          ? ""
          : formatTimestamp(item.videoTimestampSec),
      );
      const videoLines = doc.splitTextToSize(videoLine, pageWidth - textX - margin);
      doc.text(videoLines, textX, cursorY);
      cursorY += (videoLines.length - 1) * 4.5;
    }
    y += Math.max(34, cursorY - y + 10);
  }
  return doc.output("arraybuffer");
}

export async function exportPdf(
  items: HistoryItem[],
  modelVersion: string,
  lang: DetectorLang | string = "en",
  threshold = 0.2,
): Promise<void> {
  const bytes = await buildPdfBytes(items, modelVersion, lang, threshold);
  downloadBlob(
    `apissight-results-${stamp(modelVersion)}.pdf`,
    new Blob([bytes], { type: "application/pdf" }),
  );
}
