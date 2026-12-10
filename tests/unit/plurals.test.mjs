/** Plural helper (Stage 1): Intl.PluralRules categories for EN/DE/UR. */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  countedAnalyses,
  countedClasses,
  countedFiles,
  countedFrames,
  countedResults,
  countedRuns,
  countedVideos,
  countedImages,
  countedSnapshots,
  formatPlural,
  pluralCategory,
  pluralNoun,
} from "../../apps/web/src/lib/detector/plurals.ts";
import { getDetectorStrings } from "../../apps/web/src/lib/detector/strings.ts";

test("plural categories for counts 0, 1, 2, 5 in EN/DE/UR", () => {
  for (const lang of ["en", "de", "ur"]) {
    assert.deepEqual(
      [0, 1, 2, 5].map((n) => pluralCategory(lang, n)),
      ["other", "one", "other", "other"],
      lang,
    );
  }
});

test("counted images/analyses/snapshots at 0, 1, 2, 5", () => {
  assert.deepEqual([0, 1, 2, 5].map((n) => countedImages("en", n)), [
    "0 images", "1 image", "2 images", "5 images",
  ]);
  assert.deepEqual([0, 1, 2, 5].map((n) => countedImages("de", n)), [
    "0 Bilder", "1 Bild", "2 Bilder", "5 Bilder",
  ]);
  assert.deepEqual([0, 1, 2, 5].map((n) => countedImages("ur", n)), [
    "0 تصاویر", "1 تصویر", "2 تصاویر", "5 تصاویر",
  ]);
  assert.equal(countedAnalyses("en", 1), "1 analysis");
  assert.equal(countedAnalyses("en", 5), "5 analyses");
  assert.equal(countedAnalyses("de", 1), "1 Analyse");
  assert.equal(countedAnalyses("de", 2), "2 Analysen");
  assert.equal(countedAnalyses("ur", 1), "1 تجزیہ");
  assert.equal(countedAnalyses("ur", 5), "5 تجزیے");
  assert.equal(countedSnapshots("en", 1), "1 snapshot");
  assert.equal(countedSnapshots("de", 1), "1 Schnappschuss");
  assert.equal(countedSnapshots("de", 5), "5 Schnappschüsse");
  assert.equal(countedSnapshots("ur", 1), "1 اسنیپ شاٹ");
  assert.equal(countedSnapshots("ur", 2), "2 اسنیپ شاٹس");
});

test("formatPlural uses strings.ts forms and falls back to other", () => {
  for (const lang of ["en", "de", "ur"]) {
    const s = getDetectorStrings(lang);
    assert.equal(
      formatPlural(lang, 1, s.pluralImages),
      countedImages(lang, 1),
      lang,
    );
    assert.equal(
      formatPlural(lang, 5, s.pluralSnapshots),
      countedSnapshots(lang, 5),
      lang,
    );
  }
  assert.equal(
    formatPlural("en", 3, { other: "{n} things" }),
    "3 things",
  );
  assert.equal(pluralNoun("en", 1, { one: "{n} image", other: "{n} images" }), "image");
  assert.equal(pluralNoun("de", 2, { one: "{n} Bild", other: "{n} Bilder" }), "Bilder");
});

test("counted classes/runs/files/frames/videos/results EN/DE/UR", () => {
  assert.deepEqual([1, 2].map((n) => countedClasses("en", n)), ["1 class", "2 classes"]);
  assert.deepEqual([1, 2].map((n) => countedClasses("de", n)), ["1 Klasse", "2 Klassen"]);
  assert.deepEqual([1, 2].map((n) => countedClasses("ur", n)), ["1 کلاس", "2 کلاسز"]);
  assert.deepEqual([1, 2].map((n) => countedRuns("en", n)), ["1 run", "2 runs"]);
  assert.deepEqual([1, 2].map((n) => countedRuns("de", n)), ["1 Lauf", "2 Läufe"]);
  assert.deepEqual([1, 2].map((n) => countedRuns("ur", n)), ["1 رن", "2 رنز"]);
  assert.deepEqual([1, 2].map((n) => countedFiles("en", n)), ["1 file", "2 files"]);
  assert.deepEqual([1, 2].map((n) => countedFiles("de", n)), ["1 Datei", "2 Dateien"]);
  assert.deepEqual([1, 2].map((n) => countedFiles("ur", n)), ["1 فائل", "2 فائلیں"]);
  assert.deepEqual([1, 2].map((n) => countedFrames("en", n)), ["1 frame", "2 frames"]);
  assert.deepEqual([1, 2].map((n) => countedFrames("de", n)), ["1 Einzelbild", "2 Einzelbilder"]);
  assert.deepEqual([1, 2].map((n) => countedFrames("ur", n)), ["1 فریم", "2 فریمز"]);
  assert.deepEqual([1, 2].map((n) => countedVideos("en", n)), ["1 video", "2 videos"]);
  assert.deepEqual([1, 2].map((n) => countedVideos("de", n)), ["1 Video", "2 Videos"]);
  assert.deepEqual([1, 2].map((n) => countedVideos("ur", n)), ["1 ویڈیو", "2 ویڈیوز"]);
  assert.deepEqual([1, 2].map((n) => countedResults("en", n)), ["1 result", "2 results"]);
  assert.deepEqual([1, 2].map((n) => countedResults("de", n)), ["1 Ergebnis", "2 Ergebnisse"]);
  assert.deepEqual([1, 2].map((n) => countedResults("ur", n)), ["1 نتیجہ", "2 نتائج"]);
});

test("strings count interfaces use plural forms", () => {
  const en = getDetectorStrings("en");
  assert.equal(en.historyImages(1), "1 image");
  assert.equal(en.historyImages(2), "2 images");
  assert.equal(en.savedRunsCount(1), "1 run");
  assert.equal(en.savedRunsCount(3), "3 runs");
  assert.equal(en.stage2CountText(1), "Stage 2: 1 image");
  assert.equal(en.stage2CountText(4), "Stage 2: 4 images");
  assert.equal(en.countedClassesText(1), "1 class");
  assert.equal(en.countedFilesText(2), "2 files");
  assert.equal(en.countedFramesText(1), "1 frame");
  assert.equal(en.countedResultsText(2), "2 results");
  assert.match(en.videoSummaryFrames(1), /1 frame analysed/);
  assert.match(en.videoSummaryFrames(2), /2 frames analysed/);
  const de = getDetectorStrings("de");
  assert.equal(de.savedRunsCount(1), "1 Lauf");
  assert.equal(de.savedRunsCount(2), "2 Läufe");
  assert.equal(de.stage2CountText(2), "Stufe 2: 2 Bilder");
  const ur = getDetectorStrings("ur");
  assert.equal(ur.savedRunsCount(1), "1 رن");
  assert.equal(ur.savedRunsCount(2), "2 رنز");
  assert.equal(ur.stage2CountText(1), "مرحلہ 2: 1 تصویر");
});
