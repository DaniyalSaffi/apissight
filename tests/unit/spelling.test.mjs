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
