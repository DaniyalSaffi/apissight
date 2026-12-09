/** D4 axe accessibility scan: every built page (EN/DE/UR) in both light
 * and dark themes, plus the 404 page. */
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

test("every built page exists in the route list", () => {
  expect(allRoutes.length).toBeGreaterThan(70);
  for (const route of ["/", "/detector/", "/de/detector/", "/ur/detector/", "/research/",
    "/references/", "/de/references/", "/ur/references/",
    "/accessibility/", "/de/accessibility/", "/ur/accessibility/"]) {
    expect(allRoutes).toContain(route);
  }
});

for (const theme of ["light", "dark"] as const) {
  for (const route of allRoutes) {
    test(`axe ${theme}: ${route} has no violations`, async ({ page }) => {
      await page.addInitScript((t) => localStorage.setItem("apissight-theme", t), theme);
      await page.goto(route);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations).toEqual([]);
    });
  }
}

test("axe: 404 page has no violations", async ({ page }) => {
  await page.goto("/this-page-does-not-exist-404-check");
  await expect(page.locator("main")).toBeVisible();
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});
