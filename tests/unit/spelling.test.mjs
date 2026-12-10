import { test } from "node:test";
import assert from "node:assert/strict";
import {
  loadWordlist, tokenize, typographyProblems, unknownWords,
} from "../../scripts/check-spelling.mjs";

test("spelling: reviewed words pass in all three languages", () => {
  assert.equal(unknownWords("Healthy honeybee or beehive", loadWordlist("en")).size, 0);
  assert.equal(unknownWords("Gesunde Honigbiene oder Bienenstock", loadWordlist("de")).size, 0);
  assert.equal(unknownWords("صحت مند شہد کی مکھی یا چھتا", loadWordlist("ur")).size, 0);
});

test("spelling: an injected typo fails in each language", () => {
  assert.ok(unknownWords("honeybeezz", loadWordlist("en")).has("honeybeezz"));
  assert.ok(unknownWords("Honigbienee", loadWordlist("de")).has("honigbienee"));
  assert.ok(unknownWords("مکھئی", loadWordlist("ur")).has("مکھئی"));
  // Transposed letters in a real sentence are caught too.
  assert.ok(unknownWords("The detecor is ready", loadWordlist("en")).has("detecor"));
});

test("spelling: placeholders, versions, hashes and URLs are not words", () => {
  const toks = tokenize(
    "{images} at {threshold}% — v1.0.0-converted, 20MB, model.h5, " +
    "https://example.org/x, a@b.org, 24-hour, 2D-Canvas-Kontext",
  );
  assert.deepEqual(toks, ["at", "converted", "hour", "canvas", "kontext"]);
});

test("spelling: typography checks catch double spaces and repeats", () => {
  assert.ok(typographyProblems("two  spaces").includes("double space"));
  assert.ok(typographyProblems("word .").includes("space before punctuation"));
  assert.ok(typographyProblems("the the detector").some((p) => p.startsWith("repeated")));
  // German "die die" / "Sie sie" are legitimate, not repeats.
  assert.equal(typographyProblems("eine Prüfung, die die Inspektion unterstützt", "de").length, 0);
});

test("spelling: footer disclaimer wording is in the reviewed lists", async () => {
  const { en } = await import("../../apps/web/src/i18n/en.ts");
  const { de } = await import("../../apps/web/src/i18n/de.ts");
  const { ur } = await import("../../apps/web/src/i18n/ur.ts");
  assert.equal(
    en.footer.disclaimer,
    "ApisSight gives model predictions to support expert inspection, not replace it. " +
      "Some bee diseases must be reported to authorities.",
  );
  assert.equal(unknownWords(de.footer.disclaimer, loadWordlist("de")).size, 0);
  assert.equal(unknownWords(ur.footer.disclaimer, loadWordlist("ur")).size, 0);
  for (const text of [en.footer.disclaimer, de.footer.disclaimer, ur.footer.disclaimer]) {
    assert.doesNotMatch(text, /confirm|bestätigen|تصدیق کریں/i);
  }
});
