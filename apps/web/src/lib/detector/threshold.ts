/**
 * Stage 2 threshold display logic (D2a, Part C). Display only: the models,
 * preprocessing and the Stage 1 gate are untouched, and the threshold is
 * never applied to the gate. The model's top-1 prediction stays the
 * official result for the status chip, the charts and parity; this module
 * only decides which classes are listed under it.
 */
import type { StageProbabilities } from "@apissight/core";

export const THRESHOLD_OPTIONS = [0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5];
export const DEFAULT_CLASS_THRESHOLD = 0.2;

/** Clamp to the offered range and snap to the nearest 5% step. */
export function normalizeThreshold(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_CLASS_THRESHOLD;
  const clamped = Math.min(0.5, Math.max(0.05, value));
  return Math.round(Math.round(clamped / 0.05) * 0.05 * 100) / 100;
}

/**
 * Every class whose probability is at or above the threshold, highest
 * first. Ties keep the labels-file order.
 */
export function classesAboveThreshold(
  probabilities: StageProbabilities[] | null | undefined,
  threshold: number,
): StageProbabilities[] {
  if (!probabilities) return [];
  const t = normalizeThreshold(threshold);
  return probabilities
    .map((entry, index) => ({ entry, index }))
    .filter(({ entry }) => entry.probability >= t)
    .sort((a, b) => b.entry.probability - a.entry.probability || a.index - b.index)
    .map(({ entry }) => entry);
}

/** Highest-probability class, or null when there are no probabilities. */
export function closestClass(
  probabilities: StageProbabilities[] | null | undefined,
): StageProbabilities | null {
  if (!probabilities || probabilities.length === 0) return null;
  return probabilities.reduce((best, entry) =>
    entry.probability > best.probability ? entry : best,
  );
}

export type Strength = "strong" | "possible" | "weak";

/**
 * Strength badge for a listed class: Strong signal at 80% and above,
 * Possible from 50% to 79%, Weak signal from the threshold up to 49%.
 * Returns null below the threshold (the class is not listed at all).
 */
export function strengthFor(probability: number, threshold: number): Strength | null {
  if (probability >= 0.8) return "strong";
  if (probability >= 0.5) return "possible";
  if (probability >= normalizeThreshold(threshold)) return "weak";
  return null;
}

/**
 * "Other possibilities": classes at/above threshold EXCLUDING top-1.
 * Top class appears in headline and Details only, never here.
 */
export function otherPossibilities(
  probabilities: StageProbabilities[] | null | undefined,
  topLabel: string | null | undefined,
  threshold: number,
): StageProbabilities[] {
  return classesAboveThreshold(probabilities, threshold).filter(
    (entry) => entry.label !== topLabel,
  );
}

/** All probabilities sorted highest first (Details table). */
export function sortedProbabilities(
  probabilities: StageProbabilities[] | null | undefined,
): StageProbabilities[] {
  if (!probabilities) return [];
  return probabilities
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => b.entry.probability - a.entry.probability || a.index - b.index)
    .map(({ entry }) => entry);
}
