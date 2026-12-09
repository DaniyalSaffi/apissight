/** Threshold display logic (D2a Part C): display only, gate untouched. */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  classesAboveThreshold,
  closestClass,
  normalizeThreshold,
  strengthFor,
} from "../../apps/web/src/lib/detector/threshold.ts";

const LABELS = [
  "0 Healthy Honey Bee or Healthy Beehive",
  "1 Deformed Wing Virus (DWV)",
  "2 Varroa Mite Infestation",
  "3 Chalkbrood Disease",
];
const probs = (values) =>
  LABELS.map((rawLabel, i) => ({
    rawLabel,
    label: rawLabel.replace(/^\d+\s*/, ""),
    probability: values[i],
  }));

test("worked example: Healthy 2.8, DWV 36.0, Varroa 61.3, Chalkbrood 0.0 at 20%", () => {
  const above = classesAboveThreshold(probs([0.028, 0.36, 0.613, 0.0]), 0.2);
  assert.deepEqual(
    above.map((entry) => entry.label),
    ["Varroa Mite Infestation", "Deformed Wing Virus (DWV)"],
  );
  assert.deepEqual(
    above.map((entry) => entry.probability),
    [0.613, 0.36],
  );
});

test("threshold is inclusive and sorted highest first", () => {
  const above = classesAboveThreshold(probs([0.2, 0.5, 0.2, 0.1]), 0.2);
  assert.deepEqual(
    above.map((entry) => entry.label),
    ["Deformed Wing Virus (DWV)", "Healthy Honey Bee or Healthy Beehive", "Varroa Mite Infestation"],
  );
});

test("no class above threshold: empty list, closest is the top class", () => {
  const values = probs([0.1, 0.36, 0.3, 0.24]);
  assert.deepEqual(classesAboveThreshold(values, 0.5), []);
  assert.equal(closestClass(values).label, "Deformed Wing Virus (DWV)");
  assert.equal(closestClass(null), null);
  assert.deepEqual(classesAboveThreshold(null, 0.2), []);
});

test("strength badges: strong >= 80, possible 50-79, weak from threshold", () => {
  assert.equal(strengthFor(0.8, 0.2), "strong");
  assert.equal(strengthFor(0.79, 0.2), "possible");
  assert.equal(strengthFor(0.5, 0.2), "possible");
  assert.equal(strengthFor(0.49, 0.2), "weak");
  assert.equal(strengthFor(0.2, 0.2), "weak");
  assert.equal(strengthFor(0.19, 0.2), null);
  assert.equal(strengthFor(0.06, 0.05), "weak");
});

test("normalizeThreshold clamps to 5-50% in 5% steps", () => {
  assert.equal(normalizeThreshold(0.2), 0.2);
  assert.equal(normalizeThreshold(0), 0.05);
  assert.equal(normalizeThreshold(0.9), 0.5);
  assert.equal(normalizeThreshold(0.23), 0.25);
  assert.equal(normalizeThreshold(Number.NaN), 0.2);
});

import { otherPossibilities, sortedProbabilities } from "../../apps/web/src/lib/detector/threshold.ts";

test("other possibilities excludes top-1 (hotfix)", () => {
  const healthy = probs([0.994, 0.002, 0.002, 0.002]);
  assert.deepEqual(otherPossibilities(healthy, "Healthy Honey Bee or Healthy Beehive", 0.2), []);
  const example = probs([0.028, 0.36, 0.613, 0.0]);
  assert.deepEqual(
    otherPossibilities(example, "Varroa Mite Infestation", 0.2).map((e) => [e.label, e.probability]),
    [["Deformed Wing Virus (DWV)", 0.36]],
  );
});

test("sortedProbabilities highest first for Details", () => {
  assert.deepEqual(
    sortedProbabilities(probs([0.028, 0.36, 0.613, 0])).map((e) => e.probability),
    [0.613, 0.36, 0.028, 0],
  );
});
