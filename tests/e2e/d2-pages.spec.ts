/** D2 page structure tests: home, project/models tabs, FAQ filter,
 * research/learn disclosure, contact validation state. */
import { test, expect } from "@playwright/test";

test("home: hero, value cards, steps, status strip, closing CTA", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".hero h1")).toBeVisible();
  await expect(page.locator(".hero").getByRole("link", { name: "Try the detector" })).toBeVisible();
  await expect(page.locator(".value-grid .card")).toHaveCount(3);
  await expect(page.locator("#how-it-works")).toBeVisible();
  await expect(page.locator(".status-strip")).toContainText("Detector");
  await expect(page.locator(".status-strip")).toContainText("Research");
  await expect(page.locator(".status-strip")).toContainText("Team statements");
  await expect(page.locator(".closing-cta")).toBeVisible();
});

test("project tabs switch and cited stats hide behind Sources", async ({ page }) => {
  await page.goto("/project/");
  await expect(page.locator("#project-tabs-panel-problem")).toBeVisible();
  await expect(page.locator("#project-tabs-panel-approach")).toBeHidden();
  await page.locator("#project-tabs-tab-approach").click();
  await expect(page.locator("#project-tabs-panel-approach")).toBeVisible();
  await expect(page.locator("#how-it-works")).toBeVisible();
  for (const tab of ["data", "models", "limits", "problem"]) {
    await page.locator(`#project-tabs-tab-${tab}`).click();
    await expect(page.locator(`#project-tabs-panel-${tab}`)).toBeVisible();
  }
  // Plain-language pass: detail (incl. Sources) sits behind More details.
  await page.locator("#project-tabs-panel-problem details > summary", { hasText: "More details" }).first().click();
  const sources = page.locator("#project-tabs-panel-problem details", { hasText: "Sources" }).last();
  await sources.locator("summary").click();
  await expect(sources).toContainText("IPBES");
});

test("project deep link #how-it-works opens Approach tab", async ({ page }) => {
  await page.goto("/project/#how-it-works");
  await expect(page.locator("#project-tabs-panel-approach")).toBeVisible();
});

test("models & data tabs switch, rights notice in Overview", async ({ page }) => {
  await page.goto("/models-data/");
  await expect(page.locator("#models-tabs-panel-overview")).toContainText(
    "All rights reserved. No licence is granted. Contact the team for reuse.",
  );
  for (const tab of ["labels", "limitations", "parity", "versions", "overview"]) {
    await page.locator(`#models-tabs-tab-${tab}`).click();
    await expect(page.locator(`#models-tabs-panel-${tab}`)).toBeVisible();
  }
  await page.locator("#models-tabs-tab-labels").click();
  await expect(page.locator("#models-tabs-panel-labels")).toContainText("0 Honey Bee or Beehive");
});

test("research headline figure cards and chapter accordions", async ({ page }) => {
  await page.goto("/research/");
  await expect(page.locator(".figure-card").first()).toBeVisible();
  expect(await page.locator(".figure-card").count()).toBeGreaterThanOrEqual(3);
  const chapter = page.locator("details.accordion", { has: page.locator("table") }).first();
  await chapter.locator("summary").click();
  await expect(chapter.locator("table")).toBeVisible();
});

test("learn condition cards expand", async ({ page }) => {
  await page.goto("/learn/");
  const card = page.locator("details.accordion", { hasText: "Varroa" }).first();
  await card.locator("summary").click();
  await expect(card).toContainText("What it looks like");
  await expect(card).toContainText("When to call an expert");
});

test("faq category chips filter the accordion", async ({ page }) => {
  await page.goto("/faq/");
  const items = page.locator(".faq-item");
  const total = await items.count();
  expect(total).toBeGreaterThan(5);
  const chip = page.locator("[data-faq-filter]").nth(1);
  const category = await chip.getAttribute("data-faq-filter");
  await chip.click();
  await expect(chip).toHaveAttribute("aria-pressed", "true");
  const visible = page.locator(".faq-item:visible");
  const visibleCount = await visible.count();
  expect(visibleCount).toBeGreaterThan(0);
  expect(visibleCount).toBeLessThan(total);
  for (let i = 0; i < visibleCount; i += 1) {
    await expect(visible.nth(i)).toHaveAttribute("data-category", category ?? "");
  }
  await page.locator('[data-faq-filter="All"]').click();
  await expect(page.locator(".faq-item:visible")).toHaveCount(total);
  // Accordion opens.
  await items.first().locator("summary").click();
  await expect(items.first().locator("details")).toHaveAttribute("open", "");
});

test("contact: two columns, no-key state, direct buttons, disabled form", async ({ page }) => {
  await page.goto("/contact/");
  await expect(page.locator(".contact-layout")).toBeVisible();
  await expect(page.locator("#form-notice")).toContainText("being set up");
  await expect(page.locator("#name")).toBeDisabled();
  await expect(page.locator("#email")).toBeDisabled();
  await expect(page.locator("#message")).toBeDisabled();
  await expect(page.locator("#contact-form button[type='submit']")).toBeDisabled();
  const direct = page.locator(".direct-contact-buttons");
  await expect(direct.getByRole("link", { name: /Email/ })).toBeVisible();
  await expect(direct.getByRole("link", { name: /LinkedIn/ })).toBeVisible();
  await expect(direct.getByRole("link", { name: /WhatsApp/ })).toBeVisible();
  // Inline-validation scaffolding is present for when the key is set.
  await expect(page.locator("#name-error")).toBeHidden();
  await expect(page.locator("#email")).toHaveAttribute("aria-describedby", "email-error");
});
