/** Final polish: no word split mid-word in real result states or
 * chart labels (DOM Range per word), headline full card width,
 * confidence ring fits 100.0%, chart cards pack to content. */
import { test, expect, type Page } from "@playwright/test";

const RAW2 = [
  "0 Healthy Honey Bee or Healthy Beehive",
  "1 Deformed Wing Virus (DWV)",
  "2 Varroa Mite Infestation",
  "3 Chalkbrood Disease",
];
const THUMB =
  "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/xAAUAQEAAAAAAAAAAAAAAAAAAAAA/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8AvwH/2Q==";
const probs = (raw: string[], values: number[]) =>
  raw.map((rawLabel, i) => ({
    rawLabel, label: rawLabel.replace(/^\d+\s*/, ""), probability: values[i],
  }));
const item = (file: string, values: number[], thumbnail: string | null) => {
  const top = values.indexOf(Math.max(...values));
  return {
    file, analysedAt: "2026-12-09 10:00", thumbnail,
    stage1: "Honey Bee or Beehive", stage1Confidence: 1, valid: true,
    stage2: RAW2[top].replace(/^\d+\s*/, ""), stage2Confidence: values[top],
    stage1Probabilities: probs(
      ["0 Honey Bee or Beehive", "1 Not Honey Bee or Not Beehive"], [1, 0]),
    stage2Probabilities: probs(RAW2, values),
  };
};
const RUN = {
  id: "word-split-run", createdAt: "2026-12-09 10:00",
  modelVersion: "1.0.0-converted",
  items: [
    item("varroa-example.jpg", [0.028, 0.36, 0.613, 0], THUMB),
    item("healthy-full.jpg", [1, 0, 0, 0], null),
    item("dwv-example.jpg", [0.1, 0.61, 0.2, 0.09], null),
  ],
};

async function seedAndView(page: Page, path: string) {
  await page.goto(path);
  await page.evaluate(async (run) => {
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open("apissight-detector", 1);
      req.onupgradeneeded = () =>
        req.result.createObjectStore("runs", { keyPath: "id" });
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
  await expect(page.locator(".result-card")).toHaveCount(3);
}

/** Every word (whitespace/hyphen segment) in visible text elements
 * must sit on one line, unless the word itself is wider than its
 * container. Returns human-readable violations. */
async function wordSplitViolations(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const selectors = [
      ".result-verdict", ".decision-tag", ".chip", ".stage-pill",
      ".summary-tile-label", ".summary-tile-value", ".filter-chip",
      ".chart-bar-label", ".chart-card-title", ".chart-subtitle",
      ".chart-tile-label", ".chart-legend-item", ".history-item",
      ".queue-name", ".queue-group-name", ".video-summary h3",
      ".toast", ".result-menu [role='menuitem']", ".other-possibilities h4",
      ".score-label", ".details-class-name", "button", "summary",
      "th", "td", "figcaption", "footer p", "footer a", "footer h2",
    ].join(",");
    const violations: string[] = [];
    const seen = new Set<Element>();
    for (const el of document.querySelectorAll(selectors)) {
      if (seen.has(el)) continue;
      seen.add(el);
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") continue;
      if (style.textOverflow === "ellipsis") continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let node: Node | null;
      while ((node = walker.nextNode())) {
        const text = node.textContent ?? "";
        for (const match of text.matchAll(/[^\s\-–—/·|()[\]]+/g)) {
          const word = match[0];
          if (!/[\p{L}\p{N}]/u.test(word)) continue;
          const range = document.createRange();
          range.setStart(node, match.index);
          range.setEnd(node, match.index + word.length);
          const rects = [...range.getClientRects()].filter((r) => r.width > 0);
          const tops = [...new Set(rects.map((r) => Math.round(r.top)))];
          const lines = tops.filter(
            (top, i) => i === 0 || Math.abs(top - tops[i - 1]) > 2);
          if (lines.length > 1) {
            const wordWidth = rects.reduce((sum, r) => sum + r.width, 0);
            // Allowed only when the word alone is wider than the box.
            if (wordWidth <= rect.width + 2) {
              violations.push(
                `${el.className || el.tagName}: "${word}" split over ` +
                `${lines.length} lines in ${Math.round(rect.width)}px box ` +
                `("${(el.textContent ?? "").trim().slice(0, 60)}")`);
            }
          }
        }
      }
    }
    return violations;
  });
}

for (const lang of ["en", "de", "ur"] as const) {
  for (const theme of ["light", "dark"] as const) {
    test(`no mid-word splits, ${lang} ${theme}, all widths`, async ({ page }) => {
      await page.addInitScript((t) => {
        localStorage.setItem("apissight-theme", t);
        sessionStorage.setItem("apissight-banner-dismissed", "1");
      }, theme);
      await page.setViewportSize({ width: 1280, height: 900 });
      await seedAndView(page, lang === "en" ? "/detector/" : `/${lang}/detector/`);
      for (const width of [360, 390, 768, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        await page.waitForTimeout(150);
        expect(await wordSplitViolations(page),
          `${lang} ${theme} ${width}px results`).toEqual([]);
        // Headline spans the full card-body width (menu not beside it).
        const headline = await page.evaluate(() => {
          const verdict = document.querySelector(".result-verdict");
          const body = verdict?.closest(".card-body");
          if (!verdict || !body) return null;
          const cs = getComputedStyle(body);
          const inner = body.getBoundingClientRect().width
            - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
          return { verdict: verdict.getBoundingClientRect().width, inner };
        });
        expect(headline).not.toBeNull();
        expect(headline!.verdict).toBeGreaterThanOrEqual(headline!.inner - 2);
        // Ring: 100.0% sits inside with clear space.
        const ring = await page.evaluate(() => {
          const el = [...document.querySelectorAll(".score-ring")]
            .find((r) => r.textContent?.includes("100.0%"));
          const pct = el?.querySelector(".ring-percent");
          if (!el || !pct) return null;
          const a = el.getBoundingClientRect();
          const b = pct.getBoundingClientRect();
          return { left: b.left - a.left, right: a.right - b.right, size: a.width };
        });
        expect(ring, "100.0% ring present").not.toBeNull();
        expect(ring!.left).toBeGreaterThanOrEqual(4);
        expect(ring!.right).toBeGreaterThanOrEqual(4);
      }
      // Chart labels, same word test, plus cards pack to content.
      await page.locator("#detector-tabs-tab-charts").click();
      await page.waitForTimeout(400);
      for (const width of [360, 390, 768, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        await page.waitForTimeout(150);
        expect(await wordSplitViolations(page),
          `${lang} ${theme} ${width}px charts`).toEqual([]);
      }
      const packing = await page.evaluate(() => {
        const cards = [...document.querySelectorAll<HTMLElement>(".chart-card")]
          .filter((c) => c.getBoundingClientRect().height > 0);
        return cards.map((card) => {
          const body = card.querySelector(".chart-body");
          const footer = card.querySelector(".chart-card-footer");
          return {
            alignSelf: getComputedStyle(card).alignSelf,
            footerGap: body && footer
              ? footer.getBoundingClientRect().top
                - body.getBoundingClientRect().bottom
              : null,
          };
        });
      });
      expect(packing.length).toBeGreaterThan(0);
      for (const card of packing) {
        expect(card.alignSelf).toBe("start");
        if (card.footerGap !== null) expect(card.footerGap).toBeLessThanOrEqual(24);
      }
    });
  }
}

test("sample note is shown under Try a sample in all languages", async ({ page }) => {
  const notes: Record<string, string> = {
    "/detector/": "Sample results show real model output, including uncertain ones. They are not accuracy measurements.",
    "/de/detector/": "Beispielergebnisse zeigen echte Modellausgaben, auch unsichere. Sie sind keine Genauigkeitsmessungen.",
    "/ur/detector/": "نمونے کے نتائج اصل ماڈل آؤٹ پٹ دکھاتے ہیں، غیر یقینی نتائج سمیت۔ یہ درستگی کی پیمائش نہیں ہیں۔",
  };
  for (const [path, note] of Object.entries(notes)) {
    await page.goto(path);
    await expect(page.locator(".sample-row")).toContainText(note);
  }
});
