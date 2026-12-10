/** D2b video snapshots: ffmpeg-generated WebM fixtures (test-only, written
 * under test-results/ which is gitignored and never shipped; Playwright
 * Chromium has no H.264, so WebM/VP8 it is). Covers interval counts,
 * cancel, remove / remove-selected, analyse selected/all with the real
 * models, grouped queue + timestamp chips, the non-diagnostic summary,
 * friendly errors (unsupported, truncated, too large, too long), the
 * over-cap suggested interval, DE/UR panel strings + RTL, axe with the
 * panel open in EN/DE/UR light/dark, and image analysis after video. */
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const fixtureDir = join(process.cwd(), "test-results", "video-fixtures");
const clip6 = join(fixtureDir, "clip-6s.webm");
const clipLong = join(fixtureDir, "clip-60s.webm");
const truncated = join(fixtureDir, "truncated.webm");
const notAVideo = join(fixtureDir, "not-a-video.mp4");
const BEE = join(process.cwd(), "apps", "web", "public", "images", "stock", "bee_closeup.jpg");
const SETTINGS_KEY = "apissight-detector-settings";

/** beforeAll runs once per Playwright worker, so fixtures are written to
 * a per-process temp name and renamed into place atomically: a parallel
 * worker must never read a half-written clip. */
function writeAtomic(path: string, write: (tmp: string) => void): void {
  const tmp = `${path}.${process.pid}.tmp`;
  write(tmp);
  renameSync(tmp, path);
}

function makeClip(path: string, seconds: number, size: string): void {
  writeAtomic(path, (tmp) =>
    execFileSync(
      "ffmpeg",
      [
        "-y", "-v", "error",
        "-f", "lavfi", "-i", `testsrc2=duration=${seconds}:size=${size}:rate=10`,
        "-c:v", "libvpx", "-b:v", "300k", "-deadline", "realtime", "-cpu-used", "8",
        "-an", "-f", "webm", tmp,
      ],
      { stdio: "pipe" },
    ),
  );
}

test.beforeAll(() => {
  mkdirSync(fixtureDir, { recursive: true });
  makeClip(clip6, 6, "320x240");
  makeClip(clipLong, 60, "640x480");
  // Truncated WebM: header fragment only, no readable frames.
  writeAtomic(truncated, (tmp) =>
    writeFileSync(tmp, readFileSync(clip6).subarray(0, 300)),
  );
  // Plain text renamed .mp4.
  writeAtomic(notAVideo, (tmp) =>
    writeFileSync(tmp, "this is plain text, not a video"),
  );
});

async function ready(page: Page, path = "/detector/") {
  await page.goto(path);
  await expect(page.locator("#detector-status")).toContainText(/Model ready|Modell bereit|ماڈل تیار/, {
    timeout: 120_000,
  });
}

/** Seed detector settings before the page loads (read once at startup). */
async function seedSettings(page: Page, settings: Record<string, number>) {
  await page.addInitScript(
    ([key, value]) => localStorage.setItem(key, value),
    [SETTINGS_KEY, JSON.stringify(settings)] as const,
  );
}

async function openClip(page: Page, file: string) {
  await page.setInputFiles("#file-input", [file]);
  await expect(page.locator("#video-panel")).toBeVisible();
  await expect(page.locator("#video-estimate")).not.toBeEmpty({ timeout: 30_000 });
}

async function extract(page: Page, expectedCount: number) {
  await page.locator("#video-extract").click();
  await expect(page.locator(".video-snapshot")).toHaveCount(expectedCount, {
    timeout: 120_000,
  });
  await expect(page.locator("#video-extract")).toBeEnabled();
  await expect(page.locator("#video-cancel")).toBeHidden();
}

test("intervals 1/2/5/10/custom give expected estimate + snapshot counts", async ({ page }) => {
  test.setTimeout(300_000);
  await ready(page);
  await expect(page.locator("#dropzone")).toContainText("images or a short video");
  await openClip(page, clip6);
  await expect(page.locator("#video-panel")).toContainText("never uploaded");
  await expect(page.locator("#video-meta")).toContainText("320");
  await expect(page.locator("#video-meta")).toContainText("0:06");

  // 6 s clip: 1 s -> 0..5, 2 s -> 0,2,4, 5 s -> 0,5, 10 s -> 0.
  const cases: Array<[string, number]> = [["1", 6], ["2", 3], ["5", 2], ["10", 1]];
  for (const [interval, count] of cases) {
    await page.locator(`[data-video-interval="${interval}"]`).click();
    await expect(page.locator(`[data-video-interval="${interval}"]`)).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.locator("#video-estimate")).toContainText(`about ${count} snapshot`);
    await extract(page, count);
  }
  // Custom 1.5 s -> 0, 1.5, 3, 4.5 (shown rounded: 0:00, 0:02, 0:03, 0:05).
  await page.locator('[data-video-interval="custom"]').click();
  await page.locator("#video-custom-interval").fill("1.5");
  await expect(page.locator("#video-estimate")).toContainText("about 4 snapshot");
  await extract(page, 4);
  await expect(page.locator(".video-snapshot-time")).toHaveText([
    "0:00",
    "0:02",
    "0:03",
    "0:05",
  ]);
});

test("remove snapshot, analyse selected only, timestamps + summary, then images still work", async ({ page }) => {
  test.setTimeout(300_000);
  await ready(page);
  await openClip(page, clip6);
  await page.locator('[data-video-interval="1"]').click();
  await extract(page, 6);

  // Larger preview opens and closes.
  await page.locator("[data-snapshot-preview]").first().click();
  await expect(page.locator("#video-snapshot-dialog")).toBeVisible();
  await page.locator("#video-snapshot-dialog-close").click();
  await expect(page.locator("#video-snapshot-dialog")).toBeHidden();

  // Remove the 0:00 snapshot, deselect 0:01 -> analyse selected = 4
  // (0:02, 0:03, 0:04, 0:05); the deselected one stays in the panel.
  await page.locator("[data-snapshot-remove]").first().click();
  await expect(page.locator(".video-snapshot")).toHaveCount(5);
  await page.locator("[data-snapshot-select]").first().uncheck();
  await expect(page.locator("#video-analyse-selected")).toContainText("(4)");
  await expect(page.locator("#video-analyse-all")).toContainText("(5)");
  await page.locator("#video-analyse-selected").click();

  // Grouped queue items with timestamp chips; one result per snapshot,
  // each result card carrying its video timestamp.
  await expect(page.locator(".queue-group-header")).toHaveCount(1);
  await expect(page.locator(".queue-group-header")).toContainText("clip-6s.webm");
  await expect(page.locator(".queue-item")).toHaveCount(4);
  await expect(page.locator(".queue-item .chip-video-time")).toHaveText([
    "at 0:02",
    "at 0:03",
    "at 0:04",
    "at 0:05",
  ]);
  await expect(page.locator(".result-card")).toHaveCount(4, { timeout: 240_000 });
  // Results default to newest first, so snapshots show in reverse
  // analysis order; the queue above stays chronological.
  await expect(page.locator(".result-card .chip-video-time")).toHaveText([
    "at 0:05",
    "at 0:04",
    "at 0:03",
    "at 0:02",
  ]);
  // Per-snapshot results: every card has its own Stage 1 outcome.
  await expect(page.locator(".result-card .score-row").first()).toBeVisible();

  // Non-diagnostic summary card with one hex cell per analysed frame.
  await expect(page.locator("#video-summaries .video-summary")).toHaveCount(1);
  await expect(page.locator(".video-summary")).toContainText("4 frames analysed");
  await expect(page.locator(".video-summary")).toContainText("not a diagnosis for the video");
  await expect(page.locator(".hex-cell")).toHaveCount(4);
  await expect(page.locator(".hex-cell")).toHaveText(["0:02", "0:03", "0:04", "0:05"]);

  // The deselected snapshot is still in the panel, unanalysed.
  await expect(page.locator(".video-snapshot")).toHaveCount(1);
  await expect(page.locator(".video-snapshot-time")).toHaveText(["0:01"]);

  // Image analysis still works after video.
  await page.setInputFiles("#file-input", [BEE]);
  await expect(page.locator(".queue-item")).toHaveCount(5);
  await page.locator("#btn-analyse").click();
  await expect(page.locator(".result-card")).toHaveCount(5, { timeout: 240_000 });

  // CSV export carries the video columns.
  await page.locator("#export-menu-btn").click();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.locator("#btn-export-csv").click(),
  ]);
  const csv = readFileSync((await download.path())!, "utf8");
  expect(csv).toContain("Video,Video timestamp");
  expect(csv).toContain("clip-6s.webm");
});

test("remove selected, analyse all, group analyse/remove controls", async ({ page }) => {
  test.setTimeout(300_000);
  await ready(page);
  await openClip(page, clip6);
  await page.locator('[data-video-interval="2"]').click();
  await extract(page, 3);

  // Deselect 0:00, then Remove selected drops the two checked snapshots.
  await page.locator("[data-snapshot-select]").first().uncheck();
  await page.locator("#video-remove-selected").click();
  await expect(page.locator(".video-snapshot")).toHaveCount(1);
  await expect(page.locator(".video-snapshot-time")).toHaveText(["0:00"]);
  await expect(page.locator("#video-analyse-all")).toContainText("(1)");

  // Analyse all (the one remaining snapshot) through the group queue.
  await page.locator("#video-analyse-all").click();
  await expect(page.locator(".queue-group-header")).toHaveCount(1);
  await expect(page.locator(".result-card")).toHaveCount(1, { timeout: 240_000 });
  await expect(page.locator(".result-card .chip-video-time")).toHaveText(["at 0:00"]);
  await expect(page.locator(".hex-cell")).toHaveCount(1);

  // Group analyse on a completed, released group explains itself and
  // does not create another result.
  await page.locator("[data-group-analyse]").click();
  await expect(page.locator("#detector-toasts")).toContainText("released after analysis");
  await expect(page.locator(".result-card")).toHaveCount(1);

  // Group remove clears the group from the queue.
  await page.locator("[data-group-remove]").click();
  await expect(page.locator(".queue-group-header")).toHaveCount(0);
  await expect(page.locator(".queue-item")).toHaveCount(0);
});

test("cancel mid-extraction keeps partial snapshots and never sticks", async ({ page }) => {
  test.setTimeout(300_000);
  await ready(page);
  await openClip(page, clipLong);
  await page.locator('[data-video-interval="custom"]').click();
  await page.locator("#video-custom-interval").fill("0.5");
  await expect(page.locator("#video-estimate")).toContainText("about 120 snapshot");
  await page.locator("#video-extract").click();
  await expect(page.locator("#video-cancel")).toBeVisible();
  await expect(page.locator("#video-progress-text")).toContainText(/Extracting \d+ of 120/);
  await expect(page.locator(".video-snapshot").first()).toBeVisible({ timeout: 60_000 });
  await page.locator("#video-cancel").click();
  await expect(page.locator("#video-cancel")).toBeHidden({ timeout: 30_000 });
  await expect(page.locator("#video-extract")).toBeEnabled();
  const count = await page.locator(".video-snapshot").count();
  expect(count).toBeGreaterThan(0);
  expect(count).toBeLessThan(120);
  // UI stays responsive after cancel, and the panel closes cleanly.
  await page.locator('[data-video-interval="5"]').click();
  await expect(page.locator('[data-video-interval="5"]')).toHaveAttribute("aria-pressed", "true");
  await page.locator("#video-close").click();
  await expect(page.locator("#video-panel")).toBeHidden();
});

test("over-cap estimate warns and one-click suggested interval fixes it", async ({ page }) => {
  test.setTimeout(180_000);
  await seedSettings(page, { maxVideoFrames: 10 });
  await ready(page);
  await expect(page.locator("#setting-video-frames")).toHaveValue("10");
  await openClip(page, clipLong);
  await page.locator('[data-video-interval="1"]').click();
  await expect(page.locator("#video-cap-warning")).toBeVisible();
  await expect(page.locator("#video-cap-warning")).toContainText("more than the limit of 10");
  await expect(page.locator("#video-extract")).toBeDisabled();
  await page.locator("#video-use-suggested").click();
  await expect(page.locator("#video-cap-warning")).toBeHidden();
  await expect(page.locator("#video-estimate")).toContainText("about 10 snapshot");
  await expect(page.locator("#video-extract")).toBeEnabled();
});

test("unsupported and truncated files get friendly errors", async ({ page }) => {
  test.setTimeout(180_000);
  await ready(page);
  await page.setInputFiles("#file-input", [notAVideo]);
  await expect(page.locator("#video-panel")).toBeVisible();
  await expect(page.locator("#video-error")).toBeVisible({ timeout: 30_000 });
  await expect(page.locator("#video-error")).toContainText("MP4 (H.264) or WebM");
  await page.locator("#video-close").click();
  await expect(page.locator("#video-panel")).toBeHidden();

  await page.setInputFiles("#file-input", [truncated]);
  await expect(page.locator("#video-panel")).toBeVisible();
  await expect(page.locator("#video-error")).toBeVisible({ timeout: 30_000 });
  await expect(page.locator("#video-error")).toContainText("MP4 (H.264) or WebM");
  await page.locator("#video-close").click();
  await expect(page.locator("#video-panel")).toBeHidden();
});

test("too-large video is refused politely against a lowered Settings limit", async ({ page }) => {
  test.setTimeout(180_000);
  await seedSettings(page, { maxVideoSizeMb: 1 });
  await ready(page);
  await expect(page.locator("#setting-video-size")).toHaveValue("1");
  await page.setInputFiles("#file-input", {
    name: "big.mp4",
    mimeType: "video/mp4",
    buffer: Buffer.alloc(2 * 1024 * 1024, 1),
  });
  await expect(page.locator("#video-error")).toBeVisible({ timeout: 30_000 });
  await expect(page.locator("#video-error")).toContainText("too large (limit 1 MB)");
  await expect(page.locator("#video-error")).toContainText("Settings");
});

test("too-long video is refused politely against a lowered Settings limit", async ({ page }) => {
  test.setTimeout(180_000);
  // Duration limit clamps to a 5 s floor; the 6 s clip is over it.
  await seedSettings(page, { maxVideoDurationSec: 5 });
  await ready(page);
  await expect(page.locator("#setting-video-duration")).toHaveValue("5");
  await page.setInputFiles("#file-input", [clip6]);
  await expect(page.locator("#video-error")).toBeVisible({ timeout: 30_000 });
  await expect(page.locator("#video-error")).toContainText("too long (limit 5 seconds)");
  await expect(page.locator("#video-error")).toContainText("Settings");
});

const locales = [
  { path: "/detector/", dir: "ltr", title: "Video snapshots", estimate: "about 2 snapshot" },
  { path: "/de/detector/", dir: "ltr", title: "Video-Schnappschüsse", estimate: "etwa 2 Schnappschüsse" },
  { path: "/ur/detector/", dir: "rtl", title: "ویڈیو کے اسنیپ شاٹس", estimate: "تقریباً 2 اسنیپ شاٹ" },
] as const;

for (const locale of locales) {
  for (const theme of ["light", "dark"] as const) {
    test(`axe + localised panel: ${locale.path} ${theme}`, async ({ page }) => {
      test.setTimeout(180_000);
      await page.addInitScript((t) => localStorage.setItem("apissight-theme", t), theme);
      await ready(page, locale.path);
      await expect(page.locator("html")).toHaveAttribute("dir", locale.dir);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await openClip(page, clip6);
      await expect(page.locator("#video-panel")).toContainText(locale.title);
      await page.locator('[data-video-interval="5"]').click();
      await expect(page.locator("#video-estimate")).toContainText(locale.estimate);
      await extract(page, 2);
      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations).toEqual([]);
    });
  }
}
