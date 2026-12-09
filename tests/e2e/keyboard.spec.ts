/** D4 keyboard walkthrough: skip link, visible focus, tab order through
 * header and detector basics. */
import { test, expect, type Page } from "@playwright/test";

async function focusedDescriptor(page: Page): Promise<string> {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return "body";
    return `${el.tagName.toLowerCase()}#${el.id || ""}.${el.className || ""}`;
  });
}

async function focusOutline(page: Page): Promise<string> {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el) return "";
    const style = getComputedStyle(el);
    return `${style.outlineStyle}/${style.outlineWidth}/${style.boxShadow}`;
  });
}

test("skip link is first, visible on focus, and jumps to main", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.locator(".skip-link")).toBeFocused();
  const box = await page.locator(".skip-link").boundingBox();
  expect(box && box.y).toBeGreaterThanOrEqual(0);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#main$/);
  const mainTop = await page.evaluate(() => {
    const main = document.querySelector("#main");
    return main ? Math.abs(main.getBoundingClientRect().top) : 9999;
  });
  expect(mainTop).toBeLessThan(400);
});

test("tab order reaches header controls with visible focus", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  const seen: string[] = [];
  for (let i = 0; i < 25; i += 1) {
    await page.keyboard.press("Tab");
    seen.push(await focusedDescriptor(page));
  }
  const joined = seen.join(" ");
  expect(joined).toContain("nav-project-btn");
  expect(joined).toContain("search-open");
  expect(joined).toContain("lang-btn");
  // Focus indicator present on a header button.
  await page.locator("#nav-project-btn").focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  const outline = await focusOutline(page);
  expect(outline).not.toContain("none/0px/none");
});

test("detector basics are keyboard reachable: dropzone, tabs, toolbar", async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/detector/");
  await expect(page.locator("#detector-status")).toContainText("Model ready", { timeout: 120_000 });
  await page.locator("#dropzone").focus();
  await expect(page.locator("#dropzone")).toBeFocused();
  const outline = await focusOutline(page);
  expect(outline).not.toContain("none/0px/none");
  // Tabs: focus first tab, arrow to next, panel follows.
  await page.locator("#detector-tabs-tab-results").focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#detector-tabs-tab-charts")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#detector-tabs-panel-charts")).toBeVisible();
  // Sample row summary is a native keyboard control.
  await page.locator("details.sample-row > summary").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-sample-url]").first()).toBeVisible();
});
