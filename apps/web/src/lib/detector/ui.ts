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
import { clearRuns, deleteRun, listRuns, saveRun } from "./history";
import { clearCharts, renderCharts } from "./charts";
import { exportCsv, exportJson, exportPdf, exportXlsx } from "./exports";
import {
  getDetectorStrings,
  localizeErrorMessage,
  localizeStageLabel,
  normalizeDetectorLang,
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
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DetectorSettings>;
      return { ...DEFAULT_SETTINGS, ...parsed };
    }
  } catch {
    /* Fall through to defaults. */
  }
  return { ...DEFAULT_SETTINGS };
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
  if (!item.result || !item.analysedAt) return null;
  return {
    file: item.fileName,
    analysedAt: item.analysedAt,
    thumbnail: item.thumbnail,
    stage1: item.result.stage1.label,
    stage1Confidence: item.result.stage1.confidence,
    valid: item.result.valid,
    stage2: item.result.stage2?.label ?? null,
    stage2Confidence: item.result.stage2?.confidence ?? null,
    stage1Probabilities: item.result.stage1.probabilities,
    stage2Probabilities: item.result.stage2?.probabilities ?? null,
    reanalysedAt: item.reanalysedAt,
  };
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
  settings.classThreshold = normalizeThreshold(settings.classThreshold);
  if (settings.chartCountMode !== "above-threshold") settings.chartCountMode = "top";
  const queue = new QueueController(lang);
  let statusFilter: string = "all";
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

  function toast(message: string, action?: { label: string; onClick: () => void }): void {
    if (!toasts) return;
    const element = document.createElement("div");
    element.className = "toast";
    element.setAttribute("role", "status");
    const text = document.createElement("span");
    text.textContent = message;
    element.appendChild(text);
    if (action) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "toast-action";
      button.textContent = action.label;
      button.addEventListener("click", () => {
        action.onClick();
        element.remove();
      });
      element.appendChild(button);
    }
    toasts.appendChild(element);
    window.setTimeout(() => element.remove(), action ? 6000 : 5000);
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
    setDisabled("btn-analyse-menu", !ready);
    document.querySelectorAll<HTMLButtonElement>("#analyse-menu [data-scope]").forEach((button) => {
      const scope = button.getAttribute("data-scope") as AnalyseScope;
      const count = queue.scopeCount(scope);
      button.textContent = scopeLabel(scope, count);
      button.disabled = !ready || count === 0;
    });
    const addCurrent = $("btn-add-current") as HTMLButtonElement | null;
    if (addCurrent) {
      addCurrent.hidden = !queue.running;
      addCurrent.disabled = !ready || newCount === 0;
    }
    setDisabled("btn-pause", !queue.running || queue.paused);
    setDisabled("btn-resume", !queue.running || !queue.paused);
    setDisabled("btn-stop", !queue.running);
    setDisabled(
      "btn-restart",
      !ready || queue.items.every((item) => item.status !== "completed" && item.status !== "failed"),
    );
    setDisabled("btn-clear-queue", queue.items.length === 0);
    const selected = queue.items.filter((item) => item.selected).length;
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
    queueList.innerHTML = visible
      .map((item) => {
        const justAdded = item.batch === queue.latestBatch && item.status === "new";
        const canAnalyse =
          (item.status === "new" || item.status === "failed" || item.status === "completed") &&
          queue.hasBlob(item.id);
        const card = `
        <li class="queue-item queue-card${justAdded ? " queue-just-added" : ""}" data-id="${escapeHtml(item.id)}">
          ${item.thumbnail ? `<img src="${item.thumbnail}" alt="" class="queue-thumb" />` : `<span class="queue-thumb queue-thumb-empty" aria-hidden="true"></span>`}
          <label class="queue-select">
            <input type="checkbox" data-select="${escapeHtml(item.id)}" ${item.selected ? "checked" : ""} aria-label="${escapeHtml(s.selectImageAria(item.fileName))}" />
            <span class="queue-name" title="${escapeHtml(item.fileName)}">${escapeHtml(item.fileName)}</span>
          </label>
          <span class="muted small">${formatBytes(item.fileSize)}</span>
          <span class="chip chip-${item.status}">${escapeHtml(queueStatusLabel(item.status))}</span>
          ${justAdded ? `<span class="chip chip-just-added">${escapeHtml(s.justAdded)}</span>` : ""}
          ${item.error ? `<span class="queue-error small">${escapeHtml(localizeErrorMessage(item.error, lang))}</span>` : ""}
          <span class="queue-actions">
            ${item.status === "failed" ? `<button type="button" class="btn-small" data-retry="${escapeHtml(item.id)}">${s.retry}</button>` : ""}
            <details class="item-menu">
              <summary aria-label="${escapeHtml(s.itemMenu)}: ${escapeHtml(item.fileName)}">${escapeHtml(s.itemMenu)}</summary>
              <span class="item-menu-list">
                ${canAnalyse ? `<button type="button" class="btn-small" data-analyse-single="${escapeHtml(item.id)}">${item.status === "completed" ? s.reanalyse : s.analyseThisImage}</button>` : ""}
                <button type="button" class="btn-small" data-remove="${escapeHtml(item.id)}">${s.remove}</button>
              </span>
            </details>
          </span>
        </li>`;
        return card;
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
  }

  function scoreRow(label: string, probability: number, badge: string): string {
    return `<li class="score-row" data-score-row>
      <span class="score-row-main">
        <span class="score-label">${escapeHtml(label)}</span>
        <span class="score-meta"><span class="score-value">${percent(probability)}</span>${badge ? `<span class="chip chip-strength">${escapeHtml(badge)}</span>` : ""}</span>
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
          <td class="details-class">${escapeHtml(localizeStageLabel(stage, entry.label, lang))}</td>
          <td class="details-model-label"><small dir="ltr">${escapeHtml(entry.rawLabel)}</small></td>
          <td class="details-score"><span class="score-value">${percent(entry.probability)}</span><span class="conf-bar conf-bar-row" aria-hidden="true"><span style="width:${Math.round(entry.probability * 100)}%"></span></span></td>
        </tr>`,
      )
      .join("");
    return `<div class="table-wrap" tabindex="0"><table class="details-table">
      <thead><tr><th scope="col">${escapeHtml(s.classWord)}</th><th scope="col">${escapeHtml(s.modelLabelWord)}</th><th scope="col">${escapeHtml(s.scoreWord)}</th></tr></thead>
      <tbody>${rows}</tbody></table></div>`;
  }


  function renderResults(): void {
    if (!resultsGrid) return;
    const items = displayedItems();
    if (resultsEmpty) resultsEmpty.hidden = items.length > 0;
    const backButton = $("btn-back-results");
    if (backButton) backButton.hidden = viewingRun === null;
    if (resultsNote) {
      resultsNote.hidden = viewingRun === null;
      if (viewingRun) {
        resultsNote.textContent = s.viewingRun(viewingRun.createdAt, viewingRun.modelVersion === "unknown" ? s.unknownWord : viewingRun.modelVersion);
      }
    }
    resultsGrid.innerHTML = items
      .map((item, index) => {
        const healthy =
          item.stage2 !== null && isHealthyLabel(item.stage2, settings.healthyKeyword);
        const lowConf =
          item.stage1Confidence < settings.lowConfidenceThreshold ||
          (item.stage2Confidence !== null && item.stage2Confidence < settings.lowConfidenceThreshold);
        const status = !item.valid ? s.chipInvalid : healthy ? s.chipHealthy : s.chipDiseased;
        const statusClass = !item.valid ? "chip-invalid" : healthy ? "chip-healthy" : "chip-diseased";
        const topLabel = item.valid && item.stage2
          ? localizeStageLabel(2, item.stage2, lang)
          : localizeStageLabel(1, item.stage1, lang);
        const verdict = !item.valid
          ? `${topLabel}. ${s.verdictInvalid}`
          : healthy
            ? `${topLabel}. ${s.verdictHealthy}`
            : s.verdictDiseased(item.stage2 ? topLabel : s.diseaseFallback);
        const mainConfidence = item.valid && item.stage2Confidence !== null ? item.stage2Confidence : item.stage1Confidence;
        const threshold = settings.classThreshold;
        const above = item.valid ? classesAboveThreshold(item.stage2Probabilities, threshold) : [];
        const closest = item.valid ? closestClass(item.stage2Probabilities) : null;
        const strengthLabel = (probability: number): string => {
          const strength = strengthFor(probability, threshold);
          return strength === "strong"
            ? s.strengthStrong
            : strength === "possible"
              ? s.strengthPossible
              : s.strengthWeak;
        };
        const others = item.valid
          ? otherClasses(item.stage2Probabilities, item.stage2, threshold)
          : [];
        const otherPossibilities = !item.valid
          ? ""
          : others.length > 0
            ? `<div class="other-possibilities">
                <h4>${escapeHtml(s.otherPossibilities)}</h4>
                <ul class="prob-list">${others
                  .map((entry) =>
                    scoreRow(
                      localizeStageLabel(2, entry.label, lang),
                      entry.probability,
                      strengthLabel(entry.probability),
                    ),
                  )
                  .join("")}</ul>
              </div>`
            : above.length > 0
              ? `<p class="small muted">${escapeHtml(s.noOtherClassAbove(String(Math.round(threshold * 100))))}</p>`
              : closest
                ? `<p class="small muted">${escapeHtml(
                    s.noClassAbove(
                      String(Math.round(threshold * 100)),
                      localizeStageLabel(2, closest.label, lang),
                      (closest.probability * 100).toFixed(1),
                    ),
                  )}</p>`
                : "";
        return `
        <article class="card result-card" data-result-for="${index}">
          ${item.thumbnail ? `<img src="${item.thumbnail}" alt="" class="result-thumb" />` : ""}
          <p class="result-status"><span class="chip chip-status ${statusClass}">${status}</span></p>
          <h3 class="result-file" title="${escapeHtml(item.file)}">${escapeHtml(item.file)}</h3>
          <p class="result-verdict">${escapeHtml(verdict)}</p>
          <p class="result-confidence">
            <span class="score-meta"><strong class="score-value">${percent(mainConfidence)}</strong> <span class="muted small">${s.confidenceWord}</span>${item.valid ? `<span class="chip chip-strength">${escapeHtml(strengthLabel(mainConfidence))}</span>` : ""}</span>
            <span class="conf-bar conf-bar-main" role="img" aria-label="${escapeHtml(s.confidenceAria(percent(mainConfidence)))}"><span style="width:${Math.round(mainConfidence * 100)}%"></span></span>
          </p>
          ${lowConf ? `<p class="notice notice-warn small">${s.lowConfidenceWarning}</p>` : ""}
          ${otherPossibilities}
          <div class="prediction-note">
            <p class="small muted">${escapeHtml(s.predictionNotDiagnosis)}</p>
            <span class="tooltip-wrap">
              <button type="button" class="tooltip-btn" aria-label="${escapeHtml(s.scoreTooltipLabel)}" aria-expanded="false" aria-describedby="score-tip-${index}"><span aria-hidden="true">i</span></button>
              <span class="tooltip-pop" role="tooltip" id="score-tip-${index}" hidden>${escapeHtml(s.scoreTooltip)}</span>
            </span>
          </div>
          ${item.reanalysedAt ? `<p class="small muted">${escapeHtml(s.reanalysedAt(item.reanalysedAt))}</p>` : ""}
          <details class="result-details">
            <summary>${s.details}</summary>
            <p class="small muted">${escapeHtml(s.analysedAt(item.analysedAt))}</p>
            <h4>${s.allProbabilities}</h4>
            <h5>${s.stage1Word}</h5>
            ${probabilityTable(item.stage1Probabilities, 1)}
            ${item.valid && item.stage2Probabilities ? `<h5>${s.stage2Word}</h5>${probabilityTable(item.stage2Probabilities, 2)}` : `<p><span class="chip chip-invalid">${s.invalidStage2Skipped}</span></p>`}
            <p class="small muted">${s.resultLimits}</p>
            <p>
              <button type="button" class="btn-small" data-download-json="${index}">${s.downloadResultJson}</button>
              ${urls.wrongResultUrl ? `<a class="btn-small" href="${escapeHtml(urls.wrongResultUrl)}" rel="noopener">${s.reportWrongResult}</a>` : ""}
              ${urls.wrongResultMailto ? `<a class="btn-small" href="${escapeHtml(urls.wrongResultMailto)}">${s.emailWrongResult}</a>` : ""}
            </p>
            <p class="small muted">${s.wrongReportNote}</p>
          </details>
        </article>`;
      })
      .join("");
    resultsGrid.querySelectorAll<HTMLButtonElement>("[data-download-json]").forEach((button) => {
      button.addEventListener("click", () => {
        const item = items[Number(button.getAttribute("data-download-json"))];
        if (!item) return;
        const blob = new Blob([JSON.stringify(item, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = `apissight-result-${item.file.replace(/[^a-zA-Z0-9._-]+/g, "_")}.json`;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        URL.revokeObjectURL(url);
      });
    });
    resultsGrid.querySelectorAll<HTMLButtonElement>(".tooltip-btn").forEach((button) => {
      const pop = button.parentElement?.querySelector<HTMLElement>(".tooltip-pop");
      if (!pop) return;
      const show = () => { pop.hidden = false; button.setAttribute("aria-expanded", "true"); };
      const hide = () => { pop.hidden = true; button.setAttribute("aria-expanded", "false"); };
      button.addEventListener("click", (event) => {
        // Tap opens (hover/focus may already have opened it); Esc or an
        // outside tap closes.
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
      document.addEventListener("click", () => {
        document.querySelectorAll<HTMLElement>(".tooltip-pop").forEach((pop) => { pop.hidden = true; });
        document.querySelectorAll(".tooltip-btn").forEach((b) => b.setAttribute("aria-expanded", "false"));
      });
      document.addEventListener("keydown", (event) => {
        if (event.key !== "Escape") return;
        document.querySelectorAll<HTMLElement>(".tooltip-pop").forEach((pop) => { pop.hidden = true; });
        document.querySelectorAll(".tooltip-btn").forEach((b) => b.setAttribute("aria-expanded", "false"));
      });
    }
  }

  async function refreshCharts(): Promise<void> {
    const items = displayedItems();
    if (chartsEmpty) chartsEmpty.hidden = items.length > 0;
    if (items.length === 0) {
      clearCharts();
      return;
    }
    try {
      await renderCharts(items, settings.healthyKeyword, lang, { threshold: settings.classThreshold, countMode: settings.chartCountMode });
    } catch (error) {
      console.error("Charts failed to render:", error);
    }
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
    const clearHistoryBtn = $("btn-clear-history") as HTMLButtonElement | null;
    if (clearHistoryBtn) clearHistoryBtn.disabled = runs.length === 0;
    historyList.innerHTML = runs
      .map(
        (run) => `
        <li class="history-item">
          <span>${escapeHtml(run.createdAt)}</span>
          <span>${escapeHtml(s.historyImages(run.items.length))}</span>
          <span class="muted small">${s.modelWord} ${escapeHtml(run.modelVersion === "unknown" ? s.unknownWord : run.modelVersion)}</span>
          <button type="button" class="btn-small" data-view-run="${escapeHtml(run.id)}">${s.view}</button>
          <button type="button" class="btn-small" data-delete-run="${escapeHtml(run.id)}">${s.deleteWord}</button>
        </li>`,
      )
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
    const incoming = [...fileList];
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
      statusEl.innerHTML = `<strong>${escapeHtml(s.loadingModels(progress))}</strong> ${escapeHtml(detail?.message ?? s.preparingDetector)}<progress class="model-progress" value="${progress}" max="100" aria-label="${escapeHtml(s.modelLoadingAria)}"></progress>`;
    } else if (status === "ready") {
      statusEl.className = "notice notice-ok";
      statusEl.innerHTML = `<strong>${s.modelReady}</strong> ${s.versionWord} ${escapeHtml(modelVersion ?? client.modelVersion ?? s.unknownWord)}${detail?.backend || client.backend ? ` · ${s.backendWord} ${escapeHtml(detail?.backend ?? client.backend)}` : ""}. ${s.analysedOnDevice}`;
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
  onClick("btn-analyse", () => void runScope("new"));
  onClick("btn-add-current", () => void runScope("new"));
  // Split-button dropdown.
  const analyseMenu = $("analyse-menu");
  const analyseMenuBtn = $("btn-analyse-menu");
  const closeAnalyseMenu = () => {
    if (analyseMenu) analyseMenu.hidden = true;
    analyseMenuBtn?.setAttribute("aria-expanded", "false");
  };
  analyseMenuBtn?.addEventListener("click", () => {
    if (!analyseMenu) return;
    const opening = analyseMenu.hidden;
    analyseMenu.hidden = !opening;
    analyseMenuBtn.setAttribute("aria-expanded", String(opening));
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
      await saveRun(run);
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
    for (const eventName of ["dragenter", "dragover"]) {
      dropzone.addEventListener(eventName, (event) => {
        event.preventDefault();
        dropzone.classList.add("dropzone-active");
      });
    }
    for (const eventName of ["dragleave", "drop"]) {
      dropzone.addEventListener(eventName, (event) => {
        event.preventDefault();
        dropzone.classList.remove("dropzone-active");
      });
    }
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

  // Chart count toggle: top prediction vs all classes above threshold.
  const syncChartToggle = () => {
    document.querySelectorAll<HTMLButtonElement>("[data-chart-count]").forEach((button) => {
      button.setAttribute(
        "aria-pressed",
        String(button.getAttribute("data-chart-count") === settings.chartCountMode),
      );
    });
  };
  document.querySelectorAll<HTMLButtonElement>("[data-chart-count]").forEach((button) => {
    button.addEventListener("click", () => {
      settings.chartCountMode =
        button.getAttribute("data-chart-count") === "above-threshold"
          ? "above-threshold"
          : "top";
      saveSettings(settings);
      syncChartToggle();
      void refreshCharts();
    });
  });
  syncChartToggle();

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

  // Charts render correctly when their tab becomes visible.
  document.getElementById("detector-tabs-tab-charts")?.addEventListener("click", () => {
    void refreshCharts();
  });

  // Export dropdown closes after choosing a format.
  document.querySelectorAll("#export-menu-menu button").forEach((button) => {
    button.addEventListener("click", () => {
      const menu = document.getElementById("export-menu-menu");
      const btn = document.getElementById("export-menu-btn");
      if (menu) menu.hidden = true;
      if (btn) btn.setAttribute("aria-expanded", "false");
    });
  });

  // Offline notice.
  const updateOnline = () => {
    if (offlineNote) offlineNote.hidden = navigator.onLine;
  };
  window.addEventListener("online", updateOnline);
  window.addEventListener("offline", updateOnline);
  updateOnline();

  client.onStatus((status, reason, modelVersion, detail) => setStatusBanner(status, reason, modelVersion, detail));
  queue.onChange = () => {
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
