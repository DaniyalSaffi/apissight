/** Decision tags/verdicts by top-score strength (Stage 2 redesign C). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { decisionCounts, decisionFor } from "../../apps/web/src/lib/detector/decision.ts";
import { getDetectorStrings } from "../../apps/web/src/lib/detector/strings.ts";

const H = "0 Healthy Honey Bee or Healthy Beehive";
const VARROA = "2 Varroa Mite Infestation";
const item = (stage2, stage2Confidence, extra = {}) => ({
  valid: true, stage1Confidence: 0.99, stage2, stage2Confidence, ...extra,
});

test("healthy bands: >=80 Healthy, 50-79 Possibly healthy, <50 Uncertain", () => {
  assert.equal(decisionFor(item(H, 0.8), "en").tag, "Healthy");
  assert.equal(decisionFor(item(H, 0.99), "en").verdict,
    "The model found no sign of the three diseases in this photo.");
  assert.equal(decisionFor(item(H, 0.79), "en").tag, "Possibly healthy");
  assert.equal(decisionFor(item(H, 0.5), "en").tag, "Possibly healthy");
  const weak = decisionFor(item(H, 0.49), "en");
  assert.equal(weak.tag, "Uncertain");
  assert.equal(weak.verdict, "The model is not sure. Closest: Healthy (49.0%).");
  assert.equal(weak.bucket, "uncertain");
});

test("disease bands: >=80 Signs of, 50-79 Possible disease, <50 Uncertain", () => {
  const strong = decisionFor(item(VARROA, 0.8), "en");
  assert.equal(strong.tag, "Signs of Varroa Mite Infestation");
  assert.equal(strong.verdict, "Strong signal for Varroa Mite Infestation.");
  assert.equal(strong.classKey, "varroa");
  const possible = decisionFor(item(VARROA, 0.61), "en");
  assert.equal(possible.tag, "Possible disease");
  assert.equal(possible.verdict, "Possible sign of Varroa Mite Infestation.");
  assert.equal(decisionFor(item(VARROA, 0.5), "en").tag, "Possible disease");
  const weak = decisionFor(item(VARROA, 0.41), "en");
  assert.equal(weak.tag, "Uncertain");
  assert.equal(weak.verdict,
    "The model is not sure. Closest: Varroa Mite Infestation (41.0%).");
});

test("not a honeybee: neutral tag, Stage 1 score, exact verdict", () => {
  const d = decisionFor(
    { valid: false, stage1Confidence: 0.93, stage2: null, stage2Confidence: null },
    "en",
  );
  assert.equal(d.tag, "Not a honeybee");
  assert.equal(d.classKey, "notbee");
  assert.equal(d.score, 0.93);
  assert.equal(d.verdict,
    "Stage 1 did not recognise a honeybee or beehive, so Stage 2 was skipped.");
});

test("DE/UR tags and verdicts are localised and keep the short label", () => {
  assert.equal(decisionFor(item(H, 0.9), "de").tag, "Gesund");
  assert.equal(decisionFor(item(H, 0.6), "de").tag, "Möglicherweise gesund");
  assert.equal(decisionFor(item(VARROA, 0.9), "de").tag, "Anzeichen von Varroa-Milbenbefall");
  assert.equal(decisionFor(item(VARROA, 0.6), "de").tag, "Mögliche Krankheit");
  assert.equal(decisionFor(item(VARROA, 0.4), "de").tag, "Unsicher");
  assert.equal(decisionFor(item(H, 0.9), "ur").tag, "صحت مند");
  assert.equal(decisionFor(item(H, 0.6), "ur").tag, "ممکنہ طور پر صحت مند");
  assert.match(decisionFor(item(VARROA, 0.9), "ur").tag, /کے آثار$/);
  assert.equal(decisionFor(item(VARROA, 0.6), "ur").tag, "ممکنہ بیماری");
  assert.equal(decisionFor(item(VARROA, 0.4), "ur").tag, "غیر یقینی");
});

test("no Diseased-alone, inspector, lab or extra-caution wording", () => {
  for (const lang of ["en", "de", "ur"]) {
    for (const sample of [item(H, 0.9), item(H, 0.6), item(VARROA, 0.9),
      item(VARROA, 0.6), item(VARROA, 0.4),
      { valid: false, stage1Confidence: 0.9, stage2: null, stage2Confidence: null }]) {
      const d = decisionFor(sample, lang);
      assert.doesNotMatch(`${d.tag} ${d.verdict}`, /diseased|inspector|lab result|extra caution/i);
    }
    const s = getDetectorStrings(lang);
    assert.doesNotMatch(s.exportNotice, /inspector|lab result|extra caution/i);
    assert.doesNotMatch(s.lowConfidence, /inspector|extra caution/i);
  }
});

test("low-confidence tooltip is exact at 70 and localised", () => {
  assert.equal(getDetectorStrings("en").lowConfidenceTooltip("70%"),
    "The model's top score is below 70%");
  assert.match(getDetectorStrings("de").lowConfidenceTooltip("70%"), /70/);
  assert.match(getDetectorStrings("ur").lowConfidenceTooltip("70%"), /70/);
});

test("decision counts buckets sum to the analysed total", () => {
  const counts = decisionCounts([
    item(H, 0.9), item(H, 0.6), item(VARROA, 0.9), item(VARROA, 0.6),
    item(VARROA, 0.4),
    { valid: false, stage1Confidence: 0.9, stage2: null, stage2Confidence: null },
  ]);
  assert.deepEqual(counts, {
    analysed: 6, healthy: 2, possibleDisease: 2, uncertain: 1, notBee: 1,
  });
});
