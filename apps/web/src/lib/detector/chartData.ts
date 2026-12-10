/**
 * Pure data helpers for the detector charts (CHARTS round).
 *
 * No DOM, no Chart.js, no model access: every function takes plain result
 * objects and returns sorted, zero-inclusive series that charts.ts renders
 * and tests/unit/charts.test.mjs verifies. Scores are model scores
 * (0-100 percent), never accuracy. The Stage 1 gate and the models are
 * untouched; "not a honeybee" here only mirrors the existing `valid` flag.
 */
import { classesAboveThreshold } from "./threshold.ts";

export type ChartClassKey =
  | "healthy"
  | "dwv"
  | "varroa"
  | "chalkbrood"
  | "notbee"
  | "unknown";

/** Structural subset of HistoryItem / StageProbabilities (type-only, so
 * this module stays importable from plain Node unit tests). */
export interface ChartProbability {
  rawLabel?: string;
  label: string;
  probability: number;
}

export interface ChartItem {
  valid: boolean;
  stage1Confidence: number;
  stage2: string | null;
  stage2Confidence: number | null;
  stage2Probabilities: ChartProbability[] | null;
  analysedAt?: string | null;
  videoTimestampSec?: number;
}

/** Canonical Stage 2 classes, in labels-file order. Display names are
 * localised by the caller; these raw labels are the counting keys. */
export const CANONICAL_STAGE2: ReadonlyArray<{
  key: Exclude<ChartClassKey, "notbee" | "unknown">;
  label: string;
}> = [
  { key: "healthy", label: "Healthy Honey Bee or Healthy Beehive" },
  { key: "dwv", label: "Deformed Wing Virus (DWV)" },
  { key: "varroa", label: "Varroa Mite Infestation" },
  { key: "chalkbrood", label: "Chalkbrood Disease" },
];

export const NOT_BEE_LABEL = "Not a honeybee";

export function stripLabelIndex(label: string): string {
  return label.replace(/^\d+\s+/, "").trim();
}

/** Colour/series key for a raw Stage 2 label. Healthy uses the same
 * keyword rule as the rest of the detector (isHealthyLabel). */
export function classKeyForLabel(
  label: string | null | undefined,
  healthyKeyword = "healthy",
): ChartClassKey {
  if (!label) return "unknown";
  const text = stripLabelIndex(label).toLowerCase();
  if (healthyKeyword && text.includes(healthyKeyword.toLowerCase())) {
    return "healthy";
  }
  if (text.includes("deformed wing") || text.includes("(dwv)")) return "dwv";
  if (text.includes("varroa")) return "varroa";
  if (text.includes("chalkbrood")) return "chalkbrood";
  if (text.includes("not honey") || text.includes("not a honeybee")) {
    return "notbee";
  }
  return "unknown";
}

export interface ClassCount {
  key: ChartClassKey;
  /** Raw (unlocalised) class label; NOT_BEE_LABEL for the invalid group. */
  label: string;
  count: number;
}

function sortedCounts(entries: ClassCount[]): ClassCount[] {
  // Descending by count; ties keep canonical order (stable sort).
  return entries
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => b.entry.count - a.entry.count || a.index - b.index)
    .map(({ entry }) => entry);
}

function blankCounts(includeNotBee: boolean): ClassCount[] {
  const entries: ClassCount[] = CANONICAL_STAGE2.map(({ key, label }) => ({
    key,
    label,
    count: 0,
  }));
  if (includeNotBee) {
    entries.push({ key: "notbee", label: NOT_BEE_LABEL, count: 0 });
  }
  return entries;
}

function bump(
  entries: ClassCount[],
  label: string,
  healthyKeyword: string,
): void {
  const key = classKeyForLabel(label, healthyKeyword);
  const clean = stripLabelIndex(label);
  const existing =
    key === "unknown"
      ? entries.find((e) => e.key === "unknown" && e.label === clean)
      : entries.find((e) => e.key === key);
  if (existing) existing.count += 1;
  else entries.push({ key, label: clean, count: 1 });
}

/**
 * Results by top prediction: one entry per class including zeros,
 * sorted descending. Invalid images count as "Not a honeybee".
 */
export function topPredictionCounts(
  items: ChartItem[],
  healthyKeyword = "healthy",
): ClassCount[] {
  const entries = blankCounts(true);
  for (const item of items) {
    if (!item.valid) {
      entries.find((e) => e.key === "notbee")!.count += 1;
    } else if (item.stage2) {
      bump(entries, item.stage2, healthyKeyword);
    } else {
      bump(entries, "Unknown", healthyKeyword);
    }
  }
  return sortedCounts(entries);
}

export interface OutcomeTiles {
  healthy: number;
  possibleDisease: number;
  uncertain: number;
  notHoneybee: number;
  total: number;
}

/** Summary tiles above the top-prediction chart, using the same decision
 * buckets as the result cards (decision.ts): Healthy / Possibly healthy
 * (>=50% healthy top) count as Healthy, Signs of / Possible disease
 * (>=50% disease top) as Possible disease, a top score under 50% as
 * Uncertain, Stage 1 failures as Not a honeybee. Counts of predictions,
 * not diagnoses. */
export function outcomeTiles(
  items: ChartItem[],
  healthyKeyword = "healthy",
): OutcomeTiles {
  let healthy = 0;
  let possibleDisease = 0;
  let uncertain = 0;
  let notHoneybee = 0;
  for (const item of items) {
    if (!item.valid || !item.stage2 || item.stage2Confidence === null) {
      notHoneybee += 1;
    } else if (item.stage2Confidence < 0.5) {
      uncertain += 1;
    } else if (classKeyForLabel(item.stage2, healthyKeyword) === "healthy") {
      healthy += 1;
    } else possibleDisease += 1;
  }
  return { healthy, possibleDisease, uncertain, notHoneybee, total: items.length };
}

/**
 * Above-threshold counts: every Stage 2 class at or above the threshold,
 * one entry per class including zeros, sorted descending. An image can
 * count towards more than one class. Invalid images never count.
 */
export function aboveThresholdCounts(
  items: ChartItem[],
  threshold: number,
  healthyKeyword = "healthy",
): ClassCount[] {
  const entries = blankCounts(false);
  for (const item of items) {
    if (!item.valid) continue;
    for (const entry of classesAboveThreshold(
      item.stage2Probabilities?.map((p) => ({
        rawLabel: p.rawLabel ?? p.label,
        label: p.label,
        probability: p.probability,
      })),
      threshold,
    )) {
      bump(entries, entry.label, healthyKeyword);
    }
  }
  return sortedCounts(entries);
}

export interface ClassScore {
  key: ChartClassKey;
  label: string;
  rawLabel: string;
  /** Model score, 0-100. */
  scorePercent: number;
}

const clampPercent = (probability: number): number =>
  Math.min(100, Math.max(0, probability * 100));

/** One image's class scores, descending, zeros included. */
export function classScores(
  probabilities: ChartProbability[] | null | undefined,
  healthyKeyword = "healthy",
): ClassScore[] {
  if (!probabilities) return [];
  return probabilities
    .map((entry, index) => ({ entry, index }))
    .sort(
      (a, b) =>
        b.entry.probability - a.entry.probability || a.index - b.index,
    )
    .map(({ entry }) => ({
      key: classKeyForLabel(entry.label, healthyKeyword),
      label: stripLabelIndex(entry.label),
      rawLabel: entry.rawLabel ?? entry.label,
      scorePercent: clampPercent(entry.probability),
    }));
}

export interface AverageScore {
  /** Mean model score 0-100, or null when nothing was counted. */
  averagePercent: number | null;
  count: number;
}

export interface AverageModelScores {
  stage1: AverageScore;
  stage2: AverageScore;
}

/** Average model score per stage. Stage 1 covers every image; Stage 2
 * only valid images that reached it. This is a mean of model scores,
 * not accuracy. */
export function averageModelScores(items: ChartItem[]): AverageModelScores {
  let stage1Sum = 0;
  let stage2Sum = 0;
  let stage2Count = 0;
  for (const item of items) {
    stage1Sum += item.stage1Confidence;
    if (item.valid && item.stage2Confidence !== null) {
      stage2Sum += item.stage2Confidence;
      stage2Count += 1;
    }
  }
  return {
    stage1: {
      averagePercent: items.length
        ? clampPercent(stage1Sum / items.length)
        : null,
      count: items.length,
    },
    stage2: {
      averagePercent: stage2Count
        ? clampPercent(stage2Sum / stage2Count)
        : null,
      count: stage2Count,
    },
  };
}

export interface HistogramBin {
  min: number;
  max: number;
  /** e.g. "0-10"; the last bin includes 100. */
  label: string;
  count: number;
}

/** Top score of one image, 0-100: Stage 2 top for valid images,
 * Stage 1 top otherwise. */
export function topScorePercent(item: ChartItem): number {
  return clampPercent(
    item.valid && item.stage2Confidence !== null
      ? item.stage2Confidence
      : item.stage1Confidence,
  );
}

/** Histogram of top scores in equal bins over 0-100 (10 by default).
 * Zero bins are kept; a score of exactly 100 lands in the last bin. */
export function topScoreHistogram(
  items: ChartItem[],
  binCount = 10,
): HistogramBin[] {
  const bins: HistogramBin[] = Array.from({ length: binCount }, (_, i) => {
    const min = (100 / binCount) * i;
    const max = (100 / binCount) * (i + 1);
    return { min, max, label: `${min}\u2013${max}`, count: 0 };
  });
  for (const item of items) {
    const score = topScorePercent(item);
    const index = Math.min(binCount - 1, Math.floor((score / 100) * binCount));
    bins[index].count += 1;
  }
  return bins;
}

export interface DayCount {
  /** ISO calendar day, YYYY-MM-DD. */
  date: string;
  count: number;
}

export interface AnalysesOverTime {
  days: DayCount[];
  /** Calendar days from first to last analysis, inclusive. */
  spanDays: number;
  total: number;
  /** Fewer than 7 days of span reads better as a table than columns. */
  display: "table" | "columns";
}

function dayKey(analysedAt: string | null | undefined): string | null {
  if (!analysedAt) return null;
  const iso = /^(\d{4}-\d{2}-\d{2})/.exec(analysedAt);
  if (iso) return iso[1];
  const parsed = new Date(analysedAt);
  return Number.isNaN(parsed.getTime())
    ? null
    : parsed.toISOString().slice(0, 10);
}

/** Analyses per calendar day, gap days filled with zero. Items without a
 * parseable analysedAt are skipped (and excluded from total). */
export function analysesOverTime(items: ChartItem[]): AnalysesOverTime {
  const counts = new Map<string, number>();
  for (const item of items) {
    const day = dayKey(item.analysedAt);
    if (day) counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  const sorted = [...counts.keys()].sort();
  if (sorted.length === 0) {
    return { days: [], spanDays: 0, total: 0, display: "table" };
  }
  const start = Date.parse(`${sorted[0]}T00:00:00Z`);
  const end = Date.parse(`${sorted[sorted.length - 1]}T00:00:00Z`);
  const spanDays = Math.round((end - start) / 86_400_000) + 1;
  const days: DayCount[] = [];
  for (let i = 0; i < spanDays; i += 1) {
    const date = new Date(start + i * 86_400_000).toISOString().slice(0, 10);
    days.push({ date, count: counts.get(date) ?? 0 });
  }
  return {
    days,
    spanDays,
    total: days.reduce((sum, day) => sum + day.count, 0),
    display: spanDays < 7 ? "table" : "columns",
  };
}

export interface VideoStripCell {
  timestampSec: number;
  key: ChartClassKey;
  /** Raw top label, or NOT_BEE_LABEL for invalid snapshots. */
  label: string;
  valid: boolean;
  topScorePercent: number;
}

/** Data for the existing video strip (ui.ts renders the cells): one cell
 * per snapshot in video order. */
export function videoStripData(
  items: ChartItem[],
  healthyKeyword = "healthy",
): VideoStripCell[] {
  return [...items]
    .sort((a, b) => (a.videoTimestampSec ?? 0) - (b.videoTimestampSec ?? 0))
    .map((item) => ({
      timestampSec: item.videoTimestampSec ?? 0,
      key: item.valid
        ? classKeyForLabel(item.stage2, healthyKeyword)
        : "notbee",
      label:
        item.valid && item.stage2 ? stripLabelIndex(item.stage2) : NOT_BEE_LABEL,
      valid: item.valid,
      topScorePercent: topScorePercent(item),
    }));
}

export interface VideoScoreSeries {
  key: Exclude<ChartClassKey, "notbee" | "unknown">;
  label: string;
  /** One point per snapshot; null where Stage 2 did not run. */
  points: Array<{ timestampSec: number; scorePercent: number | null }>;
}

/** Stage 2 class scores over video time: 4 series, 0-100, gaps where a
 * snapshot was invalid. */
export function videoStage2Series(items: ChartItem[]): VideoScoreSeries[] {
  const sorted = [...items].sort(
    (a, b) => (a.videoTimestampSec ?? 0) - (b.videoTimestampSec ?? 0),
  );
  return CANONICAL_STAGE2.map(({ key, label }) => ({
    key,
    label,
    points: sorted.map((item) => {
      const entry = item.valid
        ? item.stage2Probabilities?.find(
            (p) => classKeyForLabel(p.label) === key,
          )
        : undefined;
      return {
        timestampSec: item.videoTimestampSec ?? 0,
        scorePercent: entry ? clampPercent(entry.probability) : null,
      };
    }),
  }));
}
