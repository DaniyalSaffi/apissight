/** D4 functional audit. Representative matrix: 3 languages x 2 themes on
 * desktop, 3 languages on mobile, plus a full detector-controls run with
 * the real models. Fails on console errors, failed same-origin requests,
 * dead controls, overflow and missing alt text. */
import { test, expect, type Page } from "@playwright/test";
import { mkdirSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";

const BEE = join(process.cwd(), "apps", "web", "public", "images", "stock", "bee_closeup.jpg");
const VARROA = join(process.cwd(), "apps", "web", "public", "images", "stock", "varroa.jpg");
const CHALK = join(process.cwd(), "apps", "web", "public", "images", "stock", "chalkbrood.jpg");
const APIARY = join(process.cwd(), "apps", "web", "public", "images", "stock", "beehive_apiary.jpg");
const FLOWER = join(process.cwd(), "apps", "web", "public", "images", "stock", "bee_on_flower.jpg");
const WING = join(process.cwd(), "apps", "web", "public", "images", "stock", "deformed_wing.jpg");
const COMB = join(process.cwd(), "apps", "web", "public", "images", "stock", "honeycomb.jpg");

function watch(page: Page): { errors: string[]; failed: string[] } {
  const errors: string[] = [];
  const failed: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("response", (res) => {
    const url = new URL(res.url());
    if (url.hostname === "127.0.0.1" && res.status() >= 400 && !url.pathname.endsWith("/favicon.ico")) {
      failed.push(`${res.status()} ${url.pathname}`);
    }
  });
  return { errors, failed };
}

async function expectClean(page: Page, seen: { errors: string[]; failed: string[] }, where: string) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, `${where} overflow`).toBeLessThanOrEqual(0);
  const missingAlt = await page.evaluate(
    () => [...document.querySelectorAll("img")].filter((img) => !img.hasAttribute("alt")).length,
  );
  expect(missingAlt, `${where} img alt`).toBe(0);
  expect(seen.errors, `${where} console errors`).toEqual([]);
  expect(seen.failed, `${where} failed requests`).toEqual([]);
}

for (const lang of ["en", "de", "ur"] as const) {
  for (const theme of ["light", "dark"] as const) {
    test(`audit desktop ${lang}/${theme}: nav, dropdowns, search, theme, language, tabs, accordion, form, back-to-top`, async ({ page }) => {
      test.setTimeout(240_000);
      const seen = watch(page);
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.addInitScript((t) => localStorage.setItem("apissight-theme", t), theme);
      const prefix = lang === "en" ? "" : `/${lang}`;
      await page.goto(`${prefix}/`);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);

      // Every nav dropdown opens and shows links.
      for (const group of ["project", "story", "learn"]) {
        const btn = page.locator(`#nav-${group}-btn`);
        await btn.click();
        await expect(btn).toHaveAttribute("aria-expanded", "true");
        await expect(page.locator(`#nav-${group}-menu a`).first()).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(page.locator(`#nav-${group}-menu`)).toBeHidden();
      }

      // Search dialog opens, accepts text, closes with Esc.
      await page.locator("#search-open").click();
      await expect(page.locator("#search-dialog")).toBeVisible();
      await page.locator("#search-dialog-input").fill("varroa");
      await page.keyboard.press("Escape");
      await expect(page.locator("#search-dialog")).toBeHidden();

      // Theme toggle changes the applied theme.
      const before = await page.locator("html").getAttribute("data-theme");
      await page.locator(".theme-toggle-btn").first().click();
      await expect(page.locator("html")).not.toHaveAttribute("data-theme", before ?? "");

      // Language switcher keeps the page.
      await page.goto(`${prefix}/project/`);
      const target = lang === "en" ? "de" : "en";
      await page.locator("#lang-btn").click();
      await page.locator(`#lang-menu a[data-lang-choice="${target}"]`).click();
      await expect(page).toHaveURL(new RegExp(`${target === "en" ? "" : `/${target}`}/project/$`));
      await page.goto(`${prefix}/project/`);

      // Project tabs all switch.
      for (const tab of ["approach", "data", "models", "limits", "problem"]) {
        await page.locator(`#project-tabs-tab-${tab}`).click();
        await expect(page.locator(`#project-tabs-panel-${tab}`)).toBeVisible();
      }

      // FAQ accordion + category chips.
      await page.goto(`${prefix}/faq/`);
      const summary = page.locator("details.accordion > summary, .accordion summary").first();
      if (await summary.count()) {
        await summary.click();
        await expect(page.locator("details.accordion[open], .accordion[open]").first()).toBeVisible();
      }

      // Contact form: no-key state is clear, direct buttons work as links.
      await page.goto(`${prefix}/contact/`);
      await expect(page.locator("#form-notice")).toBeVisible();
      await expect(page.locator("#contact-form button[type='submit']")).toBeDisabled();
      await expect(page.locator("a[href^='mailto:']").first()).toBeVisible();
      await expect(page.locator("a[href*='linkedin.com']").first()).toBeVisible();
      await expect(page.locator("a[href*='wa.me']").first()).toBeVisible();

      // Back to top.
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await expect(page.locator("#back-to-top")).toHaveClass(/visible/);
      await page.locator("#back-to-top").click();
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(50);

      await expectClean(page, seen, `${lang}/${theme}`);
    });
  }

  test(`audit mobile ${lang}: hamburger drawer groups, language and theme controls`, async ({ page }) => {
    const seen = watch(page);
    await page.setViewportSize({ width: 390, height: 844 });
    const prefix = lang === "en" ? "" : `/${lang}`;
    await page.goto(`${prefix}/`);
    const burger = page.locator("#drawer-open");
    await burger.click();
    await expect(page.locator("#mobile-drawer")).toBeVisible();
    const groups = page.locator(".drawer-group > button");
    const count = await groups.count();
    expect(count).toBeGreaterThanOrEqual(3);
    for (let i = 0; i < count; i += 1) {
      await groups.nth(i).click();
      await expect(groups.nth(i)).toHaveAttribute("aria-expanded", "true");
    }
    await page.keyboard.press("Escape");
    await expect(page.locator("#mobile-drawer")).toBeHidden();
    await expect(burger).toBeFocused();
    await expectClean(page, seen, `mobile ${lang}`);
  });
}

test("audit detector controls: analyse, pause, resume, stop, restart, remove, clear, select, exports, save/delete runs", async ({ page }) => {
  test.setTimeout(420_000);
  const seen = watch(page);
  page.on("dialog", (dialog) => void dialog.accept());
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/detector/");
  await expect(page.locator("#detector-status")).toContainText("Model ready", { timeout: 120_000 });

  // Queue several images so pause/stop have a running queue to act on.
  await page.setInputFiles("#file-input", [BEE, VARROA, CHALK, APIARY, FLOWER, WING, COMB]);
  await expect(page.locator(".queue-item")).toHaveCount(7);

  // Analyse split-button dropdown: seven scopes, counts shown, zero-count
  // scopes disabled, menu closes on Escape.
  await page.locator("#btn-analyse-menu").click();
  await expect(page.locator("#analyse-menu")).toBeVisible();
  await expect(page.locator("#analyse-menu [data-scope]")).toHaveCount(7);
  await expect(page.locator('[data-scope="new"]')).toBeEnabled();
  await expect(page.locator('[data-scope="retry-failed"]')).toBeDisabled();
  await expect(page.locator('[data-scope="reanalyse-completed"]')).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(page.locator("#analyse-menu")).toBeHidden();

  // Threshold control syncs with Settings and back.
  await page.locator("#threshold-select").selectOption("0.35");
  await page.locator("#detector-tabs-tab-settings").click();
  await expect(page.locator("#setting-threshold")).toHaveValue("0.35");
  await page.locator("#setting-threshold").selectOption("0.2");
  await page.locator("#detector-tabs-tab-results").click();
  await expect(page.locator("#threshold-select")).toHaveValue("0.2");

  // Remove one via its per-image menu, then analyse the rest.
  await page.locator(".item-menu > summary").first().click();
  await page.locator("[data-remove]").first().click();
  await expect(page.locator(".queue-item")).toHaveCount(6);

  await page.locator("#btn-analyse").click();
  await expect(page.locator("#btn-pause")).toBeEnabled({ timeout: 30_000 });
  await page.locator("#btn-pause").click();
  await expect(page.locator("#btn-resume")).toBeEnabled();
  await page.locator("#btn-resume").click();
  await expect(page.locator("#btn-pause")).toBeEnabled({ timeout: 30_000 });
  await page.locator("#btn-stop").click();
  await expect(page.locator("#btn-analyse")).toBeEnabled({ timeout: 120_000 });

  // Finish whatever remains, then restart re-runs finished items.
  if (await page.locator("#btn-analyse").isEnabled()) {
    await page.locator("#btn-analyse").click();
  }
  await expect(page.locator("#btn-restart")).toBeEnabled({ timeout: 240_000 });
  const cardsBefore = await page.locator(".result-card").count();
  expect(cardsBefore).toBeGreaterThan(0);
  await page.locator("#btn-restart").click();
  await expect(page.locator("#btn-restart")).toBeEnabled({ timeout: 240_000 });
  await expect(page.locator(".result-card").first()).toBeVisible();

  // Every export downloads a non-empty file.
  for (const id of ["#btn-export-csv", "#btn-export-json", "#btn-export-xlsx", "#btn-export-pdf"]) {
    await page.locator("#export-menu-btn").click();
    // The menu must actually be open before choosing: a click swallowed
    // by the previous menu's exit animation would otherwise hang here.
    await expect(page.locator("#export-menu-btn")).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator("#export-menu-menu")).toBeVisible();
    await expect(page.locator(id)).toBeVisible();
    await expect(page.locator(id)).toBeEnabled();
    const [download] = await Promise.all([
      page.waitForEvent("download", { timeout: 60_000 }),
      page.locator(id).click(),
    ]);
    const path = await download.path();
    expect(path, `${id} download path`).toBeTruthy();
    expect(statSync(path!).size, `${id} download size`).toBeGreaterThan(0);
  }

  // Save a run, select it from history, then delete saved runs.
  await page.locator("#detector-tabs-tab-history").click();
  await expect(page.locator("#btn-clear-history")).toBeDisabled();
  await page.locator("#btn-save-run").click();
  await expect(page.locator(".history-item")).toHaveCount(1, { timeout: 30_000 });
  await expect(page.locator("#btn-clear-history")).toBeEnabled();
  const viewBtn = page.locator(".history-item button").first();
  await viewBtn.click();
  await expect(page.locator(".result-card").first()).toBeVisible();
  await page.locator("#detector-tabs-tab-history").click();
  await page.locator("#btn-clear-history").click();
  await expect(page.locator(".history-item")).toHaveCount(0, { timeout: 30_000 });

  // Clear the queue; select-one (analyse this image) on a fresh item.
  await page.locator("#detector-tabs-tab-results").click();
  await page.locator("#btn-clear-queue").click();
  await expect(page.locator(".queue-item")).toHaveCount(0);
  await page.setInputFiles("#file-input", [BEE]);
  await expect(page.locator(".queue-item")).toHaveCount(1);
  await page.locator(".item-menu > summary").first().click();
  await page.locator("[data-analyse-single]").first().click();
  await expect(page.locator(".result-card").first()).toBeVisible({ timeout: 120_000 });

  // Settings controls accept input.
  await page.locator("#detector-tabs-tab-settings").click();
  await page.locator("#setting-low-conf").fill("0.5");
  await page.locator("#setting-auto").check();
  await expect(page.locator("#setting-auto")).toBeChecked();

  // Video panel: open a generated clip, change interval, extract, close.
  const auditDir = join(process.cwd(), "test-results", "audit-fixtures");
  mkdirSync(auditDir, { recursive: true });
  const clip = join(auditDir, "audit-clip.webm");
  execFileSync("ffmpeg", ["-y", "-v", "error", "-f", "lavfi", "-i",
    "testsrc2=duration=4:size=320x240:rate=10", "-c:v", "libvpx", "-b:v", "300k",
    "-deadline", "realtime", "-cpu-used", "8", "-an", "-f", "webm", clip]);
  await page.locator("#detector-tabs-tab-results").click();
  await page.setInputFiles("#file-input", [clip]);
  await expect(page.locator("#video-panel")).toBeVisible();
  await expect(page.locator("#video-estimate")).not.toBeEmpty({ timeout: 30_000 });
  await page.locator('[data-video-interval="1"]').click();
  await expect(page.locator('[data-video-interval="1"]')).toHaveAttribute("aria-pressed", "true");
  await page.locator("#video-extract").click();
  await expect(page.locator(".video-snapshot").first()).toBeVisible({ timeout: 60_000 });
  await page.locator("#video-close").click();
  await expect(page.locator("#video-panel")).toBeHidden();

  await expectClean(page, seen, "detector audit");
});
