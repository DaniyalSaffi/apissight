#!/usr/bin/env node
/**
 * Spelling check for all visible text (EN / DE / UR).
 *
 * - EN + DE: real dictionaries via cspell (bundled English dictionary +
 *   @cspell/dict-de-de), configured in cspell.config.yaml, which defines
 *   the visible-text globs (page copy, i18n, data, detector strings,
 *   site config, README) and adds the reviewed project wordlists
 *   scripts/spelling/{en,de}.txt as custom dictionaries for proper
 *   nouns, citation titles and technical terms.
 * - UR: no cspell Urdu dictionary is used. Urdu text is validated
 *   against the committed, reviewed wordlist scripts/spelling/ur.txt
 *   (derived from the site's own text and read through; doubtful terms
 *   are listed in the private glossary for native review). Any word not
 *   in the reviewed vocabulary fails: a misspelling is almost never an
 *   already-reviewed word. A typo that produces another real, listed
 *   word is NOT caught; neither is grammar. Sources: visible text +
 *   title/meta/aria-label/alt/placeholder attributes of built UR pages
 *   in apps/web/dist/ur, the UR i18n dictionary, and every UR detector
 *   string (including plural forms, function templates and the
 *   localised Stage 1/2 label tables).
 * - Adding a genuinely new word: review its spelling, then add it
 *   (lowercase, one per line) to the matching scripts/spelling/*.txt in
 *   the same change. Never add a word just to make the check pass.
 *
 * Usage: npm run build && npm run check:spelling
 * (the UR part needs the build; CI runs this after `npm run build`).
 */
import { spawnSync } from "node:child_process";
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

/** cspell (EN + DE dictionaries) over the globs in cspell.config.yaml. */
export function runCspell(cwd = root) {
  const bin = join(cwd, "node_modules", ".bin", "cspell");
  const result = spawnSync(bin, ["lint", "--no-progress", "--unique"], {
    cwd,
    encoding: "utf8",
  });
  if (result.error) throw new Error(`cspell could not run: ${result.error.message}`);
  return { status: result.status ?? 1, output: `${result.stdout ?? ""}${result.stderr ?? ""}` };
}

async function main() {
  let failures = 0;
  const cspell = runCspell();
  process.stdout.write(cspell.output);
  if (cspell.status !== 0) {
    failures += 1;
    console.error("FAIL spelling en/de: cspell reported unknown words (above) — " +
      "fix the typo, or if it is a correct project word add it to scripts/spelling/en.txt or de.txt");
  } else {
    console.log("OK spelling en/de: cspell dictionaries + reviewed project words");
  }
  // Urdu only: reviewed-wordlist checker over built pages + dictionaries.
  const byLang = await collectSources();
  for (const lang of ["ur"]) {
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
