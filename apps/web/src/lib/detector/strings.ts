/**
 * Detector strings (D3): every detector UI string in English, German
 * (formal "Sie") and Urdu (Western digits throughout). This file is the
 * single source for DetectorPage.astro, ui.ts, client.ts, charts.ts,
 * exports.ts and queue.ts so the page body and the dynamic UI cannot
 * drift apart. Raw model labels are never translated in data or exports;
 * localizeStageLabel() only picks the display name shown next to the raw
 * label. Worker status/error messages stay English inside worker.ts and
 * are mapped here at the client/UI layer.
 */

export type DetectorLang = "en" | "de" | "ur";

export function normalizeDetectorLang(lang: string | null | undefined): DetectorLang {
  return lang === "de" || lang === "ur" ? lang : "en";
}

const en = {
  // Page body (DetectorPage.astro)
  title: "Detector",
  intro:
    "A two-stage photo check: Stage 1 asks whether the photo shows a honeybee or a beehive, and Stage 2 runs only when Stage 1 says yes.",
  liveBadge: "Live detector — runs on your device",
  runsOnDevice: "Runs on your device",
  photosNotUploaded: "Photos are not uploaded",
  readBeforeUse: "Read before use",
  limitationsAria: "Detector limitations",
  limitsLead: "Please read results with these limits in mind.",
  limit1:
    "Stage 1 can accept some images that are not honeybee images, with high confidence. This was observed in an informal 32-image check; it is not a measured error rate.",
  limit2:
    "Stage 2 has no “none of the above” option, so every image that passes Stage 1 receives one of the four labels.",
  limit3: "Stage 1 may reject close-ups of comb, larvae or mites that do not show bees.",
  limit4:
    "Results are decision support only, not a diagnosis. Confirm with a qualified apiary inspector or lab.",
  wrongResultPrefix: "Wrong result?",
  reportOnGithub: "Report it on GitHub",
  orWord: "or",
  emailTheTeam: "email the team",
  doNotAttach: "Do not attach photos containing people or location data.",
  toolAria: "Detector tool",
  checkingModels: "Checking for models…",
  lookingForModels: "Looking for the converted model files.",
  retryModels: "Check for models again",
  offlineStrong: "You are offline.",
  offlineText:
    "The detector works offline after its first load, once the models are downloaded.",
  noscriptStrong: "The detector needs JavaScript.",
  noscriptText:
    "The explanation below still applies, but no analysis can run without JavaScript.",
  dropzoneStrong: "Drop images here, paste an image, or choose files.",
  dropzoneHelp:
    "JPEG, PNG, or WebP images up to 20 MB each. Larger files are refused with a clear message. On a phone, choosing files offers the camera. Everything is analysed on this device and is not uploaded.",
  dropzoneAria: "Add images: drop them here, paste an image, or choose files",
  trySample: "Try a sample",
  sampleIntro:
    "Licensed stock photos already used on this site. Illustrative images only; sample results are not accuracy measurements.",
  sample1Alt: "Illustrative image. Honeybee close-up.",
  sample1Caption: "Illustrative image. Honeybee close-up.",
  sample2Alt: "Illustrative image. Varroa mite on a bee.",
  sample2Caption: "Illustrative image. Varroa mite.",
  sample3Alt: "Illustrative image. Chalkbrood mummies.",
  sample3Caption: "Illustrative image. Chalkbrood.",
  sample4Alt: "Illustrative image. Beehives in an apiary.",
  sample4Caption: "Illustrative image. Apiary.",
  analyseSample: "Analyse sample",
  queueHeading: "Images",
  queueEmpty: "No images yet. Add some above.",
  queueControlsAria: "Queue controls",
  analyseAll: "Analyse all",
  pause: "Pause",
  resume: "Resume",
  stop: "Stop",
  restart: "Restart",
  clear: "Clear",
  tabsLabel: "Detector sections",
  tabResults: "Results",
  tabCharts: "Charts",
  tabHistory: "History",
  tabSettings: "Settings",
  exportLabel: "Export",
  exportNote: "Exports carry the model version and export time.",
  pdfEnglishNote: "",
  backToResults: "Back to current results",
  resultsEmpty:
    "No results yet. Add images and analyse them, or view a saved run in History.",
  chartsHeading: "Charts",
  chartsEmpty: "Charts appear here once images have been analysed.",
  chartOutcomesCaption: "Outcomes in this batch",
  chartDiseaseCaption: "Stage 2 labels in this batch",
  chartConfidenceCaption: "Average confidence",
  chartOutcomesAria: "Outcomes chart",
  chartDiseaseAria: "Stage 2 labels chart",
  chartConfidenceAria: "Average confidence chart",
  historyHeading: "History",
  historyNote: "Saved runs stay on this device, in this browser.",
  saveRun: "Save this run",
  deleteSavedRuns: "Delete saved runs",
  savedRunsHeading: "Saved runs",
  historyEmpty: "No saved runs yet.",
  settingsHeading: "Settings",
  healthyKeywordLabel: "Healthy keyword",
  healthyKeywordHelp: "Stage 2 labels containing this word count as healthy.",
  lowConfLabel: "Low-confidence warning below",
  lowConfHelp: "Results below this confidence show a warning.",
  autoAnalyseLabel: "Analyse new uploads automatically",
  howItWorks: "How it works and technical details",
  pipelineHeading: "Pipeline",
  pipelineAlt: "Pipeline diagram: photo, prepare, Stage 1 gate, Stage 2 health, result",
  pipelineCaption:
    "How a photo moves through the two stages. Stage 2 runs only when Stage 1 passes.",
  step1Strong: "Photo in.",
  step1Text:
    "A close, well-lit photo of bees or a hive frame. The photo stays on the device.",
  step2Strong: "Prepare.",
  step2Text:
    "Centre-crop to a square and resize to 224 by 224 pixels, then scale pixel values to the range minus 1 to 1. This preprocessing comes from the working inference code.",
  step3Strong: "Stage 1: gate.",
  step3Text:
    "The first model labels the photo. Only a label starting with \"0\" passes. Anything else stops here, and Stage 2 is marked skipped.",
  step4Strong: "Stage 2: health.",
  step4Text:
    "For photos that pass, the second model assigns one of four labels, with a confidence value and per-class probabilities.",
  step5Strong: "Result.",
  step5Text:
    "Stage 1 and Stage 2 are shown separately, with a low-confidence warning where needed. Results are decision support only.",
  realClassNames: "Real class names",
  realClassIntro:
    "These are the exact labels from the two supplied labels files. Display names drop the leading number; exports keep the raw label.",
  tableStage: "Stage",
  tableLabelExact: "Label (exact)",
  tableMeaning: "Meaning",
  stage1Word: "Stage 1",
  stage2Word: "Stage 2",
  meaningStage1Valid: "Valid. Passes to Stage 2.",
  meaningStage1Invalid: "Invalid. Stage 2 is skipped.",
  meaningHealthy: "No visible sign of the three diseases in this photo.",
  meaningDwv: "Visible sign of DWV.",
  meaningVarroa: "Visible sign of Varroa mites.",
  meaningChalkbrood: "Visible sign of chalkbrood.",
  beehiveNote:
    "Note: beehive images pass Stage 1 by design, and Stage 2 then assigns them a bee-health label. That behaviour comes from the labels files and is kept as supplied.",
  privacyNote: "Your images are analysed on your device and are not uploaded.",
  parityHeading: "Browser parity check",
  parityText:
    "The converted browser models passed parity testing against the original Python pipeline on 32 unlabelled images: Stage 1 and Stage 2 agreed on all 32, with no gate mismatches. Parity is backend agreement only, not accuracy. Independent measurement of the demo models is pending, and no accuracy figure is published for them. The models are never retrained, modified, or replaced.",
  parityBadge: "Parity passed in Chromium, Firefox and WebKit",
  labelledBadge: "Labelled measurement pending",
  nextSteps: "Next steps",
  nextModelCard: "Model card: inputs, limits, and data",
  nextRoadmap: "Roadmap: what comes after the photo check",
  nextLearn: "Learn: what the labels mean",

  // Dynamic UI (ui.ts)
  statusQueued: "queued",
  statusProcessing: "processing",
  statusDone: "done",
  statusError: "error",
  statusDuplicate: "duplicate",
  statusSkipped: "skipped",
  analyseThisImage: "Analyse this image",
  remove: "Remove",
  chipInvalid: "Invalid",
  chipHealthy: "Healthy",
  chipDiseased: "Diseased",
  verdictInvalid: "Not a honeybee or beehive photo. Stage 2 was skipped.",
  verdictHealthy: "No visible sign of the three diseases in this photo.",
  verdictDiseased: (label: string) =>
    `Possible sign of ${label}. Confirm with an inspector or lab.`,
  diseaseFallback: "disease",
  confidenceWord: "confidence",
  confidenceAria: (percent: string) => `Confidence ${percent}`,
  lowConfidenceWarning:
    "Low confidence. Treat this result with extra caution and confirm with an inspector or lab.",
  details: "Details",
  analysedAt: (when: string) => `Analysed ${when}`,
  invalidStage2Skipped: "Invalid image — Stage 2 skipped",
  allProbabilities: "All probabilities",
  resultLimits:
    "Limits: Stage 1 can accept some non-honeybee images with high confidence, and Stage 2 always chooses one of its four labels for images that pass. Close-ups of comb, larvae or mites without bees may be rejected. This is not a measured error rate.",
  downloadResultJson: "Download this result (JSON)",
  reportWrongResult: "Report a wrong result",
  emailWrongResult: "Email a wrong result",
  wrongReportNote:
    "For wrong-result reports, do not attach photos containing people or location data.",
  viewingRun: (createdAt: string, modelVersion: string) =>
    `Viewing a saved run from ${createdAt} (model ${modelVersion}). Use "Back to current results" to return.`,
  historyImages: (count: number) => `${count} image(s)`,
  modelWord: "model",
  view: "View",
  deleteWord: "Delete",
  deleteRunConfirm: "Delete this saved run? This cannot be undone.",
  deleteAllRunsConfirm:
    "Delete all saved runs from this device? This cannot be undone.",
  modelNotReady:
    "The model is not ready yet. Wait for loading to finish, then try again.",
  nothingToAnalyse: "Nothing to analyse. Add images to the queue first.",
  analysisStopped: "Analysis stopped.",
  analysisFinished: "Analysis finished.",
  skippedFile: (name: string, problem: string) => `Skipped ${name}: ${problem}.`,
  addedImages: (count: number) => `${count} image(s) added to the queue.`,
  sampleAddedWait: "Sample added. Analysis starts when the model is ready.",
  couldNotLoadSample: (detail: string) => `Could not load the sample: ${detail}`,
  sampleFetchFailed: (status: number) => `sample fetch failed (${status})`,
  runSaved: "Run saved to this device's history.",
  couldNotSaveRun: (detail: string) => `Could not save the run: ${detail}`,
  spreadsheetExportFailed: (detail: string) => `Spreadsheet export failed: ${detail}`,
  pdfExportFailed: (detail: string) => `PDF export failed: ${detail}`,
  loadingModels: (progress: number) => `Loading models… ${progress}%`,
  preparingDetector: "Preparing the detector.",
  modelLoadingAria: "Model loading progress",
  modelReady: "Model ready.",
  versionWord: "Version",
  backendWord: "backend",
  unknownWord: "unknown",
  analysedOnDevice: "Images are analysed on this device and are not uploaded.",
  modelUnavailable: "Model unavailable.",
  modelUnavailableText:
    "The detector could not load its model files. Check your connection, then try again. No predictions are shown until the model loads.",
  genericError: "Error",

  // Queue validation and queue errors (queue.ts)

  // Flexible analysis + threshold results (D2a)
  statusNew: "New",
  statusPending: "Pending",
  statusCompleted: "Completed",
  statusFailed: "Failed",
  filterAll: "All",
  filterLabel: "Filter images by status",
  selectAll: "Select all",
  selectNone: "Select none",
  invertSelection: "Invert selection",
  selectNew: "Select new",
  selectImageAria: (name: string) => `Select ${name}`,
  selectedCount: (count: number) => `${count} selected`,
  justAdded: "Just added",
  itemMenu: "Image actions",
  reanalyse: "Re-analyse",
  retry: "Retry",
  clearAll: "Clear all",
  clearAllConfirm: "Remove all images and results from this page?",
  clearedAll: (count: number) => `${count} image(s) removed.`,
  undo: "Undo",
  addToCurrentRun: "Add to current run",
  addedToRun: (count: number) => `${count} image(s) added to the current run.`,
  analyseMenuLabel: "Analyse options",
  analyseNew: (count: number) => `Analyse new (${count})`,
  analyseSelected: (count: number) => `Analyse selected (${count})`,
  analyseNotYet: (count: number) => `Analyse not yet analysed (${count})`,
  analyseAllCount: (count: number) => `Analyse all (${count})`,
  reanalyseSelected: (count: number) => `Re-analyse selected (${count})`,
  reanalyseCompleted: (count: number) => `Re-analyse all completed (${count})`,
  retryFailed: (count: number) => `Retry failed (${count})`,
  thresholdLabel: "Show classes \u2265",
  thresholdSettingLabel: "Show Stage 2 classes at or above",
  thresholdHelp: "Classes at or above this score are listed on each result card. The top prediction stays the official result.",
  otherPossibilities: "Other possibilities",
  noOtherClassAbove: (threshold: string) => `No other class above ${threshold}%.`,
  classWord: "Class",
  modelLabelWord: "Model label",
  scoreWord: "Score",
  noClassAbove: (threshold: string, label: string, percent: string) =>
    `No class above ${threshold}%. Closest: ${label} (${percent}%).`,
  strengthStrong: "Strong signal",
  strengthPossible: "Possible",
  strengthWeak: "Weak signal",
  predictionNotDiagnosis: "Model prediction, not a diagnosis",
  scoreTooltip:
    "The model's score for this class. It is not a medical probability, and the classes are mutually exclusive in training, so a split score shows uncertainty rather than several confirmed diseases.",
  scoreTooltipLabel: "What this score means",
  reanalysedAt: (when: string) => `Re-analysed at ${when}`,
  chartCountLabel: "Count:",
  chartCountTop: "top prediction",
  chartCountAbove: "all classes above threshold",
  exportTopPrediction: "Top prediction",
  exportTopScore: "Top score",
  exportClassesAbove: "Classes above threshold",
  exportThresholdUsed: "Threshold used",
  exportPdfClassesAbove: (threshold: string, list: string) =>
    `Classes at or above ${threshold}%: ${list}`,
  queueEmptyFiltered: "No images with this status.",
  photoUnreadable: "this photo could not be read; try another image",
  photoTooLarge:
    "this photo is too large; try a smaller one (up to about 20 megapixels)",
  onlyImageTypes: "only JPEG, PNG, and WebP images are accepted",
  largerThan20Mb: "larger than 20 MB",
  duplicateError: "Duplicate of an image already in the queue.",
  fileUnavailable: "File no longer available.",

  // Worker status messages, mapped at the client layer (client.ts)
  workerChecking: "Checking model files",
  workerLoadingTf: "Loading TensorFlow.js",
  workerChoosingBackend: "Choosing the fastest available backend",
  workerLoadingStage1: "Loading Stage 1 model",
  workerLoadingStage2: "Loading Stage 2 model",
  workerLoadingStage1Backend: (backend: string) => `Loading Stage 1 model (${backend})`,

  // Worker / client errors, mapped at the client/UI layer
  modelFilesNotFound: "Model files not found on this site.",
  modelFilesFailed: (detail: string) =>
    `Model files found but failed to load: ${detail}`,
  modelNotLoaded: "Model not loaded.",
  analysisFailed: (detail: string) => `Analysis failed: ${detail}`,
  preprocessingFailed: (detail: string) => `Preprocessing failed: ${detail}`,
  pixelHookTestOnly: "Pixel hook is available in test builds only.",
  workerFailedStart: "The inference worker failed to start.",
  analysisTimeout: "Analysis timed out after 120 seconds.",
  preprocessingTimeout: "Preprocessing timed out after 120 seconds.",
  canvasUnavailable: "2D canvas context unavailable.",
  passthroughSize: (size: string, width: string, height: string) =>
    `Passthrough needs a ${size}x${size} image, got ${width}x${height}.`,

  // Charts (charts.ts)
  chartHealthy: "Healthy",
  chartDiseased: "Diseased",
  chartInvalidImage: "Invalid image",
  chartImages: "Images",
  chartStage1Avg: "Stage 1 (avg)",
  chartStage2Avg: "Stage 2 (avg)",
  chartAverageConfidence: "Average confidence",

  // Exports (exports.ts). Raw labels stay unchanged in every format.
  exportFile: "File",
  exportAnalysed: "Analysed",
  exportStage1Label: "Stage 1 label",
  exportStage1Confidence: "Stage 1 confidence",
  exportValidImage: "Valid honeybee image",
  exportStage2Label: "Stage 2 label",
  exportStage2Confidence: "Stage 2 confidence",
  exportYes: "Yes",
  exportNo: "No",
  exportSkippedInvalid: "Skipped (invalid image)",
  exportTool: "ApisSight detector",
  exportCsvTitle: (modelVersion: string, exportedAt: string) =>
    `# ApisSight detector results — model ${modelVersion} — exported ${exportedAt}`,
  exportNotice: "Decision support only. Confirm with a qualified inspector or lab.",
  exportJsonToolKey: "tool",
  exportJsonModelKey: "modelVersion",
  exportJsonExportedKey: "exportedAt",
  exportJsonNoticeKey: "notice",
  exportJsonItemsKey: "items",
  exportSheetResults: "Results",
  exportSheetAbout: "About",
  exportMetaTool: "Tool",
  exportMetaModel: "Model version",
  exportMetaExported: "Exported",
  exportMetaNotice: "Notice",
  exportPdfTitle: "ApisSight detector results",
  exportPdfModelExported: (modelVersion: string, exportedAt: string) =>
    `Model: ${modelVersion}  •  Exported: ${exportedAt}`,
  exportPdfStage1: (label: string, percent: string, valid: boolean) =>
    `Stage 1: ${label} (${percent}%) — ${valid ? "valid" : "invalid image"}`,
  exportPdfStage2Skipped: "Stage 2: skipped (invalid image)",
  exportPdfStage2: (label: string, percent: string) =>
    `Stage 2: ${label} (${percent}%)`,
  exportPdfAnalysed: (when: string) => `Analysed: ${when}`,
};

export type DetectorStrings = typeof en;

const de: DetectorStrings = {
  title: "Detektor",
  intro:
    "Eine Foto-Prüfung in zwei Stufen: Stufe 1 fragt, ob das Foto eine Honigbiene oder einen Bienenstock zeigt, und Stufe 2 läuft nur, wenn Stufe 1 mit Ja antwortet.",
  liveBadge: "Live-Detektor — läuft auf Ihrem Gerät",
  runsOnDevice: "Läuft auf Ihrem Gerät",
  photosNotUploaded: "Fotos werden nicht hochgeladen",
  readBeforeUse: "Vor der Verwendung lesen",
  limitationsAria: "Grenzen des Detektors",
  limitsLead: "Bitte lesen Sie die Ergebnisse mit diesen Grenzen im Blick.",
  limit1:
    "Stufe 1 kann manche Bilder, die keine Honigbienen zeigen, mit hoher Sicherheit akzeptieren. Dies wurde in einer informellen Prüfung mit 32 Bildern beobachtet; es ist keine gemessene Fehlerrate.",
  limit2:
    "Stufe 2 hat keine Option „Keine der genannten Möglichkeiten“, daher erhält jedes Bild, das Stufe 1 besteht, eine der vier Bezeichnungen.",
  limit3:
    "Stufe 1 kann Nahaufnahmen von Waben, Larven oder Milben ohne Bienen ablehnen.",
  limit4:
    "Die Ergebnisse sind nur eine Entscheidungshilfe, keine Diagnose. Lassen Sie sie von einer qualifizierten Imkerei-Inspektorin, einem Inspektor oder einem Labor bestätigen.",
  wrongResultPrefix: "Falsches Ergebnis?",
  reportOnGithub: "Auf GitHub melden",
  orWord: "oder",
  emailTheTeam: "dem Team eine E-Mail senden",
  doNotAttach: "Hängen Sie keine Fotos mit Personen oder Standortdaten an.",
  toolAria: "Detektor-Werkzeug",
  checkingModels: "Modelle werden geprüft…",
  lookingForModels: "Die konvertierten Modelldateien werden gesucht.",
  retryModels: "Erneut nach Modellen suchen",
  offlineStrong: "Sie sind offline.",
  offlineText:
    "Der Detektor funktioniert nach dem ersten Laden offline, sobald die Modelle heruntergeladen sind.",
  noscriptStrong: "Der Detektor benötigt JavaScript.",
  noscriptText:
    "Die Erklärung unten gilt weiterhin, aber ohne JavaScript kann keine Analyse laufen.",
  dropzoneStrong:
    "Ziehen Sie Bilder hierher, fügen Sie ein Bild ein oder wählen Sie Dateien aus.",
  dropzoneHelp:
    "JPEG-, PNG- oder WebP-Bilder bis zu 20 MB pro Bild. Größere Dateien werden mit einer klaren Meldung abgelehnt. Auf dem Telefon bietet die Dateiauswahl auch die Kamera an. Alles wird auf diesem Gerät analysiert und nicht hochgeladen.",
  dropzoneAria: "Bilder hinzufügen: hierher ziehen, ein Bild einfügen oder Dateien auswählen",
  trySample: "Beispiel ausprobieren",
  sampleIntro:
    "Lizenzierte Stockfotos, die bereits auf dieser Website verwendet werden. Nur Beispielbilder; Beispielergebnisse sind keine Genauigkeitsmessungen.",
  sample1Alt: "Beispielbild. Nahaufnahme einer Honigbiene.",
  sample1Caption: "Beispielbild. Nahaufnahme einer Honigbiene.",
  sample2Alt: "Beispielbild. Varroa-Milbe auf einer Biene.",
  sample2Caption: "Beispielbild. Varroa-Milbe.",
  sample3Alt: "Beispielbild. Kalkbrut-Mumien.",
  sample3Caption: "Beispielbild. Kalkbrut.",
  sample4Alt: "Beispielbild. Bienenstöcke in einem Bienenstand.",
  sample4Caption: "Beispielbild. Bienenstand.",
  analyseSample: "Beispiel analysieren",
  queueHeading: "Bilder",
  queueEmpty: "Noch keine Bilder in der Warteschlange.",
  queueControlsAria: "Steuerung der Warteschlange",
  analyseAll: "Alle analysieren",
  pause: "Pausieren",
  resume: "Fortsetzen",
  stop: "Stoppen",
  restart: "Neu starten",
  clear: "Leeren",
  tabsLabel: "Abschnitte des Detektors",
  tabResults: "Ergebnisse",
  tabCharts: "Diagramme",
  tabHistory: "Verlauf",
  tabSettings: "Einstellungen",
  exportLabel: "Exportieren",
  exportNote: "Exporte enthalten die Modellversion und den Exportzeitpunkt.",
  pdfEnglishNote: "",
  backToResults: "Zurück zu den aktuellen Ergebnissen",
  resultsEmpty:
    "Noch keine Ergebnisse. Fügen Sie Bilder hinzu und analysieren Sie sie, oder sehen Sie sich einen gespeicherten Lauf im Verlauf an.",
  chartsHeading: "Diagramme",
  chartsEmpty: "Diagramme erscheinen hier, sobald Bilder analysiert wurden.",
  chartOutcomesCaption: "Ergebnisse in diesem Stapel",
  chartDiseaseCaption: "Bezeichnungen der Stufe 2 in diesem Stapel",
  chartConfidenceCaption: "Durchschnittliche Sicherheit",
  chartOutcomesAria: "Diagramm der Ergebnisse",
  chartDiseaseAria: "Diagramm der Bezeichnungen der Stufe 2",
  chartConfidenceAria: "Diagramm der durchschnittlichen Sicherheit",
  historyHeading: "Verlauf",
  historyNote: "Gespeicherte Läufe bleiben auf diesem Gerät in diesem Browser.",
  saveRun: "Diesen Lauf speichern",
  deleteSavedRuns: "Gespeicherte Läufe löschen",
  savedRunsHeading: "Gespeicherte Läufe",
  historyEmpty: "Noch keine gespeicherten Läufe.",
  settingsHeading: "Einstellungen",
  healthyKeywordLabel: "Stichwort für gesund",
  healthyKeywordHelp:
    "Bezeichnungen der Stufe 2, die dieses Wort enthalten, zählen als gesund.",
  lowConfLabel: "Warnung bei niedriger Sicherheit unter",
  lowConfHelp: "Ergebnisse unter dieser Sicherheit zeigen eine Warnung.",
  autoAnalyseLabel: "Neue Uploads automatisch analysieren",
  howItWorks: "So funktioniert es und technische Details",
  pipelineHeading: "Ablauf",
  pipelineAlt:
    "Ablaufdiagramm: Foto, Vorbereitung, Stufe 1 als Prüfung, Stufe 2 zur Gesundheit, Ergebnis",
  pipelineCaption:
    "Wie ein Foto die beiden Stufen durchläuft. Stufe 2 läuft nur, wenn Stufe 1 besteht.",
  step1Strong: "Foto hinein.",
  step1Text:
    "Ein nahes, gut beleuchtetes Foto von Bienen oder einem Bienenrahmen. Das Foto bleibt auf dem Gerät.",
  step2Strong: "Vorbereiten.",
  step2Text:
    "Mittig quadratisch zuschneiden und auf 224 mal 224 Pixel verkleinern, dann die Pixelwerte auf den Bereich minus 1 bis 1 skalieren. Diese Vorverarbeitung stammt aus dem funktionierenden Inferenz-Code.",
  step3Strong: "Stufe 1: Prüfung.",
  step3Text:
    "Das erste Modell bezeichnet das Foto. Nur eine Bezeichnung, die mit „0“ beginnt, besteht. Alles andere endet hier, und Stufe 2 wird als übersprungen markiert.",
  step4Strong: "Stufe 2: Gesundheit.",
  step4Text:
    "Für Fotos, die bestehen, weist das zweite Modell eine von vier Bezeichnungen zu, mit einem Sicherheitswert und Wahrscheinlichkeiten pro Klasse.",
  step5Strong: "Ergebnis.",
  step5Text:
    "Stufe 1 und Stufe 2 werden getrennt angezeigt, mit einer Warnung bei niedriger Sicherheit, wo nötig. Die Ergebnisse sind nur eine Entscheidungshilfe.",
  realClassNames: "Echte Klassennamen",
  realClassIntro:
    "Dies sind die genauen Bezeichnungen aus den beiden bereitgestellten Bezeichnungsdateien. Anzeigenamen lassen die führende Zahl weg; Exporte behalten die Rohbezeichnung.",
  tableStage: "Stufe",
  tableLabelExact: "Bezeichnung (genau)",
  tableMeaning: "Bedeutung",
  stage1Word: "Stufe 1",
  stage2Word: "Stufe 2",
  meaningStage1Valid: "Gültig. Geht weiter zu Stufe 2.",
  meaningStage1Invalid: "Ungültig. Stufe 2 wird übersprungen.",
  meaningHealthy: "Kein sichtbares Zeichen der drei Krankheiten auf diesem Foto.",
  meaningDwv: "Sichtbares Zeichen von DWV.",
  meaningVarroa: "Sichtbares Zeichen von Varroa-Milben.",
  meaningChalkbrood: "Sichtbares Zeichen von Kalkbrut.",
  beehiveNote:
    "Hinweis: Bilder von Bienenstöcken bestehen Stufe 1 wie vorgesehen, und Stufe 2 weist ihnen dann eine Bezeichnung zur Bienengesundheit zu. Dieses Verhalten stammt aus den Bezeichnungsdateien und bleibt wie bereitgestellt.",
  privacyNote: "Ihre Bilder werden auf Ihrem Gerät analysiert und nicht hochgeladen.",
  parityHeading: "Paritätsprüfung im Browser",
  parityText:
    "Die konvertierten Browser-Modelle haben die Paritätsprüfung gegen die ursprüngliche Python-Pipeline mit 32 unbeschrifteten Bildern bestanden: Stufe 1 und Stufe 2 stimmten bei allen 32 überein, ohne Abweichungen bei der Prüfung. Parität bedeutet nur Übereinstimmung zwischen den Systemen, nicht Genauigkeit. Eine unabhängige Messung der Demo-Modelle steht noch aus, und für sie wird keine Genauigkeitszahl veröffentlicht. Die Modelle werden niemals neu trainiert, verändert oder ersetzt.",
  parityBadge: "Parität in Chromium, Firefox und WebKit bestanden",
  labelledBadge: "Messung mit beschrifteten Daten ausstehend",
  nextSteps: "Nächste Schritte",
  nextModelCard: "Modellkarte: Eingaben, Grenzen und Daten",
  nextRoadmap: "Fahrplan: Was nach der Foto-Prüfung kommt",
  nextLearn: "Lernen: Was die Bezeichnungen bedeuten",

  statusQueued: "in der Warteschlange",
  statusProcessing: "wird analysiert",
  statusDone: "fertig",
  statusError: "Fehler",
  statusDuplicate: "Duplikat",
  statusSkipped: "übersprungen",
  analyseThisImage: "Dieses Bild analysieren",
  remove: "Entfernen",
  chipInvalid: "Ungültig",
  chipHealthy: "Gesund",
  chipDiseased: "Erkrankt",
  verdictInvalid: "Kein Foto einer Honigbiene oder eines Bienenstocks. Stufe 2 wurde übersprungen.",
  verdictHealthy: "Kein sichtbares Zeichen der drei Krankheiten auf diesem Foto.",
  verdictDiseased: (label: string) =>
    `Mögliches Zeichen von ${label}. Lassen Sie dies von einer Inspektorin, einem Inspektor oder einem Labor bestätigen.`,
  diseaseFallback: "Krankheit",
  confidenceWord: "Sicherheit",
  confidenceAria: (percent: string) => `Sicherheit ${percent}`,
  lowConfidenceWarning:
    "Niedrige Sicherheit. Behandeln Sie dieses Ergebnis mit besonderer Vorsicht und lassen Sie es von einer Inspektorin, einem Inspektor oder einem Labor bestätigen.",
  details: "Details",
  analysedAt: (when: string) => `Analysiert am ${when}`,
  invalidStage2Skipped: "Ungültiges Bild — Stufe 2 übersprungen",
  allProbabilities: "Alle Wahrscheinlichkeiten",
  resultLimits:
    "Grenzen: Stufe 1 kann manche Bilder ohne Honigbienen mit hoher Sicherheit akzeptieren, und Stufe 2 wählt für Bilder, die bestehen, immer eine ihrer vier Bezeichnungen. Nahaufnahmen von Waben, Larven oder Milben ohne Bienen können abgelehnt werden. Dies ist keine gemessene Fehlerrate.",
  downloadResultJson: "Dieses Ergebnis herunterladen (JSON)",
  reportWrongResult: "Falsches Ergebnis melden",
  emailWrongResult: "Falsches Ergebnis per E-Mail melden",
  wrongReportNote:
    "Hängen Sie bei Meldungen zu falschen Ergebnissen keine Fotos mit Personen oder Standortdaten an.",
  viewingRun: (createdAt: string, modelVersion: string) =>
    `Sie sehen einen gespeicherten Lauf vom ${createdAt} (Modell ${modelVersion}). Verwenden Sie „Zurück zu den aktuellen Ergebnissen“, um zurückzukehren.`,
  historyImages: (count: number) => `${count} Bild(er)`,
  modelWord: "Modell",
  view: "Ansehen",
  deleteWord: "Löschen",
  deleteRunConfirm: "Diesen gespeicherten Lauf löschen? Dies kann nicht rückgängig gemacht werden.",
  deleteAllRunsConfirm:
    "Alle gespeicherten Läufe von diesem Gerät löschen? Dies kann nicht rückgängig gemacht werden.",
  modelNotReady:
    "Das Modell ist noch nicht bereit. Warten Sie, bis das Laden abgeschlossen ist, und versuchen Sie es dann erneut.",
  nothingToAnalyse:
    "Nichts zu analysieren. Fügen Sie zuerst Bilder zur Warteschlange hinzu.",
  analysisStopped: "Analyse gestoppt.",
  analysisFinished: "Analyse abgeschlossen.",
  skippedFile: (name: string, problem: string) => `${name} übersprungen: ${problem}.`,
  addedImages: (count: number) => `${count} Bild(er) zur Warteschlange hinzugefügt.`,
  sampleAddedWait:
    "Beispiel hinzugefügt. Die Analyse beginnt, sobald das Modell bereit ist.",
  couldNotLoadSample: (detail: string) =>
    `Das Beispiel konnte nicht geladen werden: ${detail}`,
  sampleFetchFailed: (status: number) =>
    `Beispiel konnte nicht abgerufen werden (${status})`,
  runSaved: "Lauf im Verlauf dieses Geräts gespeichert.",
  couldNotSaveRun: (detail: string) =>
    `Der Lauf konnte nicht gespeichert werden: ${detail}`,
  spreadsheetExportFailed: (detail: string) =>
    `Tabellen-Export fehlgeschlagen: ${detail}`,
  pdfExportFailed: (detail: string) => `PDF-Export fehlgeschlagen: ${detail}`,
  loadingModels: (progress: number) => `Modelle werden geladen… ${progress}%`,
  preparingDetector: "Der Detektor wird vorbereitet.",
  modelLoadingAria: "Fortschritt beim Laden der Modelle",
  modelReady: "Modell bereit.",
  versionWord: "Version",
  backendWord: "Backend",
  unknownWord: "unbekannt",
  analysedOnDevice: "Bilder werden auf diesem Gerät analysiert und nicht hochgeladen.",
  modelUnavailable: "Modell nicht verfügbar.",
  modelUnavailableText:
    "Der Detektor konnte seine Modelldateien nicht laden. Prüfen Sie Ihre Verbindung und versuchen Sie es dann erneut. Es werden keine Vorhersagen angezeigt, bis das Modell geladen ist.",
  genericError: "Fehler",


  statusNew: "Neu",
  statusPending: "Ausstehend",
  statusCompleted: "Abgeschlossen",
  statusFailed: "Fehlgeschlagen",
  filterAll: "Alle",
  filterLabel: "Bilder nach Status filtern",
  selectAll: "Alle auswählen",
  selectNone: "Keine auswählen",
  invertSelection: "Auswahl umkehren",
  selectNew: "Neue auswählen",
  selectImageAria: (name: string) => `${name} auswählen`,
  selectedCount: (count: number) => `${count} ausgewählt`,
  justAdded: "Gerade hinzugefügt",
  itemMenu: "Bildaktionen",
  reanalyse: "Erneut analysieren",
  retry: "Erneut versuchen",
  clearAll: "Alle entfernen",
  clearAllConfirm: "Alle Bilder und Ergebnisse von dieser Seite entfernen?",
  clearedAll: (count: number) => `${count} Bild(er) entfernt.`,
  undo: "Rückgängig",
  addToCurrentRun: "Zum aktuellen Lauf hinzufügen",
  addedToRun: (count: number) => `${count} Bild(er) zum aktuellen Lauf hinzugefügt.`,
  analyseMenuLabel: "Analyseoptionen",
  analyseNew: (count: number) => `Neue analysieren (${count})`,
  analyseSelected: (count: number) => `Ausgewählte analysieren (${count})`,
  analyseNotYet: (count: number) => `Noch nicht analysierte analysieren (${count})`,
  analyseAllCount: (count: number) => `Alle analysieren (${count})`,
  reanalyseSelected: (count: number) => `Ausgewählte erneut analysieren (${count})`,
  reanalyseCompleted: (count: number) => `Alle abgeschlossenen erneut analysieren (${count})`,
  retryFailed: (count: number) => `Fehlgeschlagene erneut versuchen (${count})`,
  thresholdLabel: "Klassen anzeigen \u2265",
  thresholdSettingLabel: "Klassen der Stufe 2 anzeigen ab",
  thresholdHelp: "Klassen mit diesem Wert oder darüber werden auf jeder Ergebniskarte aufgeführt. Die Top-Vorhersage bleibt das offizielle Ergebnis.",
  otherPossibilities: "Weitere Möglichkeiten",
  noOtherClassAbove: (threshold: string) => `Keine weitere Klasse über ${threshold}%.`,
  classWord: "Klasse",
  modelLabelWord: "Modellbezeichnung",
  scoreWord: "Wert",
  noClassAbove: (threshold: string, label: string, percent: string) =>
    `Keine Klasse über ${threshold}%. Am nächsten: ${label} (${percent}%).`,
  strengthStrong: "Starkes Signal",
  strengthPossible: "Möglich",
  strengthWeak: "Schwaches Signal",
  predictionNotDiagnosis: "Modellvorhersage, keine Diagnose",
  scoreTooltip:
    "Der Wert des Modells für diese Klasse. Es ist keine medizinische Wahrscheinlichkeit, und die Klassen schließen sich im Training gegenseitig aus, sodass ein geteilter Wert Unsicherheit zeigt statt mehrerer bestätigter Krankheiten.",
  scoreTooltipLabel: "Was dieser Wert bedeutet",
  reanalysedAt: (when: string) => `Erneut analysiert am ${when}`,
  chartCountLabel: "Zählung:",
  chartCountTop: "Top-Vorhersage",
  chartCountAbove: "alle Klassen über der Schwelle",
  exportTopPrediction: "Top-Vorhersage",
  exportTopScore: "Top-Wert",
  exportClassesAbove: "Klassen über der Schwelle",
  exportThresholdUsed: "Verwendete Schwelle",
  exportPdfClassesAbove: (threshold: string, list: string) =>
    `Klassen mit ${threshold}% oder darüber: ${list}`,
  queueEmptyFiltered: "Keine Bilder mit diesem Status.",
  photoUnreadable: "dieses Foto konnte nicht gelesen werden; versuchen Sie ein anderes Bild",
  photoTooLarge:
    "dieses Foto ist zu groß; versuchen Sie ein kleineres (bis zu etwa 20 Megapixel)",
  onlyImageTypes: "nur JPEG-, PNG- und WebP-Bilder werden akzeptiert",
  largerThan20Mb: "größer als 20 MB",
  duplicateError: "Duplikat eines Bildes, das bereits in der Warteschlange ist.",
  fileUnavailable: "Datei nicht mehr verfügbar.",

  workerChecking: "Modelldateien werden geprüft",
  workerLoadingTf: "TensorFlow.js wird geladen",
  workerChoosingBackend: "Das schnellste verfügbare Backend wird ausgewählt",
  workerLoadingStage1: "Modell der Stufe 1 wird geladen",
  workerLoadingStage2: "Modell der Stufe 2 wird geladen",
  workerLoadingStage1Backend: (backend: string) =>
    `Modell der Stufe 1 wird geladen (${backend})`,

  modelFilesNotFound: "Modelldateien auf dieser Website nicht gefunden.",
  modelFilesFailed: (detail: string) =>
    `Modelldateien gefunden, konnten aber nicht geladen werden: ${detail}`,
  modelNotLoaded: "Modell nicht geladen.",
  analysisFailed: (detail: string) => `Analyse fehlgeschlagen: ${detail}`,
  preprocessingFailed: (detail: string) => `Vorverarbeitung fehlgeschlagen: ${detail}`,
  pixelHookTestOnly: "Der Pixel-Hook ist nur in Test-Builds verfügbar.",
  workerFailedStart: "Der Inferenz-Worker konnte nicht gestartet werden.",
  analysisTimeout: "Die Analyse hat nach 120 Sekunden das Zeitlimit überschritten.",
  preprocessingTimeout:
    "Die Vorverarbeitung hat nach 120 Sekunden das Zeitlimit überschritten.",
  canvasUnavailable: "2D-Canvas-Kontext nicht verfügbar.",
  passthroughSize: (size: string, width: string, height: string) =>
    `Passthrough benötigt ein Bild mit ${size}x${size}, erhalten wurde ${width}x${height}.`,

  chartHealthy: "Gesund",
  chartDiseased: "Erkrankt",
  chartInvalidImage: "Ungültiges Bild",
  chartImages: "Bilder",
  chartStage1Avg: "Stufe 1 (Durchschnitt)",
  chartStage2Avg: "Stufe 2 (Durchschnitt)",
  chartAverageConfidence: "Durchschnittliche Sicherheit",

  exportFile: "Datei",
  exportAnalysed: "Analysiert",
  exportStage1Label: "Bezeichnung Stufe 1",
  exportStage1Confidence: "Sicherheit Stufe 1",
  exportValidImage: "Gültiges Honigbienen-Bild",
  exportStage2Label: "Bezeichnung Stufe 2",
  exportStage2Confidence: "Sicherheit Stufe 2",
  exportYes: "Ja",
  exportNo: "Nein",
  exportSkippedInvalid: "Übersprungen (ungültiges Bild)",
  exportTool: "ApisSight-Detektor",
  exportCsvTitle: (modelVersion: string, exportedAt: string) =>
    `# ApisSight-Detektor-Ergebnisse — Modell ${modelVersion} — exportiert ${exportedAt}`,
  exportNotice:
    "Nur eine Entscheidungshilfe. Lassen Sie das Ergebnis von einer qualifizierten Inspektorin, einem Inspektor oder einem Labor bestätigen.",
  exportJsonToolKey: "Werkzeug",
  exportJsonModelKey: "Modellversion",
  exportJsonExportedKey: "Exportiert",
  exportJsonNoticeKey: "Hinweis",
  exportJsonItemsKey: "Einträge",
  exportSheetResults: "Ergebnisse",
  exportSheetAbout: "Info",
  exportMetaTool: "Werkzeug",
  exportMetaModel: "Modellversion",
  exportMetaExported: "Exportiert",
  exportMetaNotice: "Hinweis",
  exportPdfTitle: "ApisSight-Detektor-Ergebnisse",
  exportPdfModelExported: (modelVersion: string, exportedAt: string) =>
    `Modell: ${modelVersion}  •  Exportiert: ${exportedAt}`,
  exportPdfStage1: (label: string, percent: string, valid: boolean) =>
    `Stufe 1: ${label} (${percent}%) — ${valid ? "gültig" : "ungültiges Bild"}`,
  exportPdfStage2Skipped: "Stufe 2: übersprungen (ungültiges Bild)",
  exportPdfStage2: (label: string, percent: string) =>
    `Stufe 2: ${label} (${percent}%)`,
  exportPdfAnalysed: (when: string) => `Analysiert: ${when}`,
};

const ur: DetectorStrings = {
  title: "ڈیٹیکٹر",
  intro:
    "دو مرحلوں کی تصویری جانچ: مرحلہ 1 پوچھتا ہے کہ آیا تصویر میں شہد کی مکھی یا چھتا ہے، اور مرحلہ 2 صرف اسی وقت چلتا ہے جب مرحلہ 1 ہاں کہے۔",
  liveBadge: "لائیو ڈیٹیکٹر — آپ کے آلے پر چلتا ہے",
  runsOnDevice: "آپ کے آلے پر چلتا ہے",
  photosNotUploaded: "تصاویر اپ لوڈ نہیں ہوتیں",
  readBeforeUse: "استعمال سے پہلے پڑھیں",
  limitationsAria: "ڈیٹیکٹر کی حدود",
  limitsLead: "براہ کرم نتائج ان حدود کو ذہن میں رکھ کر پڑھیں۔",
  limit1:
    "مرحلہ 1 بعض ایسی تصاویر کو بھی زیادہ اعتماد کے ساتھ قبول کر سکتا ہے جو شہد کی مکھی کی تصاویر نہیں ہیں۔ یہ 32 تصاویر کی غیر رسمی جانچ میں دیکھا گیا؛ یہ غلطی کی ناپی ہوئی شرح نہیں ہے۔",
  limit2:
    "مرحلہ 2 میں ”ان میں سے کوئی نہیں“ کا اختیار نہیں ہے، اس لیے مرحلہ 1 پاس کرنے والی ہر تصویر کو چار لیبلز میں سے ایک ملتا ہے۔",
  limit3:
    "مرحلہ 1 چھتے، لاروا یا مائٹس کی ایسی قریبی تصاویر مسترد کر سکتا ہے جن میں مکھیاں نظر نہ آئیں۔",
  limit4:
    "نتائج صرف فیصلے میں مدد کے لیے ہیں، تشخیص نہیں۔ کسی مستند شہد کی مکھیوں کے معائنہ کار یا لیب سے تصدیق کریں۔",
  wrongResultPrefix: "غلط نتیجہ؟",
  reportOnGithub: "GitHub پر رپورٹ کریں",
  orWord: "یا",
  emailTheTeam: "ٹیم کو ای میل کریں",
  doNotAttach: "ایسی تصاویر منسلک نہ کریں جن میں لوگ یا مقام کی معلومات ہوں۔",
  toolAria: "ڈیٹیکٹر ٹول",
  checkingModels: "ماڈلز کی جانچ ہو رہی ہے…",
  lookingForModels: "تبدیل شدہ ماڈل فائلیں تلاش کی جا رہی ہیں۔",
  retryModels: "ماڈلز دوبارہ تلاش کریں",
  offlineStrong: "آپ آف لائن ہیں۔",
  offlineText:
    "ماڈلز ڈاؤن لوڈ ہونے کے بعد ڈیٹیکٹر پہلی لوڈنگ کے بعد آف لائن کام کرتا ہے۔",
  noscriptStrong: "ڈیٹیکٹر کے لیے JavaScript ضروری ہے۔",
  noscriptText:
    "نیچے دی گئی وضاحت پھر بھی لاگو ہوتی ہے، لیکن JavaScript کے بغیر کوئی تجزیہ نہیں چل سکتا۔",
  dropzoneStrong: "تصاویر یہاں چھوڑیں، تصویر پیسٹ کریں، یا فائلیں منتخب کریں۔",
  dropzoneHelp:
    "JPEG، PNG یا WebP تصاویر، ہر ایک 20 MB تک۔ بڑی فائلیں واضح پیغام کے ساتھ مسترد کر دی جاتی ہیں۔ فون پر فائلیں منتخب کرنے سے کیمرہ بھی ملتا ہے۔ سب کچھ اسی آلے پر جانچا جاتا ہے اور اپ لوڈ نہیں ہوتا۔",
  dropzoneAria: "تصاویر شامل کریں: یہاں چھوڑیں، تصویر پیسٹ کریں، یا فائلیں منتخب کریں",
  trySample: "نمونہ آزمائیں",
  sampleIntro:
    "لائسنس یافتہ اسٹاک تصاویر جو پہلے ہی اس سائٹ پر استعمال ہو رہی ہیں۔ صرف مثالی تصاویر؛ نمونے کے نتائج درستگی کی پیمائش نہیں ہیں۔",
  sample1Alt: "مثالی تصویر۔ شہد کی مکھی کی قریبی تصویر۔",
  sample1Caption: "مثالی تصویر۔ شہد کی مکھی کی قریبی تصویر۔",
  sample2Alt: "مثالی تصویر۔ مکھی پر وروا مائٹ۔",
  sample2Caption: "مثالی تصویر۔ وروا مائٹ۔",
  sample3Alt: "مثالی تصویر۔ چاک بروڈ کی ممیاں۔",
  sample3Caption: "مثالی تصویر۔ چاک بروڈ۔",
  sample4Alt: "مثالی تصویر۔ شہد کے فارم میں چھتے۔",
  sample4Caption: "مثالی تصویر۔ شہد کا فارم۔",
  analyseSample: "نمونے کا تجزیہ کریں",
  queueHeading: "تصاویر",
  queueEmpty: "ابھی قطار میں کوئی تصویر نہیں ہے۔",
  queueControlsAria: "قطار کے کنٹرول",
  analyseAll: "سب کا تجزیہ کریں",
  pause: "روکیں",
  resume: "جاری رکھیں",
  stop: "بند کریں",
  restart: "دوبارہ شروع کریں",
  clear: "صاف کریں",
  tabsLabel: "ڈیٹیکٹر کے حصے",
  tabResults: "نتائج",
  tabCharts: "چارٹ",
  tabHistory: "تاریخ",
  tabSettings: "ترتیبات",
  exportLabel: "برآمد کریں",
  exportNote: "برآمدات میں ماڈل ورژن اور برآمد کا وقت شامل ہوتا ہے۔",
  pdfEnglishNote:
    "نوٹ: PDF انگریزی میں برآمد ہوتی ہے، کیونکہ موجودہ PDF لائبریری اردو رسم الخط کو درست طور پر نہیں دکھا سکتی۔ CSV، JSON اور Excel اردو میں برآمد ہوتے ہیں۔",
  backToResults: "موجودہ نتائج پر واپس جائیں",
  resultsEmpty:
    "ابھی کوئی نتیجہ نہیں ہے۔ تصاویر شامل کر کے ان کا تجزیہ کریں، یا تاریخ میں محفوظ شدہ رن دیکھیں۔",
  chartsHeading: "چارٹ",
  chartsEmpty: "تصاویر کا تجزیہ ہونے کے بعد چارٹ یہاں نظر آئیں گے۔",
  chartOutcomesCaption: "اس بیچ کے نتائج",
  chartDiseaseCaption: "اس بیچ میں مرحلہ 2 کے لیبلز",
  chartConfidenceCaption: "اوسط اعتماد",
  chartOutcomesAria: "نتائج کا چارٹ",
  chartDiseaseAria: "مرحلہ 2 کے لیبلز کا چارٹ",
  chartConfidenceAria: "اوسط اعتماد کا چارٹ",
  historyHeading: "تاریخ",
  historyNote: "محفوظ شدہ رن اسی آلے پر، اسی براؤزر میں رہتے ہیں۔",
  saveRun: "یہ رن محفوظ کریں",
  deleteSavedRuns: "محفوظ شدہ رن حذف کریں",
  savedRunsHeading: "محفوظ شدہ رن",
  historyEmpty: "ابھی کوئی محفوظ شدہ رن نہیں ہے۔",
  settingsHeading: "ترتیبات",
  healthyKeywordLabel: "صحت مند کا کلیدی لفظ",
  healthyKeywordHelp:
    "مرحلہ 2 کے وہ لیبلز جن میں یہ لفظ ہو، صحت مند شمار ہوتے ہیں۔",
  lowConfLabel: "اس سے کم اعتماد پر انتباہ",
  lowConfHelp: "اس اعتماد سے کم نتائج پر انتباہ نظر آتا ہے۔",
  autoAnalyseLabel: "نئی اپ لوڈز کا خودکار تجزیہ کریں",
  howItWorks: "یہ کیسے کام کرتا ہے اور تکنیکی تفصیلات",
  pipelineHeading: "طریقہ کار",
  pipelineAlt:
    "طریقہ کار کا خاکہ: تصویر، تیاری، مرحلہ 1 کی جانچ، مرحلہ 2 کی صحت، نتیجہ",
  pipelineCaption:
    "تصویر دونوں مرحلوں سے کیسے گزرتی ہے۔ مرحلہ 2 صرف اسی وقت چلتا ہے جب مرحلہ 1 پاس ہو۔",
  step1Strong: "تصویر اندر۔",
  step1Text:
    "مکھیوں یا چھتے کے فریم کی قریبی، اچھی روشنی والی تصویر۔ تصویر آلے پر ہی رہتی ہے۔",
  step2Strong: "تیاری۔",
  step2Text:
    "درمیان سے مربع کاٹ کر 224 ضرب 224 پکسل تک چھوٹا کریں، پھر پکسل قدروں کو منفی 1 سے 1 کی حد میں لائیں۔ یہ پیشگی تیاری کام کرنے والے انفرنس کوڈ سے لی گئی ہے۔",
  step3Strong: "مرحلہ 1: جانچ۔",
  step3Text:
    "پہلا ماڈل تصویر کو لیبل دیتا ہے۔ صرف وہ لیبل پاس ہوتا ہے جو ”0“ سے شروع ہو۔ باقی سب یہیں رک جاتا ہے، اور مرحلہ 2 چھوڑا ہوا نشان زد ہوتا ہے۔",
  step4Strong: "مرحلہ 2: صحت۔",
  step4Text:
    "پاس ہونے والی تصاویر کے لیے دوسرا ماڈل چار لیبلز میں سے ایک دیتا ہے، اعتماد کی قدر اور ہر کلاس کے امکانات کے ساتھ۔",
  step5Strong: "نتیجہ۔",
  step5Text:
    "مرحلہ 1 اور مرحلہ 2 الگ الگ دکھائے جاتے ہیں، جہاں ضرورت ہو کم اعتماد کا انتباہ بھی ہوتا ہے۔ نتائج صرف فیصلے میں مدد کے لیے ہیں۔",
  realClassNames: "اصل کلاس نام",
  realClassIntro:
    "یہ فراہم کردہ دونوں لیبل فائلوں کے عین لیبلز ہیں۔ دکھائے جانے والے ناموں میں ابتدائی عدد نہیں ہوتا؛ برآمدات میں اصل لیبل رہتا ہے۔",
  tableStage: "مرحلہ",
  tableLabelExact: "لیبل (عین)",
  tableMeaning: "مطلب",
  stage1Word: "مرحلہ 1",
  stage2Word: "مرحلہ 2",
  meaningStage1Valid: "درست۔ مرحلہ 2 کی طرف جاتا ہے۔",
  meaningStage1Invalid: "غلط۔ مرحلہ 2 چھوڑ دیا جاتا ہے۔",
  meaningHealthy: "اس تصویر میں تینوں بیماریوں کی کوئی ظاہری علامت نہیں۔",
  meaningDwv: "DWV کی ظاہری علامت۔",
  meaningVarroa: "وروا مائٹس کی ظاہری علامت۔",
  meaningChalkbrood: "چاک بروڈ کی ظاہری علامت۔",
  beehiveNote:
    "نوٹ: چھتے کی تصاویر منصوبے کے مطابق مرحلہ 1 پاس کرتی ہیں، اور پھر مرحلہ 2 انہیں مکھی کی صحت کا لیبل دیتا ہے۔ یہ رویہ لیبل فائلوں سے آتا ہے اور جیسا فراہم کیا گیا تھا ویسا ہی رکھا گیا ہے۔",
  privacyNote: "آپ کی تصاویر آپ کے آلے پر جانچی جاتی ہیں اور اپ لوڈ نہیں ہوتیں۔",
  parityHeading: "براؤزر میں برابری کی جانچ",
  parityText:
    "تبدیل شدہ براؤزر ماڈلز نے 32 بغیر لیبل والی تصاویر پر اصل Python طریقہ کار کے مقابلے میں برابری کی جانچ پاس کی: مرحلہ 1 اور مرحلہ 2 تمام 32 پر متفق تھے، جانچ میں کوئی اختلاف نہیں تھا۔ برابری صرف نظاموں کے اتفاق کا نام ہے، درستگی نہیں۔ ڈیمو ماڈلز کی آزاد پیمائش ابھی باقی ہے، اور ان کے لیے درستگی کا کوئی عدد شائع نہیں کیا جاتا۔ ماڈلز کو کبھی دوبارہ تربیت نہیں دی جاتی، تبدیل نہیں کیا جاتا اور نہ بدلا جاتا ہے۔",
  parityBadge: "Chromium، Firefox اور WebKit میں برابری پاس",
  labelledBadge: "لیبل شدہ پیمائش باقی ہے",
  nextSteps: "اگلے اقدامات",
  nextModelCard: "ماڈل کارڈ: ان پٹ، حدود اور ڈیٹا",
  nextRoadmap: "روڈ میپ: تصویری جانچ کے بعد کیا آتا ہے",
  nextLearn: "سیکھیں: لیبلز کا مطلب کیا ہے",

  statusQueued: "قطار میں",
  statusProcessing: "تجزیہ جاری ہے",
  statusDone: "مکمل",
  statusError: "غلطی",
  statusDuplicate: "نقل",
  statusSkipped: "چھوڑا گیا",
  analyseThisImage: "اس تصویر کا تجزیہ کریں",
  remove: "ہٹائیں",
  chipInvalid: "غلط",
  chipHealthy: "صحت مند",
  chipDiseased: "بیمار",
  verdictInvalid: "یہ شہد کی مکھی یا چھتے کی تصویر نہیں ہے۔ مرحلہ 2 چھوڑ دیا گیا۔",
  verdictHealthy: "اس تصویر میں تینوں بیماریوں کی کوئی ظاہری علامت نہیں۔",
  verdictDiseased: (label: string) =>
    `${label} کی ممکنہ علامت۔ کسی معائنہ کار یا لیب سے تصدیق کریں۔`,
  diseaseFallback: "بیماری",
  confidenceWord: "اعتماد",
  confidenceAria: (percent: string) => `اعتماد ${percent}`,
  lowConfidenceWarning:
    "کم اعتماد۔ اس نتیجے کو خاص احتیاط سے لیں اور کسی معائنہ کار یا لیب سے تصدیق کریں۔",
  details: "تفصیلات",
  analysedAt: (when: string) => `تجزیہ ${when}`,
  invalidStage2Skipped: "غلط تصویر — مرحلہ 2 چھوڑ دیا گیا",
  allProbabilities: "تمام امکانات",
  resultLimits:
    "حدود: مرحلہ 1 بعض ایسی تصاویر زیادہ اعتماد کے ساتھ قبول کر سکتا ہے جن میں شہد کی مکھیاں نہ ہوں، اور مرحلہ 2 پاس ہونے والی تصاویر کے لیے ہمیشہ اپنے چار لیبلز میں سے ایک چنتا ہے۔ چھتے، لاروا یا مائٹس کی ایسی قریبی تصاویر مسترد ہو سکتی ہیں جن میں مکھیاں نہ ہوں۔ یہ غلطی کی ناپی ہوئی شرح نہیں ہے۔",
  downloadResultJson: "یہ نتیجہ ڈاؤن لوڈ کریں (JSON)",
  reportWrongResult: "غلط نتیجے کی رپورٹ کریں",
  emailWrongResult: "غلط نتیجہ ای میل کریں",
  wrongReportNote:
    "غلط نتیجے کی رپورٹوں کے ساتھ ایسی تصاویر منسلک نہ کریں جن میں لوگ یا مقام کی معلومات ہوں۔",
  viewingRun: (createdAt: string, modelVersion: string) =>
    `آپ ${createdAt} کا محفوظ شدہ رن دیکھ رہے ہیں (ماڈل ${modelVersion})۔ واپسی کے لیے ”موجودہ نتائج پر واپس جائیں“ استعمال کریں۔`,
  historyImages: (count: number) => `${count} تصویر(یں)`,
  modelWord: "ماڈل",
  view: "دیکھیں",
  deleteWord: "حذف کریں",
  deleteRunConfirm: "یہ محفوظ شدہ رن حذف کریں؟ یہ واپس نہیں ہو سکتا۔",
  deleteAllRunsConfirm:
    "اس آلے سے تمام محفوظ شدہ رن حذف کریں؟ یہ واپس نہیں ہو سکتا۔",
  modelNotReady:
    "ماڈل ابھی تیار نہیں ہے۔ لوڈنگ مکمل ہونے کا انتظار کریں، پھر دوبارہ کوشش کریں۔",
  nothingToAnalyse: "تجزیے کے لیے کچھ نہیں ہے۔ پہلے قطار میں تصاویر شامل کریں۔",
  analysisStopped: "تجزیہ روک دیا گیا۔",
  analysisFinished: "تجزیہ مکمل ہو گیا۔",
  skippedFile: (name: string, problem: string) => `${name} چھوڑ دی گئی: ${problem}۔`,
  addedImages: (count: number) => `${count} تصویر(یں) قطار میں شامل ہو گئیں۔`,
  sampleAddedWait: "نمونہ شامل ہو گیا۔ ماڈل تیار ہوتے ہی تجزیہ شروع ہو گا۔",
  couldNotLoadSample: (detail: string) => `نمونہ لوڈ نہیں ہو سکا: ${detail}`,
  sampleFetchFailed: (status: number) => `نمونہ حاصل نہیں ہو سکا (${status})`,
  runSaved: "رن اس آلے کی تاریخ میں محفوظ ہو گیا۔",
  couldNotSaveRun: (detail: string) => `رن محفوظ نہیں ہو سکا: ${detail}`,
  spreadsheetExportFailed: (detail: string) =>
    `اسپریڈشیٹ برآمد ناکام ہو گئی: ${detail}`,
  pdfExportFailed: (detail: string) => `PDF برآمد ناکام ہو گئی: ${detail}`,
  loadingModels: (progress: number) => `ماڈلز لوڈ ہو رہے ہیں… ${progress}%`,
  preparingDetector: "ڈیٹیکٹر تیار کیا جا رہا ہے۔",
  modelLoadingAria: "ماڈل لوڈنگ کی پیش رفت",
  modelReady: "ماڈل تیار ہے۔",
  versionWord: "ورژن",
  backendWord: "بیک اینڈ",
  unknownWord: "نامعلوم",
  analysedOnDevice: "تصاویر اسی آلے پر جانچی جاتی ہیں اور اپ لوڈ نہیں ہوتیں۔",
  modelUnavailable: "ماڈل دستیاب نہیں ہے۔",
  modelUnavailableText:
    "ڈیٹیکٹر اپنی ماڈل فائلیں لوڈ نہیں کر سکا۔ اپنا کنکشن چیک کریں، پھر دوبارہ کوشش کریں۔ ماڈل لوڈ ہونے تک کوئی پیش گوئی نہیں دکھائی جاتی۔",
  genericError: "غلطی",


  statusNew: "نئی",
  statusPending: "زیر التوا",
  statusCompleted: "مکمل",
  statusFailed: "ناکام",
  filterAll: "تمام",
  filterLabel: "حیثیت کے مطابق تصاویر فلٹر کریں",
  selectAll: "سب منتخب کریں",
  selectNone: "کوئی منتخب نہ کریں",
  invertSelection: "انتخاب الٹیں",
  selectNew: "نئی منتخب کریں",
  selectImageAria: (name: string) => `${name} منتخب کریں`,
  selectedCount: (count: number) => `${count} منتخب`,
  justAdded: "ابھی شامل کی گئی",
  itemMenu: "تصویر کے اقدامات",
  reanalyse: "دوبارہ تجزیہ کریں",
  retry: "دوبارہ کوشش کریں",
  clearAll: "سب صاف کریں",
  clearAllConfirm: "اس صفحے سے تمام تصاویر اور نتائج ہٹا دیں؟",
  clearedAll: (count: number) => `${count} تصویر(یں) ہٹا دی گئیں۔`,
  undo: "واپس لیں",
  addToCurrentRun: "موجودہ رن میں شامل کریں",
  addedToRun: (count: number) => `${count} تصویر(یں) موجودہ رن میں شامل ہو گئیں۔`,
  analyseMenuLabel: "تجزیے کے اختیارات",
  analyseNew: (count: number) => `نئی کا تجزیہ کریں (${count})`,
  analyseSelected: (count: number) => `منتخب کا تجزیہ کریں (${count})`,
  analyseNotYet: (count: number) => `ابھی تک تجزیہ نہ ہونے والی کا تجزیہ کریں (${count})`,
  analyseAllCount: (count: number) => `سب کا تجزیہ کریں (${count})`,
  reanalyseSelected: (count: number) => `منتخب کا دوبارہ تجزیہ کریں (${count})`,
  reanalyseCompleted: (count: number) => `تمام مکمل کا دوبارہ تجزیہ کریں (${count})`,
  retryFailed: (count: number) => `ناکام کی دوبارہ کوشش کریں (${count})`,
  thresholdLabel: "کلاسز دکھائیں \u2265",
  thresholdSettingLabel: "مرحلہ 2 کی کلاسز اس حد پر یا اس سے اوپر دکھائیں",
  thresholdHelp: "اس اسکور پر یا اس سے اوپر کی کلاسز ہر نتیجہ کارڈ پر درج ہوتی ہیں۔ سرفہرست پیش گوئی ہی سرکاری نتیجہ رہتی ہے۔",
  otherPossibilities: "دیگر امکانات",
  noOtherClassAbove: (threshold: string) => `کوئی اور کلاس ${threshold}% سے اوپر نہیں۔`,
  classWord: "کلاس",
  modelLabelWord: "ماڈل لیبل",
  scoreWord: "اسکور",
  noClassAbove: (threshold: string, label: string, percent: string) =>
    `کوئی کلاس ${threshold}% سے اوپر نہیں۔ قریب ترین: ${label} (${percent}%)۔`,
  strengthStrong: "مضبوط اشارہ",
  strengthPossible: "ممکن",
  strengthWeak: "کمزور اشارہ",
  predictionNotDiagnosis: "ماڈل کی پیش گوئی، تشخیص نہیں",
  scoreTooltip:
    "اس کلاس کے لیے ماڈل کا اسکور۔ یہ طبی امکان نہیں ہے، اور تربیت میں کلاسز ایک دوسرے کو خارج کرتی ہیں، اس لیے تقسیم شدہ اسکور کئی تصدیق شدہ بیماریوں کے بجائے غیر یقینی صورتحال ظاہر کرتا ہے۔",
  scoreTooltipLabel: "اس اسکور کا مطلب",
  reanalysedAt: (when: string) => `دوبارہ تجزیہ ${when}`,
  chartCountLabel: "گنتی:",
  chartCountTop: "سرفہرست پیش گوئی",
  chartCountAbove: "حد سے اوپر تمام کلاسز",
  exportTopPrediction: "سرفہرست پیش گوئی",
  exportTopScore: "سرفہرست اسکور",
  exportClassesAbove: "حد سے اوپر کلاسز",
  exportThresholdUsed: "استعمال شدہ حد",
  exportPdfClassesAbove: (threshold: string, list: string) =>
    `Classes at or above ${threshold}%: ${list}`,
  queueEmptyFiltered: "اس حیثیت کی کوئی تصویر نہیں ہے۔",
  photoUnreadable: "یہ تصویر پڑھی نہیں جا سکی؛ کوئی اور تصویر آزمائیں",
  photoTooLarge:
    "یہ تصویر بہت بڑی ہے؛ چھوٹی تصویر آزمائیں (تقریباً 20 میگا پکسل تک)",
  onlyImageTypes: "صرف JPEG، PNG اور WebP تصاویر قبول کی جاتی ہیں",
  largerThan20Mb: "20 MB سے بڑی",
  duplicateError: "قطار میں پہلے سے موجود تصویر کی نقل۔",
  fileUnavailable: "فائل اب دستیاب نہیں ہے۔",

  workerChecking: "ماڈل فائلوں کی جانچ ہو رہی ہے",
  workerLoadingTf: "TensorFlow.js لوڈ ہو رہا ہے",
  workerChoosingBackend: "تیز ترین دستیاب بیک اینڈ منتخب کیا جا رہا ہے",
  workerLoadingStage1: "مرحلہ 1 کا ماڈل لوڈ ہو رہا ہے",
  workerLoadingStage2: "مرحلہ 2 کا ماڈل لوڈ ہو رہا ہے",
  workerLoadingStage1Backend: (backend: string) =>
    `مرحلہ 1 کا ماڈل لوڈ ہو رہا ہے (${backend})`,

  modelFilesNotFound: "اس سائٹ پر ماڈل فائلیں نہیں ملیں۔",
  modelFilesFailed: (detail: string) =>
    `ماڈل فائلیں مل گئیں لیکن لوڈ نہیں ہو سکیں: ${detail}`,
  modelNotLoaded: "ماڈل لوڈ نہیں ہوا۔",
  analysisFailed: (detail: string) => `تجزیہ ناکام ہو گیا: ${detail}`,
  preprocessingFailed: (detail: string) => `پیشگی تیاری ناکام ہو گئی: ${detail}`,
  pixelHookTestOnly: "پکسل ہک صرف ٹیسٹ بلڈز میں دستیاب ہے۔",
  workerFailedStart: "انفرنس ورکر شروع نہیں ہو سکا۔",
  analysisTimeout: "تجزیہ 120 سیکنڈ کے بعد وقت سے باہر ہو گیا۔",
  preprocessingTimeout: "پیشگی تیاری 120 سیکنڈ کے بعد وقت سے باہر ہو گئی۔",
  canvasUnavailable: "2D کینوس کا سیاق دستیاب نہیں ہے۔",
  passthroughSize: (size: string, width: string, height: string) =>
    `Passthrough کے لیے ${size}x${size} تصویر درکار ہے، ${width}x${height} ملی۔`,

  chartHealthy: "صحت مند",
  chartDiseased: "بیمار",
  chartInvalidImage: "غلط تصویر",
  chartImages: "تصاویر",
  chartStage1Avg: "مرحلہ 1 (اوسط)",
  chartStage2Avg: "مرحلہ 2 (اوسط)",
  chartAverageConfidence: "اوسط اعتماد",

  exportFile: "فائل",
  exportAnalysed: "تجزیہ کا وقت",
  exportStage1Label: "مرحلہ 1 کا لیبل",
  exportStage1Confidence: "مرحلہ 1 کا اعتماد",
  exportValidImage: "درست شہد کی مکھی کی تصویر",
  exportStage2Label: "مرحلہ 2 کا لیبل",
  exportStage2Confidence: "مرحلہ 2 کا اعتماد",
  exportYes: "ہاں",
  exportNo: "نہیں",
  exportSkippedInvalid: "چھوڑا گیا (غلط تصویر)",
  exportTool: "ApisSight ڈیٹیکٹر",
  exportCsvTitle: (modelVersion: string, exportedAt: string) =>
    `# ApisSight ڈیٹیکٹر کے نتائج — ماڈل ${modelVersion} — برآمد ${exportedAt}`,
  exportNotice:
    "صرف فیصلے میں مدد کے لیے۔ کسی مستند معائنہ کار یا لیب سے تصدیق کریں۔",
  exportJsonToolKey: "ٹول",
  exportJsonModelKey: "ماڈل ورژن",
  exportJsonExportedKey: "برآمد کا وقت",
  exportJsonNoticeKey: "نوٹس",
  exportJsonItemsKey: "اندراجات",
  exportSheetResults: "نتائج",
  exportSheetAbout: "معلومات",
  exportMetaTool: "ٹول",
  exportMetaModel: "ماڈل ورژن",
  exportMetaExported: "برآمد کا وقت",
  exportMetaNotice: "نوٹس",
  exportPdfTitle: "ApisSight detector results",
  exportPdfModelExported: (modelVersion: string, exportedAt: string) =>
    `Model: ${modelVersion}  •  Exported: ${exportedAt}`,
  exportPdfStage1: (label: string, percent: string, valid: boolean) =>
    `Stage 1: ${label} (${percent}%) — ${valid ? "valid" : "invalid image"}`,
  exportPdfStage2Skipped: "Stage 2: skipped (invalid image)",
  exportPdfStage2: (label: string, percent: string) =>
    `Stage 2: ${label} (${percent}%)`,
  exportPdfAnalysed: (when: string) => `Analysed: ${when}`,
};

const STRINGS: Record<DetectorLang, DetectorStrings> = { en, de, ur };

export function getDetectorStrings(
  lang: DetectorLang | string | null | undefined,
): DetectorStrings {
  return STRINGS[normalizeDetectorLang(lang)];
}

/**
 * Display names for the model labels. Keys are the display label (leading
 * index stripped, as stored in HistoryItem) and the raw label; both map to
 * the same localised name. Unknown labels fall back to the label itself so
 * a future labels file can never blank the UI. Data and exports always
 * keep the original label untouched.
 */
const STAGE1_LABELS: Record<DetectorLang, Record<string, string>> = {
  en: {
    "Honey Bee or Beehive": "Honey Bee or Beehive",
    "0 Honey Bee or Beehive": "Honey Bee or Beehive",
    "Not Honey Bee or Not Beehive": "Not Honey Bee or Not Beehive",
    "1 Not Honey Bee or Not Beehive": "Not Honey Bee or Not Beehive",
  },
  de: {
    "Honey Bee or Beehive": "Honigbiene oder Bienenstock",
    "0 Honey Bee or Beehive": "Honigbiene oder Bienenstock",
    "Not Honey Bee or Not Beehive": "Keine Honigbiene oder kein Bienenstock",
    "1 Not Honey Bee or Not Beehive": "Keine Honigbiene oder kein Bienenstock",
  },
  ur: {
    "Honey Bee or Beehive": "شہد کی مکھی یا چھتا",
    "0 Honey Bee or Beehive": "شہد کی مکھی یا چھتا",
    "Not Honey Bee or Not Beehive": "شہد کی مکھی یا چھتا نہیں",
    "1 Not Honey Bee or Not Beehive": "شہد کی مکھی یا چھتا نہیں",
  },
};

const STAGE2_LABELS: Record<DetectorLang, Record<string, string>> = {
  en: {
    "Healthy Honey Bee or Healthy Beehive": "Healthy Honey Bee or Healthy Beehive",
    "0 Healthy Honey Bee or Healthy Beehive": "Healthy Honey Bee or Healthy Beehive",
    "Deformed Wing Virus (DWV)": "Deformed Wing Virus (DWV)",
    "1 Deformed Wing Virus (DWV)": "Deformed Wing Virus (DWV)",
    "Varroa Mite Infestation": "Varroa Mite Infestation",
    "2 Varroa Mite Infestation": "Varroa Mite Infestation",
    "Chalkbrood Disease": "Chalkbrood Disease",
    "3 Chalkbrood Disease": "Chalkbrood Disease",
  },
  de: {
    "Healthy Honey Bee or Healthy Beehive": "Gesund",
    "0 Healthy Honey Bee or Healthy Beehive": "Gesund",
    "Deformed Wing Virus (DWV)": "Flügeldeformationsvirus (DWV)",
    "1 Deformed Wing Virus (DWV)": "Flügeldeformationsvirus (DWV)",
    "Varroa Mite Infestation": "Varroa-Milbenbefall",
    "2 Varroa Mite Infestation": "Varroa-Milbenbefall",
    "Chalkbrood Disease": "Kalkbrut",
    "3 Chalkbrood Disease": "Kalkbrut",
  },
  ur: {
    "Healthy Honey Bee or Healthy Beehive": "صحت مند",
    "0 Healthy Honey Bee or Healthy Beehive": "صحت مند",
    "Deformed Wing Virus (DWV)": "پروں کی خرابی کا وائرس (DWV)",
    "1 Deformed Wing Virus (DWV)": "پروں کی خرابی کا وائرس (DWV)",
    "Varroa Mite Infestation": "وروا مائٹ کا حملہ",
    "2 Varroa Mite Infestation": "وروا مائٹ کا حملہ",
    "Chalkbrood Disease": "چاک بروڈ",
    "3 Chalkbrood Disease": "چاک بروڈ",
  },
};

export function localizeStageLabel(
  stage: 1 | 2,
  label: string,
  lang: DetectorLang | string | null | undefined,
): string {
  const table = stage === 1 ? STAGE1_LABELS : STAGE2_LABELS;
  return table[normalizeDetectorLang(lang)][label] ?? label;
}

/**
 * Map an English worker progress message to the page language. The worker
 * itself is untouched; unknown messages pass through unchanged.
 */
export function localizeWorkerMessage(
  message: string | undefined,
  lang: DetectorLang | string | null | undefined,
): string | undefined {
  if (!message) return message;
  const s = getDetectorStrings(lang);
  switch (message) {
    case "Checking model files":
      return s.workerChecking;
    case "Loading TensorFlow.js":
      return s.workerLoadingTf;
    case "Choosing the fastest available backend":
      return s.workerChoosingBackend;
    case "Loading Stage 1 model":
      return s.workerLoadingStage1;
    case "Loading Stage 2 model":
      return s.workerLoadingStage2;
    default: {
      const backend = /^Loading Stage 1 model \((.+)\)$/.exec(message);
      if (backend) return s.workerLoadingStage1Backend(backend[1]);
      return message;
    }
  }
}

/**
 * Map an English worker/client/queue error message to the page language.
 * Known messages and known prefixes are translated; an unknown technical
 * detail after a known prefix (for example a TensorFlow.js error) is kept
 * verbatim after the localised prefix rather than hidden. English passes
 * through unchanged so existing behaviour and tests are untouched.
 */
export function localizeErrorMessage(
  message: string,
  lang: DetectorLang | string | null | undefined,
): string {
  const code = normalizeDetectorLang(lang);
  if (code === "en" || !message) return message;
  const s = STRINGS[code];

  const exact: Record<string, string> = {
    "Model files not found on this site.": s.modelFilesNotFound,
    "Model not loaded.": s.modelNotLoaded,
    "Pixel hook is available in test builds only.": s.pixelHookTestOnly,
    "The inference worker failed to start.": s.workerFailedStart,
    "Analysis timed out after 120 seconds.": s.analysisTimeout,
    "Preprocessing timed out after 120 seconds.": s.preprocessingTimeout,
    "2D canvas context unavailable.": s.canvasUnavailable,
    "Duplicate of an image already in the queue.": s.duplicateError,
    "File no longer available.": s.fileUnavailable,
    "this photo could not be read; try another image": s.photoUnreadable,
    "this photo is too large; try a smaller one (up to about 20 megapixels)":
      s.photoTooLarge,
    "only JPEG, PNG, and WebP images are accepted": s.onlyImageTypes,
    "larger than 20 MB": s.largerThan20Mb,
  };
  if (Object.hasOwn(exact, message)) return exact[message];

  const passthrough =
    /^Passthrough needs a (\d+)x\1 image, got (\d+)x(\d+)\.$/.exec(message);
  if (passthrough) return s.passthroughSize(passthrough[1], passthrough[2], passthrough[3]);

  const sampleFetch = /^sample fetch failed \((\d+)\)$/.exec(message);
  if (sampleFetch) return s.sampleFetchFailed(Number(sampleFetch[1]));

  const prefixes: Array<[string, (detail: string) => string]> = [
    ["Model files found but failed to load: ", s.modelFilesFailed],
    ["Analysis failed: ", s.analysisFailed],
    ["Preprocessing failed: ", s.preprocessingFailed],
  ];
  for (const [prefix, wrap] of prefixes) {
    if (message.startsWith(prefix)) {
      return wrap(localizeErrorMessage(message.slice(prefix.length), code));
    }
  }
  return message;
}
