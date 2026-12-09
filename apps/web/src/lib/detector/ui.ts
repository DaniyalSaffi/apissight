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
import { QueueController, validateImageDimensions, validateImageFile } from "./queue";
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
  const queue = new QueueController(lang);
  let viewingRun: HistoryRun | null = null;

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

  function toast(message: string): void {
    if (!toasts) return;
    const element = document.createElement("div");
    element.className = "toast";
    element.setAttribute("role", "status");
    element.textContent = message;
    toasts.appendChild(element);
    window.setTimeout(() => element.remove(), 5000);
  }

  function displayedItems(): HistoryItem[] {
    if (viewingRun) return viewingRun.items;
    return queue.items
      .map(queueItemToHistory)
      .filter((item): item is HistoryItem => item !== null);
  }

  function syncControls(): void {
    const hasQueued = queue.items.some((item) => item.status === "queued");
    const hasFinished = queue.items.some((item) => item.status === "done" || item.status === "error");
    const ready = client.status === "ready";
    const setDisabled = (id: string, disabled: boolean) => {
      const button = $(id) as HTMLButtonElement | null;
      if (button) button.disabled = disabled;
    };
    setDisabled("btn-analyse", queue.running || !ready || !hasQueued);
    setDisabled("btn-pause", !queue.running || queue.paused);
    setDisabled("btn-resume", !queue.running || !queue.paused);
    setDisabled("btn-stop", !queue.running);
    setDisabled("btn-restart", queue.running || !ready || !hasFinished);
    setDisabled("btn-clear-queue", queue.running || queue.items.length === 0);
    const hasItems = displayedItems().length > 0;
    setDisabled("btn-export-csv", !hasItems);
    setDisabled("btn-export-json", !hasItems);
    setDisabled("btn-export-xlsx", !hasItems);
    setDisabled("btn-export-pdf", !hasItems);
    setDisabled("export-menu-btn", !hasItems);
    setDisabled("btn-save-run", viewingRun !== null || queue.items.every((item) => item.status !== "done"));
    if (retryButton) retryButton.hidden = client.status !== "not-loaded";
  }

  function queueStatusLabel(status: string): string {
    switch (status) {
      case "queued":
        return s.statusQueued;
      case "processing":
        return s.statusProcessing;
      case "done":
        return s.statusDone;
      case "error":
        return s.statusError;
      case "duplicate":
        return s.statusDuplicate;
      case "skipped":
        return s.statusSkipped;
      default:
        return status;
    }
  }

  /** Raw label (with leading index) behind a stored display label. */
  function rawLabelFor(
    probabilities: Array<{ rawLabel: string; label: string }> | null,
    displayLabel: string,
  ): string {
    return (
      probabilities?.find((entry) => entry.label === displayLabel)?.rawLabel ??
      displayLabel
    );
  }

  function renderQueue(): void {
    if (!queueList) return;
    if (queueEmpty) queueEmpty.hidden = queue.items.length > 0;
    queueList.innerHTML = queue.items
      .map(
        (item) => `
        <li class="queue-item queue-card" data-id="${escapeHtml(item.id)}">
          ${item.thumbnail ? `<img src="${item.thumbnail}" alt="" class="queue-thumb" />` : `<span class="queue-thumb queue-thumb-empty" aria-hidden="true"></span>`}
          <span class="queue-name">${escapeHtml(item.fileName)}</span>
          <span class="muted small">${formatBytes(item.fileSize)}</span>
          <span class="chip chip-${item.status}">${escapeHtml(queueStatusLabel(item.status))}</span>
          ${item.error ? `<span class="queue-error small">${escapeHtml(localizeErrorMessage(item.error, lang))}</span>` : ""}
          <span class="queue-actions">
            <button type="button" class="btn-small" data-analyse-single="${escapeHtml(item.id)}" ${queue.running || item.status !== "queued" ? "disabled" : ""}>${s.analyseThisImage}</button>
            <button type="button" class="btn-small" data-remove="${escapeHtml(item.id)}" ${queue.running ? "disabled" : ""}>${s.remove}</button>
          </span>
        </li>`,
      )
      .join("");
    queueList.querySelectorAll<HTMLButtonElement>("[data-analyse-single]").forEach((button) => {
      button.addEventListener("click", () => {
        const id = button.getAttribute("data-analyse-single");
        if (!id || queue.running) return;
        void analyseSingle(id);
      });
    });
    queueList.querySelectorAll<HTMLButtonElement>("[data-remove]").forEach((button) => {
      button.addEventListener("click", () => {
        const id = button.getAttribute("data-remove");
        if (!id || queue.running) return;
        queue.remove(id);
        renderResults();
        void refreshCharts();
        syncControls();
      });
    });
  }

  function probabilityBars(
    probabilities: Array<{ rawLabel: string; label: string; probability: number }>,
    topLabel: string,
    stage: 1 | 2,
  ): string {
    return `<ul class="prob-list">${probabilities
      .map(
        (entry) => `
        <li class="${entry.label === topLabel ? "prob-top" : ""}">
          <span>${escapeHtml(localizeStageLabel(stage, entry.label, lang))}<br /><small class="muted" dir="ltr">${escapeHtml(entry.rawLabel)}</small></span>
          <span class="conf-bar"><span style="width:${Math.round(entry.probability * 100)}%"></span></span>
          <span>${percent(entry.probability)}</span>
        </li>`,
      )
      .join("")}</ul>`;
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
        const verdict = !item.valid
          ? s.verdictInvalid
          : healthy
            ? s.verdictHealthy
            : s.verdictDiseased(
                item.stage2
                  ? localizeStageLabel(2, item.stage2, lang)
                  : s.diseaseFallback,
              );
        const mainConfidence = item.valid && item.stage2Confidence !== null ? item.stage2Confidence : item.stage1Confidence;
        return `
        <article class="card result-card">
          ${item.thumbnail ? `<img src="${item.thumbnail}" alt="" class="result-thumb" />` : ""}
          <p class="result-status"><span class="chip chip-status ${statusClass}">${status}</span></p>
          <h3>${escapeHtml(item.file)}</h3>
          <p class="result-verdict">${escapeHtml(verdict)}</p>
          <p class="result-confidence">
            <span class="conf-bar conf-bar-main" role="img" aria-label="${escapeHtml(s.confidenceAria(percent(mainConfidence)))}"><span style="width:${Math.round(mainConfidence * 100)}%"></span></span>
            <strong>${percent(mainConfidence)}</strong> <span class="muted small">${s.confidenceWord}</span>
          </p>
          ${lowConf ? `<p class="notice notice-warn small">${s.lowConfidenceWarning}</p>` : ""}
          <details class="result-details">
            <summary>${s.details}</summary>
            <p class="small muted">${escapeHtml(s.analysedAt(item.analysedAt))}</p>
            <p><span class="chip chip-stage1">${s.stage1Word}: ${escapeHtml(localizeStageLabel(1, item.stage1, lang))}</span><br /><small class="muted" dir="ltr">${escapeHtml(rawLabelFor(item.stage1Probabilities, item.stage1))}</small>
            <span class="conf-bar"><span style="width:${Math.round(item.stage1Confidence * 100)}%"></span></span>
            ${percent(item.stage1Confidence)}</p>
            ${
              item.valid
                ? `<p><span class="chip chip-stage2">${s.stage2Word}: ${escapeHtml(localizeStageLabel(2, item.stage2 ?? "", lang))}</span><br /><small class="muted" dir="ltr">${escapeHtml(rawLabelFor(item.stage2Probabilities, item.stage2 ?? ""))}</small>
                   <span class="conf-bar"><span style="width:${Math.round((item.stage2Confidence ?? 0) * 100)}%"></span></span>
                   ${percent(item.stage2Confidence ?? 0)}</p>`
                : `<p><span class="chip chip-invalid">${s.invalidStage2Skipped}</span></p>`
            }
            <h4>${s.allProbabilities}</h4>
            <h5>${s.stage1Word}</h5>
            ${probabilityBars(item.stage1Probabilities, item.stage1, 1)}
            ${item.stage2Probabilities && item.stage2 ? `<h5>${s.stage2Word}</h5>${probabilityBars(item.stage2Probabilities, item.stage2, 2)}` : ""}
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
  }

  async function refreshCharts(): Promise<void> {
    const items = displayedItems();
    if (chartsEmpty) chartsEmpty.hidden = items.length > 0;
    if (items.length === 0) {
      clearCharts();
      return;
    }
    try {
      await renderCharts(items, settings.healthyKeyword, lang);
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

  async function analyseSingle(id: string): Promise<void> {
    if (queue.running) return;
    if (client.status !== "ready") {
      toast(s.modelNotReady);
      return;
    }
    viewingRun = null;
    await queue.analyseSingle(id, (blob) => client.classify(blob));
    renderResults();
    await refreshCharts();
    syncControls();
  }

  async function runQueue(): Promise<void> {
    if (queue.running) return;
    if (client.status !== "ready") {
      toast(s.modelNotReady);
      return;
    }
    if (!queue.items.some((item) => item.status === "queued")) {
      toast(s.nothingToAnalyse);
      return;
    }
    viewingRun = null;
    const outcome = await queue.run((blob) => client.classify(blob));
    syncControls();
    await refreshCharts();
    if (outcome) toast(outcome === "stopped" ? s.analysisStopped : s.analysisFinished);
  }

  async function addFiles(fileList: FileList | File[]): Promise<void> {
    const incoming = [...fileList];
    let added = 0;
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
      queue.add({
        id: crypto.randomUUID(),
        fileName: file.name,
        fileSize: file.size,
        sha1,
        thumbnail: await makeThumbnail(file),
        blob: file,
      });
      added += 1;
    }
    if (added > 0) {
      toast(s.addedImages(added));
    }
    renderQueue();
    syncControls();
    if (settings.autoAnalyse && client.status === "ready") {
      void runQueue();
    }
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
  onClick("btn-analyse", () => void runQueue());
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
  onClick("btn-restart", () => {
    queue.restart();
    renderQueue();
    renderResults();
    void runQueue();
  });
  onClick("btn-clear-queue", () => {
    if (queue.running) return;
    queue.clear();
    viewingRun = null;
    renderQueue();
    renderResults();
    void refreshCharts();
    syncControls();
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
  onClick("btn-export-csv", () => exportCsv(displayedItems(), client.modelVersion || "unknown", lang));
  onClick("btn-export-json", () => exportJson(displayedItems(), client.modelVersion || "unknown", lang));
  onClick("btn-export-xlsx", () => {
    void exportXlsx(displayedItems(), client.modelVersion || "unknown", lang).catch((error: unknown) =>
      toast(s.spreadsheetExportFailed(localizeErrorMessage(error instanceof Error ? error.message : String(error), lang))),
    );
  });
  onClick("btn-export-pdf", () => {
    void exportPdf(displayedItems(), client.modelVersion || "unknown", lang).catch((error: unknown) =>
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
        await addFiles([file]);
        if (client.status === "ready") void runQueue();
        else toast(s.sampleAddedWait);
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
