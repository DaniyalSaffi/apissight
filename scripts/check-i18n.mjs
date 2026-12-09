#!/usr/bin/env node
/**
 * i18n checks (D1 language architecture).
 *
 * Always fails on:
 *  - a missing dictionary key in de/ur (vs en), or an extra key
 *  - a missing DE/UR route file for any EN page
 *
 * Reports English leakage on built DE/UR pages (chrome phrases that must be
 * translated). Leakage only fails with --strict (D3, once page bodies are
 * translated). In D1 page bodies are still English pending D3, so leakage
 * counts are expected and printed as a report, not a failure.
 *
 * Usage: node --experimental-strip-types scripts/check-i18n.mjs [--strict] [--keys-only]
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { en } from "../apps/web/src/i18n/en.ts";
import { de } from "../apps/web/src/i18n/de.ts";
import { ur } from "../apps/web/src/i18n/ur.ts";

const strict = process.argv.includes("--strict");
const keysOnly = process.argv.includes("--keys-only");
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
let failures = 0;

function keyPaths(obj, prefix = "", out = []) {
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object") keyPaths(value, path, out);
    else out.push(path);
  }
  return out;
}

const enKeys = keyPaths(en);
for (const [name, dict] of [["de", de], ["ur", ur]]) {
  const keys = keyPaths(dict);
  const missing = enKeys.filter((k) => !keys.includes(k));
  const extra = keys.filter((k) => !enKeys.includes(k));
  if (missing.length) {
    failures += 1;
    console.error(`FAIL i18n ${name}: missing keys: ${missing.join(", ")}`);
  }
  if (extra.length) {
    failures += 1;
    console.error(`FAIL i18n ${name}: extra keys not in en: ${extra.join(", ")}`);
  }
  if (!missing.length && !extra.length) {
    console.log(`OK i18n ${name}: all ${enKeys.length} keys present`);
  }
}

// Every EN page must have de + ur route files.
const pagesDir = join(root, "apps", "web", "src", "pages");
const enPages = readdirSync(pagesDir).filter((f) => f.endsWith(".astro"));
for (const page of enPages) {
  for (const lang of ["de", "ur"]) {
    if (!existsSync(join(pagesDir, lang, page))) {
      failures += 1;
      console.error(`FAIL i18n routes: missing src/pages/${lang}/${page}`);
    }
  }
}
console.log(`OK i18n routes checked for ${enPages.length} EN pages x de/ur`);

if (!keysOnly) {
  // English chrome phrases that must not appear on DE/UR pages.
  const chromePhrases = [
    "Skip to main content",
    "Try the detector",
    "Early release: some sections are still being completed.",
    "Back to top",
    "Open menu",
    "Search the site",
  ];
  const distDir = join(root, "apps", "web", "dist");
  if (!existsSync(distDir)) {
    console.log("SKIP leakage check: apps/web/dist not built yet");
  } else {
    for (const lang of ["de", "ur"]) {
      const langDir = join(distDir, lang);
      if (!existsSync(langDir)) {
        failures += 1;
        console.error(`FAIL i18n leakage: dist/${lang} missing`);
        continue;
      }
      let pages = 0;
      let leaked = 0;
      const walk = (dir) => {
        for (const entry of readdirSync(dir)) {
          const full = join(dir, entry);
          if (statSync(full).isDirectory()) walk(full);
          else if (entry === "index.html") {
            pages += 1;
            const html = readFileSync(full, "utf8");
            for (const phrase of chromePhrases) {
              if (html.includes(phrase)) {
                leaked += 1;
                const rel = relative(distDir, full).split(sep).join("/");
                console.log(`  leakage ${rel}: "${phrase}"`);
              }
            }
          }
        }
      };
      walk(langDir);
      console.log(
        `i18n leakage ${lang}: ${leaked} chrome-phrase hits across ${pages} built pages` +
          (strict ? "" : " (report only until D3; use --strict to fail)"),
      );
      if (strict && leaked > 0) failures += 1;
    }
  }
}

if (failures > 0) {
  console.error(`check:i18n FAILED (${failures} problem groups)`);
  process.exit(1);
}
console.log("check:i18n PASS");
