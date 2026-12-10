/** D3 language tests: lang/dir, switcher keeps page, DE/UR detector sample
 * run with localised UI + raw model label preserved, English-leakage spot
 * checks, AI translation footer note. Full leakage scan: check:i18n --strict. */
import { test, expect } from "@playwright/test";

const ENGLISH_CHROME = [
  "Skip to main content",
  "Try the detector",
  "Early release: some sections are still being completed.",
  "Back to top",
  "Open menu",
  "Search the site",
  "Healthy hives, sharper eyes.",
];

for (const [lang, dir] of [["de", "ltr"], ["ur", "rtl"]] as const) {
  test(`${lang}: lang/dir, footer AI note, no English chrome`, async ({ page }) => {
    for (const route of [`/${lang}/`, `/${lang}/project/`, `/${lang}/contact/`, `/${lang}/faq/`]) {
      await page.goto(route);
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
      await expect(page.locator("html")).toHaveAttribute("dir", dir);
      const text = await page.locator("body").innerText();
      for (const phrase of ENGLISH_CHROME) {
        expect(text, `${route} leaks "${phrase}"`).not.toContain(phrase);
      }
    }
    await page.goto(`/${lang}/`);
    await expect(page.locator(".site-footer")).toContainText(
      lang === "de" ? "Mit KI-Unterstützung übersetzt" : "AI کی مدد سے ترجمہ",
    );
  });

  test(`${lang}: detector sample run shows localised UI and raw label`, async ({ page }) => {
    test.setTimeout(240_000);
    await page.goto(`/${lang}/detector/`);
    await expect(page.locator("html")).toHaveAttribute("dir", dir);
    // Model-ready status must be localised, not the English string.
    await expect(page.locator("#detector-status")).not.toContainText("Loading models", {
      timeout: 120_000,
    });
    await expect(page.locator("#detector-status")).toContainText("1.0.0-converted", {
      timeout: 120_000,
    });
    const statusText = await page.locator("#detector-status").innerText();
    expect(statusText).not.toContain("Model ready");
    expect(statusText).not.toContain("Images are analysed on this device");
    await page.locator("details.sample-row > summary").click();
    await page.locator("[data-sample-url]").first().click();
    const card = page.locator(".result-card").first();
    await expect(card).toBeVisible({ timeout: 120_000 });
    await expect(card.locator(".decision-tag")).toBeVisible();
    // Raw model label preserved in small print under the localised name.
    await card.locator("details.result-details > summary").click();
    await expect(card).toContainText("Honey Bee or Beehive");
    const cardText = await card.innerText();
    expect(cardText).not.toContain("All probabilities");
    expect(cardText).not.toContain("Low confidence. Treat this result");
  });
}

test("switcher keeps the current page across EN -> DE -> UR -> EN", async ({ page }) => {
  await page.goto("/models-data/");
  await page.locator("#lang-btn").click();
  await page.locator('#lang-menu a[data-lang-choice="de"]').click();
  await expect(page).toHaveURL(/\/de\/models-data\/$/);
  await page.locator("#lang-btn").click();
  await page.locator('#lang-menu a[data-lang-choice="ur"]').click();
  await expect(page).toHaveURL(/\/ur\/models-data\/$/);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.locator("#lang-btn").click();
  await page.locator('#lang-menu a[data-lang-choice="en"]').click();
  await expect(page).toHaveURL(/\/models-data\/$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("DE/UR 404 pages are localised", async ({ page }) => {
  await page.goto("/de/404/");
  await expect(page.locator("main")).not.toContainText("The page you asked for");
  await page.goto("/ur/404/");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("main")).not.toContainText("The page you asked for");
});

test("references and accessibility pages exist in all languages with switcher keeping page", async ({ page }) => {
  await page.goto("/references/");
  await expect(page.locator(".reference-list li")).toHaveCount(27);
  await page.locator("#lang-btn").click();
  await page.locator('#lang-menu a[data-lang-choice="ur"]').click();
  await expect(page).toHaveURL(/\/ur\/references\/$/);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator(".reference-list li")).toHaveCount(27);
  await page.goto("/de/accessibility/");
  await expect(page.locator("html")).toHaveAttribute("lang", "de");
  await expect(page.locator("main")).not.toContainText("Accessibility statement");
  await page.goto("/ur/accessibility/");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
});
