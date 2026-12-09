/** D1 i18n architecture: dictionaries complete, routes exist for de/ur. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { en } from "../../apps/web/src/i18n/en.ts";
import { de } from "../../apps/web/src/i18n/de.ts";
import { ur } from "../../apps/web/src/i18n/ur.ts";

function keyPaths(obj, prefix = "", out = []) {
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object") keyPaths(value, path, out);
    else out.push(path);
  }
  return out.sort();
}

test("de and ur dictionaries have exactly the en keys", () => {
  assert.deepEqual(keyPaths(de), keyPaths(en));
  assert.deepEqual(keyPaths(ur), keyPaths(en));
});

test("every EN page has de and ur route files", () => {
  const pagesDir = join(process.cwd(), "apps", "web", "src", "pages");
  const enPages = readdirSync(pagesDir).filter((f) => f.endsWith(".astro"));
  assert.ok(enPages.length >= 22);
  for (const page of enPages) {
    assert.ok(existsSync(join(pagesDir, "de", page)), `missing de/${page}`);
    assert.ok(existsSync(join(pagesDir, "ur", page)), `missing ur/${page}`);
  }
});
