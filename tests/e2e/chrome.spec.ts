/** D1 chrome tests: nav dropdowns, drawer, theme 3-state, language switcher,
 * search dialog, banner dismiss, back-to-top, breadcrumbs, hreflang. */
import { test, expect } from "@playwright/test";

test.describe("desktop chrome", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("nav dropdown opens, arrow-keys, Esc closes and returns focus", async ({ page }) => {
    await page.goto("/");
    const btn = page.locator("#nav-project-btn");
    await expect(btn).toHaveAttribute("aria-expanded", "false");
    await btn.click();
    await expect(btn).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator("#nav-project-menu")).toBeVisible();
    await btn.press("ArrowDown");
    await expect(page.locator("#nav-project-menu a").first()).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(page.locator("#nav-project-menu a").nth(1)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.locator("#nav-project-menu")).toBeHidden();
    await expect(btn).toBeFocused();
    // Outside click closes. (Click low on the page: the open menu
    // legitimately overlays the hero heading.)
    await btn.click();
    await expect(page.locator("#nav-project-menu")).toBeVisible();
    await page.mouse.click(640, 720);
    await expect(page.locator("#nav-project-menu")).toBeHidden();
  });

  test("theme cycles system -> light -> dark and persists", async ({ page }) => {
    await page.goto("/");
    const html = page.locator("html");
    await expect(html).toHaveAttribute("data-theme-pref", "system");
    const toggle = page.locator(".theme-toggle-btn").first();
    await toggle.click();
    await expect(html).toHaveAttribute("data-theme-pref", "light");
    await expect(html).toHaveAttribute("data-theme", "light");
    await toggle.click();
    await expect(html).toHaveAttribute("data-theme-pref", "dark");
    await expect(html).toHaveAttribute("data-theme", "dark");
    await expect(page.locator("#theme-color-meta")).toHaveAttribute("content", "#14100B");
    await page.reload();
    await expect(html).toHaveAttribute("data-theme-pref", "dark");
    await expect(html).toHaveAttribute("data-theme", "dark");
    await toggle.click();
    await expect(html).toHaveAttribute("data-theme-pref", "system");
  });

  test("language switcher keeps the current page and sets lang/dir", async ({ page }) => {
    await page.goto("/project/");
    await page.locator("#lang-btn").click();
    await page.locator('#lang-menu a[data-lang-choice="de"]').click();
    await expect(page).toHaveURL(/\/de\/project\/$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "de");
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
    await page.locator("#lang-btn").click();
    await page.locator('#lang-menu a[data-lang-choice="ur"]').click();
    await expect(page).toHaveURL(/\/ur\/project\/$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "ur");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    const stored = await page.evaluate(() => localStorage.getItem("apissight-lang"));
    expect(stored).toBe("ur");
    // hreflang alternates for all three languages + x-default.
    for (const code of ["en", "de", "ur", "x-default"]) {
      await expect(page.locator(`link[rel="alternate"][hreflang="${code}"]`)).toHaveCount(1);
    }
  });

  test("DE and UR detector routes exist with localised chrome", async ({ page }) => {
    await page.goto("/de/detector/");
    await expect(page.locator("html")).toHaveAttribute("lang", "de");
    await expect(page.locator(".btn-detector")).toContainText("Detektor ausprobieren");
    await page.goto("/ur/contact/");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.locator(".release-banner")).toContainText("ابتدائی ریلیز");
  });

  test("search dialog opens, focuses input, submits to search page", async ({ page }) => {
    await page.goto("/");
    await page.locator("#search-open").click();
    await expect(page.locator("#search-dialog")).toBeVisible();
    await expect(page.locator("#search-dialog-input")).toBeFocused();
    await page.locator("#search-dialog-input").fill("varroa");
    await page.locator("#search-dialog button[type='submit']").click();
    await expect(page).toHaveURL(/\/search\/?\?q=varroa/);
  });

  test("banner dismisses for the session", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".release-banner")).toBeVisible();
    await page.locator("#banner-dismiss").click();
    await expect(page.locator(".release-banner")).toBeHidden();
    await page.reload();
    await expect(page.locator(".release-banner")).toBeHidden();
  });

  test("breadcrumbs on inner pages, none on home; back-to-top works", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".breadcrumbs")).toHaveCount(0);
    await page.goto("/research/");
    await expect(page.locator(".breadcrumbs")).toBeVisible();
    await expect(page.locator(".breadcrumbs")).toContainText("Home");
    await expect(page.locator(".breadcrumbs")).toContainText("Research");
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(page.locator("#back-to-top")).toHaveClass(/visible/);
    await page.locator("#back-to-top").click();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(50);
  });
});

test.describe("mobile chrome", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("hamburger opens drawer, accordion groups, Esc closes, focus returns", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".main-nav")).toBeHidden();
    const burger = page.locator("#drawer-open");
    await expect(burger).toBeVisible();
    await burger.click();
    await expect(burger).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator("#mobile-drawer")).toBeVisible();
    await expect(page.locator("body")).toHaveClass(/drawer-open/);
    const groupBtn = page.locator(".drawer-group > button").first();
    await groupBtn.click();
    await expect(groupBtn).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator("#drawer-project")).toBeVisible();
    await expect(page.locator("#drawer-project a").first()).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("#mobile-drawer")).toBeHidden();
    await expect(burger).toBeFocused();
    await expect(page.locator("body")).not.toHaveClass(/drawer-open/);
  });

  test("no horizontal overflow at 360px", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    for (const route of ["/", "/detector/", "/ur/", "/de/project/"]) {
      await page.goto(route);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, route).toBeLessThanOrEqual(0);
    }
  });
});
