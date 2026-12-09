/** axe accessibility scan.
 * All EN pages, a representative DE/UR subset (full 3-language axe is D4),
 * the 404 page, and dark-theme scans of key pages. */
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

function collectRoutes(dir: string, base: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      collectRoutes(full, base, out);
    } else if (entry === "index.html") {
      const rel = relative(base, join(dir));
      out.push(rel === "" ? "/" : `/${rel.split(sep).join("/")}/`);
    }
  }
  return out.sort();
}

const distDir = join(process.cwd(), "apps", "web", "dist");
const allRoutes = collectRoutes(distDir, distDir);
const enRoutes = allRoutes.filter((r) => !r.startsWith("/de/") && !r.startsWith("/ur/"));
const localisedSubset = [
  "/de/", "/de/project/", "/de/detector/", "/de/contact/", "/de/models-data/",
  "/ur/", "/ur/project/", "/ur/detector/", "/ur/contact/", "/ur/models-data/",
].filter((r) => allRoutes.includes(r));
const routes = [...enRoutes, ...localisedSubset];

test("every built page exists in the route list", () => {
  expect(allRoutes.length).toBeGreaterThan(60);
  expect(allRoutes).toContain("/");
  expect(allRoutes).toContain("/detector/");
  expect(allRoutes).toContain("/de/detector/");
  expect(allRoutes).toContain("/ur/detector/");
  expect(allRoutes).toContain("/research/");
});

for (const route of routes) {
  test(`axe: ${route} has no violations`, async ({ page }) => {
    await page.goto(route);
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
}

for (const route of ["/", "/detector/", "/de/", "/ur/", "/de/detector/", "/ur/detector/", "/de/contact/", "/ur/contact/"]) {
  test(`axe dark: ${route} has no violations`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("apissight-theme", "dark"));
    await page.goto(route);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
}

test("axe: 404 page has no violations", async ({ page }) => {
  await page.goto("/this-page-does-not-exist-404-check");
  await expect(page.locator("main")).toBeVisible();
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});
