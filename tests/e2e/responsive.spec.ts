/** D4 responsive QA: widths 360/390/768/1024/1280/1920 across EN/DE/UR key
 * pages. Fails on horizontal overflow, missing alt text, small touch
 * targets (controls, not inline prose links), non-stacked form fields and
 * non-resizing charts. */
import { test, expect, type Page } from "@playwright/test";

const WIDTHS = [360, 390, 768, 1024, 1280, 1920];
const PAGES = ["", "project/", "detector/", "contact/", "models-data/", "references/"];
const LANGS = ["", "de/", "ur/"];

async function overflow(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

for (const width of WIDTHS) {
  test(`no horizontal overflow or missing alt at ${width}px (EN/DE/UR key pages)`, async ({ page }) => {
    test.setTimeout(240_000);
    await page.setViewportSize({ width, height: 900 });
    for (const lang of LANGS) {
      for (const path of PAGES) {
        const route = `/${lang}${path}`;
        await page.goto(route);
        expect(await overflow(page), `${route} @${width}`).toBeLessThanOrEqual(0);
        const missingAlt = await page.evaluate(
          () => [...document.querySelectorAll("img")].filter((img) => !img.hasAttribute("alt")).length,
        );
        expect(missingAlt, `${route} images without alt`).toBe(0);
      }
    }
  });
}

test("touch targets for controls are at least 44px tall at 360px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  for (const route of ["/", "/detector/", "/contact/", "/ur/", "/de/project/"]) {
    await page.goto(route);
    // Measure settled geometry: entrance animations scale from 0.98, which
    // would report a 44px target as ~43px mid-animation under load.
    await page.evaluate(async () => {
      const finite = document.getAnimations().filter(
        (a) => a.effect?.getTiming().iterations !== Infinity,
      );
      await Promise.all(finite.map((a) => a.finished.catch(() => {})));
    });
    const small = await page.evaluate(() => {
      const els = [...document.querySelectorAll<HTMLElement>(
        "button, summary, .btn, .nav-link, .drawer-direct, input:not([type='checkbox']):not([type='hidden']), select, textarea",
      )];
      return els
        .filter((el) => {
          const r = el.getBoundingClientRect();
          const style = getComputedStyle(el);
          return r.width > 0 && r.height > 0 && style.visibility !== "hidden" && r.height < 44;
        })
        .map((el) => `${el.tagName.toLowerCase()}#${el.id || el.className} h=${Math.round(el.getBoundingClientRect().height)}`);
    });
    expect(small, `${route} small targets`).toEqual([]);
  }
});

test("contact form is single-column and tables scroll inside their wrap at 360px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/contact/");
  const nameBox = await page.locator("#name").boundingBox();
  const emailBox = await page.locator("#email").boundingBox();
  expect(nameBox && emailBox).toBeTruthy();
  expect(Math.abs(nameBox!.x - emailBox!.x)).toBeLessThan(2);
  expect(emailBox!.y).toBeGreaterThan(nameBox!.y + nameBox!.height - 1);

  await page.goto("/project/");
  await page.locator("#project-tabs-tab-problem").click();
  const wrap = page.locator(".table-wrap").first();
  await expect(wrap).toHaveAttribute("tabindex", "0");
  const scrollable = await wrap.evaluate((el) => getComputedStyle(el).overflowX);
  expect(["auto", "scroll"]).toContain(scrollable);
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});

test("detector charts resize with the viewport", async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/detector/");
  await expect(page.locator("#detector-status")).toContainText("Model ready", { timeout: 120_000 });
  await page.locator("details.sample-row > summary").click();
  await page.locator("[data-sample-url]").first().click();
  await expect(page.locator(".result-card").first()).toBeVisible({ timeout: 120_000 });
  await page.locator("#detector-tabs-tab-charts").click();
  const wide = await page.locator("#chart-outcomes").boundingBox();
  await page.setViewportSize({ width: 360, height: 800 });
  await page.waitForTimeout(400);
  const narrow = await page.locator("#chart-outcomes").boundingBox();
  expect(wide && narrow).toBeTruthy();
  expect(narrow!.width).toBeLessThan(wide!.width);
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});
