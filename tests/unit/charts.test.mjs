/** Chart data helpers (CHARTS round): pure series behind charts.ts. */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  aboveThresholdCounts,
  analysesOverTime,
  averageModelScores,
  classKeyForLabel,
  classScores,
  outcomeTiles,
  topPredictionCounts,
  topScoreHistogram,
  videoStage2Series,
  videoStripData,
} from "../../apps/web/src/lib/detector/chartData.ts";

const LABELS = [
  "Healthy Honey Bee or Healthy Beehive",
  "Deformed Wing Virus (DWV)",
  "Varroa Mite Infestation",
  "Chalkbrood Disease",
];
const probs = (values) =>
  LABELS.map((label, i) => ({
    rawLabel: `${i} ${label}`,
    label,
    probability: values[i],
  }));
const item = (overrides = {}) => ({
  valid: true,
  stage1Confidence: 0.9,
  stage2: LABELS[0],
  stage2Confidence: 0.8,
  stage2Probabilities: probs([0.8, 0.1, 0.05, 0.05]),
  analysedAt: "2026-12-01T10:00:00.000Z",
  ...overrides,
});

test("top prediction: sorted desc, every class incl. zero and not-a-honeybee", () => {
  const items = [
    item(),
    item(),
    item({ stage2: LABELS[2], stage2Confidence: 0.61 }),
    item({ valid: false, stage2: null, stage2Confidence: null, stage2Probabilities: null }),
    item({ valid: false, stage2: null, stage2Confidence: null, stage2Probabilities: null }),
    item({ valid: false, stage2: null, stage2Confidence: null, stage2Probabilities: null }),
  ];
  const counts = topPredictionCounts(items);
  assert.deepEqual(
    counts.map((c) => [c.key, c.count]),
    [
      ["notbee", 3],
      ["healthy", 2],
      ["varroa", 1],
      ["dwv", 0],
      ["chalkbrood", 0],
    ],
  );
});

test("outcome tiles: healthy / possible disease / not a honeybee", () => {
  const tiles = outcomeTiles([
    item(),
    item({ stage2: LABELS[1] }),
    item({ stage2: LABELS[3] }),
    item({ valid: false, stage2: null }),
  ]);
  assert.deepEqual(tiles, {
    healthy: 1,
    possibleDisease: 2,
    uncertain: 0,
    notHoneybee: 1,
    total: 4,
  });
  // Top score under 50% is Uncertain, whatever the top class.
  const weak = outcomeTiles([
    item({ stage2Confidence: 0.41 }),
    item({ stage2: LABELS[2], stage2Confidence: 0.49 }),
  ]);
  assert.deepEqual(weak, {
    healthy: 0, possibleDisease: 0, uncertain: 2, notHoneybee: 0, total: 2,
  });
});

test("above-threshold counts: inclusive, multi-count, zeros, invalid skipped", () => {
  const items = [
    item({ stage2Probabilities: probs([0.028, 0.36, 0.613, 0.0]) }),
    item({ stage2Probabilities: probs([0.2, 0.2, 0.2, 0.4]) }),
    item({
      valid: false,
      stage2: null,
      stage2Probabilities: probs([0.9, 0.9, 0.9, 0.9]),
    }),
  ];
  const counts = aboveThresholdCounts(items, 0.2);
  assert.deepEqual(
    counts.map((c) => [c.key, c.count]),
    [
      ["dwv", 2],
      ["varroa", 2],
      ["healthy", 1],
      ["chalkbrood", 1],
    ],
  );
  // Nothing at/above a high threshold still yields all four classes.
  const none = aboveThresholdCounts(
    [item({ stage2Probabilities: probs([0.4, 0.3, 0.2, 0.1]) })],
    0.5,
  );
  assert.deepEqual(none.map((c) => c.count), [0, 0, 0, 0]);
});

test("class scores: descending 0-100, zeros kept, clamped", () => {
  const scores = classScores(probs([0.028, 0.36, 0.613, 0]));
  assert.deepEqual(
    scores.map((s) => [s.key, Math.round(s.scorePercent * 10) / 10]),
    [
      ["varroa", 61.3],
      ["dwv", 36],
      ["healthy", 2.8],
      ["chalkbrood", 0],
    ],
  );
  assert.deepEqual(classScores(null), []);
});

test("average model score: stage 1 all images, stage 2 valid only", () => {
  const averages = averageModelScores([
    item({ stage1Confidence: 1, stage2Confidence: 0.8 }),
    item({ stage1Confidence: 0.5, stage2Confidence: 0.4 }),
    item({
      valid: false,
      stage1Confidence: 0.6,
      stage2: null,
      stage2Confidence: null,
      stage2Probabilities: null,
    }),
  ]);
  assert.equal(Math.round(averages.stage1.averagePercent), 70);
  assert.equal(averages.stage1.count, 3);
  assert.equal(Math.round(averages.stage2.averagePercent), 60);
  assert.equal(averages.stage2.count, 2);
  assert.deepEqual(averageModelScores([]), {
    stage1: { averagePercent: null, count: 0 },
    stage2: { averagePercent: null, count: 0 },
  });
});

test("histogram: 10 bins 0-100, zero bins kept, 100 in last bin", () => {
  const items = [
    item({ stage2Confidence: 0.05 }),
    item({ stage2Confidence: 0.95 }),
    item({ stage2Confidence: 1 }),
    item({ valid: false, stage1Confidence: 0.55, stage2: null, stage2Confidence: null }),
  ];
  const bins = topScoreHistogram(items);
  assert.equal(bins.length, 10);
  assert.deepEqual(
    bins.map((b) => b.count),
    [1, 0, 0, 0, 0, 1, 0, 0, 0, 2],
  );
  assert.equal(bins[0].label, "0\u201310");
  assert.equal(bins[9].label, "90\u2013100");
});

test("analyses over time: per-day grouping, gap zeros, <7 days is a table", () => {
  const short = analysesOverTime([
    item({ analysedAt: "2026-12-01T09:00:00.000Z" }),
    item({ analysedAt: "2026-12-01T11:00:00.000Z" }),
    item({ analysedAt: "2026-12-03T09:00:00.000Z" }),
    item({ analysedAt: null }),
  ]);
  assert.equal(short.display, "table");
  assert.equal(short.spanDays, 3);
  assert.equal(short.total, 3);
  assert.deepEqual(short.days, [
    { date: "2026-12-01", count: 2 },
    { date: "2026-12-02", count: 0 },
    { date: "2026-12-03", count: 1 },
  ]);

  const week = analysesOverTime([
    item({ analysedAt: "2026-12-01T09:00:00.000Z" }),
    item({ analysedAt: "2026-12-07T09:00:00.000Z" }),
  ]);
  assert.equal(week.spanDays, 7);
  assert.equal(week.display, "columns");
  assert.equal(week.days.length, 7);

  assert.deepEqual(analysesOverTime([]), {
    days: [],
    spanDays: 0,
    total: 0,
    display: "table",
  });
});

test("video helpers: strip order/keys and 4 score series with gaps", () => {
  const items = [
    item({
      videoTimestampSec: 10,
      stage2: LABELS[2],
      stage2Probabilities: probs([0.1, 0.2, 0.6, 0.1]),
    }),
    item({
      videoTimestampSec: 0,
      valid: false,
      stage2: null,
      stage2Confidence: null,
      stage2Probabilities: null,
      stage1Confidence: 0.7,
    }),
    item({ videoTimestampSec: 5, stage2Probabilities: probs([0.8, 0.1, 0.05, 0.05]) }),
  ];
  const strip = videoStripData(items);
  assert.deepEqual(
    strip.map((cell) => [cell.timestampSec, cell.key]),
    [
      [0, "notbee"],
      [5, "healthy"],
      [10, "varroa"],
    ],
  );
  const series = videoStage2Series(items);
  assert.deepEqual(
    series.map((s) => s.key),
    ["healthy", "dwv", "varroa", "chalkbrood"],
  );
  assert.deepEqual(
    series[2].points.map((p) => p.scorePercent),
    [null, 5, 60],
  );
});

test("classKeyForLabel: healthy keyword rule and unknown labels", () => {
  assert.equal(classKeyForLabel("0 Healthy Honey Bee or Healthy Beehive"), "healthy");
  assert.equal(classKeyForLabel("1 Deformed Wing Virus (DWV)"), "dwv");
  assert.equal(classKeyForLabel("Something else"), "unknown");
  assert.equal(classKeyForLabel(null), "unknown");
});
