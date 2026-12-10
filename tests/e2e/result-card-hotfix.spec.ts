/** Hotfix: result cards never duplicate top class / raw label, score rows
 * never collide. Controlled probabilities seeded via saved history run. */
import { test, expect, type Page } from "@playwright/test";

const RAW2 = [
  "0 Healthy Honey Bee or Healthy Beehive",
  "1 Deformed Wing Virus (DWV)",
  "2 Varroa Mite Infestation",
  "3 Chalkbrood Disease",
];
const probs = (raw: string[], values: number[]) =>
  raw.map((rawLabel, i) => ({ rawLabel, label: rawLabel.replace(/^\d+\s*/, ""), probability: values[i] }));
const item = (file: string, values: number[]) => {
  const top = values.indexOf(Math.max(...values));
  return {
    file, analysedAt: "2026-12-09 10:00", thumbnail: null,
    stage1: "Honey Bee or Beehive", stage1Confidence: 0.99, valid: true,
    stage2: RAW2[top].replace(/^\d+\s*/, ""), stage2Confidence: values[top],
    stage1Probabilities: probs(["0 Honey Bee or Beehive", "1 Not Honey Bee or Not Beehive"], [0.99, 0.01]),
    stage2Probabilities: probs(RAW2, values),
  };
};
const RUN = {
  id: "hotfix-run", createdAt: "2026-12-09 10:00", modelVersion: "1.0.0-converted",
  items: [
    item("a-very-long-file-name-for-a-healthy-bee-photo-0123456789.jpg", [0.994, 0.002, 0.002, 0.002]),
    item("varroa-example.jpg", [0.028, 0.36, 0.613, 0.0]),
  ],
};

async function seedAndView(page: Page, path: string) {
  await page.goto(path);
  await page.evaluate(async (run) => {
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open("apissight-detector", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("runs", { keyPath: "id" });
      req.onsuccess = () => {
        const tx = req.result.transaction("runs", "readwrite");
        tx.objectStore("runs").put(run);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      };
      req.onerror = () => reject(req.error);
    });
  }, RUN);
  await page.reload();
  await page.locator("#detector-tabs-tab-history").click();
  await page.locator("[data-view-run]").first().click();
  await expect(page.locator(".result-card")).toHaveCount(2);
}

test("DOM: top class once outside Details, other excludes top, raw prefix only in Details", async ({ page }) => {
  await seedAndView(page, "/detector/");
  const cards = page.locator(".result-card");
  const healthy = cards.filter({ hasText: "a-very-long-file-name" }).first();
  await expect(healthy.locator(".other-possibilities")).toHaveCount(0);
  await expect(healthy).toContainText("No other class above 20%.");
  await expect(healthy).toContainText("99.4%");
  await expect(healthy).toContainText("Strong signal");
  const varroa = cards.filter({ hasText: "varroa-example.jpg" }).first();
  await expect(varroa.locator(".other-possibilities li")).toHaveCount(1);
  await expect(varroa.locator(".other-possibilities")).toContainText("Deformed Wing Virus (DWV)");
  await expect(varroa.locator(".other-possibilities")).toContainText("36.0%");
  await expect(varroa.locator(".other-possibilities")).not.toContainText("Varroa");
  const outside = await page.evaluate(() =>
    [...document.querySelectorAll(".result-card")].map((card) => {
      const clone = card.cloneNode(true) as HTMLElement;
      clone.querySelectorAll("details").forEach((d) => d.remove());
      return clone.textContent ?? "";
    }),
  );
  // Decision title/tag/flow use the short label; the long model label
  // appears only inside Details.
  for (const text of outside) {
    expect(text.split("Healthy Honey Bee or Healthy Beehive").length - 1).toBe(0);
  }
  await expect(healthy.locator(".result-title")).toHaveText("Healthy");
  await expect(healthy.locator(".decision-tag").first()).toContainText("Healthy");
  await expect(healthy.locator(".result-verdict")).toHaveText(
    "The model found no sign of the three diseases in this photo.",
  );
  await expect(varroa.locator(".result-title")).toHaveText("Possible disease");
  await expect(varroa.locator(".result-verdict")).toHaveText(
    "Possible sign of Varroa Mite Infestation.",
  );
  for (const text of outside) {
    expect(text).not.toMatch(/\b[0-3] (Healthy|Deformed|Varroa|Chalkbrood|Honey Bee|Not Honey)/);
  }
  // Details: proper tables, raw label column, sorted desc, collapsed default.
  await expect(healthy.locator("details.result-details")).not.toHaveAttribute("open", "");
  await healthy.locator("details.result-details > summary").click();
  const tables = healthy.locator(".details-table");
  await expect(tables).toHaveCount(2);
  await expect(tables.nth(0).locator("tbody tr")).toHaveCount(2);
  await expect(tables.nth(1).locator("tbody tr")).toHaveCount(4);
  await expect(tables.nth(1).locator("thead")).toContainText("Model label");
  await expect(tables.nth(1).locator("tbody tr").first()).toContainText("0 Healthy Honey Bee or Healthy Beehive");
  await expect(tables.nth(1).locator("tbody tr").first()).toContainText("99.4%");
  // Tooltip opens on tap/click, closes on Esc and outside tap.
  const tipBtn = healthy.locator(".tooltip-btn");
  await expect(tipBtn).toHaveAttribute("aria-label", "What this score means");
  const box = await tipBtn.boundingBox();
  expect(box!.width).toBeGreaterThanOrEqual(44);
  expect(box!.height).toBeGreaterThanOrEqual(44);
  await tipBtn.click();
  await expect(healthy.locator(".tooltip-pop")).toBeVisible();
  await expect(healthy.locator(".tooltip-pop")).toContainText("mutually exclusive in training");
  await page.keyboard.press("Escape");
  await expect(healthy.locator(".tooltip-pop")).toBeHidden();
  await tipBtn.click();
  await expect(healthy.locator(".tooltip-pop")).toBeVisible();
  await page.locator("#results-heading").click();
  await expect(healthy.locator(".tooltip-pop")).toBeHidden();
});

for (const lang of ["", "de/", "ur/"]) {
  for (const theme of ["light", "dark"] as const) {
    test(`geometry: no label/score/badge collision ${lang || "en"} ${theme}`, async ({ page }) => {
      await page.addInitScript((t) => {
        try { localStorage.setItem("apissight-theme", t); } catch { /* ignore */ }
      }, theme);
      await seedAndView(page, `/${lang}detector/`);
      for (const width of [360, 390, 768, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        await page.waitForTimeout(150);
        const violations = await page.evaluate(() => {
          const bad: string[] = [];
          const rect = (el: Element) => el.getBoundingClientRect();
          const intersects = (a: DOMRect, b: DOMRect) =>
            a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
          const gapOk = (a: DOMRect, b: DOMRect) => {
            if (intersects(a, b)) return false;
            const dx = Math.max(0, Math.max(a.left - b.right, b.left - a.right));
            const dy = Math.max(0, Math.max(a.top - b.bottom, b.top - a.bottom));
            // Same line: horizontal gap; stacked: vertical gap.
            return dx >= 4 || dy >= 4 || (dx > 0 && dy > 0);
          };
          // Label column must never collapse (live defect: one letter per
          // line, label ~0px wide, hundreds of px tall, yet no overlap).
          document.querySelectorAll(".score-label").forEach((label, li) => {
            const r = rect(label);
            const lineHeight = parseFloat(getComputedStyle(label).lineHeight) || 20;
            if (r.width <= 80) bad.push(`label${li} width ${Math.round(r.width)} <= 80`);
            if (r.height > lineHeight * 3.2) {
              bad.push(`label${li} height ${Math.round(r.height)} > ~3 lines (${Math.round(lineHeight * 3.2)})`);
            }
          });
          document.querySelectorAll(".score-row, .result-confidence").forEach((row, ri) => {
            const parts = [...row.querySelectorAll(".score-label, .score-value, .chip-strength")]
              .filter((el) => (el as HTMLElement).offsetParent !== null || el.getClientRects().length > 0);
            for (let i = 0; i < parts.length; i++) {
              for (let j = i + 1; j < parts.length; j++) {
                if (!gapOk(rect(parts[i]), rect(parts[j]))) {
                  bad.push(`row${ri} ${parts[i].className} vs ${parts[j].className}`);
                }
              }
            }
          });
          if (document.documentElement.scrollWidth > document.documentElement.clientWidth + 1) {
            bad.push("horizontal overflow");
          }
          return bad;
        });
        expect(violations, `width ${width}`).toEqual([]);
      }
    });
  }
}

// Real sample flow (real models): the seeded-run geometry above passed
// even while the live label column collapsed, so assert label geometry
// on an actual analysed sample result too.
test("real sample result: label column does not collapse", async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto("/detector/");
  await expect(page.locator("#detector-status")).toContainText("1.0.0-converted", {
    timeout: 120_000,
  });
  await page.locator("details.sample-row > summary").click();
  await page.locator("[data-sample-url]").first().click();
  const card = page.locator(".result-card").first();
  await expect(card).toBeVisible({ timeout: 120_000 });
  await expect(card.locator(".other-possibilities .score-label").first()).toBeVisible();
  for (const width of [1280, 768, 390, 360]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(150);
    const geo = await card.evaluate((el) => {
      const label = el.querySelector(".other-possibilities .score-label") as HTMLElement;
      const value = el.querySelector(".other-possibilities .score-value") as HTMLElement;
      const badge = el.querySelector(".other-possibilities .chip-strength") as HTMLElement;
      const r = (n: HTMLElement) => n.getBoundingClientRect();
      const intersects = (a: DOMRect, b: DOMRect) =>
        a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
      return {
        labelText: label.textContent,
        labelW: r(label).width,
        labelH: r(label).height,
        lineHeight: parseFloat(getComputedStyle(label).lineHeight) || 20,
        rowDisplay: getComputedStyle(el.querySelector(".score-row") as HTMLElement).display,
        overlap:
          intersects(r(label), r(value)) || intersects(r(label), r(badge)) || intersects(r(value), r(badge)),
      };
    });
    expect(geo.rowDisplay, `width ${width}`).toBe("grid");
    expect(geo.labelW, `width ${width} label "${geo.labelText}"`).toBeGreaterThan(80);
    expect(geo.labelH, `width ${width}`).toBeLessThanOrEqual(geo.lineHeight * 3.2);
    expect(geo.overlap, `width ${width}`).toBe(false);
  }
});
