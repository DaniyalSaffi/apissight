/**
 * Plural helper for detector counts (Stage 1 charts/exports; Stage 2 UI
 * counts reuse this API).
 *
 * Category selection always goes through Intl.PluralRules for the page
 * language, never a hand-rolled `count === 1` check, so languages with
 * more categories than English/German/Urdu keep working when their forms
 * are supplied. Numbers keep Western digits in Urdu (site rule); German
 * gets its grouping/decimal conventions.
 *
 * Usage:
 *   formatPlural("en", 1, { one: "{n} image", other: "{n} images" })
 *   // "1 image"
 *   countedImages("ur", 5) // "5 تصاویر"
 *
 * Forms may omit categories; a missing category falls back to `other`.
 * `{n}` in a form is replaced with the locale-formatted count. A form
 * without `{n}` is returned as-is (useful for bare nouns).
 */

export type PluralLang = "en" | "de" | "ur";

export type PluralForms = Partial<Record<Intl.LDMLPluralRule, string>> & {
  other: string;
};

const LOCALES: Record<PluralLang, string> = {
  en: "en-US",
  de: "de-DE",
  // Western digits in Urdu: Latin numbering system, Urdu plural rules.
  ur: "ur-PK-u-nu-latn",
};

export function normalizePluralLang(
  lang: string | null | undefined,
): PluralLang {
  return lang === "de" || lang === "ur" ? lang : "en";
}

/** Locale for Intl APIs: de-DE grouping, Western digits for Urdu. */
export function pluralLocale(lang: string | null | undefined): string {
  return LOCALES[normalizePluralLang(lang)];
}

/** Count formatted for display (Western digits always). */
export function formatCount(
  lang: string | null | undefined,
  count: number,
): string {
  // Urdu counts use the same Western-digit grouping as the rest of the
  // detector (en-US), not Urdu grouping.
  const locale = normalizePluralLang(lang) === "de" ? "de-DE" : "en-US";
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: 0,
  }).format(count);
}

const rulesCache = new Map<PluralLang, Intl.PluralRules>();

/** Intl.PluralRules category ("one", "other", ...) for a count. */
export function pluralCategory(
  lang: string | null | undefined,
  count: number,
): Intl.LDMLPluralRule {
  const code = normalizePluralLang(lang);
  let rules = rulesCache.get(code);
  if (!rules) {
    rules = new Intl.PluralRules(LOCALES[code]);
    rulesCache.set(code, rules);
  }
  return rules.select(count);
}

/**
 * Pick the plural form for `count` and fill `{n}` with the formatted
 * count. This is the clean entry point for Stage 2 UI counts: pass the
 * localised forms from strings.ts (or inline) and the raw count.
 */
export function formatPlural(
  lang: string | null | undefined,
  count: number,
  forms: PluralForms,
): string {
  const category = pluralCategory(lang, count);
  const form = forms[category] ?? forms.other;
  return form.replace(/\{n\}/g, formatCount(lang, count));
}

/** Bare plural noun (no number), e.g. for axis/column headings. */
export function pluralNoun(
  lang: string | null | undefined,
  count: number,
  forms: PluralForms,
): string {
  const category = pluralCategory(lang, count);
  return (forms[category] ?? forms.other).replace(/\{n\}\s*/g, "").trim();
}

/* ------------------------------------------------------------------ */
/* Shared counted nouns. strings.ts carries the same forms for the    */
/* page copy; these defaults let non-UI callers (exports, tests)      */
/* count without importing the full string table.                     */
/* ------------------------------------------------------------------ */

export const IMAGE_FORMS: Record<PluralLang, PluralForms> = {
  en: { one: "{n} image", other: "{n} images" },
  de: { one: "{n} Bild", other: "{n} Bilder" },
  ur: { one: "{n} تصویر", other: "{n} تصاویر" },
};

export const ANALYSIS_FORMS: Record<PluralLang, PluralForms> = {
  en: { one: "{n} analysis", other: "{n} analyses" },
  de: { one: "{n} Analyse", other: "{n} Analysen" },
  ur: { one: "{n} تجزیہ", other: "{n} تجزیے" },
};

export const SNAPSHOT_FORMS: Record<PluralLang, PluralForms> = {
  en: { one: "{n} snapshot", other: "{n} snapshots" },
  de: { one: "{n} Schnappschuss", other: "{n} Schnappschüsse" },
  ur: { one: "{n} اسنیپ شاٹ", other: "{n} اسنیپ شاٹس" },
};

export function countedImages(
  lang: string | null | undefined,
  count: number,
): string {
  return formatPlural(lang, count, IMAGE_FORMS[normalizePluralLang(lang)]);
}

export function countedAnalyses(
  lang: string | null | undefined,
  count: number,
): string {
  return formatPlural(lang, count, ANALYSIS_FORMS[normalizePluralLang(lang)]);
}

export function countedSnapshots(
  lang: string | null | undefined,
  count: number,
): string {
  return formatPlural(lang, count, SNAPSHOT_FORMS[normalizePluralLang(lang)]);
}

export const CLASS_FORMS: Record<PluralLang, PluralForms> = {
  en: { one: "{n} class", other: "{n} classes" },
  de: { one: "{n} Klasse", other: "{n} Klassen" },
  ur: { one: "{n} کلاس", other: "{n} کلاسز" },
};
export const RUN_FORMS: Record<PluralLang, PluralForms> = {
  en: { one: "{n} run", other: "{n} runs" },
  de: { one: "{n} Lauf", other: "{n} Läufe" },
  ur: { one: "{n} رن", other: "{n} رنز" },
};
export const FILE_FORMS: Record<PluralLang, PluralForms> = {
  en: { one: "{n} file", other: "{n} files" },
  de: { one: "{n} Datei", other: "{n} Dateien" },
  ur: { one: "{n} فائل", other: "{n} فائلیں" },
};
export const FRAME_FORMS: Record<PluralLang, PluralForms> = {
  en: { one: "{n} frame", other: "{n} frames" },
  de: { one: "{n} Einzelbild", other: "{n} Einzelbilder" },
  ur: { one: "{n} فریم", other: "{n} فریمز" },
};
export const VIDEO_FORMS: Record<PluralLang, PluralForms> = {
  en: { one: "{n} video", other: "{n} videos" },
  de: { one: "{n} Video", other: "{n} Videos" },
  ur: { one: "{n} ویڈیو", other: "{n} ویڈیوز" },
};
export const RESULT_FORMS: Record<PluralLang, PluralForms> = {
  en: { one: "{n} result", other: "{n} results" },
  de: { one: "{n} Ergebnis", other: "{n} Ergebnisse" },
  ur: { one: "{n} نتیجہ", other: "{n} نتائج" },
};
const counted = (forms: Record<PluralLang, PluralForms>) =>
  (lang: string | null | undefined, count: number): string =>
    formatPlural(lang, count, forms[normalizePluralLang(lang)]);
export const countedClasses = counted(CLASS_FORMS);
export const countedRuns = counted(RUN_FORMS);
export const countedFiles = counted(FILE_FORMS);
export const countedFrames = counted(FRAME_FORMS);
export const countedVideos = counted(VIDEO_FORMS);
export const countedResults = counted(RESULT_FORMS);
