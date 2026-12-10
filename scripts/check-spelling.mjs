#!/usr/bin/env node
/**
 * Spelling check for all visible text (EN / DE / UR), no network, no deps.
 *
 * Approach and honest limits:
 * - There is no system dictionary, aspell/hunspell/cspell binary or bundled
 *   wordlist available to CI, and adding a heavy dictionary dependency was
 *   rejected. Instead this checker validates every visible word against a
 *   committed, curated wordlist per language (scripts/spelling/{en,de,ur}.txt)
 *   that was derived from the site's own text and then reviewed word by word
 *   (EN and DE in full; UR read through with doubtful terms listed in the
 *   private glossary for native review).
 * - What it catches: any new word that is not in the reviewed vocabulary —
 *   in practice typos, transposed letters and wrong word forms fail CI,
 *   because a misspelling is almost never an already-reviewed word. A typo
 *   that happens to produce another real, already-listed word (e.g. "form"
 *   for "from") is NOT caught. Neither are capitalisation errors (matching
 *   is case-insensitive, so German noun capitals are not enforced) or
 *   grammar. It is a regression net over reviewed text, not a dictionary.
 * - Adding a genuinely new word: review its spelling, then add it (lowercase,
 *   one per line) to the matching wordlist in the same change. Never add a
 *   word just to make the check pass.
 * - Sources checked: visible text + title/meta/aria-label/alt/placeholder
 *   attributes of every built page in apps/web/dist (EN at the root, DE
 *   under de/, UR under ur/), the i18n dictionaries, and every detector
 *   string (including plural forms, function templates and the localised
 *   Stage 1/2 label tables) so dynamic UI text is covered before it renders.
 *   URLs, emails, DOIs, {placeholders}, numbers and digit-bearing tokens
 *   (versions, hashes, file names like model.h5) are stripped first.
 * - Dictionary strings also get typography checks: double spaces, a space
 *   before punctuation, and immediately repeated words.
 *
 * Usage: npm run build && node --experimental-strip-types scripts/check-spelling.mjs
 * (the build must exist; CI runs this after `npm run build`).
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
export const LANGS = ["en", "de", "ur"];

export function decodeEntities(s) {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, " ")
    .replace(/&[a-z]+;/gi, " ");
}

/** Visible text of a built page: body text plus user-facing attributes. */
export function htmlText(html) {
  const attrs = [];
  for (const m of html.matchAll(/\b(?:title|aria-label|alt|placeholder)="([^"]*)"/g)) {
    attrs.push(m[1]);
  }
  for (const m of html.matchAll(/<meta[^>]+(?:name="description"|property="og:[^"]*")[^>]+content="([^"]*)"/g)) {
    attrs.push(m[1]);
  }
  const body = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " ");
  return decodeEntities(`${body} ${attrs.join(" ")}`);
}

/** Split text into checkable words (lowercased, hyphens split, 's stripped). */
export function tokenize(text) {
  const clean = text
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, " ")
    .replace(/\bdoi:\S+/gi, " ")
    .replace(/\bwww\.\S+/g, " ")
    .replace(/\{[^}]*\}/g, " ") // {placeholders} in string templates
    .replace(/-/g, " ") // check compound parts: 24-hour, 2D-Canvas-Kontext
    .replace(/\b(?=[\w.]*\d)[\w.]+\b/g, " "); // versions, hashes, 20MB, v1.0.0
  const toks = clean.match(/[\p{L}][\p{L}\p{M}'’-]*/gu) || [];
  return toks
    .map((t) => t.replace(/^[-'’]+|[-'’]+$/g, ""))
    .filter(Boolean)
    .flatMap((t) => t.split("-"))
    .filter(Boolean)
    .map((t) => t.replace(/['’]s$/i, "").toLowerCase());
}

export function loadWordlist(lang, dir = join(root, "scripts", "spelling")) {
  const words = new Set();
  for (const line of readFileSync(join(dir, `${lang}.txt`), "utf8").split("\n")) {
    const w = line.trim();
    if (w && !w.startsWith("#")) words.add(w.toLowerCase());
  }
  return words;
}

/** Unknown words in `text` against `wordlist`, as a Map word -> count. */
export function unknownWords(text, wordlist) {
  const unknown = new Map();
  for (const tok of tokenize(text)) {
    if (!wordlist.has(tok)) unknown.set(tok, (unknown.get(tok) || 0) + 1);
  }
  return unknown;
}

/** Typography problems in one dictionary string (EN/DE punctuation rules). */
export function typographyProblems(text, lang = "en") {
  const problems = [];
  if (/ {2,}/.test(text)) problems.push("double space");
  if (/ [.,;:!?](?=\s|$)/.test(text)) problems.push("space before punctuation");
  // Repeated words only for English: German legitimately has "die die"
  // (relative clause) and "Sie sie" (formal you + them).
  if (lang === "en") {
    const rep = /\b([\p{L}]{3,})\s+\1\b/iu.exec(text);
    if (rep) problems.push(`repeated word "${rep[1]}"`);
  }
  return problems;
}

function walkHtml(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) walkHtml(p, out);
    else if (entry.endsWith(".html")) out.push(p);
  }
  return out;
}

/** All [sourceName, text] pairs to check, per language. */
export async function collectSources() {
  const dist = join(root, "apps", "web", "dist");
  if (!existsSync(dist)) {
    throw new Error("apps/web/dist not found — run `npm run build` first");
  }
  const byLang = { en: [], de: [], ur: [] };
  for (const file of walkHtml(dist)) {
    const rel = relative(dist, file);
    if (rel.startsWith("pagefind")) continue;
    const lang = rel.startsWith("de/") ? "de" : rel.startsWith("ur/") ? "ur" : "en";
    byLang[lang].push([`dist/${rel}`, htmlText(readFileSync(file, "utf8"))]);
  }
  const { en } = await import(pathToFileURL(join(root, "apps/web/src/i18n/en.ts")));
  const { de } = await import(pathToFileURL(join(root, "apps/web/src/i18n/de.ts")));
  const { ur } = await import(pathToFileURL(join(root, "apps/web/src/i18n/ur.ts")));
  const strings = await import(
    pathToFileURL(join(root, "apps/web/src/lib/detector/strings.ts"))
  );
  const rawLabels = [
    "0 Honey Bee or Beehive", "1 Not Honey Bee or Not Beehive",
    "0 Healthy Honey Bee or Healthy Beehive", "1 Deformed Wing Virus (DWV)",
    "2 Varroa Mite Infestation", "3 Chalkbrood Disease",
  ];
  const leaves = (value, out = []) => {
    if (typeof value === "string") out.push(value);
    else if (typeof value === "function") {
      // Template functions: sample args (1 / 2 / 0 cover plural branches);
      // the words around the interpolated values are what matters.
      for (const n of ["1", "2", "0"]) {
        try { out.push(String(value(n, n, n))); } catch { /* arity differs */ }
      }
    } else if (value && typeof value === "object") {
      for (const v of Object.values(value)) leaves(v, out);
    }
    return out;
  };
  for (const [lang, dict] of [["en", en], ["de", de], ["ur", ur]]) {
    byLang[lang].push([`i18n/${lang}.ts`, leaves(dict).join("\n")]);
    const parts = leaves(strings.getDetectorStrings(lang));
    for (const raw of rawLabels) {
      const stage = /Healthy|Deformed|Varroa|Chalkbrood/.test(raw) ? 2 : 1;
      parts.push(strings.localizeStageLabel(stage, raw, lang));
      parts.push(strings.shortStage2Label(raw, lang));
      parts.push(strings.longStage2Label(raw, lang));
    }
    byLang[lang].push([`detector/strings.ts:${lang}`, parts.join("\n")]);
  }
  return byLang;
}

async function main() {
  const byLang = await collectSources();
  let failures = 0;
  for (const lang of LANGS) {
    const wordlist = loadWordlist(lang);
    const unknown = new Map(); // word -> first source
    let tokens = 0;
    for (const [source, text] of byLang[lang]) {
      tokens += tokenize(text).length;
      for (const word of unknownWords(text, wordlist).keys()) {
        if (!unknown.has(word)) unknown.set(word, source);
      }
      if (lang !== "ur" && !source.startsWith("dist/")) {
        for (const line of text.split("\n")) {
          for (const problem of typographyProblems(line, lang)) {
            failures += 1;
            console.error(`FAIL spelling ${lang} ${source}: ${problem} in "${line.slice(0, 90)}"`);
          }
        }
      }
    }
    if (unknown.size) {
      failures += unknown.size;
      for (const [word, source] of [...unknown.entries()].sort()) {
        console.error(
          `FAIL spelling ${lang}: unknown word "${word}" (first in ${source}) — ` +
          `fix the typo, or if it is a correct new word add it to scripts/spelling/${lang}.txt`,
        );
      }
    } else {
      console.log(
        `OK spelling ${lang}: ${tokens} tokens from ${byLang[lang].length} sources, ` +
        `all in the ${wordlist.size}-word reviewed list`,
      );
    }
  }
  if (failures) {
    console.error(`check:spelling FAIL (${failures} problem${failures === 1 ? "" : "s"})`);
    process.exit(1);
  }
  console.log("check:spelling PASS");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(`check:spelling ERROR: ${err.message}`);
    process.exit(1);
  });
}
