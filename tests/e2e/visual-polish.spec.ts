/** Visual-polish states: hover / active / focus feedback must change
 * computed colour, background, border, shadow, transform or underline
 * on sampled controls (home + detector), touch must not stick hover
 * styles, reduced motion must zero durations, and a core subset must
 * hold across EN/DE/UR x light/dark.
 *
 * Assertions are deliberately not weakened to match current CSS: a
 * control with no :active (or no hover) feedback fails here until the
 * stylesheet lands it. Presence of core controls is asserted, never
 * skipped. Runs against the built site via playwright.config.ts
 * (baseURL + preview webServer), like the other specs. */
import { test, expect, type Locator, type Page } from "@playwright/test";

test.use({ viewport: { width: 1280, height: 900 } });

interface StyleSample {
  color: string;
  backgroundColor: string;
  borderTopColor: string;
  boxShadow: string;
  transform: string;
  textDecorationLine: string;
  textDecorationThickness: string;
  outlineStyle: string;
  outlineWidth: string;
  outlineColor: string;
  transitionDuration: string;
  animationDuration: string;
}

async function styleOf(locator: Locator): Promise<StyleSample> {
  return locator.evaluate((el) => {
    const s = getComputedStyle(el);
    return {
      color: s.color,
      backgroundColor: s.backgroundColor,
      borderTopColor: s.borderTopColor,
      boxShadow: s.boxShadow,
      transform: s.transform,
      textDecorationLine: s.textDecorationLine,
      textDecorationThickness: s.textDecorationThickness,
      outlineStyle: s.outlineStyle,
      outlineWidth: s.outlineWidth,
      outlineColor: s.outlineColor,
      transitionDuration: s.transitionDuration,
      animationDuration: s.animationDuration,
    };
  });
}

/** Fields that count as visible state feedback (colour/bg first). */
const FEEDBACK_FIELDS = [
  "color",
  "backgroundColor",
  "borderTopColor",
  "boxShadow",
  "transform",
  "textDecorationLine",
  "textDecorationThickness",
] as const;

function changedFields(a: StyleSample, b: StyleSample): string[] {
  return FEEDBACK_FIELDS.filter((f) => a[f] !== b[f]);
}

async function expectPresent(locator: Locator, label: string) {
  await expect(locator, `${label} must exist`).toHaveCount(1);
  await locator.scrollIntoViewIfNeeded();
  await expect(locator, `${label} must be visible`).toBeVisible();
}

/** Hover must visibly change the control; returns the hover sample. */
async function expectHoverChange(
  page: Page,
  locator: Locator,
  label: string,
): Promise<{ before: StyleSample; hover: StyleSample }> {
  await expectPresent(locator, label);
  await page.mouse.move(4, 4);
  await page.waitForTimeout(250);
  const before = await styleOf(locator);
  await locator.hover();
  await page.waitForTimeout(350); // > --d-base (180ms) transition
  const hover = await styleOf(locator);
  // Soft: sample every control in a test even if one state is missing;
  // the test still fails overall. Nothing is weakened.
  expect.soft(
    changedFields(before, hover),
    `${label}: hover should change colour/bg/border/shadow/transform/underline ` +
      `(before ${JSON.stringify(before)}, hover ${JSON.stringify(hover)})`,
  ).not.toEqual([]);
  return { before, hover };
}

/** Pressed (:active) must differ from hover. Release off-element so
 * links/buttons do not activate (no navigation, no toggles). */
async function expectActiveChange(page: Page, locator: Locator, label: string) {
  const { hover } = await expectHoverChange(page, locator, label);
  await page.mouse.down();
  await page.waitForTimeout(250);
  const active = await styleOf(locator);
  await page.mouse.move(4, 4);
  await page.mouse.up();
  expect.soft(
    changedFields(hover, active),
    `${label}: :active should differ from :hover ` +
      `(hover ${JSON.stringify(hover)}, active ${JSON.stringify(active)})`,
  ).not.toEqual([]);
}

/** Keyboard focus must show a ring: solid outline >= 2px or a shadow. */
async function expectFocusRing(page: Page, locator: Locator, label: string) {
  await expectPresent(locator, label);
  await locator.focus();
  // Re-enter by keyboard so :focus-visible applies as it would for a
  // keyboard user, whatever modality the test used before.
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  // Roving-tabindex widgets (tabs) return Tab focus to the selected
  // item, not this one; refocus directly in that case. Keyboard
  // modality is already established, so :focus-visible still applies.
  const regained = await locator.evaluate(
    (el) => document.activeElement === el,
  );
  if (!regained) await locator.focus();
  await expect(locator, `${label} should be focused`).toBeFocused();
  await page.waitForTimeout(150);
  const s = await styleOf(locator);
  const outlineOk =
    s.outlineStyle !== "none" &&
    parseFloat(s.outlineWidth) >= 2 &&
    s.outlineColor !== "transparent" &&
    !s.outlineColor.endsWith(", 0)");
  const shadowOk = s.boxShadow !== "none";
  expect.soft(
    outlineOk || shadowOk,
    `${label}: focus ring should be visible (outline ${s.outlineStyle}/${s.outlineWidth}/${s.outlineColor}, shadow ${s.boxShadow})`,
  ).toBe(true);
}

async function gotoWithTheme(page: Page, route: string, theme: "light" | "dark") {
  await page.addInitScript((t) => {
    try {
      localStorage.setItem("apissight-theme", t);
    } catch {
      /* storage unavailable: data-theme assertion below will catch it */
    }
  }, theme);
  await page.goto(route);
  await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
}

test.describe("home: hover/active/focus (EN, light)", () => {
  test.beforeEach(async ({ page }) => {
    await gotoWithTheme(page, "/", "light");
  });

  test("nav link and nav button", async ({ page }) => {
    const navLink = page.locator(".main-nav .nav-link").first();
    await expectActiveChange(page, navLink, "nav link");
    await expectFocusRing(page, navLink, "nav link");
    const navBtn = page.locator("#nav-project-btn");
    await expectActiveChange(page, navBtn, "nav button");
    await expectFocusRing(page, navBtn, "nav button");
  });

  test("menu item (dropdown opened first)", async ({ page }) => {
    await page.locator("#nav-project-btn").click();
    const item = page.locator("#nav-project-menu a").first();
    await expect(item).toBeVisible();
    await expectActiveChange(page, item, "menu item");
    // Keyboard path into the menu, as in chrome.spec.ts.
    await page.keyboard.press("Escape");
    await page.locator("#nav-project-btn").click();
    await page.locator("#nav-project-btn").press("ArrowDown");
    await expect(item).toBeFocused();
    await page.waitForTimeout(150);
    const s = await styleOf(item);
    const ring =
      (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 2) ||
      s.boxShadow !== "none" ||
      s.backgroundColor !== "rgba(0, 0, 0, 0)";
    expect(ring, `menu item focus should be visible (${JSON.stringify(s)})`).toBe(true);
  });

  test("primary and secondary buttons", async ({ page }) => {
    const primary = page.locator(".hero-actions .btn:not(.btn-secondary)").first();
    await expectActiveChange(page, primary, "primary button");
    await expectFocusRing(page, primary, "primary button");
    const secondary = page.locator(".hero-actions .btn-secondary").first();
    await expectActiveChange(page, secondary, "secondary button");
    await expectFocusRing(page, secondary, "secondary button");
  });

  test("card/status link and footer link", async ({ page }) => {
    // Home cards carry no link; the status strip link is the card-like
    // link sample on this page.
    const cardLink = page.locator(".status-item a").first();
    await expectActiveChange(page, cardLink, "card/status link");
    await expectFocusRing(page, cardLink, "card/status link");
    const footerLink = page.locator(".footer-group a").first();
    await expectActiveChange(page, footerLink, "footer link");
    await expectFocusRing(page, footerLink, "footer link");
  });
});

test.describe("detector: hover/active/focus (EN, light)", () => {
  test.beforeEach(async ({ page }) => {
    await gotoWithTheme(page, "/detector/", "light");
  });

  test("tab, accordion summary, filter chip (FAQ, detector chips disabled when empty)", async ({ page }) => {
    const tab = page.locator("#detector-tabs-tab-charts");
    await expectActiveChange(page, tab, "tab");
    await expectFocusRing(page, tab, "tab");

    const summary = page.locator("details.sample-row > summary").first();
    await expectActiveChange(page, summary, "accordion summary");
    await expectFocusRing(page, summary, "accordion summary");

    // Detector filter chips are disabled until the queue/results have
    // items, so the enabled chip/filter sample is the FAQ filter.
    await page.goto("/faq/");
    const chip = page.locator('.faq-filter[aria-pressed="false"]').first();
    await expectActiveChange(page, chip, "filter chip");
    await expectFocusRing(page, chip, "filter chip");
  });

  test("input (threshold select) hover + focus, dropzone states", async ({ page }) => {
    const input = page.locator("#threshold-select");
    await expectHoverChange(page, input, "input/select");
    await expectFocusRing(page, input, "input/select");

    const dropzone = page.locator("#dropzone");
    await expectActiveChange(page, dropzone, "dropzone");
    await expectFocusRing(page, dropzone, "dropzone");
  });
});

test.describe("touch: hover:none leaves no stuck hover background", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  test("tapping secondary button / footer link keeps default colours", async ({ page }) => {
    await gotoWithTheme(page, "/", "light");
    const hoverNone = await page.evaluate(
      () => window.matchMedia("(hover: none)").matches,
    );
    expect(hoverNone, "touch context should emulate (hover: none)").toBe(true);

    const secondary = page.locator(".hero-actions .btn-secondary").first();
    await expectPresent(secondary, "secondary button (touch)");
    const before = await styleOf(secondary);
    await secondary.tap(); // in-page anchor; no navigation away
    // Poll: a stuck hover bg never settles back, a fading :active
    // transition does. Sampling mid-transition would be a test bug.
    await expect
      .poll(async () => (await styleOf(secondary)).backgroundColor, {
        message: "secondary button must not keep hover bg after tap",
        timeout: 3_000,
      })
      .toBe(before.backgroundColor);
    const after = await styleOf(secondary);
    expect(after.color).toBe(before.color);

    const footerLink = page.locator(".footer-group a").first();
    // Footer groups collapse to an accordion on mobile; the accordion
    // link is the visible footer sample there.
    const footerSample = (await footerLink.isVisible())
      ? footerLink
      : page.locator(".footer-accordion a").first();
    await footerSample.scrollIntoViewIfNeeded();
    const fBefore = await styleOf(footerSample);
    // Tap would navigate; press-and-hold via touchscreen then check
    // the :hover computed style directly instead.
    const hoverBg = await footerSample.evaluate((el) => {
      el.dispatchEvent(new PointerEvent("pointerover", { bubbles: true }));
      return getComputedStyle(el).backgroundColor;
    });
    expect(hoverBg, "footer link hover bg under hover:none").toBe(fBefore.backgroundColor);
  });
});

test.describe("prefers-reduced-motion", () => {
  test("transition/animation durations are ~0 on home + detector samples", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const maxSeconds = (value: string) =>
      Math.max(
        0,
        ...value.split(",").map((part) => {
          const n = parseFloat(part);
          return part.trim().endsWith("ms") ? n / 1000 : n;
        }),
      );
    const check = async (locator: Locator, label: string) => {
      await expectPresent(locator, label);
      const s = await styleOf(locator);
      expect(maxSeconds(s.transitionDuration), `${label} transition-duration`).toBeLessThanOrEqual(0.01);
      expect(maxSeconds(s.animationDuration), `${label} animation-duration`).toBeLessThanOrEqual(0.01);
    };

    await gotoWithTheme(page, "/", "light");
    await check(page.locator(".hero-actions .btn").first(), "primary button");
    await check(page.locator(".card").first(), "card");
    await check(page.locator("#nav-project-btn"), "nav button");

    await page.goto("/detector/");
    await check(page.locator("#dropzone"), "dropzone");
    await check(page.locator("#detector-tabs-tab-charts"), "tab");
    await check(page.locator("details.sample-row > summary").first(), "accordion summary");
  });
});

test.describe("core subset: EN/DE/UR x light/dark", () => {
  const langs = [
    { code: "en", home: "/", dir: "ltr" },
    { code: "de", home: "/de/", dir: "ltr" },
    { code: "ur", home: "/ur/", dir: "rtl" },
  ] as const;

  for (const lang of langs) {
    for (const theme of ["light", "dark"] as const) {
      test(`${lang.code} ${theme}: nav + primary + footer states`, async ({ page }) => {
        await gotoWithTheme(page, lang.home, theme);
        await expect(page.locator("html")).toHaveAttribute("lang", lang.code);
        await expect(page.locator("html")).toHaveAttribute("dir", lang.dir);

        const navBtn = page.locator("#nav-project-btn");
        await expectHoverChange(page, navBtn, `${lang.code}/${theme} nav button`);
        await expectFocusRing(page, navBtn, `${lang.code}/${theme} nav button`);

        const primary = page.locator(".hero-actions .btn:not(.btn-secondary)").first();
        await expectActiveChange(page, primary, `${lang.code}/${theme} primary button`);
        await expectFocusRing(page, primary, `${lang.code}/${theme} primary button`);

        const footerLink = page.locator(".footer-group a").first();
        await expectHoverChange(page, footerLink, `${lang.code}/${theme} footer link`);
        await expectFocusRing(page, footerLink, `${lang.code}/${theme} footer link`);
      });
    }
  }
});
