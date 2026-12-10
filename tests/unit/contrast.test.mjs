/** Visual-polish contrast + CVD gate.
 * Runs the same checks as `npm run check:contrast`
 * (scripts/check-contrast.mjs): WCAG text >= 4.5, UI/chart >= 3,
 * Machado-2009 CVD simulation with CIEDE2000 >= 10 for every class
 * colour pair, both themes. Token values come from global.css vars
 * when present, else the spec fallback in the script. */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  contrastRatio,
  deltaE2000,
  parseCssVars,
  resolveTokens,
  runChecks,
  simulateCvd,
  srgbToLab,
} from "../../scripts/check-contrast.mjs";

test("contrast maths sanity: black/white is 21:1, identical colours 1:1", () => {
  assert.ok(Math.abs(contrastRatio("#000000", "#ffffff") - 21) < 0.01);
  assert.ok(Math.abs(contrastRatio("#f5a524", "#f5a524") - 1) < 1e-9);
});

test("CIEDE2000 sanity: identical Lab is 0, black/white is ~100", () => {
  assert.equal(deltaE2000([50, 10, -20], [50, 10, -20]), 0);
  const bw = deltaE2000(srgbToLab("#000000"), srgbToLab("#ffffff"));
  assert.ok(Math.abs(bw - 100) < 0.5, `black/white ΔE00 ${bw}`);
});

test("CVD simulation keeps greys grey (Machado rows sum to ~1)", () => {
  for (const type of ["protanopia", "deuteranopia", "tritanopia"]) {
    const sim = simulateCvd("#808080", type);
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(sim.slice(i, i + 2), 16));
    assert.ok(Math.max(r, g, b) - Math.min(r, g, b) <= 2, `${type} grey -> ${sim}`);
  }
});

test("CSS parser: dark inherits light, var() chains resolve, later wins", () => {
  const vars = parseCssVars(`
    :root { --text: #111111; --muted: var(--text); --page: #ffffff; }
    :root { --page: #fffdf8; }
    [data-theme="dark"] { --text: #eeeeee; }
  `);
  assert.equal(vars.light["--muted"], "#111111");
  assert.equal(vars.light["--page"], "#fffdf8");
  assert.equal(vars.dark["--text"], "#eeeeee");
  assert.equal(vars.dark["--muted"], "#eeeeee");
  assert.equal(vars.dark["--page"], "#fffdf8");
});

test("token resolution reports css vs spec source per token", () => {
  const tokens = resolveTokens(`:root { --text: #123456; }`);
  assert.equal(tokens.light.text.hex, "#123456");
  assert.equal(tokens.light.text.source, "css:--text");
  assert.equal(tokens.light.honey.source, "spec");
  // Dark inherits the light --text var, as the cascade would.
  assert.equal(tokens.dark.text.hex, "#123456");
});

test("all gated contrast and CVD checks pass (global.css tokens)", () => {
  const { failures, rows, cvd } = runChecks();
  assert.ok(rows.length >= 60, `expected full pair table, got ${rows.length} rows`);
  assert.equal(cvd.length, 6, "3 deficiency types x 2 themes");
  assert.deepEqual(failures, [], `contrast/CVD failures:\n${failures.join("\n")}`);
});
