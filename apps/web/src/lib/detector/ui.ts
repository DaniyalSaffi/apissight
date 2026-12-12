/**
 * Detector UI: upload queue, analysis controls, result cards, charts,
 * history, and exports. All analysis runs on the device through the
 * inference worker, one image at a time, so the page stays responsive.
 * No fake or mock predictions are ever shown.
 */
import {
  DEFAULT_SETTINGS,
  isHealthyLabel,
  type DetectorSettings,
  type HistoryItem,
  type HistoryRun,
  type QueueItem,
} from "@apissight/core";
import { DetectorClient, type DetectorStatus, type DetectorStatusDetail, type DetectorUrls } from "./client";
import {
  QueueController,
  validateImageDimensions,
  validateImageFile,
  type AnalyseScope,
} from "./queue";
import {
  classesAboveThreshold,
  closestClass,
  normalizeThreshold,
  otherPossibilities as otherClasses,
  sortedProbabilities,
  strengthFor,
} from "./threshold.ts";
import { clearRuns, deleteRun, historyItemFromQueueItem, listRuns, saveRun } from "./history";
import {
  clearCharts,
  exportAllCharts,
  hasChartExportData,
  renderCharts,
  renderVideoStage2Chart,
  setChartExportContext,
} from "./charts";
import { decisionClassKey, decisionCounts, decisionFor, type Decision, type DecisionBucket } from "./decision.ts";
import { formatCount } from "./plurals.ts";
import { cancelExit, holdOpenExit } from "../motion.ts";
import { exportCsv, exportJson, exportPdf, exportXlsx } from "./exports";
import {
  clampVideoSettings,
  estimateSnapshots,
  extractSnapshots,
  formatTimestamp,
  isVideoFile,
  normalizeIntervalSec,
  probeVideo,
  snapshotFileName,
  snapshotTimestamps,
  suggestedInterval,
  summariseVideo,
  validateVideoMeta,
  type ExtractedSnapshot,
} from "./video.ts";
import {
  bidiHtml,
  getDetectorStrings,
  localizeErrorMessage,
  localizeStageLabel,
  normalizeDetectorLang,
  shortStage2Label,
} from "./strings.ts";

const SETTINGS_KEY = "apissight-detector-settings";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function percent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

function loadSettings(): DetectorSettings {
  let parsed: Partial<DetectorSettings> = {};
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) parsed = JSON.parse(raw) as Partial<DetectorSettings>;
  } catch {
    /* Fall through to defaults. */
  }
  // Defaults merge first so settings stored before D2b (no video fields)
  // still load; clampVideoSettings also accepts the legacy videoMax*
  // spellings and enforces the hard caps (300 MB / 180 s / 120 frames).
  const merged = { ...DEFAULT_SETTINGS, ...parsed };
  const limits = clampVideoSettings(parsed);
  merged.maxVideoSizeMb = limits.maxVideoSizeMb;
  merged.maxVideoDurationSec = limits.maxVideoDurationSec;
  merged.maxVideoFrames = limits.maxVideoFrames;
  merged.saveThumbnails = parsed.saveThumbnails !== false;
  return merged;
}

function saveSettings(settings: DetectorSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    /* Storage unavailable; settings apply for this session only. */
  }
}

async function sha1Hex(file: File): Promise<string> {
  try {
    if (crypto.subtle) {
      const buffer = await file.arrayBuffer();
      const digest = await crypto.subtle.digest("SHA-1", buffer);
      return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
    }
  } catch {
    /* Fall through to the session-only fallback below. */
  }
  return `fallback-${file.name}-${file.size}-${file.lastModified}`;
}

async function makeThumbnail(file: File): Promise<string | null> {
  try {
    const bitmap = await createImageBitmap(file);
    if (validateImageDimensions(bitmap.width, bitmap.height)) {
      bitmap.close();
      return null;
    }
    const scale = Math.min(1, 256 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return canvas.toDataURL("image/jpeg", 0.8);
  } catch {
    return null;
  }
}

function queueItemToHistory(item: QueueItem): HistoryItem | null {
  return historyItemFromQueueItem(item);
}

export function initDetector(urls: DetectorUrls): void {
  const lang = normalizeDetectorLang(urls.lang);
  const s = getDetectorStrings(lang);
  const client = new DetectorClient({ ...urls, lang });
  // Parity hook: test builds only. Production builds ignore ?pixels= and
  // never expose worker preprocessing to the page.
  if (urls.testHooks && new URLSearchParams(location.search).get("pixels") === "1") {
    const hookWindow = window as unknown as {
      __apissightPixels: (image: Blob, options?: { bypassSizeLimit?: boolean }) => Promise<Uint8Array>;
    };
    hookWindow.__apissightPixels = (image: Blob, options?: { bypassSizeLimit?: boolean }) =>
      client.getPixels(image, options);
  }
  const settings = loadSettings();
  const exportMenuBtn = document.getElementById("export-menu-btn");
  if (exportMenuBtn) {
    exportMenuBtn.title = [s.exportNote, s.pdfEnglishNote].filter(Boolean).join(" ");
  }
  settings.classThreshold = normalizeThreshold(settings.classThreshold);
  if (settings.chartCountMode !== "above-threshold") settings.chartCountMode = "top";
  if (
    settings.chartExportBackground !== "current" &&
    settings.chartExportBackground !== "transparent"
  ) {
    settings.chartExportBackground = "light";
  }
  const collapsedVideoGroups = new Set<string>();
  const queue = new QueueController(lang);
  let statusFilter: string = "all";
  let decisionFilter: DecisionBucket | "all" = "all";
  let resultsSort: "newest" | "highest" | "class" = "newest";
  let resultsView: "cards" | "compact" =
    (() => { try { return localStorage.getItem("apissight-result-view") === "compact" ? "compact" : "cards"; } catch { return "cards"; } })();
  let videoChartToken = 0;
  let viewingRun: HistoryRun | null = null;
  let tooltipOutsideWired = false;

  const $ = <T extends HTMLElement>(id: string): T | null =>
    document.getElementById(id) as T | null;

  const statusEl = $("detector-status");
  const retryButton = $<HTMLButtonElement>("detector-retry");
  const offlineNote = $("offline-note");
  const dropzone = $("dropzone");
  const fileInput = $<HTMLInputElement>("file-input");
  const queueList = $("queue-list");
  const queueEmpty = $("queue-empty");
  const resultsGrid = $("results-grid");
  const resultsEmpty = $("results-empty");
  const resultsNote = $("results-note");
  const chartsEmpty = $("charts-empty");
  const historyList = $("history-list");
  const historyEmpty = $("history-empty");
  const toasts = $("detector-toasts") ?? $("toasts");

  // RTL bidi isolation: filenames, versions, sizes, percentages, times
  // and raw model labels keep left-to-right order inside Urdu text.
  const bidi = (text: string): string =>
    lang === "ur" ? `<bdi dir="ltr">${escapeHtml(text)}</bdi>` : escapeHtml(text);
  const bidiText = (text: string): string => bidiHtml(text, lang);

  function toast(message: string, action?: { label: string; onClick: () => void }): void {
    if (!toasts) return;
    const element = document.createElement("div");
    element.className = "toast";
    element.setAttribute("role", "status");
    const text = document.createElement("span");
    text.innerHTML = bidiText(message);
    element.appendChild(text);
    if (action) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "toast-action";
      button.textContent = action.label;
      button.addEventListener("click", () => {
        action.onClick();
        void holdOpenExit(element, "toast").then((done) => { if (done) element.remove(); });
      });
      element.appendChild(button);
    }
    toasts.appendChild(element);
    const dismiss = () => { void holdOpenExit(element, "toast").then((done) => { if (done) element.remove(); }); };
    element.addEventListener("mouseenter", () => cancelExit(element));
    window.setTimeout(dismiss, action ? 6000 : 5000);
  }

  function displayedItems(): HistoryItem[] {
    if (viewingRun) return viewingRun.items;
    return queue.items
      .map(queueItemToHistory)
      .filter((item): item is HistoryItem => item !== null);
  }

  const scopeLabel = (scope: AnalyseScope, count: number): string => {
    switch (scope) {
      case "new": return s.analyseNew(count);
      case "selected": return s.analyseSelected(count);
      case "not-analysed": return s.analyseNotYet(count);
      case "all": return s.analyseAllCount(count);
      case "reanalyse-selected": return s.reanalyseSelected(count);
      case "reanalyse-completed": return s.reanalyseCompleted(count);
      case "retry-failed": return s.retryFailed(count);
    }
  };

  function syncControls(): void {
    const ready = client.status === "ready";
    const setDisabled = (id: string, disabled: boolean) => {
      const button = $(id) as HTMLButtonElement | null;
      if (button) button.disabled = disabled;
    };
    // Split button: smart default "Analyse new (n)"; every dropdown option
    // shows its count and is disabled at 0. Options stay usable during a
    // run: choosing one appends to the current run.
    const newCount = queue.scopeCount("new");
    const analyseLabel = $("btn-analyse-label");
    if (analyseLabel) analyseLabel.textContent = s.analyseNew(newCount);
    setDisabled("btn-analyse", !ready || newCount === 0);
    let anyScope = false;
    document.querySelectorAll<HTMLButtonElement>("#analyse-menu [data-scope]").forEach((button) => {
      const scope = button.getAttribute("data-scope") as AnalyseScope;
      const count = queue.scopeCount(scope);
      if (count > 0) anyScope = true;
      button.textContent = scopeLabel(scope, count);
      button.disabled = !ready || count === 0;
    });
    // The menu toggle itself is dead weight when every scope is empty.
    setDisabled("btn-analyse-menu", !ready || !anyScope);
    const addCurrent = $("btn-add-current") as HTMLButtonElement | null;
    if (addCurrent) {
      addCurrent.hidden = !queue.running;
      addCurrent.disabled = !ready || newCount === 0;
    }
    // .btn display overrides [hidden] on the button, so the wrapper
    // carries the hidden state (same for Back to current results).
    const addCurrentWrap = $("btn-add-current-wrap");
    if (addCurrentWrap) addCurrentWrap.hidden = !queue.running;
    setDisabled("btn-pause", !queue.running || queue.paused);
    setDisabled("btn-resume", !queue.running || !queue.paused);
    setDisabled("btn-stop", !queue.running);
    setDisabled(
      "btn-restart",
      !ready ||
        queue.items.every(
          (item) =>
            (item.status !== "completed" && item.status !== "failed") ||
            !queue.hasBlob(item.id),
        ),
    );
    setDisabled("btn-clear-queue", queue.items.length === 0);
    const selected = queue.items.filter((item) => item.selected).length;
    // Selection and filter controls have nothing to act on with an
    // empty queue (or, for Select none / Select new, no matching items).
    setDisabled("btn-select-all", queue.items.length === 0 || selected === queue.items.length);
    setDisabled("btn-select-none", selected === 0);
    setDisabled("btn-select-invert", queue.items.length === 0);
    setDisabled("btn-select-new", !queue.items.some((item) => item.status === "new"));
    document.querySelectorAll<HTMLButtonElement>("#queue-filters [data-filter]").forEach((chip) => {
      chip.disabled = queue.items.length === 0;
    });
    const selectedCount = $("selected-count");
    if (selectedCount) selectedCount.textContent = selected > 0 ? s.selectedCount(selected) : "";
    const hasItems = displayedItems().length > 0;
    setDisabled("btn-export-csv", !hasItems);
    setDisabled("btn-export-json", !hasItems);
    setDisabled("btn-export-xlsx", !hasItems);
    setDisabled("btn-export-pdf", !hasItems);
    setDisabled("export-menu-btn", !hasItems);
    setDisabled("btn-save-run", viewingRun !== null || queue.items.every((item) => item.status !== "completed"));
    const retryWrap = $("detector-retry-wrap");
    if (retryWrap) retryWrap.hidden = client.status !== "not-loaded";
    if (retryButton) retryButton.hidden = client.status !== "not-loaded";
  }

  function queueStatusLabel(status: string): string {
    switch (status) {
      case "new":
        return s.statusNew;
      case "pending":
        return s.statusPending;
      case "processing":
        return s.statusProcessing;
      case "completed":
        return s.statusCompleted;
      case "failed":
        return s.statusFailed;
      case "duplicate":
        return s.statusDuplicate;
      default:
        return status;
    }
  }

  /** Class icon (top class colour + icon on the decision tag). Not-bee is
   * a hatched circle with a slash; uncertain a question mark. */
  function decisionIcon(decision: Decision): string {
    const paths: Record<string, string> = {
      healthy: '<circle cx="12" cy="12" r="9"/><path d="m8.5 12.5 2.5 2.5 4.5-5"/>',
      dwv: '<path d="M4 20c6-1 13-7 15-15-7 1-13 6-15 15Z"/><path d="M4 20c3-5 7-9 12-12"/>',
      varroa: '<ellipse cx="12" cy="13" rx="5" ry="6"/><path d="M7 9 4 6M17 9l3-3M7 14H3M17 14h4M8 18l-2 3M16 18l2 3"/>',
      chalkbrood: '<path d="M12 3l7 4v10l-7 4-7-4V7Z"/><circle cx="9" cy="10" r="1" fill="currentColor"/><circle cx="14" cy="14" r="1" fill="currentColor"/>',
      notbee: '<circle cx="12" cy="12" r="9"/><path d="M6.5 9.5l8-4M5.5 13l11-5.5M7 17l10.5-5M6 6l12 12"/>',
      unknown: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5A2.5 2.5 0 1 1 12 12v1.5"/><circle cx="12" cy="17" r="0.8" fill="currentColor"/>',
    };
    const key = decision.kind === "uncertain" ? "unknown" : decision.classKey;
    return `<svg class="decision-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[key] ?? paths.unknown}</svg>`;
  }
  function decisionTag(decision: Decision, extraClass = "", hexIcon = false): string {
    const icon = hexIcon
      ? `<span class="card-hex-icon hex-${decision.classKey === "notbee" ? "invalid" : decision.classKey}" aria-hidden="true">${decisionIcon(decision)}</span>`
      : decisionIcon(decision);
    return `<span class="chip decision-tag ${extraClass}" data-decision="${decision.kind}" data-class-key="${decision.classKey}">${icon}<span>${escapeHtml(decision.tag)}</span></span>`;
  }
  /** Status tag for state/queue cards; hexIcon is the no-thumbnail form. */
  function statusTag(status: string, extraClass = "", hexIcon = false): string {
    const icon = hexIcon
      ? `<span class="card-hex-icon card-hex-status" data-status="${status}" aria-hidden="true"><svg class="decision-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m5 19 5-5 3 3 3-3 3 3"/></svg></span>`
      : "";
    return `<span class="chip chip-${status} ${extraClass}">${icon}<span>${escapeHtml(queueStatusLabel(status))}</span></span>`;
  }
  /** Confidence ring: SVG track + class-colour arc, % tabular in the
   * middle, localised "score" under it. Fill animates 450ms (CSS),
   * instant under reduced motion. */
  function scoreRing(decision: Decision): string {
    const r = 30; const c = 2 * Math.PI * r;
    const filled = Math.max(0, Math.min(1, decision.score)) * c;
    return `<span class="score-ring" data-ring-percent="${(decision.score * 100).toFixed(1)}" data-class-key="${decision.classKey}" role="img" aria-label="${escapeHtml(s.confidenceAria(percent(decision.score)))}">
      <svg viewBox="0 0 72 72" width="84" height="84" aria-hidden="true">
        <circle class="ring-track" cx="36" cy="36" r="${r}"/>
        <circle class="ring-arc" cx="36" cy="36" r="${r}" stroke-dasharray="${filled.toFixed(1)} ${c.toFixed(1)}" data-ring-percent="${(decision.score * 100).toFixed(1)}"/>
      </svg>
      <span class="ring-centre"><strong class="score-value ring-percent">${bidi(percent(decision.score))}</strong><span class="ring-score-word">${escapeHtml(s.scoreUnderRing)}</span></span>
    </span>`;
  }

  /** Open a dropdown upward when it would run past the viewport bottom,
   * so its items stay visible (and clickable) without scrolling. */
  function flipMenuIfNeeded(menu: HTMLElement): void {
    menu.classList.remove("menu-up");
    const rect = menu.getBoundingClientRect();
    if (rect.bottom > window.innerHeight && rect.height < rect.top) {
      menu.classList.add("menu-up");
    }
  }

  function renderQueue(): void {
    if (!queueList) return;
    if (queueEmpty) {
      queueEmpty.hidden = queue.items.length > 0;
      queueEmpty.textContent = s.queueEmpty;
    }
    const visible =
      statusFilter === "all"
        ? queue.items
        : queue.items.filter((item) => item.status === statusFilter);
    if (queue.items.length > 0 && visible.length === 0) {
      queueList.innerHTML = `<li class="muted">${escapeHtml(s.queueEmptyFiltered)}</li>`;
      return;
    }
    const groupHeader = (item: QueueItem): string => {
      if (!item.videoGroupId) return "";
      const groupItems = queue.itemsInGroup(item.videoGroupId);
      const collapsed = collapsedVideoGroups.has(item.videoGroupId);
      const byStatus = new Map<string, number>();
      for (const entry of groupItems) {
        byStatus.set(entry.status, (byStatus.get(entry.status) ?? 0) + 1);
      }
      const summary = [...byStatus.entries()]
        .map(([status, count]) => `${formatCount(lang, count)} ${queueStatusLabel(status)}`)
        .join(" \u00b7 ");
      return `<li class="queue-group-header" data-video-group="${escapeHtml(item.videoGroupId)}">
        <button type="button" class="btn-small" data-group-toggle="${escapeHtml(item.videoGroupId)}" aria-expanded="${String(!collapsed)}" aria-label="${escapeHtml(s.videoGroupToggle(item.videoGroupName ?? ""))}">${collapsed ? "\u25b8" : "\u25be"} <span class="queue-group-name">${bidi(item.videoGroupName ?? "")}</span></button>
        <span class="queue-group-summary"><span class="chip chip-video-time">${escapeHtml(s.videoGroupCount(groupItems.length))}</span><span class="muted small">${escapeHtml(summary)}</span></span>
        <button type="button" class="btn-small" data-group-analyse="${escapeHtml(item.videoGroupId)}">${escapeHtml(s.videoGroupAnalyse)}</button>
        <button type="button" class="btn-small" data-group-reextract="${escapeHtml(item.videoGroupId)}">${escapeHtml(s.videoReextract)}</button>
        <button type="button" class="btn-small" data-group-remove="${escapeHtml(item.videoGroupId)}">${escapeHtml(s.videoGroupRemove)}</button>
      </li>`;
    };
    const seenGroups = new Set<string>();
    queueList.innerHTML = visible
      .map((item) => {
        let header = "";
        if (item.videoGroupId && !seenGroups.has(item.videoGroupId)) {
          seenGroups.add(item.videoGroupId);
          header = groupHeader(item);
        }
        if (item.videoGroupId && collapsedVideoGroups.has(item.videoGroupId)) return header;
        const justAdded = item.batch === queue.latestBatch && item.status === "new";
        const canAnalyse =
          (item.status === "new" || item.status === "failed" || item.status === "completed") &&
          queue.hasBlob(item.id);
        const stateClass = item.status === "completed" ? "" : ` queue-state-${item.status}`;
        const skeleton = item.status === "pending" || item.status === "processing"
          ? `<span class="card-skeleton" aria-hidden="true"><span class="skeleton skeleton-text"></span><span class="skeleton skeleton-text skeleton-short"></span></span>` : "";
        const card = `
        <li class="queue-item queue-card result-state-card${stateClass}${item.thumbnail ? "" : " card-no-thumb"}${justAdded ? " queue-just-added" : ""}" data-id="${escapeHtml(item.id)}" data-status="${item.status}" data-has-thumbnail="${String(Boolean(item.thumbnail))}">
          ${item.thumbnail ? `<span class="card-media"><img src="${item.thumbnail}" alt="" class="queue-thumb" />${statusTag(item.status, "card-media-tag")}</span>` : ""}
          <span class="card-body">
          ${item.thumbnail ? "" : statusTag(item.status, "card-tag-first", true)}
          <label class="queue-select">
            <input type="checkbox" data-select="${escapeHtml(item.id)}" ${item.selected ? "checked" : ""} aria-label="${escapeHtml(s.selectImageAria(item.fileName))}" />
            <span class="queue-name" title="${escapeHtml(item.fileName)}">${bidi(item.fileName)}</span>
          </label>
          <span class="muted small">${bidi(formatBytes(item.fileSize))}</span>
          ${skeleton}
          ${item.videoTimestampSec !== undefined ? `<span class="chip chip-video-time">${bidiText(s.videoAtTime(formatTimestamp(item.videoTimestampSec)))}</span>` : ""}
          ${item.videoGroupId && item.status === "completed" && !queue.hasBlob(item.id) ? `<span class="muted small">${escapeHtml(s.videoReleasedNote)}</span>` : ""}
          ${justAdded ? `<span class="chip chip-just-added">${escapeHtml(s.justAdded)}</span>` : ""}
          ${item.error ? `<span class="queue-error small">${bidiText(localizeErrorMessage(item.error, lang))}</span>` : ""}
          <span class="queue-actions">
            ${item.status === "failed" ? `<button type="button" class="btn-small" data-retry="${escapeHtml(item.id)}">${s.retry}</button>` : ""}
            <details class="item-menu">
              <summary aria-label="${escapeHtml(s.itemMenu)}: ${escapeHtml(item.fileName)}"><span aria-hidden="true">\u22ef</span></summary>
              <span class="item-menu-list" role="menu">
                ${canAnalyse ? `<button type="button" class="btn-small" data-analyse-single="${escapeHtml(item.id)}">${item.status === "completed" ? s.reanalyse : s.analyseThisImage}</button>` : ""}
                <button type="button" class="btn-small" data-remove="${escapeHtml(item.id)}">${s.remove}</button>
              </span>
            </details>
          </span>
          </span>
        </li>`;
        return header + card;
      })
      .join("");
    queueList.querySelectorAll<HTMLInputElement>("[data-select]").forEach((checkbox) => {
      checkbox.addEventListener("change", () => {
        const id = checkbox.getAttribute("data-select");
        if (id) queue.setSelected(id, checkbox.checked);
      });
    });
    queueList.querySelectorAll<HTMLButtonElement>("[data-analyse-single], [data-retry]").forEach((button) => {
      button.addEventListener("click", () => {
        const id = button.getAttribute("data-analyse-single") ?? button.getAttribute("data-retry");
        if (id) void analyseSingle(id);
      });
    });
    queueList.querySelectorAll<HTMLDetailsElement>(".item-menu").forEach((details) => {
      details.addEventListener("toggle", () => {
        if (!details.open) return;
        const list = details.querySelector<HTMLElement>(".item-menu-list");
        if (list) flipMenuIfNeeded(list);
      });
    });
    queueList.querySelectorAll<HTMLButtonElement>("[data-remove]").forEach((button) => {
      button.addEventListener("click", () => {
        const id = button.getAttribute("data-remove");
        if (!id) return;
        // Removing the processing image cancels it cleanly (queue.ts).
        queue.remove(id);
        renderResults();
        void refreshCharts();
        syncControls();
      });
    });
    queueList.querySelectorAll<HTMLButtonElement>("[data-group-toggle]").forEach((button) => {
      button.addEventListener("click", () => {
        const id = button.getAttribute("data-group-toggle");
        if (!id) return;
        if (collapsedVideoGroups.has(id)) collapsedVideoGroups.delete(id);
        else collapsedVideoGroups.add(id);
        renderQueue();
      });
    });
    queueList.querySelectorAll<HTMLButtonElement>("[data-group-analyse]").forEach((button) => {
      button.addEventListener("click", () => {
        const id = button.getAttribute("data-group-analyse");
        if (!id) return;
        if (client.status !== "ready") {
          toast(s.modelNotReady);
          return;
        }
        const ids = queue
          .itemsInGroup(id)
          .filter(
            (item) =>
              queue.hasBlob(item.id) &&
              (item.status === "new" || item.status === "failed"),
          )
          .map((item) => item.id);
        if (ids.length === 0) {
          const released = queue
            .itemsInGroup(id)
            .some((item) => item.status === "completed" && !queue.hasBlob(item.id));
          toast(released ? s.videoReleasedNote : s.nothingToAnalyse);
          return;
        }
        viewingRun = null;
        const wasRunning = queue.running;
        const outcome = queue.enqueue(ids, classify);
        if (wasRunning) toast(s.addedToRun(ids.length));
        else if (outcome instanceof Promise) {
          void outcome.then(async (result) => {
            syncControls();
            await refreshCharts();
            toast(result === "stopped" ? s.analysisStopped : s.analysisFinished);
          });
        }
        syncControls();
      });
    });
    queueList.querySelectorAll<HTMLButtonElement>("[data-group-reextract]").forEach((button) => {
      button.addEventListener("click", () => {
        const id = button.getAttribute("data-group-reextract");
        if (!id) return;
        const file = sessionVideos.get(id);
        if (!file) {
          toast(s.videoNoLongerAvailable);
          return;
        }
        // Reopen the panel for the same group: newly extracted
        // snapshots join it as fresh, analysable items, which is how
        // released snapshots get analysed again.
        void openVideo(file, id);
      });
    });
    queueList.querySelectorAll<HTMLButtonElement>("[data-group-remove]").forEach((button) => {
      button.addEventListener("click", () => {
        const id = button.getAttribute("data-group-remove");
        if (!id) return;
        // Removing a processing snapshot cancels it cleanly (queue.ts).
        queue.removeGroup(id);
        collapsedVideoGroups.delete(id);
        sessionVideos.delete(id);
        renderResults();
        void refreshCharts();
        syncControls();
      });
    });
  }

  function scoreRow(label: string, probability: number, badge: string, strength = "possible", classKey = "unknown"): string {
    return `<li class="score-row" data-score-row data-class-key="${classKey}">
      <span class="score-row-main">
        <span class="score-label">${escapeHtml(label)}</span>
        <span class="score-meta"><span class="score-value">${bidi(percent(probability))}</span>${badge ? `<span class="chip chip-strength" data-strength="${strength}">${escapeHtml(badge)}</span>` : ""}</span>
      </span>
      <span class="conf-bar conf-bar-row" aria-hidden="true"><span style="width:${Math.round(probability * 100)}%"></span></span>
    </li>`;
  }

  /** Details table: localised class once, raw model label in its own
      column (the only place outside exports it appears), score sorted
      highest first. */
  function probabilityTable(
    probabilities: Array<{ rawLabel: string; label: string; probability: number }> | null,
    stage: 1 | 2,
  ): string {
    const rows = sortedProbabilities(probabilities)
      .map(
        (entry) => `<tr>
          <td class="details-class"><span class="details-class-name">${escapeHtml(localizeStageLabel(stage, entry.label, lang))}</span><small class="details-model-label-inline">${bidi(entry.rawLabel)}</small></td>
          <td class="details-model-label"><small>${bidi(entry.rawLabel)}</small></td>
          <td class="details-score"><span class="score-value">${bidi(percent(entry.probability))}</span><span class="conf-bar conf-bar-row" aria-hidden="true"><span style="width:${Math.round(entry.probability * 100)}%"></span></span></td>
        </tr>`,
      )
      .join("");
    return `<div class="table-wrap" tabindex="0"><table class="details-table">
      <thead><tr><th scope="col">${escapeHtml(s.classWord)}</th><th scope="col">${escapeHtml(s.modelLabelWord)}</th><th scope="col">${escapeHtml(s.scoreWord)}</th></tr></thead>
      <tbody>${rows}</tbody></table></div>`;
  }



  /** Colour class for a summary cell/swatch, by top Stage 2 class. */
  function hexClassFor(item: HistoryItem): string {
    const decision = decisionFor(item, lang, settings.healthyKeyword);
    return decision.classKey === "notbee" || decision.classKey === "unknown"
      ? "hex-invalid"
      : `hex-${decision.classKey}`;
  }

  /**
   * Non-diagnostic per-video summary: decision counts, one hex cell per
   * analysed snapshot in video order, plus the Stage 2 scores-over-time
   * line chart (real snapshots, markers + direct labels from charts.ts)
   * wired into the group summary. Clicking a cell scrolls to that
   * snapshot's result card. No overall video diagnosis.
   */
  function renderVideoSummaries(items: HistoryItem[]): void {
    const wrap = $("video-summaries");
    if (!wrap) return;
    const groups = new Map<string, HistoryItem[]>();
    for (const item of items) {
      if (!item.videoGroupId) continue;
      const list = groups.get(item.videoGroupId) ?? [];
      list.push(item);
      groups.set(item.videoGroupId, list);
    }
    if (groups.size === 0) {
      wrap.innerHTML = "";
      return;
    }
    const token = ++videoChartToken;
    wrap.innerHTML = [...groups.entries()]
      .map(([groupId, groupItems]) => {
        const sorted = [...groupItems].sort(
          (a, b) => (a.videoTimestampSec ?? 0) - (b.videoTimestampSec ?? 0),
        );
        const name = sorted[0].videoGroupName ?? "";
        const summary = summariseVideo(sorted, settings.healthyKeyword);
        const counts = decisionCounts(sorted, settings.healthyKeyword);
        const cellLabel = (item: HistoryItem): string =>
          decisionFor(item, lang, settings.healthyKeyword).tag;
        const legendEntries = new Map<string, string>();
        for (const item of sorted) legendEntries.set(hexClassFor(item), cellLabel(item));
        const chartId = `video-stage2-${groupId.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
        const stage2Ran = sorted.filter((item) => item.valid).length;
        return `<section class="card video-summary" data-video-summary="${escapeHtml(groupId)}" aria-label="${escapeHtml(s.videoSummaryTitle(name))}">
          <h3>${bidiText(s.videoSummaryTitle(name))}</h3>
          <ul class="video-summary-counts">
            <li>${escapeHtml(s.videoSummaryFrames(summary.analysed))}</li>
            <li>${escapeHtml(s.stage2CountText(stage2Ran))}</li>
            <li>${escapeHtml(s.summaryHealthy)}: ${bidi(formatCount(lang, counts.healthy))}</li>
            <li>${escapeHtml(s.summaryPossibleDisease)}: ${bidi(formatCount(lang, counts.possibleDisease))}</li>
            <li>${escapeHtml(s.summaryUncertain)}: ${bidi(formatCount(lang, counts.uncertain))}</li>
            <li>${escapeHtml(s.videoSummaryNotHoneybee(summary.notHoneybee))}</li>
            ${summary.topClassCounts
              .map(
                (entry) =>
                  `<li>${bidiText(s.videoSummaryClassCount(shortStage2Label(entry.label, lang), entry.count))}</li>`,
              )
              .join("")}
          </ul>
          <p class="small muted">${escapeHtml(s.videoSummaryLegend)}</p>
          <ul class="video-summary-legend">
            ${[...legendEntries.entries()]
              .map(
                ([cls, label]) =>
                  `<li><span class="hex-swatch ${cls}" aria-hidden="true"></span><span>${escapeHtml(label)}</span></li>`,
              )
              .join("")}
          </ul>
          <div class="hex-strip" role="group" aria-label="${escapeHtml(s.videoSummaryTitle(name))}">
            ${sorted
              .map((item) => {
                const time = formatTimestamp(item.videoTimestampSec ?? 0);
                const label = cellLabel(item);
                return `<button type="button" class="hex-cell ${hexClassFor(item)}" data-summary-target="${escapeHtml(item.queueId ?? "")}" aria-label="${escapeHtml(s.videoSummaryCell(time, label))}" title="${escapeHtml(s.videoSummaryCell(time, label))}">${bidi(time)}</button>`;
              })
              .join("")}
          </div>
          ${sorted.length >= 2 ? `<figure class="chart-card video-summary-chart" data-video-stage2-chart="${escapeHtml(groupId)}"><figcaption class="chart-card-title">${escapeHtml(s.chartVideoScoresTitle)}</figcaption><div class="chart-body" id="${chartId}"></div></figure>` : ""}
          <p class="small muted">${escapeHtml(s.videoSummaryNote)} ${escapeHtml(s.predictionNotDiagnosis)}.</p>
        </section>`;
      })
      .join("");
    wrap.querySelectorAll<HTMLButtonElement>("[data-summary-target]").forEach((button) => {
      button.addEventListener("click", () => {
        const id = button.getAttribute("data-summary-target");
        if (!id) return;
        const target =
          document.querySelector<HTMLElement>(`[data-queue-id="${CSS.escape(id)}"]`) ??
          document.querySelector<HTMLElement>(`.queue-item[data-id="${CSS.escape(id)}"]`);
        if (!target) return;
        target.scrollIntoView({ behavior: "smooth", block: "center" });
        target.classList.add("result-card-highlight");
        window.setTimeout(() => target.classList.remove("result-card-highlight"), 2500);
        target.focus({ preventScroll: true });
      });
    });
    // Wire the Stage 2 over-time line into each group summary (debounced
    // so queue churn does not thrash Chart.js; stale renders dropped).
    window.setTimeout(() => {
      if (token !== videoChartToken) return;
      for (const [groupId, groupItems] of groups.entries()) {
        if (groupItems.length < 2) continue;
        const chartId = `video-stage2-${groupId.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
        const container = document.getElementById(chartId);
        if (!container) continue;
        void renderVideoStage2Chart(container, groupItems, {
          lang,
          healthyKeyword: settings.healthyKeyword,
          exportBackground: settings.chartExportBackground,
          modelVersion: client.modelVersion || "unknown",
          onToast: toast,
        }).catch((error: unknown) => console.error("Video chart failed:", error));
      }
    }, 120);
  }

  function renderResults(): void {
    if (!resultsGrid) return;
    const items = displayedItems();
    renderVideoSummaries(items);
    const stateItems = viewingRun
      ? []
      : queue.items.filter((item) => item.status !== "completed");
    if (resultsEmpty) resultsEmpty.hidden = items.length > 0 || stateItems.length > 0;
    const backButton = $("btn-back-results");
    if (backButton) backButton.hidden = viewingRun === null;
    if (resultsNote) {
      resultsNote.hidden = viewingRun === null;
      const noteText = $("results-note-text");
      if (viewingRun && noteText) {
        noteText.innerHTML = bidiText(s.viewingRun(viewingRun.createdAt));
      }
    }
    // Summary strip + decision filter chips (same buckets as cards).
    const counts = decisionCounts(items, settings.healthyKeyword);
    const summaryEl = $("results-summary");
    if (summaryEl) {
      const tile = (bucket: string, label: string, value: number, sub = "") =>
        `<div class="summary-tile" data-summary-bucket="${bucket}"><span class="summary-tile-value">${bidi(formatCount(lang, value))}</span><span class="summary-tile-label">${escapeHtml(label)}${sub ? ` <span class="muted">(${escapeHtml(sub)})</span>` : ""}</span></div>`;
      summaryEl.innerHTML = items.length === 0 ? "" :
        tile("analysed", s.summaryAnalysed, counts.analysed) +
        tile("healthy", s.summaryHealthy, counts.healthy) +
        tile("possible-disease", s.summaryPossibleDisease, counts.possibleDisease) +
        tile("uncertain", s.summaryUncertain, counts.uncertain) +
        tile("not-bee", s.summaryNotBee, counts.notBee);
    }
    const filtersEl = $("decision-filters");
    if (filtersEl) {
      const chip = (value: DecisionBucket | "all", label: string, count: number) =>
        `<button type="button" class="filter-chip" data-decision-filter="${value}" aria-pressed="${String(decisionFilter === value)}">${escapeHtml(label)} (${bidi(formatCount(lang, count))})</button>`;
      filtersEl.innerHTML = items.length === 0 ? "" :
        chip("all", s.filterAll, counts.analysed) +
        chip("healthy", s.summaryHealthy, counts.healthy) +
        chip("possible-disease", s.summaryPossibleDisease, counts.possibleDisease) +
        chip("uncertain", s.summaryUncertain, counts.uncertain) +
        chip("not-bee", s.summaryNotBee, counts.notBee);
      filtersEl.querySelectorAll<HTMLButtonElement>("[data-decision-filter]").forEach((button) => {
        button.addEventListener("click", () => {
          decisionFilter = (button.getAttribute("data-decision-filter") ?? "all") as DecisionBucket | "all";
          renderResults();
        });
      });
    }
    document.querySelectorAll<HTMLButtonElement>("[data-results-view]").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.getAttribute("data-results-view") === resultsView));
    });
    const sortSelect = $<HTMLSelectElement>("results-sort");
    if (sortSelect) sortSelect.value = resultsSort;
    resultsGrid.dataset.view = resultsView;
    resultsGrid.classList.toggle("results-compact", resultsView === "compact");

    const indexed = items.map((item, index) => ({
      item, index, decision: decisionFor(item, lang, settings.healthyKeyword),
    }));
    const visible = indexed.filter(
      (entry) => decisionFilter === "all" || entry.decision.bucket === decisionFilter,
    );
    const bucketOrder: Record<DecisionBucket, number> = {
      healthy: 0, "possible-disease": 1, uncertain: 2, "not-bee": 3,
    };
    visible.sort((a, b) => {
      if (resultsSort === "highest") return b.decision.score - a.decision.score || a.index - b.index;
      if (resultsSort === "class") {
        return bucketOrder[a.decision.bucket] - bucketOrder[b.decision.bucket] ||
          a.decision.shortLabel.localeCompare(b.decision.shortLabel, lang) || a.index - b.index;
      }
      const at = Date.parse(a.item.analysedAt) || 0;
      const bt = Date.parse(b.item.analysedAt) || 0;
      return bt - at || a.index - b.index;
    });

    const resultCard = ({ item, index, decision }: (typeof indexed)[number]): string => {
      const lowConf = decision.score < settings.lowConfidenceThreshold;
      const threshold = settings.classThreshold;
      const above = item.valid ? classesAboveThreshold(item.stage2Probabilities, threshold) : [];
      const closest = item.valid ? closestClass(item.stage2Probabilities) : null;
      const strengthLabel = (probability: number): string => {
        const strength = strengthFor(probability, threshold);
        return strength === "strong" ? s.strengthStrong
          : strength === "possible" ? s.strengthPossible : s.strengthWeak;
      };
      const others = item.valid ? otherClasses(item.stage2Probabilities, item.stage2, threshold) : [];
      const otherPossibilities = !item.valid ? ""
        : others.length > 0
          ? `<div class="other-possibilities">
              <h4>${escapeHtml(s.otherPossibilities)} <span class="muted small">(${escapeHtml(s.countedClassesText(others.length))})</span></h4>
              <ul class="prob-list">${others.map((entry) => scoreRow(
                shortStage2Label(entry.label, lang), entry.probability,
                strengthLabel(entry.probability), strengthFor(entry.probability, threshold) ?? "weak",
                decisionClassKey(entry.label, settings.healthyKeyword),
              )).join("")}</ul>
            </div>`
          : above.length > 0
            ? `<p class="small muted">${bidiText(s.noOtherClassAbove(String(Math.round(threshold * 100))))}</p>`
            : closest
              ? `<p class="small muted">${bidiText(s.noClassAbove(
                  String(Math.round(threshold * 100)),
                  shortStage2Label(closest.label, lang),
                  (closest.probability * 100).toFixed(1),
                ))}</p>`
              : "";
      const queueItem = item.queueId ? queue.items.find((entry) => entry.id === item.queueId) : undefined;
      const canReanalyse = Boolean(queueItem && queue.hasBlob(queueItem.id));
      const flow = item.valid
        ? `<span class="flow-step stage-pill" data-stage-pill="1">${escapeHtml(s.stage1Word)} · ${escapeHtml(s.honeybeeWord)} · ${bidi(percent(item.stage1Confidence))}</span><span class="flow-step stage-pill" data-stage-pill="2">${escapeHtml(s.stage2Word)} · ${escapeHtml(decision.shortLabel)} · ${bidi(percent(decision.score))}</span>`
        : `<span class="flow-step stage-pill" data-stage-pill="1">${escapeHtml(s.stage1Word)} · ${escapeHtml(s.decisionNotBee)} · ${bidi(percent(item.stage1Confidence))}</span><span class="flow-step stage-pill flow-skipped" data-stage-pill="2" data-skipped="true">${escapeHtml(s.stage2Word)} · ${escapeHtml(s.stageFlowSkipped)}</span>`;
      const menu = `<span class="result-menu-wrap">
              <button type="button" class="result-menu-btn" data-result-menu-btn="${index}" aria-haspopup="menu" aria-expanded="false" aria-label="${escapeHtml(s.resultActions)}: ${escapeHtml(item.file)}"><span aria-hidden="true">⋯</span></button>
              <span class="result-menu" role="menu" data-result-menu="${index}" hidden>
                <button type="button" role="menuitem" data-download-json="${index}">${escapeHtml(s.downloadResultJson)}</button>
                ${canReanalyse ? `<button type="button" role="menuitem" data-reanalyse-result="${escapeHtml(item.queueId ?? "")}">${escapeHtml(s.reanalyse)}</button>` : ""}
                ${urls.wrongResultUrl ? `<a role="menuitem" href="${escapeHtml(urls.wrongResultUrl)}" rel="noopener">${escapeHtml(s.reportWrongResult)}</a>` : ""}
                ${queueItem ? `<button type="button" role="menuitem" data-remove-result="${escapeHtml(item.queueId ?? "")}">${escapeHtml(s.remove)}</button>` : ""}
              </span>
            </span>`;
      return `
      <article class="card result-card${item.thumbnail ? "" : " card-no-thumb"}" data-result-for="${index}" data-queue-id="${escapeHtml(item.queueId ?? "")}" data-decision="${decision.kind}" data-class-key="${decision.classKey}" data-has-thumbnail="${String(Boolean(item.thumbnail))}" tabindex="-1" aria-label="${escapeHtml(decision.tag)}: ${escapeHtml(item.file)}">
        ${item.thumbnail ? `<span class="card-media"><img src="${item.thumbnail}" alt="" class="result-thumb" />${decisionTag(decision, "card-media-tag")}</span>` : ""}
        <span class="card-body">
          ${item.thumbnail ? "" : `<span class="result-tag-row">${decisionTag(decision, "card-tag-first", true)}${menu}</span>`}
          <span class="result-head">
            <h3 class="result-verdict">${bidiText(decision.verdict)}</h3>
          </span>
          <p class="result-file-row"><span class="result-file muted small" title="${escapeHtml(item.file)}">${bidi(item.file)}</span>${item.thumbnail ? menu : ""}</p>
          ${item.videoTimestampSec !== undefined ? `<p class="result-video-line"><span class="chip chip-video-time">${bidiText(s.videoAtTime(formatTimestamp(item.videoTimestampSec)))}</span>${item.videoGroupName ? `<span class="muted small">${bidi(item.videoGroupName)}</span>` : ""}</p>` : ""}
          <span class="result-score-row">
            ${scoreRing(decision)}
            <span class="result-score-side">
              ${decision.strength ? `<span class="chip chip-strength" data-strength="${decision.strength}">${escapeHtml(strengthLabel(decision.score))}</span>` : ""}
              ${lowConf ? `<button type="button" class="chip low-confidence-tag" title="${escapeHtml(s.lowConfidenceTooltip(`${Math.round(settings.lowConfidenceThreshold * 100)}%`))}" aria-label="${escapeHtml(s.lowConfidence)}: ${escapeHtml(s.lowConfidenceTooltip(`${Math.round(settings.lowConfidenceThreshold * 100)}%`))}">${escapeHtml(s.lowConfidence)}</button>` : ""}
            </span>
          </span>
          <span class="mini-flow stage-pills">${flow}</span>
          ${otherPossibilities}
          <div class="prediction-note">
            <p class="small muted">${escapeHtml(s.predictionNotDiagnosis)}</p>
            <span class="tooltip-wrap">
              <button type="button" class="tooltip-btn" aria-label="${escapeHtml(s.scoreTooltipLabel)}" aria-expanded="false" aria-describedby="score-tip-${index}"><span aria-hidden="true">i</span></button>
              <span class="tooltip-pop" role="tooltip" id="score-tip-${index}" hidden>${escapeHtml(s.scoreTooltip)}</span>
            </span>
          </div>
          ${item.reanalysedAt ? `<p class="small muted">${bidiText(s.reanalysedAt(item.reanalysedAt))}</p>` : ""}
          <details class="result-details">
            <summary>${s.details}</summary>
            <p class="small muted">${bidiText(s.analysedAt(item.analysedAt))}</p>
            <h4>${s.allProbabilities}</h4>
            <h5>${s.stage1Word} <span class="muted small">(${escapeHtml(s.countedClassesText(item.stage1Probabilities.length))})</span></h5>
            ${probabilityTable(item.stage1Probabilities, 1)}
            ${item.valid && item.stage2Probabilities ? `<h5>${s.stage2Word} <span class="muted small">(${escapeHtml(s.countedClassesText(item.stage2Probabilities.length))})</span></h5>${probabilityTable(item.stage2Probabilities, 2)}` : `<p><span class="chip chip-invalid">${s.invalidStage2Skipped}</span></p>`}
            <p class="small muted">${s.resultLimits}</p>
            <p>
              <button type="button" class="btn-small" data-download-json="${index}">${s.downloadResultJson}</button>
              ${urls.wrongResultUrl ? `<a class="btn-small" href="${escapeHtml(urls.wrongResultUrl)}" rel="noopener">${s.reportWrongResult}</a>` : ""}
              ${urls.wrongResultMailto ? `<a class="btn-small" href="${escapeHtml(urls.wrongResultMailto)}">${s.emailWrongResult}</a>` : ""}
            </p>
            <p class="small muted">${s.wrongReportNote}</p>
          </details>
        </span>
      </article>`;
    };
    const stateCard = (item: QueueItem): string => `
      <article class="card result-state-card${item.thumbnail ? "" : " card-no-thumb"}" data-state-for="${escapeHtml(item.id)}" data-status="${item.status}" data-has-thumbnail="${String(Boolean(item.thumbnail))}" tabindex="-1" aria-label="${escapeHtml(queueStatusLabel(item.status))}: ${escapeHtml(item.fileName)}">
        ${item.thumbnail ? `<span class="card-media"><img src="${item.thumbnail}" alt="" class="result-thumb" />${statusTag(item.status, "card-media-tag")}</span>` : ""}
        <span class="card-body">
          ${item.thumbnail ? "" : statusTag(item.status, "card-tag-first", true)}
          <h3 class="result-file muted small" title="${escapeHtml(item.fileName)}">${bidi(item.fileName)}</h3>
          ${item.status === "pending" || item.status === "processing" ? `<span class="card-skeleton" aria-hidden="true"><span class="skeleton skeleton-text"></span><span class="skeleton skeleton-text skeleton-short"></span></span>` : ""}
          ${item.error ? `<p class="queue-error small">${bidiText(localizeErrorMessage(item.error, lang))}</p>` : ""}
          <span class="queue-actions">
            ${item.status === "failed" && queue.hasBlob(item.id) ? `<button type="button" class="btn-small" data-state-retry="${escapeHtml(item.id)}">${s.retry}</button>` : ""}
            ${item.status === "new" && queue.hasBlob(item.id) ? `<button type="button" class="btn-small" data-state-analyse="${escapeHtml(item.id)}">${s.analyseThisImage}</button>` : ""}
            <button type="button" class="btn-small" data-state-remove="${escapeHtml(item.id)}">${s.remove}</button>
          </span>
        </span>
      </article>`;
    resultsGrid.innerHTML =
      visible.map(resultCard).join("") +
      (decisionFilter === "all" ? stateItems.map(stateCard).join("") : "");
    // Ring fill: arcs start empty, then transition to their score
    // (450ms in CSS; reduced-motion removes the transition).
    resultsGrid.querySelectorAll<SVGCircleElement>(".ring-arc").forEach((arc) => {
      const final = arc.getAttribute("stroke-dasharray");
      if (!final) return;
      const circumference = final.split(" ")[1];
      arc.setAttribute("stroke-dasharray", `0 ${circumference}`);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => arc.setAttribute("stroke-dasharray", final));
      });
    });
    resultsGrid.querySelectorAll<HTMLButtonElement>("[data-download-json]").forEach((button) => {
      button.addEventListener("click", () => {
        const item = items[Number(button.getAttribute("data-download-json"))];
        if (!item) return;
        const decision = decisionFor(item, lang, settings.healthyKeyword);
        const payload = { ...item, decision: decision.tag, verdict: decision.verdict, notice: s.exportNotice };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = `apissight-result-${item.file.replace(/[^a-zA-Z0-9._-]+/g, "_")}.json`;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      });
    });
    resultsGrid.querySelectorAll<HTMLButtonElement>("[data-reanalyse-result]").forEach((button) => {
      button.addEventListener("click", () => {
        const id = button.getAttribute("data-reanalyse-result");
        if (id) void analyseSingle(id);
      });
    });
    resultsGrid.querySelectorAll<HTMLButtonElement>("[data-remove-result], [data-state-remove]").forEach((button) => {
      button.addEventListener("click", () => {
        const id = button.getAttribute("data-remove-result") ?? button.getAttribute("data-state-remove");
        if (!id) return;
        queue.remove(id);
        renderResults();
        void refreshCharts();
        syncControls();
      });
    });
    resultsGrid.querySelectorAll<HTMLButtonElement>("[data-state-retry], [data-state-analyse]").forEach((button) => {
      button.addEventListener("click", () => {
        const id = button.getAttribute("data-state-retry") ?? button.getAttribute("data-state-analyse");
        if (id) void analyseSingle(id);
      });
    });
    // ⋯ menus: Esc/arrows/Home/End, focus return, exit animation.
    const closeMenu = (btn: HTMLButtonElement, menu: HTMLElement, focus = false) => {
      btn.setAttribute("aria-expanded", "false");
      void holdOpenExit(menu, "menu").then((done) => { if (done) menu.hidden = true; });
      if (focus) btn.focus();
    };
    resultsGrid.querySelectorAll<HTMLButtonElement>("[data-result-menu-btn]").forEach((btn) => {
      const menu = btn.parentElement?.querySelector<HTMLElement>("[data-result-menu]");
      if (!menu) return;
      const menuItems = () => [...menu.querySelectorAll<HTMLElement>("[role='menuitem']")];
      btn.addEventListener("click", () => {
        const opening = btn.getAttribute("aria-expanded") !== "true";
        resultsGrid.querySelectorAll<HTMLElement>("[data-result-menu]").forEach((other) => {
          if (other !== menu && !other.hidden) {
            const otherBtn = other.parentElement?.querySelector<HTMLButtonElement>("[data-result-menu-btn]");
            if (otherBtn) closeMenu(otherBtn, other);
          }
        });
        if (opening) {
          cancelExit(menu);
          menu.hidden = false;
          flipMenuIfNeeded(menu);
          btn.setAttribute("aria-expanded", "true");
        } else closeMenu(btn, menu);
      });
      btn.addEventListener("keydown", (event) => {
        if (event.key === "ArrowDown") {
          event.preventDefault();
          cancelExit(menu);
          menu.hidden = false;
          flipMenuIfNeeded(menu);
          btn.setAttribute("aria-expanded", "true");
          menuItems()[0]?.focus();
        } else if (event.key === "Escape" && !menu.hidden) closeMenu(btn, menu, true);
      });
      menu.addEventListener("keydown", (event) => {
        const list = menuItems();
        const at = list.indexOf(document.activeElement as HTMLElement);
        if (event.key === "Escape") { event.preventDefault(); closeMenu(btn, menu, true); }
        else if (event.key === "ArrowDown") { event.preventDefault(); list[(at + 1) % list.length]?.focus(); }
        else if (event.key === "ArrowUp") { event.preventDefault(); list[(at - 1 + list.length) % list.length]?.focus(); }
        else if (event.key === "Home") { event.preventDefault(); list[0]?.focus(); }
        else if (event.key === "End") { event.preventDefault(); list[list.length - 1]?.focus(); }
        else if (event.key === "Tab") closeMenu(btn, menu);
      });
      menu.addEventListener("click", () => closeMenu(btn, menu, true));
    });
    resultsGrid.querySelectorAll<HTMLButtonElement>(".tooltip-btn").forEach((button) => {
      const pop = button.parentElement?.querySelector<HTMLElement>(".tooltip-pop");
      if (!pop) return;
      const show = () => { pop.hidden = false; button.setAttribute("aria-expanded", "true"); };
      const hide = () => { pop.hidden = true; button.setAttribute("aria-expanded", "false"); };
      button.addEventListener("click", (event) => {
        event.stopPropagation();
        show();
      });
      button.addEventListener("mouseenter", show);
      button.addEventListener("mouseleave", hide);
      button.addEventListener("focus", show);
      button.addEventListener("blur", hide);
      button.addEventListener("keydown", (event) => {
        if (event.key === "Escape") { hide(); button.blur(); }
      });
    });
    if (!tooltipOutsideWired) {
      tooltipOutsideWired = true;
      document.addEventListener("click", (event) => {
        document.querySelectorAll<HTMLElement>(".tooltip-pop").forEach((pop) => { pop.hidden = true; });
        document.querySelectorAll(".tooltip-btn").forEach((b) => b.setAttribute("aria-expanded", "false"));
        if (!(event.target as HTMLElement).closest(".result-menu-wrap")) {
          document.querySelectorAll<HTMLElement>("[data-result-menu]").forEach((menu) => {
            if (menu.hidden) return;
            const btn = menu.parentElement?.querySelector<HTMLButtonElement>("[data-result-menu-btn]");
            btn?.setAttribute("aria-expanded", "false");
            void holdOpenExit(menu, "menu").then((done) => { if (done) menu.hidden = true; });
          });
        }
      });
      document.addEventListener("keydown", (event) => {
        if (event.key !== "Escape") return;
        document.querySelectorAll<HTMLElement>(".tooltip-pop").forEach((pop) => { pop.hidden = true; });
        document.querySelectorAll(".tooltip-btn").forEach((b) => b.setAttribute("aria-expanded", "false"));
      });
    }
  }

  function syncChartExportButtons(): void {
    const hasData = hasChartExportData();
    for (const id of ["btn-charts-export-zip", "btn-charts-export-pdf"]) {
      const button = $<HTMLButtonElement>(id);
      if (!button) continue;
      button.disabled = !hasData;
      if (hasData) button.removeAttribute("title");
      else button.title = s.chartExportNoData;
    }
  }

  async function refreshCharts(): Promise<void> {
    const items = displayedItems();
    if (chartsEmpty) chartsEmpty.hidden = items.length > 0;
    const chartsGrid = $("charts-grid");
    if (chartsGrid) chartsGrid.hidden = items.length === 0;
    if (items.length === 0) {
      clearCharts();
      syncChartExportButtons();
      return;
    }
    try {
      await renderCharts(items, settings.healthyKeyword, lang, {
        threshold: settings.classThreshold,
        countMode: settings.chartCountMode,
        exportBackground: settings.chartExportBackground,
        modelVersion: client.modelVersion || "unknown",
        onToast: toast,
      });
    } catch (error) {
      console.error("Charts failed to render:", error);
    }
    syncChartExportButtons();
  }

  async function refreshHistory(): Promise<void> {
    if (!historyList) return;
    let runs: HistoryRun[] = [];
    try {
      runs = await listRuns();
    } catch (error) {
      console.error("History failed to load:", error);
    }
    if (historyEmpty) historyEmpty.hidden = runs.length > 0;
    const runsCount = $("history-runs-count");
    if (runsCount) runsCount.textContent = runs.length ? `(${s.savedRunsCount(runs.length)})` : "";
    const clearHistoryBtn = $("btn-clear-history") as HTMLButtonElement | null;
    if (clearHistoryBtn) clearHistoryBtn.disabled = runs.length === 0;
    historyList.innerHTML = runs
      .map((run) => {
        const videoGroups = new Map<string, HistoryItem[]>();
        for (const item of run.items) {
          if (!item.videoGroupId) continue;
          const list = videoGroups.get(item.videoGroupId) ?? [];
          list.push(item);
          videoGroups.set(item.videoGroupId, list);
        }
        const videoLines = [...videoGroups.values()]
          .map((groupItems) => {
            const sorted = [...groupItems].sort(
              (a, b) => (a.videoTimestampSec ?? 0) - (b.videoTimestampSec ?? 0),
            );
            const times = sorted
              .map((item) => formatTimestamp(item.videoTimestampSec ?? 0))
              .join(", ");
            return `<span class="history-video-line"><span class="chip chip-video-time">${bidiText(s.videoHistoryGroup(sorted[0].videoGroupName ?? "", sorted.length, times))}</span></span>`;
          })
          .join("");
        const counts = decisionCounts(run.items, settings.healthyKeyword);
        const decisionLine = `<span class="history-decisions">
          <span class="chip decision-tag" data-decision="healthy" data-class-key="healthy">${escapeHtml(s.summaryHealthy)}: ${bidi(formatCount(lang, counts.healthy))}</span>
          <span class="chip decision-tag" data-decision="possible-disease" data-class-key="dwv">${escapeHtml(s.summaryPossibleDisease)}: ${bidi(formatCount(lang, counts.possibleDisease))}</span>
          <span class="chip decision-tag" data-decision="uncertain" data-class-key="unknown">${escapeHtml(s.summaryUncertain)}: ${bidi(formatCount(lang, counts.uncertain))}</span>
          <span class="chip decision-tag" data-decision="not-bee" data-class-key="notbee">${escapeHtml(s.summaryNotBee)}: ${bidi(formatCount(lang, counts.notBee))}</span>
        </span>`;
        const thumbs = run.items.filter((item) => item.thumbnail);
        const thumbStrip = thumbs.length
          ? `<span class="history-thumbs">${thumbs.slice(0, 8).map((item) => `<img src="${item.thumbnail}" alt="" class="history-thumb" title="${escapeHtml(item.file)}" />`).join("")}${thumbs.length > 8 ? `<span class="chip history-thumb-more">+${bidi(formatCount(lang, thumbs.length - 8))}</span>` : ""}</span>`
          : "";
        return `
        <li class="history-item">
          ${thumbStrip}
          <span>${bidi(run.createdAt)}</span>
          <span>${escapeHtml(s.historyImages(run.items.length))}</span>
          <span class="muted small">${s.modelWord} ${bidi(run.modelVersion === "unknown" ? s.unknownWord : run.modelVersion)}</span>
          <button type="button" class="btn-small" data-view-run="${escapeHtml(run.id)}">${s.view}</button>
          <button type="button" class="btn-small" data-delete-run="${escapeHtml(run.id)}">${s.deleteWord}</button>
          ${decisionLine}
          ${videoLines}
        </li>`;
      })
      .join("");
    historyList.querySelectorAll<HTMLButtonElement>("[data-view-run]").forEach((button) => {
      button.addEventListener("click", async () => {
        const run = runs.find((entry) => entry.id === button.getAttribute("data-view-run"));
        if (!run) return;
        viewingRun = run;
        document.getElementById("detector-tabs-tab-results")?.click();
        renderResults();
        await refreshCharts();
        syncControls();
        document.getElementById("results-heading")?.scrollIntoView({ behavior: "smooth" });
      });
    });
    historyList.querySelectorAll<HTMLButtonElement>("[data-delete-run]").forEach((button) => {
      button.addEventListener("click", async () => {
        const id = button.getAttribute("data-delete-run");
        if (!id || !window.confirm(s.deleteRunConfirm)) return;
        await deleteRun(id);
        if (viewingRun?.id === id) viewingRun = null;
        await refreshHistory();
        renderResults();
        await refreshCharts();
        syncControls();
      });
    });
  }

  const classify = (blob: Blob) => client.classify(blob);

  async function analyseSingle(id: string): Promise<void> {
    if (client.status !== "ready") {
      toast(s.modelNotReady);
      return;
    }
    viewingRun = null;
    const wasRunning = queue.running;
    const outcome = queue.analyseSingle(id, classify);
    if (wasRunning) toast(s.addedToRun(1));
    if (outcome instanceof Promise) await outcome;
    renderResults();
    await refreshCharts();
    syncControls();
  }

  /** Start a scope run, or append it to the current run. */
  async function runScope(scope: AnalyseScope): Promise<void> {
    if (client.status !== "ready") {
      toast(s.modelNotReady);
      return;
    }
    if (queue.scopeCount(scope) === 0) {
      toast(s.nothingToAnalyse);
      return;
    }
    viewingRun = null;
    const wasRunning = queue.running;
    const count = queue.scopeCount(scope);
    const outcome = queue.analyseScope(scope, classify);
    if (wasRunning) {
      toast(s.addedToRun(count));
      syncControls();
      return;
    }
    if (outcome instanceof Promise) {
      const result = await outcome;
      syncControls();
      await refreshCharts();
      toast(result === "stopped" ? s.analysisStopped : s.analysisFinished);
    }
  }

  async function addFiles(fileList: FileList | File[]): Promise<string[]> {
    const all = [...fileList];
    const videos = all.filter((file) => isVideoFile(file));
    const incoming = all.filter((file) => !isVideoFile(file));
    for (const video of videos) void openVideo(video);
    const batch = queue.nextBatch();
    const addedIds: string[] = [];
    for (const file of incoming) {
      const problem = validateImageFile(file, lang);
      if (problem) {
        toast(s.skippedFile(file.name, problem));
        continue;
      }
      try {
        const bitmap = await createImageBitmap(file);
        const sizeProblem = validateImageDimensions(bitmap.width, bitmap.height, lang);
        bitmap.close();
        if (sizeProblem) {
          toast(s.skippedFile(file.name, sizeProblem));
          continue;
        }
      } catch {
        toast(s.skippedFile(file.name, s.photoUnreadable));
        continue;
      }
      const sha1 = await sha1Hex(file);
      const item = queue.add({
        id: crypto.randomUUID(),
        fileName: file.name,
        fileSize: file.size,
        sha1,
        thumbnail: await makeThumbnail(file),
        blob: file,
        batch,
      });
      if (item.status === "new") addedIds.push(item.id);
    }
    if (addedIds.length > 0) {
      toast(s.addedImages(addedIds.length));
    }
    renderQueue();
    syncControls();
    // Uploading never starts analysis of the existing collection. Only the
    // explicit auto-analyse setting analyses the new batch itself.
    if (settings.autoAnalyse && client.status === "ready" && addedIds.length > 0) {
      viewingRun = null;
      const outcome = queue.enqueue(addedIds, classify);
      if (outcome instanceof Promise) {
        void outcome.then(async (result) => {
          syncControls();
          await refreshCharts();
          toast(result === "stopped" ? s.analysisStopped : s.analysisFinished);
        });
      }
    }
    return addedIds;
  }

  function setStatusBanner(status: DetectorStatus, reason?: string, modelVersion?: string, detail?: DetectorStatusDetail): void {
    if (!statusEl) return;
    if (status === "loading") {
      const progress = Math.max(0, Math.min(100, detail?.progress ?? 0));
      statusEl.className = "notice";
      statusEl.innerHTML = `<strong>${bidiText(s.loadingModels(progress))}</strong> ${escapeHtml(detail?.message ?? s.preparingDetector)}<progress class="model-progress" value="${progress}" max="100" aria-label="${escapeHtml(s.modelLoadingAria)}"></progress>`;
    } else if (status === "ready") {
      statusEl.className = "notice notice-ok";
      statusEl.innerHTML = `<strong>${s.modelReady}</strong> ${s.versionWord} ${bidi(modelVersion ?? client.modelVersion ?? s.unknownWord)}${detail?.backend || client.backend ? ` · ${s.backendWord} ${bidi(detail?.backend ?? client.backend)}` : ""}.`;
    } else {
      statusEl.className = "notice notice-warn";
      statusEl.innerHTML = `<strong>${s.modelUnavailable}</strong> ${s.modelUnavailableText}`;
      if (reason) console.warn("Detector models not loaded:", reason);
    }
    syncControls();
  }

  // Wire controls.
  const onClick = (id: string, handler: () => void) => {
    const element = $(id);
    if (element) element.addEventListener("click", handler);
  };
  // ---- Video snapshots (D2b) -------------------------------------------
  // One video at a time in the panel; further videos queue and open when
  // the panel closes (toast says so). Snapshots are lossless PNG blobs
  // added to the normal queue (grouped, duplicates allowed), so Stop /
  // Pause / Resume / Restart / filter / selection all work unchanged.
  // The video is only ever read in this browser; nothing is uploaded.
  //
  // Blob release decision: a snapshot's full PNG is released as soon as
  // its analysis completes (queue.onChange below), per "PNG blobs only
  // until analysed or removed". A failed snapshot keeps its blob so
  // Retry works; it is released on later success or removal. Released
  // snapshots cannot be re-analysed: the queue card shows
  // videoReleasedNote and analyse/re-analyse scopes skip them (queue.ts
  // hasBlob checks). The video File itself is kept in memory for the
  // session (sessionVideos, keyed by group id, never uploaded or
  // stored), so "Re-extract snapshots" on the group header can reopen
  // this panel for the same group and extract fresh, analysable copies.
  // Removing the group, or clearing the queue, forgets the file; the
  // button then explains that the video is no longer available.
  interface PanelSnapshot {
    id: string;
    actualSec: number;
    thumbnail: string | null;
    blob: Blob | null;
    selected: boolean;
    failed: boolean;
  }
  let videoFile: File | null = null;
  let videoObjectUrl: string | null = null;
  let videoDuration = 0;
  let videoWidth = 0;
  let videoHeight = 0;
  let videoGroupId = "";
  let panelSnapshots: PanelSnapshot[] = [];
  let videoExtracting = false;
  let videoProbing = false;
  let videoIntervalMode: number | "custom" = 2;
  // Suggested interval can exceed the 60 s custom-input cap when the
  // frame cap is tiny; it is honoured only via the one-click button.
  let videoIntervalOverride: number | null = null;
  let extractAbort: AbortController | null = null;
  let probeAbort: AbortController | null = null;
  let videoGeneration = 0;
  let dialogTrigger: HTMLElement | null = null;
  let dialogObjectUrl: string | null = null;
  const pendingVideos: Array<{ file: File; groupId?: string }> = [];
  const sessionVideos = new Map<string, File>();

  const videoPanel = $("video-panel");
  const videoError = $("video-error");
  const videoBody = $("video-body");
  const videoPreview = $<HTMLVideoElement>("video-preview");
  const videoScrubber = $<HTMLInputElement>("video-scrubber");

  const videoLimits = () => clampVideoSettings(settings);

  function videoIntervalSec(): number {
    if (videoIntervalOverride !== null) return videoIntervalOverride;
    if (videoIntervalMode === "custom") {
      const input = $<HTMLInputElement>("video-custom-interval");
      return normalizeIntervalSec(Number(input?.value ?? 3));
    }
    return videoIntervalMode;
  }

  function showVideoError(message: string | null): void {
    if (!videoError) return;
    videoError.hidden = !message;
    videoError.innerHTML = message ? bidiText(message) : "";
  }

  function setVideoStatus(message: string | null): void {
    const status = $("video-status");
    if (!status) return;
    status.hidden = !message;
    status.innerHTML = message ? bidiText(message) : "";
  }

  function updateVideoLimitsLine(): void {
    const limits = videoLimits();
    const line = $("video-limits");
    if (line) {
      line.innerHTML = bidiText(s.videoLimits(
        limits.maxVideoSizeMb,
        limits.maxVideoDurationSec,
        limits.maxVideoFrames,
      ));
    }
  }

  function updateVideoEstimate(): void {
    const estimate = $("video-estimate");
    const warning = $("video-cap-warning");
    const extractBtn = $<HTMLButtonElement>("video-extract");
    updateVideoLimitsLine();
    if (!videoDuration) {
      if (extractBtn) extractBtn.disabled = true;
      return;
    }
    const count = estimateSnapshots(videoDuration, videoIntervalSec());
    const cap = videoLimits().maxVideoFrames;
    if (estimate) estimate.innerHTML = bidiText(s.videoEstimate(count));
    const over = count > cap;
    if (warning) warning.hidden = !over;
    if (over) {
      const text = $("video-cap-text");
      if (text) text.innerHTML = bidiText(s.videoOverCap(count, cap));
      const suggested = suggestedInterval(videoDuration, cap);
      const useBtn = $<HTMLButtonElement>("video-use-suggested");
      if (useBtn) {
        useBtn.textContent = s.videoUseInterval(String(suggested));
        useBtn.onclick = () => {
          videoIntervalMode = "custom";
          videoIntervalOverride = suggested;
          const input = $<HTMLInputElement>("video-custom-interval");
          if (input) input.value = String(suggested);
          syncVideoIntervalButtons();
          updateVideoEstimate();
        };
      }
    }
    if (extractBtn) extractBtn.disabled = over || videoExtracting || videoProbing;
  }

  function syncVideoIntervalButtons(): void {
    document.querySelectorAll<HTMLButtonElement>("[data-video-interval]").forEach((button) => {
      const value = button.getAttribute("data-video-interval");
      const active =
        value === "custom" ? videoIntervalMode === "custom" : Number(value) === videoIntervalMode;
      button.setAttribute("aria-pressed", String(active));
    });
    const wrap = $("video-custom-wrap");
    if (wrap) wrap.hidden = videoIntervalMode !== "custom";
  }

  function syncVideoAnalyseButtons(): void {
    const usable = panelSnapshots.filter((snap) => !snap.failed && snap.blob);
    const selected = usable.filter((snap) => snap.selected);
    const selectedBtn = $<HTMLButtonElement>("video-analyse-selected");
    const allBtn = $<HTMLButtonElement>("video-analyse-all");
    if (selectedBtn) {
      selectedBtn.textContent = s.videoAnalyseSelected(selected.length);
      selectedBtn.disabled = selected.length === 0;
    }
    if (allBtn) {
      allBtn.textContent = s.videoAnalyseAll(usable.length);
      allBtn.disabled = usable.length === 0;
    }
    const removeSelected = $<HTMLButtonElement>("video-remove-selected");
    if (removeSelected) {
      removeSelected.disabled = !panelSnapshots.some((snap) => snap.selected);
    }
    // Select all/none join Remove selected in staying disabled until
    // there are snapshots to act on (the wrap is hidden until then too).
    const selectAll = $<HTMLButtonElement>("video-select-all");
    if (selectAll) {
      selectAll.disabled =
        usable.length === 0 || usable.every((snap) => snap.selected);
    }
    const selectNone = $<HTMLButtonElement>("video-select-none");
    if (selectNone) {
      selectNone.disabled = !panelSnapshots.some((snap) => snap.selected);
    }
  }

  function renderPanelSnapshots(): void {
    const wrap = $("video-snapshots-wrap");
    const grid = $("video-snapshot-grid");
    if (!wrap || !grid) return;
    wrap.hidden = panelSnapshots.length === 0;
    grid.innerHTML = panelSnapshots
      .map((snap) => {
        const time = formatTimestamp(snap.actualSec);
        return `<li class="video-snapshot${snap.failed ? " video-snapshot-failed" : ""}" data-snapshot="${escapeHtml(snap.id)}">
          ${
            snap.thumbnail && !snap.failed
              ? `<button type="button" class="video-snapshot-thumb" data-snapshot-preview="${escapeHtml(snap.id)}" aria-label="${escapeHtml(s.videoPreviewSnapshot(time))}"><img src="${snap.thumbnail}" alt="" /></button>`
              : `<span class="video-snapshot-thumb video-snapshot-empty" aria-hidden="true"></span>`
          }
          <span class="video-snapshot-time">${bidi(time)}</span>
          ${snap.failed ? `<span class="chip chip-failed">${escapeHtml(s.videoFrameFailed)}</span>` : ""}
          <label class="queue-select">
            <input type="checkbox" data-snapshot-select="${escapeHtml(snap.id)}" ${snap.selected ? "checked" : ""} ${snap.failed ? "disabled" : ""} aria-label="${escapeHtml(s.videoSelectSnapshot(time))}" />
          </label>
          <button type="button" class="btn-small video-snapshot-remove" data-snapshot-remove="${escapeHtml(snap.id)}" aria-label="${escapeHtml(s.videoRemoveSnapshot(time))}">\u00d7</button>
        </li>`;
      })
      .join("");
    grid.querySelectorAll<HTMLInputElement>("[data-snapshot-select]").forEach((checkbox) => {
      checkbox.addEventListener("change", () => {
        const snap = panelSnapshots.find(
          (entry) => entry.id === checkbox.getAttribute("data-snapshot-select"),
        );
        if (snap) snap.selected = checkbox.checked;
        syncVideoAnalyseButtons();
      });
    });
    grid.querySelectorAll<HTMLButtonElement>("[data-snapshot-remove]").forEach((button) => {
      button.addEventListener("click", () => {
        panelSnapshots = panelSnapshots.filter(
          (entry) => entry.id !== button.getAttribute("data-snapshot-remove"),
        );
        renderPanelSnapshots();
      });
    });
    grid.querySelectorAll<HTMLButtonElement>("[data-snapshot-preview]").forEach((button) => {
      button.addEventListener("click", () => {
        const snap = panelSnapshots.find(
          (entry) => entry.id === button.getAttribute("data-snapshot-preview"),
        );
        if (!snap || snap.failed) return;
        const dialog = $<HTMLDialogElement>("video-snapshot-dialog");
        const img = $<HTMLImageElement>("video-snapshot-dialog-img");
        const caption = $("video-snapshot-dialog-caption");
        if (dialogObjectUrl) URL.revokeObjectURL(dialogObjectUrl);
        dialogObjectUrl = snap.blob ? URL.createObjectURL(snap.blob) : null;
        if (img) img.src = dialogObjectUrl ?? snap.thumbnail ?? "";
        if (caption) {
          caption.innerHTML = bidiText(
            `${videoFile?.name ?? ""} ${s.videoAtTime(formatTimestamp(snap.actualSec))}`,
          );
        }
        dialogTrigger = button;
        if (dialog && typeof dialog.showModal === "function") dialog.showModal();
        else dialog?.setAttribute("open", "");
        $<HTMLButtonElement>("video-snapshot-dialog-close")?.focus();
      });
    });
    syncVideoAnalyseButtons();
  }

  function closeSnapshotDialog(): void {
    const dialog = $<HTMLDialogElement>("video-snapshot-dialog");
    if (dialog?.open) dialog.close();
    dialog?.removeAttribute("open");
  }

  function videoErrorMessage(code: string, width = 0, height = 0): string {
    const limits = videoLimits();
    switch (code) {
      case "too-large":
        return s.videoErrTooLarge(limits.maxVideoSizeMb);
      case "too-long":
        return s.videoErrTooLong(limits.maxVideoDurationSec);
      case "no-video-track":
        return s.videoErrNoTrack;
      case "resolution-too-high":
        return s.videoErrResolution(width, height);
      case "corrupted":
        return s.videoErrCorrupted;
      case "zero-duration":
      case "infinite-duration":
      case "bad-duration":
        return s.videoErrBadDuration;
      default:
        // unsupported-codec / unsupported-container / probe-timeout / no-dom
        return s.videoErrUnsupported;
    }
  }

  function refuseVideo(message: string): void {
    if (videoBody) videoBody.hidden = true;
    setVideoStatus(null);
    showVideoError(message);
    updateVideoLimitsLine();
  }

  async function openVideo(file: File, reuseGroupId?: string): Promise<void> {
    if (videoPanel && !videoPanel.hidden && videoFile) {
      // Sequential handling: one panel at a time, never stuck.
      pendingVideos.push({ file, groupId: reuseGroupId });
      toast(s.videoQueued(pendingVideos.length));
      return;
    }
    const generation = ++videoGeneration;
    videoFile = file;
    panelSnapshots = [];
    videoDuration = 0;
    videoWidth = 0;
    videoHeight = 0;
    videoGroupId = reuseGroupId ?? crypto.randomUUID();
    syncPlayToggle();
    videoIntervalMode = 2;
    videoIntervalOverride = null;
    if (videoPanel) videoPanel.hidden = false;
    showVideoError(null);
    if (videoBody) videoBody.hidden = false;
    renderPanelSnapshots();
    syncVideoIntervalButtons();
    updateVideoLimitsLine();
    const nameEl = $("video-name");
    if (nameEl) nameEl.textContent = file.name;
    const metaEl = $("video-meta");
    if (metaEl) metaEl.textContent = "";
    const estimate = $("video-estimate");
    if (estimate) estimate.textContent = "";
    videoPanel?.scrollIntoView({ behavior: "smooth", block: "start" });

    const limits = videoLimits();
    // Size first: no need to probe a file that will be refused anyway.
    if (file.size > limits.maxVideoSizeMb * 1024 * 1024) {
      refuseVideo(s.videoErrTooLarge(limits.maxVideoSizeMb));
      return;
    }
    setVideoStatus(s.videoProbing);
    videoProbing = true;
    updateVideoEstimate();
    probeAbort = new AbortController();
    let probe;
    try {
      probe = await probeVideo(file, { signal: probeAbort.signal });
    } catch {
      // Aborted by closing the panel; nothing to show.
      return;
    } finally {
      if (generation === videoGeneration) {
        videoProbing = false;
        setVideoStatus(null);
      }
    }
    if (generation !== videoGeneration) return;
    if (probe.errorCode) {
      refuseVideo(videoErrorMessage(probe.errorCode, probe.width, probe.height));
      return;
    }
    const problem = validateVideoMeta(
      {
        sizeBytes: file.size,
        durationSec: probe.durationSec,
        width: probe.width,
        height: probe.height,
      },
      limits,
    );
    if (problem) {
      refuseVideo(videoErrorMessage(problem, probe.width, probe.height));
      return;
    }
    videoDuration = probe.durationSec;
    videoWidth = probe.width;
    videoHeight = probe.height;
    if (metaEl) {
      metaEl.innerHTML = bidiText(
        s.videoMeta(formatTimestamp(probe.durationSec), probe.width, probe.height),
      );
    }
    if (videoObjectUrl) URL.revokeObjectURL(videoObjectUrl);
    videoObjectUrl = URL.createObjectURL(file);
    if (videoPreview) {
      videoPreview.src = videoObjectUrl;
      videoPreview.load();
    }
    if (videoScrubber) {
      videoScrubber.max = String(videoDuration);
      videoScrubber.value = "0";
      videoScrubber.disabled = false;
    }
    syncScrubberLabel();
    syncPlayToggle();
    updateVideoEstimate();
  }

  /** The custom scrubber is the only seek control (no native controls
      duplicating it); this button carries play/pause instead. */
  function syncPlayToggle(): void {
    const toggle = $<HTMLButtonElement>("video-play-toggle");
    if (!toggle) return;
    const playing = !!videoPreview && !videoPreview.paused && !videoPreview.ended;
    toggle.textContent = playing ? s.videoPause : s.videoPlay;
    toggle.disabled = !videoDuration;
    if (videoScrubber && !videoDuration) videoScrubber.disabled = true;
  }

  function syncScrubberLabel(): void {
    const label = $("video-current-time");
    if (label) {
      label.textContent = `${formatTimestamp(videoPreview?.currentTime ?? 0)} / ${formatTimestamp(videoDuration)}`;
    }
    if (videoScrubber && videoPreview && document.activeElement !== videoScrubber) {
      videoScrubber.value = String(videoPreview.currentTime);
    }
  }

  function closeVideoPanel(): void {
    videoGeneration += 1;
    probeAbort?.abort();
    extractAbort?.abort();
    videoProbing = false;
    videoFile = null;
    panelSnapshots = [];
    videoDuration = 0;
    if (videoObjectUrl) URL.revokeObjectURL(videoObjectUrl);
    videoObjectUrl = null;
    if (videoPreview) {
      videoPreview.pause();
      videoPreview.removeAttribute("src");
      videoPreview.load();
    }
    if (videoPanel) videoPanel.hidden = true;
    showVideoError(null);
    setVideoStatus(null);
    syncPlayToggle();
    const next = pendingVideos.shift();
    if (next) void openVideo(next.file, next.groupId);
  }

  async function runExtraction(): Promise<void> {
    if (!videoFile || videoExtracting || !videoDuration) return;
    // Settings may have been lowered while the panel was open.
    const problem = validateVideoMeta(
      {
        sizeBytes: videoFile.size,
        durationSec: videoDuration,
        width: videoWidth,
        height: videoHeight,
      },
      videoLimits(),
    );
    if (problem) {
      showVideoError(videoErrorMessage(problem, videoWidth, videoHeight));
      return;
    }
    const timestamps = snapshotTimestamps(videoDuration, videoIntervalSec());
    if (timestamps.length > videoLimits().maxVideoFrames) {
      updateVideoEstimate();
      return;
    }
    const generation = videoGeneration;
    const file = videoFile;
    videoExtracting = true;
    panelSnapshots = [];
    renderPanelSnapshots();
    showVideoError(null);
    const extractBtn = $<HTMLButtonElement>("video-extract");
    const cancelBtn = $<HTMLButtonElement>("video-cancel");
    const progressWrap = $("video-progress-wrap");
    const progress = $<HTMLProgressElement>("video-progress");
    const progressText = $("video-progress-text");
    if (extractBtn) extractBtn.disabled = true;
    if (cancelBtn) cancelBtn.hidden = false;
    if (progressWrap) progressWrap.hidden = false;
    if (progress) {
      progress.max = timestamps.length;
      progress.value = 0;
    }
    if (progressText) progressText.textContent = s.videoExtracting(0, timestamps.length);
    videoPreview?.pause();
    extractAbort = new AbortController();
    const toPanel = (snap: ExtractedSnapshot): PanelSnapshot => ({
      id: crypto.randomUUID(),
      actualSec: snap.actualTimestampSec,
      thumbnail: snap.thumbnail,
      blob: snap.pngBlob,
      selected: !snap.failed,
      failed: snap.failed,
    });
    let result;
    try {
      result = await extractSnapshots(file, timestamps, {
        signal: extractAbort.signal,
        onProgress: ({ completed, total, snapshot }) => {
          if (generation !== videoGeneration) return;
          if (snapshot) {
            panelSnapshots.push(toPanel(snapshot));
            renderPanelSnapshots();
          }
          if (progress) progress.value = completed;
          if (progressText) {
            progressText.textContent = s.videoExtracting(completed, total);
          }
        },
      });
    } catch (error) {
      console.warn("Video extraction failed:", error);
      if (generation === videoGeneration) showVideoError(s.videoErrUnsupported);
      result = null;
    } finally {
      if (generation === videoGeneration) {
        videoExtracting = false;
        if (cancelBtn) cancelBtn.hidden = true;
        if (progressWrap) progressWrap.hidden = true;
        updateVideoEstimate();
        renderPanelSnapshots();
      } else {
        videoExtracting = false;
      }
    }
    if (!result || generation !== videoGeneration) return;
    if (result.cancelled) {
      toast(s.videoExtractionCancelled);
    } else if (result.memoryCapReached) {
      showVideoError(s.videoErrMemory);
    } else if (result.errorCode) {
      showVideoError(videoErrorMessage(result.errorCode));
    } else if (result.failedCount > 0) {
      showVideoError(s.videoErrSeekSome(result.failedCount));
    }
  }

  /** Move snapshots into the normal queue and analyse them there. */
  function analysePanelSnapshots(selectedOnly: boolean): void {
    if (!videoFile) return;
    // Keep the video for the session so released snapshots can be
    // re-extracted from the group header (see sessionVideos above).
    sessionVideos.set(videoGroupId, videoFile);
    const chosen = panelSnapshots.filter(
      (snap) => !snap.failed && snap.blob && (!selectedOnly || snap.selected),
    );
    if (chosen.length === 0) return;
    const batch = queue.nextBatch();
    const ids: string[] = [];
    for (const snap of chosen) {
      const item = queue.add({
        id: crypto.randomUUID(),
        fileName: snapshotFileName(videoFile.name, snap.actualSec),
        fileSize: snap.blob?.size ?? 0,
        // Still scenes produce identical frames; snapshots are never
        // dropped as duplicates, so the hash is unique per snapshot.
        sha1: `video-${videoGroupId}-${snap.id}`,
        thumbnail: snap.thumbnail,
        blob: snap.blob as Blob,
        batch,
        allowDuplicate: true,
        videoGroupId,
        videoGroupName: videoFile.name,
        videoTimestampSec: snap.actualSec,
      });
      ids.push(item.id);
    }
    const chosenIds = new Set(chosen.map((snap) => snap.id));
    panelSnapshots = panelSnapshots.filter((snap) => !chosenIds.has(snap.id));
    renderPanelSnapshots();
    renderQueue();
    toast(s.videoSnapshotsAdded(ids.length));
    if (client.status !== "ready") {
      toast(s.modelNotReady);
      syncControls();
      return;
    }
    viewingRun = null;
    const wasRunning = queue.running;
    const outcome = queue.enqueue(ids, classify);
    if (wasRunning) toast(s.addedToRun(ids.length));
    else if (outcome instanceof Promise) {
      void outcome.then(async (result) => {
        syncControls();
        await refreshCharts();
        toast(result === "stopped" ? s.analysisStopped : s.analysisFinished);
      });
    }
    syncControls();
  }

  document.querySelectorAll<HTMLButtonElement>("[data-video-interval]").forEach((button) => {
    button.addEventListener("click", () => {
      const value = button.getAttribute("data-video-interval");
      videoIntervalMode = value === "custom" ? "custom" : Number(value);
      videoIntervalOverride = null;
      syncVideoIntervalButtons();
      updateVideoEstimate();
    });
  });
  $<HTMLInputElement>("video-custom-interval")?.addEventListener("input", () => {
    videoIntervalOverride = null;
    updateVideoEstimate();
  });
  onClick("video-extract", () => void runExtraction());
  onClick("video-cancel", () => extractAbort?.abort());
  onClick("video-close", closeVideoPanel);
  onClick("video-select-all", () => {
    panelSnapshots.forEach((snap) => (snap.selected = !snap.failed));
    renderPanelSnapshots();
  });
  onClick("video-select-none", () => {
    panelSnapshots.forEach((snap) => (snap.selected = false));
    renderPanelSnapshots();
  });
  onClick("video-remove-selected", () => {
    panelSnapshots = panelSnapshots.filter((snap) => !snap.selected);
    renderPanelSnapshots();
  });
  onClick("video-analyse-selected", () => analysePanelSnapshots(true));
  onClick("video-analyse-all", () => analysePanelSnapshots(false));
  onClick("video-snapshot-dialog-close", closeSnapshotDialog);
  const snapshotDialog = $<HTMLDialogElement>("video-snapshot-dialog");
  snapshotDialog?.addEventListener("click", (event) => {
    // Click on the backdrop (the dialog element itself) closes.
    if (event.target === snapshotDialog) closeSnapshotDialog();
  });
  snapshotDialog?.addEventListener("close", () => {
    if (dialogObjectUrl) URL.revokeObjectURL(dialogObjectUrl);
    dialogObjectUrl = null;
    dialogTrigger?.focus();
    dialogTrigger = null;
  });
  onClick("video-play-toggle", () => {
    if (!videoPreview || !videoDuration) return;
    if (videoPreview.paused || videoPreview.ended) void videoPreview.play();
    else videoPreview.pause();
  });
  videoPreview?.addEventListener("play", syncPlayToggle);
  videoPreview?.addEventListener("pause", syncPlayToggle);
  videoPreview?.addEventListener("ended", syncPlayToggle);
  videoPreview?.addEventListener("timeupdate", syncScrubberLabel);
  videoPreview?.addEventListener("loadedmetadata", syncScrubberLabel);
  videoScrubber?.addEventListener("input", () => {
    if (!videoPreview || !videoDuration) return;
    try {
      videoPreview.currentTime = Number(videoScrubber.value);
    } catch {
      /* seeking refused (metadata not ready); label still syncs below */
    }
    const label = $("video-current-time");
    if (label) {
      label.textContent = `${formatTimestamp(Number(videoScrubber.value))} / ${formatTimestamp(videoDuration)}`;
    }
  });

  // Warn before closing the tab mid-extraction or mid-analysis; results
  // and snapshots only exist in this page.
  window.addEventListener("beforeunload", (event) => {
    if (videoExtracting || queue.running) {
      event.preventDefault();
      event.returnValue = "";
    }
  });

  onClick("btn-analyse", () => void runScope("new"));
  onClick("btn-add-current", () => void runScope("new"));
  // Split-button dropdown.
  const analyseMenu = $("analyse-menu");
  const analyseMenuBtn = $("btn-analyse-menu");
  const closeAnalyseMenu = () => {
    analyseMenuBtn?.setAttribute("aria-expanded", "false");
    if (analyseMenu && !analyseMenu.hidden) {
      void holdOpenExit(analyseMenu, "menu").then((done) => { if (done) analyseMenu.hidden = true; });
    }
  };
  analyseMenuBtn?.addEventListener("click", () => {
    if (!analyseMenu) return;
    const opening = analyseMenuBtn.getAttribute("aria-expanded") !== "true";
    if (opening) {
      cancelExit(analyseMenu);
      analyseMenu.hidden = false;
      analyseMenuBtn.setAttribute("aria-expanded", "true");
    } else closeAnalyseMenu();
  });
  document.addEventListener("click", (event) => {
    if (analyseMenu && !analyseMenu.hidden && !(event.target as HTMLElement).closest(".split-btn")) {
      closeAnalyseMenu();
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeAnalyseMenu();
  });
  document.querySelectorAll<HTMLButtonElement>("#analyse-menu [data-scope]").forEach((button) => {
    button.addEventListener("click", () => {
      closeAnalyseMenu();
      const scope = button.getAttribute("data-scope") as AnalyseScope;
      void runScope(scope);
    });
  });
  // Status filter bar.
  document.querySelectorAll<HTMLButtonElement>("#queue-filters [data-filter]").forEach((button) => {
    button.addEventListener("click", () => {
      statusFilter = button.getAttribute("data-filter") ?? "all";
      document.querySelectorAll("#queue-filters [data-filter]").forEach((chip) => {
        chip.setAttribute("aria-pressed", String(chip === button));
      });
      renderQueue();
    });
  });
  // Selection controls.
  onClick("btn-select-all", () => queue.selectAll());
  onClick("btn-select-none", () => queue.selectNone());
  onClick("btn-select-invert", () => queue.invertSelection());
  onClick("btn-select-new", () => queue.selectNew());
  onClick("btn-pause", () => {
    queue.pause();
    syncControls();
  });
  onClick("btn-resume", () => {
    queue.resume();
    syncControls();
  });
  onClick("btn-stop", () => {
    queue.requestStop();
    syncControls();
  });
  onClick("btn-restart", async () => {
    if (client.status !== "ready") {
      toast(s.modelNotReady);
      return;
    }
    viewingRun = null;
    const outcome = queue.restart(classify);
    if (outcome instanceof Promise) {
      const result = await outcome;
      syncControls();
      await refreshCharts();
      toast(result === "stopped" ? s.analysisStopped : s.analysisFinished);
    }
  });
  onClick("btn-clear-queue", () => {
    if (queue.items.length === 0) return;
    if (!window.confirm(s.clearAllConfirm)) return;
    const count = queue.items.length;
    const snapshot = queue.clearAll();
    // Session videos are forgotten with the queue. Undo restores the
    // items, but not the files, so re-extract then explains itself.
    sessionVideos.clear();
    viewingRun = null;
    renderQueue();
    renderResults();
    void refreshCharts();
    syncControls();
    toast(s.clearedAll(count), {
      label: s.undo,
      onClick: () => {
        queue.restore(snapshot);
        renderQueue();
        renderResults();
        void refreshCharts();
        syncControls();
      },
    });
  });
  onClick("detector-retry", () => {
    void client.load();
  });
  onClick("btn-back-results", () => {
    viewingRun = null;
    renderResults();
    void refreshCharts();
    syncControls();
  });
  onClick("btn-save-run", async () => {
    const items = displayedItems();
    if (items.length === 0) return;
    const run: HistoryRun = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      modelVersion: client.modelVersion || "unknown",
      items,
    };
    try {
      await saveRun(run, { saveThumbnails: settings.saveThumbnails });
      toast(s.runSaved);
      await refreshHistory();
    } catch (error) {
      toast(s.couldNotSaveRun(localizeErrorMessage(error instanceof Error ? error.message : String(error), lang)));
    }
  });
  onClick("btn-clear-history", async () => {
    if (!window.confirm(s.deleteAllRunsConfirm)) return;
    await clearRuns();
    viewingRun = null;
    await refreshHistory();
    renderResults();
    void refreshCharts();
    syncControls();
  });
  onClick("btn-export-csv", () => exportCsv(displayedItems(), client.modelVersion || "unknown", lang, settings.classThreshold));
  onClick("btn-export-json", () => exportJson(displayedItems(), client.modelVersion || "unknown", lang, settings.classThreshold));
  onClick("btn-export-xlsx", () => {
    void exportXlsx(displayedItems(), client.modelVersion || "unknown", lang, settings.classThreshold).catch((error: unknown) =>
      toast(s.spreadsheetExportFailed(localizeErrorMessage(error instanceof Error ? error.message : String(error), lang))),
    );
  });
  onClick("btn-export-pdf", () => {
    void exportPdf(displayedItems(), client.modelVersion || "unknown", lang, settings.classThreshold).catch((error: unknown) =>
      toast(s.pdfExportFailed(localizeErrorMessage(error instanceof Error ? error.message : String(error), lang))),
    );
  });

  // Upload: file picker + drag and drop.
  if (fileInput) {
    fileInput.addEventListener("change", () => {
      if (fileInput.files) void addFiles(fileInput.files);
      fileInput.value = "";
    });
  }
  if (dropzone) {
    dropzone.addEventListener("click", () => fileInput?.click());
    dropzone.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        fileInput?.click();
      }
    });
    const setDragOver = (active: boolean) => {
      dropzone.classList.toggle("dropzone-active", active);
      const strong = $("dropzone-strong");
      const release = $("dropzone-release");
      if (strong) strong.hidden = active;
      if (release) release.hidden = !active;
    };
    for (const eventName of ["dragenter", "dragover"]) {
      dropzone.addEventListener(eventName, (event) => {
        event.preventDefault();
        setDragOver(true);
      });
    }
    dropzone.addEventListener("dragleave", (event) => {
      event.preventDefault();
      // dragleave also fires when moving onto a child element.
      if (event.relatedTarget && dropzone.contains(event.relatedTarget as Node)) return;
      setDragOver(false);
    });
    dropzone.addEventListener("drop", (event) => {
      event.preventDefault();
      setDragOver(false);
    });
    dropzone.addEventListener("drop", (event) => {
      if (event.dataTransfer?.files) void addFiles(event.dataTransfer.files);
    });
  }
  document.addEventListener("paste", (event) => {
    const files = event.clipboardData?.files;
    if (files && files.length > 0) void addFiles(files);
  });

  // Settings.
  const healthyInput = $<HTMLInputElement>("setting-healthy");
  const lowConfInput = $<HTMLInputElement>("setting-low-conf");
  const autoInput = $<HTMLInputElement>("setting-auto");
  if (healthyInput) {
    healthyInput.value = settings.healthyKeyword;
    healthyInput.addEventListener("change", () => {
      settings.healthyKeyword = healthyInput.value.trim() || DEFAULT_SETTINGS.healthyKeyword;
      saveSettings(settings);
      renderResults();
      void refreshCharts();
    });
  }
  if (lowConfInput) {
    lowConfInput.value = String(settings.lowConfidenceThreshold);
    lowConfInput.addEventListener("change", () => {
      const value = Number(lowConfInput.value);
      settings.lowConfidenceThreshold =
        Number.isFinite(value) && value >= 0 && value <= 1 ? value : DEFAULT_SETTINGS.lowConfidenceThreshold;
      lowConfInput.value = String(settings.lowConfidenceThreshold);
      saveSettings(settings);
      renderResults();
    });
  }
  if (autoInput) {
    autoInput.checked = settings.autoAnalyse;
    autoInput.addEventListener("change", () => {
      settings.autoAnalyse = autoInput.checked;
      saveSettings(settings);
    });
  }
  const saveThumbnailsInput = $<HTMLInputElement>("setting-save-thumbnails");
  if (saveThumbnailsInput) {
    saveThumbnailsInput.checked = settings.saveThumbnails;
    saveThumbnailsInput.addEventListener("change", () => {
      settings.saveThumbnails = saveThumbnailsInput.checked;
      saveSettings(settings);
    });
  }

  // Video limits (Settings), clamped to the hard caps on save and
  // persisted with the existing settings storage.
  const videoSettingInputs: Array<
    [string, "maxVideoSizeMb" | "maxVideoDurationSec" | "maxVideoFrames"]
  > = [
    ["setting-video-size", "maxVideoSizeMb"],
    ["setting-video-duration", "maxVideoDurationSec"],
    ["setting-video-frames", "maxVideoFrames"],
  ];
  for (const [id, key] of videoSettingInputs) {
    const input = $<HTMLInputElement>(id);
    if (!input) continue;
    input.value = String(settings[key]);
    input.addEventListener("change", () => {
      settings[key] = Number(input.value);
      const limits = clampVideoSettings(settings);
      settings.maxVideoSizeMb = limits.maxVideoSizeMb;
      settings.maxVideoDurationSec = limits.maxVideoDurationSec;
      settings.maxVideoFrames = limits.maxVideoFrames;
      input.value = String(settings[key]);
      saveSettings(settings);
      updateVideoEstimate();
    });
  }

  // Threshold (Settings + results toolbar stay in sync; display only, so
  // changing it re-renders from stored probabilities without re-running).
  const thresholdSelect = $<HTMLSelectElement>("threshold-select");
  const settingThreshold = $<HTMLSelectElement>("setting-threshold");
  const syncThresholdInputs = () => {
    const value = String(settings.classThreshold);
    if (thresholdSelect) thresholdSelect.value = value;
    if (settingThreshold) settingThreshold.value = value;
  };
  const onThresholdChange = (select: HTMLSelectElement | null) => {
    if (!select) return;
    select.addEventListener("change", () => {
      settings.classThreshold = normalizeThreshold(Number(select.value));
      saveSettings(settings);
      syncThresholdInputs();
      renderResults();
      void refreshCharts();
    });
  };
  onThresholdChange(thresholdSelect);
  onThresholdChange(settingThreshold);
  syncThresholdInputs();

  // Both chart counts are always shown as bars; no toggle.

  // Sample gallery: licensed stock images already on this site.
  document.querySelectorAll<HTMLButtonElement>("[data-sample-url]").forEach((button) => {
    button.addEventListener("click", async () => {
      const url = button.getAttribute("data-sample-url");
      const name = button.getAttribute("data-sample-name") ?? "sample.jpg";
      if (!url) return;
      button.disabled = true;
      try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(s.sampleFetchFailed(response.status));
        const blob = await response.blob();
        const file = new File([blob], name, { type: blob.type || "image/jpeg" });
        const addedIds = await addFiles([file]);
        if (client.status === "ready" && addedIds.length > 0) {
          viewingRun = null;
          const outcome = queue.enqueue(addedIds, classify);
          if (outcome instanceof Promise) {
            void outcome.then(async (result) => {
              syncControls();
              await refreshCharts();
              toast(result === "stopped" ? s.analysisStopped : s.analysisFinished);
            });
          }
        } else if (addedIds.length > 0) toast(s.sampleAddedWait);
      } catch (error) {
        toast(s.couldNotLoadSample(localizeErrorMessage(error instanceof Error ? error.message : String(error), lang)));
      } finally {
        button.disabled = false;
      }
    });
  });

  // Results sort + cards/compact toggle (toggle persisted).
  $<HTMLSelectElement>("results-sort")?.addEventListener("change", (event) => {
    const value = (event.target as HTMLSelectElement).value;
    resultsSort = value === "highest" || value === "class" ? value : "newest";
    renderResults();
  });
  document.querySelectorAll<HTMLButtonElement>("[data-results-view]").forEach((button) => {
    button.addEventListener("click", () => {
      resultsView = button.getAttribute("data-results-view") === "compact" ? "compact" : "cards";
      try { localStorage.setItem("apissight-result-view", resultsView); } catch { /* session only */ }
      renderResults();
    });
  });

  // Charts tab: export all charts as ZIP / PDF report.
  onClick("btn-charts-export-zip", () => void exportAllCharts("zip"));
  onClick("btn-charts-export-pdf", () => void exportAllCharts("pdf"));
  const chartBackgroundSelect = $<HTMLSelectElement>(
    "setting-chart-export-background",
  );
  if (chartBackgroundSelect) {
    chartBackgroundSelect.value = settings.chartExportBackground ?? "light";
    chartBackgroundSelect.addEventListener("change", () => {
      const value = chartBackgroundSelect.value;
      settings.chartExportBackground =
        value === "current" || value === "transparent" ? value : "light";
      chartBackgroundSelect.value = settings.chartExportBackground;
      saveSettings(settings);
      setChartExportContext({
        background: settings.chartExportBackground,
        modelVersion: client.modelVersion || "unknown",
        onToast: toast,
      });
    });
  }

  // Charts render correctly when their tab becomes visible.
  document.getElementById("detector-tabs-tab-charts")?.addEventListener("click", () => {
    void refreshCharts();
  });

  // Export dropdown closes after choosing a format.
  document.querySelectorAll("#export-menu-menu button").forEach((button) => {
    button.addEventListener("click", () => {
      const menu = document.getElementById("export-menu-menu");
      const btn = document.getElementById("export-menu-btn");
      if (btn) btn.setAttribute("aria-expanded", "false");
      if (menu && !menu.hidden) {
        void holdOpenExit(menu, "menu").then((done) => { if (done) menu.hidden = true; });
      }
    });
  });

  // Offline notice.
  const updateOnline = () => {
    if (offlineNote) offlineNote.hidden = navigator.onLine;
  };
  window.addEventListener("online", updateOnline);
  window.addEventListener("offline", updateOnline);
  updateOnline();

  client.onStatus((status, reason, modelVersion, detail) => {
    setStatusBanner(status, reason, modelVersion, detail);
    if (modelVersion) {
      setChartExportContext({ modelVersion, onToast: toast });
    }
  });
  queue.onChange = () => {
    // Release full snapshot PNGs once analysed (see decision note in the
    // video section); failed snapshots keep theirs for Retry.
    for (const item of queue.items) {
      if (item.videoGroupId && item.status === "completed") queue.releaseBlob(item.id);
    }
    renderQueue();
    renderResults();
    syncControls();
  };
  renderQueue();
  renderResults();
  void refreshCharts();
  void refreshHistory();
  setStatusBanner("loading");
  void client.load();
}
