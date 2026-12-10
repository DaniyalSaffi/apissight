#!/usr/bin/env node
/**
 * Contrast + colour-vision-deficiency (CVD) checker for the visual-polish
 * token spec.
 *
 * Token values: parsed from apps/web/src/styles/global.css custom
 * properties when present (light = :root, dark = [data-theme="dark"],
 * dark inheriting light), otherwise the hardcoded SPEC fallback below.
 * The report names the source of every token ("css:--name" or "spec"),
 * so a token the CSS has not landed yet is visible, never silent.
 *
 * SPEC fallback values mirror the visual-polish spec palette. If the
 * CSS lands different values, the parser picks those up and this
 * checker judges the landed values, not the fallback.
 *
 * Rules:
 *  - Text pairs >= 4.5:1 (WCAG relative luminance).
 *  - UI / chart pairs >= 3:1.
 *  - Honey fill vs page/surface is decorative/action fill (dark
 *    on-honey text sits on it): reported, not gated. Honey on light
 *    page is ~2:1 by design. Grid/track/border are decorative:
 *    reported, not gated. Axis labels are text: gated at 4.5.
 *  - CVD: Machado et al. (2009) simulation matrices, severity 1.0,
 *    applied in sRGB space; simulated class colours converted to
 *    CIELAB (D65) and compared pairwise with CIEDE2000. Every pair,
 *    both themes, all three deficiency types, must be >= 10.
 *    Failures are reported as-is; colours are never adjusted here.
 *
 * Exit code 1 on any gated miss. Imported by
 * tests/unit/contrast.test.mjs so `npm test` runs the same checks.
 */
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const GLOBAL_CSS = join(ROOT, "apps/web/src/styles/global.css");

/**
 * key -> { aliases: CSS var names in priority order,
 *          light/dark: SPEC fallback hex,
 *          fallbackFrom: resolve from another token when no var exists }
 */
export const SPEC = {
  page: { aliases: ["--page"], light: "#fffdf8", dark: "#14100b" },
  surface: { aliases: ["--surface"], light: "#ffffff", dark: "#1d1710" },
  surfaceMuted: { aliases: ["--surface-2", "--surface-muted"], light: "#fff6e0", dark: "#2a2015" },
  text: { aliases: ["--text"], light: "#2a1d12", dark: "#f3e9d7" },
  textMuted: { aliases: ["--muted", "--text-muted"], light: "#6b5a47", dark: "#b9a98f" },
  link: { aliases: ["--link"], light: "#8a5200", dark: "#ffc35a" },
  honey: { aliases: ["--honey"], light: "#f5a524", dark: "#ffb93b" },
  honeyHover: { aliases: ["--honey-hover"], light: "#ffb63d", dark: "#ffc95e" },
  honeyActive: { aliases: ["--honey-active", "--honey-pressed"], light: "#e8960f", dark: "#f0a524" },
  onHoney: { aliases: ["--on-honey"], light: "#2a1d12", dark: "#1a1208" },
  focus: { aliases: ["--focus", "--focus-ring"], light: "#8a5200", dark: "#ffc35a" },
  border: { aliases: ["--border"], light: "#eadfc8", dark: "#3a2e1d" },
  borderStrong: {
    aliases: ["--strong-border", "--border-strong"],
    light: "#8a7a66",
    dark: "#8a7a66",
  },
  navHoverBg: {
    aliases: ["--nav-hover-bg", "--nav-hover", "--hover-bg"],
    light: "#fdf1dc",
    dark: "#413117",
  },
  navHoverText: {
    aliases: ["--nav-hover-text", "--link-hover"],
    light: "#6b3f00",
    dark: "#ffd98f",
  },
  menuHoverBg: {
    aliases: ["--menu-hover-bg", "--menu-hover", "--hover-bg"],
    light: "#fdedd3",
    dark: "#463418",
  },
  menuHoverText: {
    aliases: ["--menu-hover-text"],
    light: "#2a1d12",
    dark: "#f3e9d7",
  },
  // Chips: five tones (healthy / disease / info / chalkbrood / neutral).
  chipHealthyText: { aliases: ["--chip-healthy-text", "--healthy"], light: "#0b5d43", dark: "#9cf0cc" },
  chipHealthyBg: { aliases: ["--chip-healthy-bg", "--healthy-bg"], light: "#ddf3ea", dark: "#12392b" },
  chipDiseaseText: { aliases: ["--chip-disease-text", "--diseased", "--warn"], light: "#8a3b00", dark: "#ffc49a" },
  chipDiseaseBg: { aliases: ["--chip-disease-bg", "--diseased-bg", "--warn-bg"], light: "#fbe3d3", dark: "#4a2410" },
  chipInfoText: { aliases: ["--chip-info-text", "--info"], light: "#0b4f82", dark: "#a9d4fa" },
  chipInfoBg: { aliases: ["--chip-info-bg", "--info-bg"], light: "#dcebf8", dark: "#13304f" },
  chipChalkbroodText: { aliases: ["--chip-chalkbrood-text"], light: "#7a2e5a", dark: "#f7cfe5" },
  chipChalkbroodBg: { aliases: ["--chip-chalkbrood-bg"], light: "#f6e0ec", dark: "#4a2238" },
  chipNeutralText: { aliases: ["--chip-neutral-text", "--neutral-text"], light: "#3f454d", dark: "#d0d4da" },
  chipNeutralBg: { aliases: ["--chip-neutral-bg", "--neutral-bg"], light: "#e9ebee", dark: "#2e3238" },
  // Class colours (Stage 2 four + not-bee/invalid), Okabe-Ito based.
  classHealthy: { aliases: ["--chart-healthy", "--class-healthy"], light: "#009e73", dark: "#3ddc97" },
  classDwv: { aliases: ["--chart-dwv", "--class-dwv", "--dwv"], light: "#d55e00", dark: "#ff8a3d" },
  classVarroa: { aliases: ["--chart-varroa", "--class-varroa", "--varroa"], light: "#0072b2", dark: "#4fa3f7" },
  classChalkbrood: { aliases: ["--chart-chalkbrood", "--class-chalkbrood", "--chalkbrood"], light: "#cc79a7", dark: "#f0b4da" },
  classInvalid: { aliases: ["--chart-not-bee", "--chart-invalid", "--class-invalid", "--invalid"], light: "#4a5058", dark: "#8a8f98" },
  // Chart tokens.
  chartAxis: {
    aliases: ["--chart-axis", "--chart-axis-text", "--axis"],
    light: "#6b5a47",
    dark: "#b9a98f",
  },
  chartGrid: {
    aliases: ["--chart-grid", "--grid"],
    light: "#d9ccb2",
    dark: "#4a3c28",
  },
  chartTrack: {
    aliases: ["--chart-track", "--track", "--conf-track"],
    light: "#efe3cc",
    dark: "#3a2e1d",
  },
  chartFill: {
    // Single-measure fill (one series, no class meaning).
    aliases: ["--chart-fill", "--single-measure", "--chart-single", "--measure-fill"],
    light: "#b26a00",
    dark: "#ffb93b",
  },
};

export const CLASS_KEYS = [
  ["healthy", "classHealthy"],
  ["dwv", "classDwv"],
  ["varroa", "classVarroa"],
  ["chalkbrood", "classChalkbrood"],
  ["invalid", "classInvalid"],
];

/* ---------- colour maths ---------- */

/** "#rgb" / "#rrggbb" / "rgb(r g b)" / "rgb(r, g, b)" -> [r,g,b] 0..1, or null. */
export function parseColor(value) {
  if (typeof value !== "string") return null;
  const v = value.trim().toLowerCase();
  let m = v.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/);
  if (m) {
    const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1];
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  }
  m = v.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/);
  if (m) return [1, 2, 3].map((i) => Math.min(1, Number(m[i]) / 255));
  return null;
}

export function toHex([r, g, b]) {
  return "#" + [r, g, b].map((c) => Math.round(Math.min(1, Math.max(0, c)) * 255).toString(16).padStart(2, "0")).join("");
}

const linearize = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/** WCAG 2.x relative luminance of an sRGB triple (0..1). */
export function relativeLuminance([r, g, b]) {
  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
}

/** WCAG contrast ratio between two hex colours. */
export function contrastRatio(hexA, hexB) {
  const a = relativeLuminance(parseColor(hexA));
  const b = relativeLuminance(parseColor(hexB));
  const [hi, lo] = a >= b ? [a, b] : [b, a];
  return (hi + 0.05) / (lo + 0.05);
}

/** Machado et al. (2009) simulation matrices, severity 1.0. */
export const MACHADO = {
  protanopia: [
    0.152286, 1.052583, -0.204868,
    0.114503, 0.786281, 0.099216,
    -0.003882, -0.048116, 1.051998,
  ],
  deuteranopia: [
    0.367322, 0.860646, -0.227968,
    0.280085, 0.672501, 0.047413,
    -0.01182, 0.04294, 0.968881,
  ],
  tritanopia: [
    1.255528, -0.076749, -0.178779,
    -0.078411, 0.930809, 0.147602,
    0.004733, 0.691367, 0.3039,
  ],
};

/** Simulate a deficiency on a hex colour; returns simulated hex. */
export function simulateCvd(hex, type) {
  const [r, g, b] = parseColor(hex);
  const m = MACHADO[type];
  const out = [0, 1, 2].map((i) =>
    Math.min(1, Math.max(0, m[i * 3] * r + m[i * 3 + 1] * g + m[i * 3 + 2] * b)),
  );
  return toHex(out);
}

/** sRGB hex -> CIELAB (D65). */
export function srgbToLab(hex) {
  const [r, g, b] = parseColor(hex).map(linearize);
  // sRGB D65 matrix.
  let x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047;
  let y = r * 0.2126 + g * 0.7152 + b * 0.0722;
  let z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  x = f(x); y = f(y); z = f(z);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

/** CIEDE2000 colour difference between two Lab triples. */
export function deltaE2000([L1, a1, b1], [L2, a2, b2]) {
  const rad = Math.PI / 180;
  const C1 = Math.hypot(a1, b1);
  const C2 = Math.hypot(a2, b2);
  const cBar = (C1 + C2) / 2;
  const G = 0.5 * (1 - Math.sqrt(cBar ** 7 / (cBar ** 7 + 25 ** 7)));
  const ap1 = (1 + G) * a1;
  const ap2 = (1 + G) * a2;
  const Cp1 = Math.hypot(ap1, b1);
  const Cp2 = Math.hypot(ap2, b2);
  const hp = (ap, b) => (ap === 0 && b === 0 ? 0 : ((Math.atan2(b, ap) / rad) % 360 + 360) % 360);
  const hp1 = hp(ap1, b1);
  const hp2 = hp(ap2, b2);
  const dL = L2 - L1;
  const dC = Cp2 - Cp1;
  let dh = 0;
  if (Cp1 * Cp2 !== 0) {
    dh = hp2 - hp1;
    if (dh > 180) dh -= 360;
    else if (dh < -180) dh += 360;
  }
  const dH = 2 * Math.sqrt(Cp1 * Cp2) * Math.sin((dh / 2) * rad);
  const LBar = (L1 + L2) / 2;
  const CpBar = (Cp1 + Cp2) / 2;
  let hBar;
  if (Cp1 * Cp2 === 0) hBar = hp1 + hp2;
  else if (Math.abs(hp1 - hp2) <= 180) hBar = (hp1 + hp2) / 2;
  else hBar = (hp1 + hp2 + (hp1 + hp2 < 360 ? 360 : -360)) / 2;
  const T =
    1 -
    0.17 * Math.cos((hBar - 30) * rad) +
    0.24 * Math.cos(2 * hBar * rad) +
    0.32 * Math.cos((3 * hBar + 6) * rad) -
    0.2 * Math.cos((4 * hBar - 63) * rad);
  const dTheta = 30 * Math.exp(-(((hBar - 275) / 25) ** 2));
  const Rc = 2 * Math.sqrt(CpBar ** 7 / (CpBar ** 7 + 25 ** 7));
  const Sl = 1 + (0.015 * (LBar - 50) ** 2) / Math.sqrt(20 + (LBar - 50) ** 2);
  const Sc = 1 + 0.045 * CpBar;
  const Sh = 1 + 0.015 * CpBar * T;
  const Rt = -Math.sin(2 * dTheta * rad) * Rc;
  return Math.sqrt(
    (dL / Sl) ** 2 + (dC / Sc) ** 2 + (dH / Sh) ** 2 + Rt * (dC / Sc) * (dH / Sh),
  );
}

/* ---------- global.css parsing ---------- */

/**
 * Extract custom properties from :root (light) and
 * [data-theme="dark"] blocks. Later blocks win, matching cascade
 * order for equal specificity. var(--x) chains are resolved per
 * theme (dark inherits light vars it does not override).
 */
export function parseCssVars(cssText) {
  const light = {};
  const dark = {};
  const noComments = cssText.replace(/\/\*[\s\S]*?\*\//g, "");
  const blockRe = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = blockRe.exec(noComments)) !== null) {
    const selector = m[1].trim();
    const isRoot = /(^|,)\s*:root\s*$/.test(selector) || selector === ":root";
    const isDark = /\[data-theme\s*=\s*["']?dark["']?\]/.test(selector);
    if (!isRoot && !isDark) continue;
    const target = isDark ? dark : light;
    for (const decl of m[2].split(";")) {
      const d = decl.match(/^\s*(--[\w-]+)\s*:\s*(.+?)\s*$/);
      if (d) target[d[1]] = d[2];
    }
  }
  const resolve = (vars, value, seen = new Set()) => {
    const ref = value.match(/^var\(\s*(--[\w-]+)\s*(?:,[^)]*)?\)$/);
    if (!ref || seen.has(ref[1]) || !(ref[1] in vars)) return value;
    seen.add(ref[1]);
    return resolve(vars, vars[ref[1]], seen);
  };
  const lightResolved = {};
  for (const [k, v] of Object.entries(light)) lightResolved[k] = resolve(light, v);
  const darkMerged = { ...light, ...dark };
  const darkResolved = {};
  for (const [k, v] of Object.entries(darkMerged)) darkResolved[k] = resolve(darkMerged, v);
  return { light: lightResolved, dark: darkResolved };
}

/**
 * Resolve every SPEC token for both themes.
 * Returns { light: {key: {hex, source}}, dark: {...} }.
 * A CSS var that exists but is not a plain colour (e.g. color-mix)
 * falls back to spec and says so in `source`.
 */
export function resolveTokens(cssText) {
  const vars = cssText ? parseCssVars(cssText) : { light: {}, dark: {} };
  const out = { light: {}, dark: {} };
  for (const theme of ["light", "dark"]) {
    const resolveKey = (key, seen = new Set()) => {
      if (out[theme][key]) return out[theme][key];
      const spec = SPEC[key];
      for (const alias of spec.aliases) {
        const raw = vars[theme][alias];
        if (raw !== undefined) {
          const rgb = parseColor(raw);
          if (rgb) return (out[theme][key] = { hex: toHex(rgb), source: `css:${alias}` });
          return (out[theme][key] = {
            hex: spec[theme],
            source: `spec (css:${alias}="${raw}" not a plain colour)`,
          });
        }
      }
      if (spec.fallbackFrom && !seen.has(spec.fallbackFrom)) {
        seen.add(key);
        const from = resolveKey(spec.fallbackFrom, seen);
        return (out[theme][key] = {
          hex: from.hex,
          source: `spec (=${spec.fallbackFrom} ${from.hex}, ${from.source})`,
        });
      }
      return (out[theme][key] = { hex: spec[theme], source: "spec" });
    };
    for (const key of Object.keys(SPEC)) resolveKey(key);
  }
  return out;
}

/* ---------- checks ---------- */

const TEXT = 4.5;
const UI = 3;

function pairChecks(theme, t) {
  const rows = [];
  const add = (label, fg, bg, min, note = "") =>
    rows.push({
      theme, label, fg: t[fg].hex, bg: t[bg].hex,
      fgKey: fg, bgKey: bg, min,
      ratio: contrastRatio(t[fg].hex, t[bg].hex),
      exempt: min === null, note,
    });
  // Text pairs.
  add("text / page", "text", "page", TEXT);
  add("text / surface", "text", "surface", TEXT);
  add("text / surface-muted", "text", "surfaceMuted", TEXT);
  add("muted / page", "textMuted", "page", TEXT);
  add("muted / surface", "textMuted", "surface", TEXT);
  add("link / page", "link", "page", TEXT);
  add("link / surface", "link", "surface", TEXT);
  add("on-honey / honey", "onHoney", "honey", TEXT);
  add("on-honey / honey-hover", "onHoney", "honeyHover", TEXT);
  add("on-honey / honey-active", "onHoney", "honeyActive", TEXT);
  for (const tone of ["Healthy", "Disease", "Info", "Chalkbrood", "Neutral"]) {
    add(`chip ${tone.toLowerCase()} text / bg`, `chip${tone}Text`, `chip${tone}Bg`, TEXT);
  }
  add("nav hover text / bg", "navHoverText", "navHoverBg", TEXT);
  add("menu hover text / bg", "menuHoverText", "menuHoverBg", TEXT);
  add("chart axis text / surface", "chartAxis", "surface", TEXT);
  add("chart axis text / page", "chartAxis", "page", TEXT);
  // UI / chart pairs.
  add("focus ring / page", "focus", "page", UI);
  add("focus ring / surface", "focus", "surface", UI);
  add("strong border / surface", "borderStrong", "surface", UI);
  add("strong border / page", "borderStrong", "page", UI);
  for (const [name, key] of CLASS_KEYS) {
    add(`class ${name} / surface`, key, "surface", UI);
  }
  add("single-measure fill / surface", "chartFill", "surface", UI);
  // Decorative / action fills: reported, not gated.
  add("honey fill / page", "honey", "page", null, "decorative/action fill, on-honey text gated above");
  add("honey fill / surface", "honey", "surface", null, "decorative/action fill, on-honey text gated above");
  add("chart grid / surface", "chartGrid", "surface", null, "decorative gridline");
  add("chart track / surface", "chartTrack", "surface", null, "decorative track");
  add("border / surface", "border", "surface", null, "decorative hairline; strong border gated above");
  return rows;
}

export const CVD_MIN = 10;

function cvdChecks(theme, t) {
  const results = [];
  for (const type of Object.keys(MACHADO)) {
    const labs = CLASS_KEYS.map(([name, key]) => ({
      name,
      hex: t[key].hex,
      lab: srgbToLab(simulateCvd(t[key].hex, type)),
    }));
    const pairs = [];
    for (let i = 0; i < labs.length; i++) {
      for (let j = i + 1; j < labs.length; j++) {
        pairs.push({
          a: labs[i].name, b: labs[j].name,
          deltaE: deltaE2000(labs[i].lab, labs[j].lab),
        });
      }
    }
    pairs.sort((x, y) => x.deltaE - y.deltaE);
    results.push({ theme, type, pairs, min: pairs[0] });
  }
  return results;
}

/**
 * Run all checks. Pass cssText to judge specific CSS; omit to read
 * global.css from disk (missing file = all-spec fallback).
 */
export function runChecks(cssText) {
  const css = cssText !== undefined
    ? cssText
    : existsSync(GLOBAL_CSS)
      ? readFileSync(GLOBAL_CSS, "utf8")
      : "";
  const tokens = resolveTokens(css);
  const rows = [
    ...pairChecks("light", tokens.light),
    ...pairChecks("dark", tokens.dark),
  ];
  const cvd = [...cvdChecks("light", tokens.light), ...cvdChecks("dark", tokens.dark)];
  const failures = [
    ...rows
      .filter((r) => !r.exempt && r.ratio < r.min)
      .map((r) => `${r.theme} ${r.label}: ${r.ratio.toFixed(2)}:1 < ${r.min}:1 (${r.fg} on ${r.bg})`),
    ...cvd.flatMap((c) =>
      c.pairs
        .filter((p) => p.deltaE < CVD_MIN)
        .map((p) => `${c.theme} CVD ${c.type} ${p.a} vs ${p.b}: ΔE00 ${p.deltaE.toFixed(1)} < ${CVD_MIN}`),
    ),
  ];
  return { tokens, rows, cvd, failures, cssFound: css.length > 0 };
}

export function formatReport({ tokens, rows, cvd, failures, cssFound }) {
  const lines = [];
  lines.push(
    cssFound
      ? "Tokens: global.css vars where present, SPEC fallback otherwise (source per token below)."
      : "Tokens: global.css not found/readable — all SPEC fallback values.",
  );
  for (const theme of ["light", "dark"]) {
    lines.push(`\n== ${theme} tokens ==`);
    for (const [key, v] of Object.entries(tokens[theme])) {
      lines.push(`  ${key.padEnd(18)} ${v.hex}  ${v.source}`);
    }
    lines.push(`\n== ${theme} contrast ==`);
    for (const r of rows.filter((x) => x.theme === theme)) {
      const verdict = r.exempt ? "report" : r.ratio >= r.min ? "PASS" : "FAIL";
      const gate = r.exempt ? "  —  " : `>=${r.min}`;
      lines.push(
        `  ${verdict.padEnd(6)} ${r.label.padEnd(34)} ${r.fg} on ${r.bg}  ${r.ratio.toFixed(2).padStart(6)}:1  ${gate}${r.note ? `  (${r.note})` : ""}`,
      );
    }
  }
  lines.push(`\n== CVD (Machado 2009 severity 1.0, CIEDE2000, min >= ${CVD_MIN}) ==`);
  for (const c of cvd) {
    lines.push(
      `  ${c.theme.padEnd(5)} ${c.type.padEnd(13)} min ΔE00 ${c.min.deltaE.toFixed(1).padStart(5)}  (${c.min.a} vs ${c.min.b})` +
        (c.min.deltaE >= CVD_MIN ? "  PASS" : "  FAIL"),
    );
    for (const p of c.pairs.filter((x) => x.deltaE < CVD_MIN)) {
      lines.push(`        below min: ${p.a} vs ${p.b} ΔE00 ${p.deltaE.toFixed(1)}`);
    }
  }
  if (failures.length) {
    lines.push(`\n${failures.length} failure(s):`);
    for (const f of failures) lines.push(`  - ${f}`);
  } else {
    lines.push("\nAll gated contrast and CVD checks pass.");
  }
  return lines.join("\n");
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const result = runChecks();
  console.log(formatReport(result));
  process.exit(result.failures.length ? 1 : 0);
}
