#!/usr/bin/env node
/**
 * i18n checks (D1 architecture + D3 strict leakage).
 *
 * Always fails on:
 *  - a missing dictionary key in de/ur (vs en), or an extra key
 *  - a missing DE/UR route file for any EN page
 *
 * Leakage (built DE/UR pages): visible text plus title/meta/aria/alt/
 * placeholder attributes are scanned for English. Allowlisted and removed
 * before scanning: brand and proper nouns (ApisSight, Namal University,
 * SAWiE Ecosystem, people's names, HBRI/NARC/PARC, event names), raw model
 * labels (kept unchanged by design), URLs, emails, file names, numbers,
 * licence names (CC BY …), and technical names (Keras, TensorFlow, WebGL,
 * WASM, CSV/JSON/Excel/PDF, DWV, YOLO, FAO, LinkedIn, WhatsApp, GitHub,
 * Wikimedia Commons). German shares the Latin script, so DE leakage is
 * sentence-level: a sentence with 2+ strong English function/content words.
 * Urdu leakage is any remaining Latin word run of 3+ words, or a strong
 * English word. Leakage fails only with --strict (wired into postbuild).
 * Also verifies built DE/UR pages carry correct lang/dir and the AI
 * translation footer note.
 *
 * Usage: node --experimental-strip-types scripts/check-i18n.mjs [--strict] [--keys-only]
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { en } from "../apps/web/src/i18n/en.ts";
import { de } from "../apps/web/src/i18n/de.ts";
import { ur } from "../apps/web/src/i18n/ur.ts";

const strict = process.argv.includes("--strict");
const keysOnly = process.argv.includes("--keys-only");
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

// ---- Leakage scan -------------------------------------------------------
const ALLOWLIST = [
  "0 Honey Bee or Beehive", "1 Not Honey Bee or Not Beehive",
  "0 Healthy Honey Bee or Healthy Beehive", "1 Deformed Wing Virus (DWV)",
  "2 Varroa Mite Infestation", "3 Chalkbrood Disease",
  "Honey Bee or Beehive", "Not Honey Bee or Not Beehive",
  "Healthy Honey Bee or Healthy Beehive", "Deformed Wing Virus",
  "Varroa Mite Infestation", "Chalkbrood Disease",
  "AI-Driven Honeybee and Beehive Health Monitoring System for Disease Detection and Population Analysis",
  "ApisSight", "Namal University", "Department of Computer Science",
  "SAWiE Ecosystem", "SAWiE", "Sustainable Agriculture, Water & Intelligent Ecosystem",
  "Honeybee Research Institute", "National Agricultural Research Centre",
  "Pakistan Agricultural Research Council", "HBRI", "NARC", "PARC",
  "AgriFusion", "Innovative Lyallpur", "Lyallpur", "Islamabad", "Pakistan",
  "Muhammad Daniyal Saffi", "M. Daniyal Saffi", "Daniyal Saffi",
  "Amina Ahmad", "Muhammad Bilal", "Shehzad Arif", "Fritz Böhmler",
  "Böhmler", "Daniyal", "Amina", "Namal", "University of Agriculture Faisalabad",
  "Government College Women University Faisalabad", "GCWUF", "HunarNama",
  "University of Southern Punjab", "COMPPEC", "NUST", "CEME", "BeeGuardian",
  "Bee Guardian", "Hive Guardian",
  "Wikimedia Commons", "Creative Commons", "CC BY-SA", "CC BY", "CC0",
  "LinkedIn", "WhatsApp", "GitHub", "YouTube", "Vimeo", "FAO",
  "Keras", "TensorFlow", "TensorFlow.js", "TF.js", "WebGL", "WASM",
  "YOLO", "DWV", "CSV", "JSON", "Excel", "PDF", "JPEG", "PNG", "WebP",
  "Pillow", "Lanczos", "ImageOps.fit", "Chromium", "Firefox", "WebKit",
  "Pagefind", "Web3Forms", "FAQ", "RSS", "CEO",
  "Managing Director", "Stage 1", "Stage 2", "v1.0.0-converted",
  "model.json", "manifest.json", "group1-shard1of1.bin",
  "apps/web/public/models", "daniyals0316@gmail.com",
  // Cited source titles, institutions, authors, official names.
  "Office of Research, Innovation, and Commercialization", "ORIC", "Mianwali",
  "Multidisciplinary Technologies and Innovations for Sustainable Agriculture",
  "The University of Faisalabad", "TUF", "IEEE TUF Student Branch",
  "IEEE ComSoc Lahore", "IEEE Faisalabad Sub-Section", "IEEE",
  "Jeff Pettis", "United States", "Stefan de Konink", "Gilles San Martin",
  "Namur", "Belgium", "Bee Hive Products Laboratory",
  "Good beekeeping practices", "Penn State Extension",
  "Methods to Control Varroa Mites", "Viruses in Honey Bees",
  "Chalkbrood Recommendations", "UF/IFAS", "WOAH",
  "Terrestrial Animal Health Code", "Deformed Wing Disease",
  "Chief Executive Officer", "BSc Computer Science",
  "Gray et al", "Brodschneider et al", "Giacobino et al", "et al",
  "Apiary Inspectors of America", "IPBES", "COLOSS", "MobileNet", "ResNet",
  "CNN", "RGB", "SHA-256", "Nosema", "Varroa", "Chalkbrood", "PCR",
  "IndexedDB", "Google Fonts", "GitHub Pages", "Hex", "SVG", "API",
  // Font family names and licence name (Credits page).
  "Inter", "Fraunces", "Noto Naskh Arabic", "Noto Nastaliq Urdu",
  "SIL Open Font License",
  "Healthy", "Open House & Career Fair", "Open House", "Career Fair", "CDC",
  "CEO and Managing Director of SAWiE, Germany", "Talagang Road",
];
const STRONG_EN = new Set((
  "the and with from this that are for your you page image images model models " +
  "data results result label labels disease diseases honeybee honeybees beehive " +
  "healthy photo photos check checks detector team project research report " +
  "only not when what how why can will would should into about over under " +
  "before after between each other more most also than then there here " +
  "added pending review certificate visit visits work works using used " +
  "available currently published measurement independent confirm inspector " +
  "support supports replace replaces inspection qualified expert source sources " +
  "please click select choose upload download save delete clear history " +
  "settings charts confidence probability probabilities analysed analysis"
).split(" "));

function extractText(html) {
  const attrs = [];
  for (const m of html.matchAll(/(?:aria-label|alt|placeholder|title)="([^"]*)"/g)) {
    attrs.push(m[1]);
  }
  for (const m of html.matchAll(/<meta[^>]+(?:name|property)="(?:description|og:title|og:description|twitter:title|twitter:description)"[^>]+content="([^"]*)"/g)) {
    attrs.push(m[1]);
  }
  for (const m of html.matchAll(/<meta[^>]+content="([^"]*)"[^>]+(?:name|property)="(?:description|og:title|og:description|twitter:title|twitter:description)"/g)) {
    attrs.push(m[1]);
  }
  const title = html.match(/<title>([^<]*)<\/title>/)?.[1] ?? "";
  const body = html
    // Bibliographic entries keep their original language (marked lang="en").
    .replace(/<li lang="en"[\s\S]*?<\/li>/g, " ")
    .replace(/<script[\s\S]*?<\/script>/g, " ")
    .replace(/<style[\s\S]*?<\/style>/g, " ")
    .replace(/<[^>]+>/g, " ");
  return [title, ...attrs, body].join("\n")
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ");
}

function clean(text) {
  let out = text
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, " ")
    .replace(/\b[\w-]+\.(?:jpg|jpeg|png|webp|svg|json|bin|md|ts|astro|css|js|xml|pdf|csv|h5|txt)\b/gi, " ")
    .replace(/\b[0-9a-f]{32,}\b/gi, " ")
    .replace(/[\w.-]+\/[\w./-]*/g, " ")
    .replace(/\b(?:keras_model|labels)(?:\s*\(\d+\))?/gi, " ");
  for (const phrase of [...ALLOWLIST].sort((a, b) => b.length - a.length)) {
    out = out.split(phrase).join(" ");
  }
  return out;
}

function leakageHits(lang, text) {
  const hits = [];
  const sentences = clean(text).split(/[\n.!?;:•·|۔]+|\s{2,}/);
  for (const sentence of sentences) {
    const words = sentence.toLowerCase().match(/[a-z][a-z'-]*/g) ?? [];
    if (!words.length) continue;
    const strong = [...new Set(words.filter((w) => STRONG_EN.has(w)))];
    if (lang === "de") {
      if (strong.length >= 2) hits.push(sentence.trim().slice(0, 140));
    } else if (words.length >= 3 || strong.length >= 1) {
      hits.push(sentence.trim().slice(0, 140));
    }
  }
  return hits;
}

if (!keysOnly) {
  const distDir = join(root, "apps", "web", "dist");
  if (!existsSync(distDir)) {
    console.log("SKIP leakage check: apps/web/dist not built yet");
  } else {
    for (const [lang, dict] of [["de", de], ["ur", ur]]) {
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
            const rel = relative(distDir, full).split(sep).join("/");
            const expectDir = lang === "ur" ? "rtl" : "ltr";
            if (!html.includes(`lang="${lang}"`) || !html.includes(`dir="${expectDir}"`)) {
              leaked += 1;
              console.log(`  leakage ${rel}: missing lang="${lang}" dir="${expectDir}"`);
            }
            if (dict.aiTranslationNote && !html.includes(dict.aiTranslationNote)) {
              leaked += 1;
              console.log(`  leakage ${rel}: missing AI translation footer note`);
            }
            // Internal flags must never be visible to visitors (D2a Part A).
            if (/needsReview|\(needsReview\)/.test(extractText(html))) {
              leaked += 1;
              console.log(`  leakage ${rel}: internal flag "needsReview" visible`);
            }
            for (const hit of leakageHits(lang, extractText(html))) {
              leaked += 1;
              console.log(`  leakage ${rel}: "${hit}"`);
            }
          }
        }
      };
      walk(langDir);
      console.log(
        `i18n leakage ${lang}: ${leaked} hits across ${pages} built pages` +
          (strict ? "" : " (report only; use --strict to fail)"),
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
