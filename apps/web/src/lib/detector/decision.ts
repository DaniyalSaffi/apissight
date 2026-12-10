/**
 * Decision wording for a result's top prediction (Stage 2 redesign, C).
 * Display only: models, preprocessing, the Stage 1 gate and the class
 * threshold are untouched. Bands are fixed by top score:
 *   Healthy top:  >=80 Healthy, 50-79 Possibly healthy, <50 Uncertain
 *   Disease top:  >=80 Signs of <short>, 50-79 Possible disease, <50 Uncertain
 *   Stage 1 fail: Not a honeybee (neutral, hatched icon)
 * The same decision drives cards, filters, history, exports, the video
 * summary and the Charts tiles, in EN/DE/UR.
 */
import {
  getDetectorStrings,
  shortStage2Label,
  type DetectorLang,
} from "./strings.ts";

export type DecisionKind =
  | "healthy"
  | "possibly-healthy"
  | "signs"
  | "possible-disease"
  | "uncertain"
  | "not-bee";
/** Coarse bucket for summary strip / filter chips / chart tiles. */
export type DecisionBucket = "healthy" | "possible-disease" | "uncertain" | "not-bee";
export type DecisionClassKey =
  | "healthy" | "dwv" | "varroa" | "chalkbrood" | "notbee" | "unknown";

export interface DecisionInput {
  valid: boolean;
  stage2: string | null;
  stage2Confidence: number | null;
  stage1Confidence?: number;
}
export interface Decision {
  kind: DecisionKind;
  bucket: DecisionBucket;
  classKey: DecisionClassKey;
  /** Top score 0-1 (Stage 2 when valid, Stage 1 otherwise). */
  score: number;
  healthyTop: boolean;
  /** Localised short Stage 2 name, "" for not-bee. */
  shortLabel: string;
  /** Decision tag / title text. */
  tag: string;
  /** One-sentence verdict under the title. */
  verdict: string;
  strength: "strong" | "possible" | "weak" | null;
}

export function decisionClassKey(
  label: string | null | undefined,
  healthyKeyword = "healthy",
): DecisionClassKey {
  if (!label) return "unknown";
  const text = label.replace(/^\d+\s+/, "").toLowerCase();
  if (healthyKeyword && text.includes(healthyKeyword.toLowerCase())) return "healthy";
  if (text.includes("deformed wing") || text.includes("(dwv)")) return "dwv";
  if (text.includes("varroa")) return "varroa";
  if (text.includes("chalkbrood")) return "chalkbrood";
  return "unknown";
}

const pct = (score: number): string => `${(score * 100).toFixed(1)}%`;

export function decisionFor(
  item: DecisionInput,
  lang: DetectorLang | string = "en",
  healthyKeyword = "healthy",
): Decision {
  const s = getDetectorStrings(lang);
  if (!item.valid || !item.stage2 || item.stage2Confidence === null) {
    return {
      kind: "not-bee", bucket: "not-bee", classKey: "notbee",
      score: item.stage1Confidence ?? 0, healthyTop: false, shortLabel: "",
      tag: s.decisionNotBee, verdict: s.verdictNotBee, strength: null,
    };
  }
  const score = item.stage2Confidence;
  const classKey = decisionClassKey(item.stage2, healthyKeyword);
  const healthyTop = classKey === "healthy";
  const shortLabel = shortStage2Label(item.stage2, lang);
  const strength = score >= 0.8 ? "strong" : score >= 0.5 ? "possible" : "weak";
  if (score < 0.5) {
    return {
      kind: "uncertain", bucket: "uncertain", classKey, score, healthyTop,
      shortLabel, tag: s.decisionUncertain,
      verdict: s.verdictUncertain(shortLabel, pct(score)), strength,
    };
  }
  if (healthyTop) {
    return score >= 0.8
      ? { kind: "healthy", bucket: "healthy", classKey, score, healthyTop, shortLabel,
          tag: s.decisionHealthy, verdict: s.verdictHealthyStrong, strength }
      : { kind: "possibly-healthy", bucket: "healthy", classKey, score, healthyTop, shortLabel,
          tag: s.decisionPossiblyHealthy, verdict: s.verdictPossiblyHealthy, strength };
  }
  return score >= 0.8
    ? { kind: "signs", bucket: "possible-disease", classKey, score, healthyTop, shortLabel,
        tag: s.decisionSignsOf(shortLabel), verdict: s.verdictSignsStrong(shortLabel), strength }
    : { kind: "possible-disease", bucket: "possible-disease", classKey, score, healthyTop, shortLabel,
        tag: s.decisionPossibleDisease, verdict: s.verdictPossibleDisease(shortLabel), strength };
}

export interface DecisionCounts {
  analysed: number; healthy: number; possibleDisease: number;
  uncertain: number; notBee: number;
}
export function decisionCounts(
  items: DecisionInput[],
  healthyKeyword = "healthy",
): DecisionCounts {
  const counts: DecisionCounts = {
    analysed: items.length, healthy: 0, possibleDisease: 0, uncertain: 0, notBee: 0,
  };
  for (const item of items) {
    const bucket = decisionFor(item, "en", healthyKeyword).bucket;
    if (bucket === "healthy") counts.healthy += 1;
    else if (bucket === "possible-disease") counts.possibleDisease += 1;
    else if (bucket === "uncertain") counts.uncertain += 1;
    else counts.notBee += 1;
  }
  return counts;
}
