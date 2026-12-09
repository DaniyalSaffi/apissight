/**
 * Reported project results, published by owner decision of 2026-11-12.
 * Every figure below was verified against the report text or the project
 * poster, and carries its exact source. Figures describe the project AS
 * REPORTED. They do NOT describe the two supplied demo models, which have
 * not been measured yet. See the Research page for the full framing.
 *
 * Withheld by owner decision: three values that also appear in the report's
 * literature review as other researchers' results. They are NOT printed
 * anywhere in this file or on the site. They stay withheld until the owner
 * confirms in writing that each was independently measured in this project
 * and on which test set. Do not add them back without that confirmation.
 * Processing-time figures are never published (owner decision, 2026-11-12).
 * No counting-model version number is shown anywhere (owner decision).
 */

export interface ReportedResult {
  figure: string;
  value: string;
  measures: string;
  source: string;
  /** Shown in the headline block first; all other rows sit in collapsed
   * chapter sections. Headline rows are the most conservative,
   * independently tested figures (owner decision, 2026-11-12). */
  headline?: boolean;
}

export interface ReportedResultGroup {
  group: string;
  note: string | null;
  rows: ReportedResult[];
}

export const reportedResults: ReportedResultGroup[] = [
  {
    group: "Final report, Chapter 4 — method and model design",
    note: "Table 4.3 and Table 4.5 each contain values withheld under the rule above. Only the values shown here are published from those tables.",
    rows: [
      { figure: "Binary classifier, precision", value: "97.2%", measures: "Share of photos labelled bee/hive that were actually bee/hive, in the binary classifier check.", source: "Report, Table 4.3 (Ch. 4)" },
      { figure: "Binary classifier, recall", value: "95.9%", measures: "Share of actual bee/hive photos the binary classifier found.", source: "Report, Table 4.3 (Ch. 4)" },
      { figure: "Binary classifier, F1 score", value: "96.5%", measures: "Combined precision/recall score for the binary classifier.", source: "Report, Table 4.3 (Ch. 4)" },
      { figure: "Varroa detection rate", value: "91.3%", measures: "Visible mites detected in high-quality images.", source: "Report, §4.5.2 (Ch. 4)" },
      { figure: "Varroa false positive rate", value: "3.7%", measures: "Share of mite-free cases wrongly flagged as Varroa.", source: "Report, §4.5.2 (Ch. 4)" },
      { figure: "Deformed wing sensitivity", value: "87.9%", measures: "Obvious wing deformities detected.", source: "Report, §4.5.2 (Ch. 4)" },
      { figure: "Deformed wing specificity", value: "93.4%", measures: "Healthy wings correctly identified as healthy.", source: "Report, §4.5.2 (Ch. 4)" },
      { figure: "Chalkbrood recognition rate", value: "89.7%", measures: "Chalkbrood-affected cells identified.", source: "Report, §4.5.2 (Ch. 4)" },
      { figure: "Chalkbrood false discovery rate", value: "4.2%", measures: "Share of chalkbrood flags that were wrong.", source: "Report, §4.5.2 (Ch. 4)" },
      { figure: "Counting, mean absolute error", value: "±8.3 bees", measures: "Average counting error for populations under 200 bees.", source: "Report, Table 4.5 (Ch. 4)" },
      { figure: "Counting, detection recall", value: "91.2%", measures: "Share of visible bees identified in counting.", source: "Report, Table 4.5 (Ch. 4)" },
    ],
  },
  {
    group: "Final report, Chapter 5 — results and comparison",
    note: "The MobileNet disease-detection row of Table 5.1 is withheld under the rule above. Counting-model rows are shown without a version number.",
    rows: [
      { figure: "Population analysis accuracy (MobileNet)", value: "90.0%", measures: "Accuracy on the bee population analysis task.", source: "Report, Table 5.1 (Ch. 5)" },
      { figure: "Population analysis precision (MobileNet)", value: "88.5%", measures: "Precision on the bee population analysis task.", source: "Report, Table 5.1 (Ch. 5)" },
      { figure: "Population analysis recall (MobileNet)", value: "91.2%", measures: "Recall on the bee population analysis task.", source: "Report, Table 5.1 (Ch. 5)" },
      { figure: "Disease detection accuracy (YOLO-based)", value: "92.0%", measures: "Accuracy on the disease detection task.", source: "Report, Table 5.1 (Ch. 5)" },
      { figure: "Disease detection precision (YOLO-based)", value: "90.8%", measures: "Precision on the disease detection task.", source: "Report, Table 5.1 (Ch. 5)" },
      { figure: "Disease detection recall (YOLO-based)", value: "93.1%", measures: "Recall on the disease detection task.", source: "Report, Table 5.1 (Ch. 5)" },
      { figure: "Varroa Mites accuracy (MobileNet)", value: "89.2%", measures: "Per-category accuracy, 1,247 samples.", source: "Report, Table 5.3 (Ch. 5)" },
      { figure: "Varroa Mites accuracy (YOLO-based)", value: "94.5%", measures: "Per-category accuracy, 1,247 samples.", source: "Report, Table 5.3 (Ch. 5)" },
      { figure: "Chalkbrood accuracy (MobileNet)", value: "83.7%", measures: "Per-category accuracy, 567 samples.", source: "Report, Table 5.3 (Ch. 5)" },
      { figure: "Chalkbrood accuracy (YOLO-based)", value: "88.9%", measures: "Per-category accuracy, 567 samples.", source: "Report, Table 5.3 (Ch. 5)" },
      { figure: "Deformed Wing Disease accuracy (MobileNet)", value: "86.4%", measures: "Per-category accuracy, 792 samples.", source: "Report, Table 5.3 (Ch. 5)" },
      { figure: "Deformed Wing Disease accuracy (YOLO-based)", value: "91.3%", measures: "Per-category accuracy, 792 samples.", source: "Report, Table 5.3 (Ch. 5)" },
      { figure: "Healthy Bees accuracy (MobileNet)", value: "95.8%", measures: "Per-category accuracy, 2,103 samples.", source: "Report, Table 5.3 (Ch. 5)" },
      { figure: "Healthy Bees accuracy (YOLO-based)", value: "96.7%", measures: "Per-category accuracy, 2,103 samples.", source: "Report, Table 5.3 (Ch. 5)" },
      { figure: "Cross-validation, population analysis", value: "89.8% (±1.2%)", measures: "5-fold cross-validation mean and standard deviation.", source: "Report, §5.8.1 (Ch. 5)" },
      { figure: "Cross-validation, disease detection (MobileNet)", value: "86.5% (±1.8%)", measures: "5-fold cross-validation mean and standard deviation.", source: "Report, §5.8.1 (Ch. 5)" },
      { figure: "Cross-validation, disease detection (YOLO-based)", value: "91.7% (±1.4%)", measures: "5-fold cross-validation mean and standard deviation.", source: "Report, §5.8.1 (Ch. 5)" },
    ],
  },
  {
    group: "Final report, Chapter 11 — prototype testing",
    note: "Chapter 11 describes prototype-stage testing on a smaller dataset than Chapter 4. Its figures differ from Chapters 4 and 5. Both sets are shown, with sources, rather than merged.",
    rows: [
      { figure: "Varroa Mite accuracy", value: "87.3%", measures: "Per-category accuracy in prototype testing.", source: "Report, Table 11.1 (§11.4.2, Ch. 11)" },
      { figure: "Varroa Mite precision", value: "89.1%", measures: "Per-category precision in prototype testing.", source: "Report, Table 11.1 (§11.4.2, Ch. 11)" },
      { figure: "Varroa Mite recall", value: "85.2%", measures: "Per-category recall in prototype testing.", source: "Report, Table 11.1 (§11.4.2, Ch. 11)" },
      { figure: "Deformed Wing Disease accuracy", value: "82.7%", measures: "Per-category accuracy in prototype testing.", source: "Report, Table 11.1 (§11.4.2, Ch. 11)" },
      { figure: "Deformed Wing Disease precision", value: "84.5%", measures: "Per-category precision in prototype testing.", source: "Report, Table 11.1 (§11.4.2, Ch. 11)" },
      { figure: "Deformed Wing Disease recall", value: "81.3%", measures: "Per-category recall in prototype testing.", source: "Report, Table 11.1 (§11.4.2, Ch. 11)" },
      { figure: "Chalkbrood accuracy", value: "85.9%", measures: "Per-category accuracy in prototype testing.", source: "Report, Table 11.1 (§11.4.2, Ch. 11)" },
      { figure: "Chalkbrood precision", value: "88.2%", measures: "Per-category precision in prototype testing.", source: "Report, Table 11.1 (§11.4.2, Ch. 11)" },
      { figure: "Chalkbrood recall", value: "83.7%", measures: "Per-category recall in prototype testing.", source: "Report, Table 11.1 (§11.4.2, Ch. 11)" },
      { figure: "Healthy Bees accuracy", value: "91.4%", measures: "Per-category accuracy in prototype testing.", source: "Report, Table 11.1 (§11.4.2, Ch. 11)" },
      { figure: "Healthy Bees precision", value: "92.8%", measures: "Per-category precision in prototype testing.", source: "Report, Table 11.1 (§11.4.2, Ch. 11)" },
      { figure: "Healthy Bees recall", value: "90.1%", measures: "Per-category recall in prototype testing.", source: "Report, Table 11.1 (§11.4.2, Ch. 11)" },
      { figure: "Overall average accuracy", value: "86.8%", measures: "Overall average across categories in prototype testing.", source: "Report, Table 11.1 (§11.4.2, Ch. 11)" },
      { figure: "Overall average precision", value: "88.7%", measures: "Overall average precision in prototype testing.", source: "Report, Table 11.1 (§11.4.2, Ch. 11)" },
      { figure: "Overall average recall", value: "85.1%", measures: "Overall average recall in prototype testing.", source: "Report, Table 11.1 (§11.4.2, Ch. 11)" },
      { figure: "Cross-validation average accuracy", value: "86.2% (±3.4%)", measures: "5-fold cross-validation on training data.", source: "Report, §11.4.3 (Ch. 11)", headline: true },
      { figure: "Real-image accuracy", value: "79.3%", measures: "Accuracy on 200 new bee images not in the training set.", source: "Report, §11.4.3 (Ch. 11)", headline: true },
      { figure: "Expert agreement", value: "76%", measures: "Agreement with expert assessments on 50 sample predictions.", source: "Report, §11.4.3 (Ch. 11)", headline: true },
      { figure: "Counting, average error", value: "±12 bees", measures: "Average counting error for populations up to 200.", source: "Report, Ch. 11, counting text following Table 11.1" },
      { figure: "Counting, mean absolute percentage error", value: "11.5%", measures: "Counting error as a percentage.", source: "Report, Ch. 11, counting text following Table 11.1" },
      { figure: "Expert validation agreement", value: "72%", measures: "Agreement between system and expert assessment, 40 images (25 with known disease conditions, 15 healthy hives).", source: "Report, §11.8.1 (Ch. 11)", headline: true },
      { figure: "Expert validation agreement, clear cases", value: "84%", measures: "Agreement on clear, obvious cases.", source: "Report, §11.8.1 (Ch. 11)", headline: true },
      { figure: "Expert validation agreement, subtle cases", value: "58%", measures: "Agreement on subtle or early-stage disease cases.", source: "Report, §11.8.1 (Ch. 11)", headline: true },
      { figure: "Field image processing success", value: "94%", measures: "Share of 50 real apiary images processed successfully; 3 failed on quality.", source: "Report, §11.8.2 (Ch. 11)" },
      { figure: "Manual inspection accuracy (experienced inspector)", value: "95%+", measures: "Manual accuracy in the manual-vs-automated comparison.", source: "Report, §11.9.1 (Ch. 11)" },
    ],
  },
  {
    group: "Final report, Chapter 12 — conclusions",
    note: "Chapter 12 restates three summary figures. Its disease-detection figure is withheld under the rule above. Note that Chapter 12 assigns the population and classification figures differently from Chapter 5; both wordings are shown with their sources and are not merged.",
    rows: [
      { figure: "Bee classification accuracy", value: "90%", measures: "Distinguishing bees from other objects, as summarised in the conclusions.", source: "Report, §12.2 (Ch. 12)" },
      { figure: "Population analysis accuracy", value: "92%", measures: "Population analysis, as summarised in the conclusions.", source: "Report, §12.2 (Ch. 12)" },
    ],
  },
  {
    group: "Final-year project poster — showcase summary",
    note: "The poster itself is not published on this site (permissions and other conflicts unresolved). Its figures are transcribed here with sources. The poster's disease-classification figure is withheld under the rule above.",
    rows: [
      { figure: "Bee-or-not-bee classification", value: "90%", measures: "Results chart on the poster, bee-or-not-bee bar.", source: "FYP poster, results chart" },
      { figure: "Bee counting", value: "92%", measures: "Results chart on the poster, bee-count bar.", source: "FYP poster, results chart" },
      { figure: "Disease detection and localization (YOLO-based)", value: "92%", measures: "Accuracy in disease detection and localization, as worded in the poster abstract.", source: "FYP poster, abstract" },
      { figure: "Precision, as worded on the poster", value: "90%+", measures: "Poster abstract wording: 90% plus precision. No test set is stated on the poster.", source: "FYP poster, abstract" },
    ],
  },
];

/**
 * Localised reported results (D3). DE formal "Sie" where addressed, UR
 * Western digits. Drafts under the existing needsReview behaviour.
 * Only figure/measures/source/group/note text is translated; `value` and
 * `headline` are zipped from the English rows above so every number stays
 * byte-identical (only the unit word "bees" is localised). Row order must
 * match `reportedResults` exactly.
 */
type LocalisedGroup = {
  group: string;
  note: string | null;
  rows: Array<[figure: string, measures: string, source: string]>;
};

const reportedResultsDe: LocalisedGroup[] = [
  {
    group: "Abschlussbericht, Kapitel 4 — Methode und Modelldesign",
    note: "Tabelle 4.3 und Tabelle 4.5 enthalten jeweils Werte, die nach der obigen Regel zurückgehalten werden. Aus diesen Tabellen werden nur die hier gezeigten Werte veröffentlicht.",
    rows: [
      ["Binärer Klassifikator, Präzision", "Anteil der als Biene/Bienenstock gekennzeichneten Fotos, die tatsächlich Biene/Bienenstock waren, in der Prüfung des binären Klassifikators.", "Bericht, Tabelle 4.3 (Kap. 4)"],
      ["Binärer Klassifikator, Recall", "Anteil der tatsächlichen Bienen-/Bienenstockfotos, die der binäre Klassifikator fand.", "Bericht, Tabelle 4.3 (Kap. 4)"],
      ["Binärer Klassifikator, F1-Wert", "Kombinierter Präzisions-/Recall-Wert für den binären Klassifikator.", "Bericht, Tabelle 4.3 (Kap. 4)"],
      ["Varroa-Erkennungsrate", "Sichtbare Milben, die in hochwertigen Bildern erkannt wurden.", "Bericht, §4.5.2 (Kap. 4)"],
      ["Varroa-Falsch-Positiv-Rate", "Anteil milbenfreier Fälle, die fälschlich als Varroa markiert wurden.", "Bericht, §4.5.2 (Kap. 4)"],
      ["Sensitivität bei Flügeldeformation", "Erkannte offensichtliche Flügeldeformationen.", "Bericht, §4.5.2 (Kap. 4)"],
      ["Spezifität bei Flügeldeformation", "Gesunde Flügel, die korrekt als gesund erkannt wurden.", "Bericht, §4.5.2 (Kap. 4)"],
      ["Kalkbrut-Erkennungsrate", "Erkannte von Kalkbrut betroffene Zellen.", "Bericht, §4.5.2 (Kap. 4)"],
      ["Kalkbrut-Falschentdeckungsrate", "Anteil der Kalkbrut-Markierungen, die falsch waren.", "Bericht, §4.5.2 (Kap. 4)"],
      ["Zählung, mittlerer absoluter Fehler", "Durchschnittlicher Zählfehler bei Populationen unter 200 Bienen.", "Bericht, Tabelle 4.5 (Kap. 4)"],
      ["Zählung, Erkennungs-Recall", "Anteil der sichtbaren Bienen, die bei der Zählung erkannt wurden.", "Bericht, Tabelle 4.5 (Kap. 4)"],
    ],
  },
  {
    group: "Abschlussbericht, Kapitel 5 — Ergebnisse und Vergleich",
    note: "Die Zeile zur MobileNet-Krankheitserkennung in Tabelle 5.1 wird nach der obigen Regel zurückgehalten. Zeilen zu Zählmodellen werden ohne Versionsnummer gezeigt.",
    rows: [
      ["Genauigkeit der Populationsanalyse (MobileNet)", "Genauigkeit bei der Aufgabe der Bienenpopulationsanalyse.", "Bericht, Tabelle 5.1 (Kap. 5)"],
      ["Präzision der Populationsanalyse (MobileNet)", "Präzision bei der Aufgabe der Bienenpopulationsanalyse.", "Bericht, Tabelle 5.1 (Kap. 5)"],
      ["Recall der Populationsanalyse (MobileNet)", "Recall bei der Aufgabe der Bienenpopulationsanalyse.", "Bericht, Tabelle 5.1 (Kap. 5)"],
      ["Genauigkeit der Krankheitserkennung (YOLO-basiert)", "Genauigkeit bei der Aufgabe der Krankheitserkennung.", "Bericht, Tabelle 5.1 (Kap. 5)"],
      ["Präzision der Krankheitserkennung (YOLO-basiert)", "Präzision bei der Aufgabe der Krankheitserkennung.", "Bericht, Tabelle 5.1 (Kap. 5)"],
      ["Recall der Krankheitserkennung (YOLO-basiert)", "Recall bei der Aufgabe der Krankheitserkennung.", "Bericht, Tabelle 5.1 (Kap. 5)"],
      ["Genauigkeit Varroa-Milben (MobileNet)", "Genauigkeit je Kategorie, 1,247 Proben.", "Bericht, Tabelle 5.3 (Kap. 5)"],
      ["Genauigkeit Varroa-Milben (YOLO-basiert)", "Genauigkeit je Kategorie, 1,247 Proben.", "Bericht, Tabelle 5.3 (Kap. 5)"],
      ["Genauigkeit Kalkbrut (MobileNet)", "Genauigkeit je Kategorie, 567 Proben.", "Bericht, Tabelle 5.3 (Kap. 5)"],
      ["Genauigkeit Kalkbrut (YOLO-basiert)", "Genauigkeit je Kategorie, 567 Proben.", "Bericht, Tabelle 5.3 (Kap. 5)"],
      ["Genauigkeit Flügeldeformationskrankheit (MobileNet)", "Genauigkeit je Kategorie, 792 Proben.", "Bericht, Tabelle 5.3 (Kap. 5)"],
      ["Genauigkeit Flügeldeformationskrankheit (YOLO-basiert)", "Genauigkeit je Kategorie, 792 Proben.", "Bericht, Tabelle 5.3 (Kap. 5)"],
      ["Genauigkeit Gesunde Bienen (MobileNet)", "Genauigkeit je Kategorie, 2,103 Proben.", "Bericht, Tabelle 5.3 (Kap. 5)"],
      ["Genauigkeit Gesunde Bienen (YOLO-basiert)", "Genauigkeit je Kategorie, 2,103 Proben.", "Bericht, Tabelle 5.3 (Kap. 5)"],
      ["Kreuzvalidierung, Populationsanalyse", "Mittelwert und Standardabweichung der 5-fachen Kreuzvalidierung.", "Bericht, §5.8.1 (Kap. 5)"],
      ["Kreuzvalidierung, Krankheitserkennung (MobileNet)", "Mittelwert und Standardabweichung der 5-fachen Kreuzvalidierung.", "Bericht, §5.8.1 (Kap. 5)"],
      ["Kreuzvalidierung, Krankheitserkennung (YOLO-basiert)", "Mittelwert und Standardabweichung der 5-fachen Kreuzvalidierung.", "Bericht, §5.8.1 (Kap. 5)"],
    ],
  },
  {
    group: "Abschlussbericht, Kapitel 11 — Prototyp-Tests",
    note: "Kapitel 11 beschreibt Tests im Prototypstadium auf einem kleineren Datensatz als Kapitel 4. Seine Zahlen unterscheiden sich von Kapitel 4 und 5. Beide Sätze werden mit Quellen gezeigt, statt zusammengeführt zu werden.",
    rows: [
      ["Genauigkeit Varroa-Milbe", "Genauigkeit je Kategorie in Prototyp-Tests.", "Bericht, Tabelle 11.1 (§11.4.2, Kap. 11)"],
      ["Präzision Varroa-Milbe", "Präzision je Kategorie in Prototyp-Tests.", "Bericht, Tabelle 11.1 (§11.4.2, Kap. 11)"],
      ["Recall Varroa-Milbe", "Recall je Kategorie in Prototyp-Tests.", "Bericht, Tabelle 11.1 (§11.4.2, Kap. 11)"],
      ["Genauigkeit Flügeldeformationskrankheit", "Genauigkeit je Kategorie in Prototyp-Tests.", "Bericht, Tabelle 11.1 (§11.4.2, Kap. 11)"],
      ["Präzision Flügeldeformationskrankheit", "Präzision je Kategorie in Prototyp-Tests.", "Bericht, Tabelle 11.1 (§11.4.2, Kap. 11)"],
      ["Recall Flügeldeformationskrankheit", "Recall je Kategorie in Prototyp-Tests.", "Bericht, Tabelle 11.1 (§11.4.2, Kap. 11)"],
      ["Genauigkeit Kalkbrut", "Genauigkeit je Kategorie in Prototyp-Tests.", "Bericht, Tabelle 11.1 (§11.4.2, Kap. 11)"],
      ["Präzision Kalkbrut", "Präzision je Kategorie in Prototyp-Tests.", "Bericht, Tabelle 11.1 (§11.4.2, Kap. 11)"],
      ["Recall Kalkbrut", "Recall je Kategorie in Prototyp-Tests.", "Bericht, Tabelle 11.1 (§11.4.2, Kap. 11)"],
      ["Genauigkeit Gesunde Bienen", "Genauigkeit je Kategorie in Prototyp-Tests.", "Bericht, Tabelle 11.1 (§11.4.2, Kap. 11)"],
      ["Präzision Gesunde Bienen", "Präzision je Kategorie in Prototyp-Tests.", "Bericht, Tabelle 11.1 (§11.4.2, Kap. 11)"],
      ["Recall Gesunde Bienen", "Recall je Kategorie in Prototyp-Tests.", "Bericht, Tabelle 11.1 (§11.4.2, Kap. 11)"],
      ["Gesamtgenauigkeit im Durchschnitt", "Gesamtdurchschnitt über die Kategorien in Prototyp-Tests.", "Bericht, Tabelle 11.1 (§11.4.2, Kap. 11)"],
      ["Gesamtpräzision im Durchschnitt", "Gesamtpräzision im Durchschnitt in Prototyp-Tests.", "Bericht, Tabelle 11.1 (§11.4.2, Kap. 11)"],
      ["Gesamt-Recall im Durchschnitt", "Gesamt-Recall im Durchschnitt in Prototyp-Tests.", "Bericht, Tabelle 11.1 (§11.4.2, Kap. 11)"],
      ["Durchschnittliche Genauigkeit der Kreuzvalidierung", "5-fache Kreuzvalidierung auf Trainingsdaten.", "Bericht, §11.4.3 (Kap. 11)"],
      ["Genauigkeit bei echten Bildern", "Genauigkeit bei 200 neuen Bienenbildern, die nicht im Trainingsdatensatz waren.", "Bericht, §11.4.3 (Kap. 11)"],
      ["Übereinstimmung mit Fachleuten", "Übereinstimmung mit Bewertungen von Fachleuten bei 50 Beispielvorhersagen.", "Bericht, §11.4.3 (Kap. 11)"],
      ["Zählung, durchschnittlicher Fehler", "Durchschnittlicher Zählfehler bei Populationen bis 200.", "Bericht, Kap. 11, Zähltext nach Tabelle 11.1"],
      ["Zählung, mittlerer absoluter prozentualer Fehler", "Zählfehler als Prozentsatz.", "Bericht, Kap. 11, Zähltext nach Tabelle 11.1"],
      ["Übereinstimmung bei der Validierung durch Fachleute", "Übereinstimmung zwischen System und Bewertung durch Fachleute, 40 Bilder (25 mit bekannten Krankheitszuständen, 15 gesunde Beuten).", "Bericht, §11.8.1 (Kap. 11)"],
      ["Übereinstimmung bei der Validierung durch Fachleute, klare Fälle", "Übereinstimmung bei klaren, offensichtlichen Fällen.", "Bericht, §11.8.1 (Kap. 11)"],
      ["Übereinstimmung bei der Validierung durch Fachleute, subtile Fälle", "Übereinstimmung bei subtilen oder frühen Krankheitsfällen.", "Bericht, §11.8.1 (Kap. 11)"],
      ["Erfolg bei der Verarbeitung von Feldbildern", "Anteil von 50 echten Bienenstandbildern, die erfolgreich verarbeitet wurden; 3 scheiterten an der Qualität.", "Bericht, §11.8.2 (Kap. 11)"],
      ["Genauigkeit manueller Inspektion (erfahrene Inspektorin oder erfahrener Inspektor)", "Manuelle Genauigkeit im Vergleich manuell gegen automatisiert.", "Bericht, §11.9.1 (Kap. 11)"],
    ],
  },
  {
    group: "Abschlussbericht, Kapitel 12 — Schlussfolgerungen",
    note: "Kapitel 12 wiederholt drei zusammenfassende Zahlen. Seine Zahl zur Krankheitserkennung wird nach der obigen Regel zurückgehalten. Beachten Sie, dass Kapitel 12 die Zahlen zu Population und Klassifizierung anders zuweist als Kapitel 5; beide Formulierungen werden mit ihren Quellen gezeigt und nicht zusammengeführt.",
    rows: [
      ["Genauigkeit der Bienenklassifizierung", "Bienen von anderen Objekten unterscheiden, wie in den Schlussfolgerungen zusammengefasst.", "Bericht, §12.2 (Kap. 12)"],
      ["Genauigkeit der Populationsanalyse", "Populationsanalyse, wie in den Schlussfolgerungen zusammengefasst.", "Bericht, §12.2 (Kap. 12)"],
    ],
  },
  {
    group: "Poster zum Abschlussprojekt — Zusammenfassung der Präsentation",
    note: "Das Poster selbst wird auf dieser Website nicht veröffentlicht (Genehmigungen und andere Konflikte ungelöst). Seine Zahlen sind hier mit Quellen übertragen. Die Zahl des Posters zur Krankheitsklassifizierung wird nach der obigen Regel zurückgehalten.",
    rows: [
      ["Klassifizierung Biene oder Nicht-Biene", "Ergebnisdiagramm auf dem Poster, Balken Biene oder Nicht-Biene.", "FYP-Poster, Ergebnisdiagramm"],
      ["Bienenzählung", "Ergebnisdiagramm auf dem Poster, Balken Bienenzählung.", "FYP-Poster, Ergebnisdiagramm"],
      ["Krankheitserkennung und -lokalisierung (YOLO-basiert)", "Genauigkeit bei Krankheitserkennung und -lokalisierung, wie in der Zusammenfassung des Posters formuliert.", "FYP-Poster, Zusammenfassung"],
      ["Präzision, wie auf dem Poster formuliert", "Formulierung in der Poster-Zusammenfassung: 90% plus Präzision. Auf dem Poster ist kein Testdatensatz angegeben.", "FYP-Poster, Zusammenfassung"],
    ],
  },
];

const reportedResultsUr: LocalisedGroup[] = [
  {
    group: "حتمی رپورٹ، باب 4 — طریقہ اور ماڈل ڈیزائن",
    note: "جدول 4.3 اور جدول 4.5 میں سے ہر ایک میں اوپر کے اصول کے تحت روکی گئی اقدار شامل ہیں۔ ان جدولوں سے صرف یہاں دکھائی گئی اقدار شائع کی جاتی ہیں۔",
    rows: [
      ["بائنری کلاسیفائر، درستگی (پریسیشن)", "مکھی/چھتا لیبل والی تصاویر کا حصہ جو واقعی مکھی/چھتا تھیں، بائنری کلاسیفائر جانچ میں۔", "رپورٹ، جدول 4.3 (باب 4)"],
      ["بائنری کلاسیفائر، ریکال", "اصل مکھی/چھتا تصاویر کا حصہ جو بائنری کلاسیفائر نے تلاش کیا۔", "رپورٹ، جدول 4.3 (باب 4)"],
      ["بائنری کلاسیفائر، F1 اسکور", "بائنری کلاسیفائر کے لیے مشترکہ پریسیشن/ریکال اسکور۔", "رپورٹ، جدول 4.3 (باب 4)"],
      ["وروا شناخت کی شرح", "اعلیٰ معیار کی تصاویر میں نظر آنے والے مائٹس جن کی شناخت ہوئی۔", "رپورٹ، §4.5.2 (باب 4)"],
      ["وروا غلط مثبت شرح", "مائٹ سے پاک معاملات کا حصہ جنہیں غلطی سے وروا نشان زد کیا گیا۔", "رپورٹ، §4.5.2 (باب 4)"],
      ["پروں کی خرابی کی حساسیت", "واضح پروں کی خرابیوں کی شناخت ہوئی۔", "رپورٹ، §4.5.2 (باب 4)"],
      ["پروں کی خرابی کی خصوصیت", "صحت مند پروں کی درست طور پر صحت مند کے طور پر شناخت ہوئی۔", "رپورٹ، §4.5.2 (باب 4)"],
      ["چاک بروڈ شناخت کی شرح", "چاک بروڈ سے متاثرہ خلیوں کی شناخت ہوئی۔", "رپورٹ، §4.5.2 (باب 4)"],
      ["چاک بروڈ غلط دریافت کی شرح", "چاک بروڈ نشانات کا حصہ جو غلط تھے۔", "رپورٹ، §4.5.2 (باب 4)"],
      ["گنتی، اوسط مطلق غلطی", "200 سے کم مکھیوں کی آبادی کے لیے اوسط گنتی کی غلطی۔", "رپورٹ، جدول 4.5 (باب 4)"],
      ["گنتی، شناخت ریکال", "گنتی میں شناخت شدہ نظر آنے والی مکھیوں کا حصہ۔", "رپورٹ، جدول 4.5 (باب 4)"],
    ],
  },
  {
    group: "حتمی رپورٹ، باب 5 — نتائج اور موازنہ",
    note: "جدول 5.1 کی MobileNet بیماری شناخت قطار اوپر کے اصول کے تحت روکی گئی ہے۔ گنتی ماڈل قطاریں ورژن نمبر کے بغیر دکھائی جاتی ہیں۔",
    rows: [
      ["آبادی تجزیہ درستگی (MobileNet)", "مکھی آبادی تجزیہ کام پر درستگی۔", "رپورٹ، جدول 5.1 (باب 5)"],
      ["آبادی تجزیہ پریسیشن (MobileNet)", "مکھی آبادی تجزیہ کام پر پریسیشن۔", "رپورٹ، جدول 5.1 (باب 5)"],
      ["آبادی تجزیہ ریکال (MobileNet)", "مکھی آبادی تجزیہ کام پر ریکال۔", "رپورٹ، جدول 5.1 (باب 5)"],
      ["بیماری شناخت درستگی (YOLO پر مبنی)", "بیماری شناخت کام پر درستگی۔", "رپورٹ، جدول 5.1 (باب 5)"],
      ["بیماری شناخت پریسیشن (YOLO پر مبنی)", "بیماری شناخت کام پر پریسیشن۔", "رپورٹ، جدول 5.1 (باب 5)"],
      ["بیماری شناخت ریکال (YOLO پر مبنی)", "بیماری شناخت کام پر ریکال۔", "رپورٹ، جدول 5.1 (باب 5)"],
      ["وروا مائٹس درستگی (MobileNet)", "فی قسم درستگی، 1,247 نمونے۔", "رپورٹ، جدول 5.3 (باب 5)"],
      ["وروا مائٹس درستگی (YOLO پر مبنی)", "فی قسم درستگی، 1,247 نمونے۔", "رپورٹ، جدول 5.3 (باب 5)"],
      ["چاک بروڈ درستگی (MobileNet)", "فی قسم درستگی، 567 نمونے۔", "رپورٹ، جدول 5.3 (باب 5)"],
      ["چاک بروڈ درستگی (YOLO پر مبنی)", "فی قسم درستگی، 567 نمونے۔", "رپورٹ، جدول 5.3 (باب 5)"],
      ["پروں کی خرابی کی بیماری درستگی (MobileNet)", "فی قسم درستگی، 792 نمونے۔", "رپورٹ، جدول 5.3 (باب 5)"],
      ["پروں کی خرابی کی بیماری درستگی (YOLO پر مبنی)", "فی قسم درستگی، 792 نمونے۔", "رپورٹ، جدول 5.3 (باب 5)"],
      ["صحت مند مکھیاں درستگی (MobileNet)", "فی قسم درستگی، 2,103 نمونے۔", "رپورٹ، جدول 5.3 (باب 5)"],
      ["صحت مند مکھیاں درستگی (YOLO پر مبنی)", "فی قسم درستگی، 2,103 نمونے۔", "رپورٹ، جدول 5.3 (باب 5)"],
      ["کراس ویلیڈیشن، آبادی تجزیہ", "5 فولڈ کراس ویلیڈیشن اوسط اور معیاری انحراف۔", "رپورٹ، §5.8.1 (باب 5)"],
      ["کراس ویلیڈیشن، بیماری شناخت (MobileNet)", "5 فولڈ کراس ویلیڈیشن اوسط اور معیاری انحراف۔", "رپورٹ، §5.8.1 (باب 5)"],
      ["کراس ویلیڈیشن، بیماری شناخت (YOLO پر مبنی)", "5 فولڈ کراس ویلیڈیشن اوسط اور معیاری انحراف۔", "رپورٹ، §5.8.1 (باب 5)"],
    ],
  },
  {
    group: "حتمی رپورٹ، باب 11 — پروٹوٹائپ جانچ",
    note: "باب 11 باب 4 سے چھوٹے ڈیٹا سیٹ پر پروٹوٹائپ مرحلے کی جانچ بیان کرتا ہے۔ اس کے اعداد ابواب 4 اور 5 سے مختلف ہیں۔ دونوں سیٹس ذرائع کے ساتھ دکھائے جاتے ہیں، ملائے نہیں جاتے۔",
    rows: [
      ["وروا مائٹ درستگی", "پروٹوٹائپ جانچ میں فی قسم درستگی۔", "رپورٹ، جدول 11.1 (§11.4.2، باب 11)"],
      ["وروا مائٹ پریسیشن", "پروٹوٹائپ جانچ میں فی قسم پریسیشن۔", "رپورٹ، جدول 11.1 (§11.4.2، باب 11)"],
      ["وروا مائٹ ریکال", "پروٹوٹائپ جانچ میں فی قسم ریکال۔", "رپورٹ، جدول 11.1 (§11.4.2، باب 11)"],
      ["پروں کی خرابی کی بیماری درستگی", "پروٹوٹائپ جانچ میں فی قسم درستگی۔", "رپورٹ، جدول 11.1 (§11.4.2، باب 11)"],
      ["پروں کی خرابی کی بیماری پریسیشن", "پروٹوٹائپ جانچ میں فی قسم پریسیشن۔", "رپورٹ، جدول 11.1 (§11.4.2، باب 11)"],
      ["پروں کی خرابی کی بیماری ریکال", "پروٹوٹائپ جانچ میں فی قسم ریکال۔", "رپورٹ، جدول 11.1 (§11.4.2، باب 11)"],
      ["چاک بروڈ درستگی", "پروٹوٹائپ جانچ میں فی قسم درستگی۔", "رپورٹ، جدول 11.1 (§11.4.2، باب 11)"],
      ["چاک بروڈ پریسیشن", "پروٹوٹائپ جانچ میں فی قسم پریسیشن۔", "رپورٹ، جدول 11.1 (§11.4.2، باب 11)"],
      ["چاک بروڈ ریکال", "پروٹوٹائپ جانچ میں فی قسم ریکال۔", "رپورٹ، جدول 11.1 (§11.4.2، باب 11)"],
      ["صحت مند مکھیاں درستگی", "پروٹوٹائپ جانچ میں فی قسم درستگی۔", "رپورٹ، جدول 11.1 (§11.4.2، باب 11)"],
      ["صحت مند مکھیاں پریسیشن", "پروٹوٹائپ جانچ میں فی قسم پریسیشن۔", "رپورٹ، جدول 11.1 (§11.4.2، باب 11)"],
      ["صحت مند مکھیاں ریکال", "پروٹوٹائپ جانچ میں فی قسم ریکال۔", "رپورٹ، جدول 11.1 (§11.4.2، باب 11)"],
      ["مجموعی اوسط درستگی", "پروٹوٹائپ جانچ میں اقسام میں مجموعی اوسط۔", "رپورٹ، جدول 11.1 (§11.4.2، باب 11)"],
      ["مجموعی اوسط پریسیشن", "پروٹوٹائپ جانچ میں مجموعی اوسط پریسیشن۔", "رپورٹ، جدول 11.1 (§11.4.2، باب 11)"],
      ["مجموعی اوسط ریکال", "پروٹوٹائپ جانچ میں مجموعی اوسط ریکال۔", "رپورٹ، جدول 11.1 (§11.4.2، باب 11)"],
      ["کراس ویلیڈیشن اوسط درستگی", "تربیتی ڈیٹا پر 5 فولڈ کراس ویلیڈیشن۔", "رپورٹ، §11.4.3 (باب 11)"],
      ["اصل تصویر درستگی", "200 نئی مکھی تصاویر پر درستگی جو تربیتی سیٹ میں نہیں تھیں۔", "رپورٹ، §11.4.3 (باب 11)"],
      ["ماہر اتفاق", "50 نمونہ پیش گوئیوں پر ماہر جائزوں سے اتفاق۔", "رپورٹ، §11.4.3 (باب 11)"],
      ["گنتی، اوسط غلطی", "200 تک کی آبادی کے لیے اوسط گنتی کی غلطی۔", "رپورٹ، باب 11، جدول 11.1 کے بعد گنتی متن"],
      ["گنتی، اوسط مطلق فیصد غلطی", "فیصد کے طور پر گنتی کی غلطی۔", "رپورٹ، باب 11، جدول 11.1 کے بعد گنتی متن"],
      ["ماہر توثیق اتفاق", "سسٹم اور ماہر جائزے کے درمیان اتفاق، 40 تصاویر (25 معلوم بیماری حالتوں کے ساتھ، 15 صحت مند چھتے)۔", "رپورٹ، §11.8.1 (باب 11)"],
      ["ماہر توثیق اتفاق، واضح معاملات", "واضح، ظاہر معاملات پر اتفاق۔", "رپورٹ، §11.8.1 (باب 11)"],
      ["ماہر توثیق اتفاق، باریک معاملات", "باریک یا ابتدائی مرحلے کی بیماری کے معاملات پر اتفاق۔", "رپورٹ، §11.8.1 (باب 11)"],
      ["فیلڈ تصویر پروسیسنگ کامیابی", "50 اصل چھتوں کی جگہ کی تصاویر کا حصہ جو کامیابی سے پروسیس ہوئیں؛ 3 معیار پر ناکام ہوئیں۔", "رپورٹ، §11.8.2 (باب 11)"],
      ["دستی معائنہ درستگی (تجربہ کار معائنہ کار)", "دستی بمقابلہ خودکار موازنے میں دستی درستگی۔", "رپورٹ، §11.9.1 (باب 11)"],
    ],
  },
  {
    group: "حتمی رپورٹ، باب 12 — نتائج",
    note: "باب 12 تین خلاصہ اعداد دوبارہ بیان کرتا ہے۔ اس کا بیماری شناخت عدد اوپر کے اصول کے تحت روکا گیا ہے۔ نوٹ کریں کہ باب 12 آبادی اور درجہ بندی کے اعداد باب 5 سے مختلف تفویض کرتا ہے؛ دونوں عبارتیں اپنے ذرائع کے ساتھ دکھائی جاتی ہیں اور ملائی نہیں جاتیں۔",
    rows: [
      ["مکھی درجہ بندی درستگی", "مکھیوں کو دیگر اشیاء سے الگ کرنا، جیسا نتائج میں خلاصہ کیا گیا۔", "رپورٹ، §12.2 (باب 12)"],
      ["آبادی تجزیہ درستگی", "آبادی تجزیہ، جیسا نتائج میں خلاصہ کیا گیا۔", "رپورٹ، §12.2 (باب 12)"],
    ],
  },
  {
    group: "فائنل ایئر منصوبہ پوسٹر — نمائشی خلاصہ",
    note: "پوسٹر خود اس سائٹ پر شائع نہیں کیا جاتا (اجازتیں اور دیگر تنازعات حل طلب ہیں)۔ اس کے اعداد یہاں ذرائع کے ساتھ نقل کیے گئے ہیں۔ پوسٹر کا بیماری درجہ بندی عدد اوپر کے اصول کے تحت روکا گیا ہے۔",
    rows: [
      ["مکھی یا غیر مکھی درجہ بندی", "پوسٹر پر نتائج چارٹ، مکھی یا غیر مکھی بار۔", "FYP پوسٹر، نتائج چارٹ"],
      ["مکھیوں کی گنتی", "پوسٹر پر نتائج چارٹ، مکھی گنتی بار۔", "FYP پوسٹر، نتائج چارٹ"],
      ["بیماری شناخت اور مقام (YOLO پر مبنی)", "بیماری شناخت اور مقام میں درستگی، جیسا پوسٹر خلاصے میں بیان کیا گیا۔", "FYP پوسٹر، خلاصہ"],
      ["پریسیشن، جیسا پوسٹر پر بیان کیا گیا", "پوسٹر خلاصہ عبارت: 90% پلس پریسیشن۔ پوسٹر پر کوئی ٹیسٹ سیٹ بیان نہیں کیا گیا۔", "FYP پوسٹر، خلاصہ"],
    ],
  },
];

function localise(
  localised: LocalisedGroup[],
  beesWord: string,
): ReportedResultGroup[] {
  return reportedResults.map((group, gi) => ({
    group: localised[gi].group,
    note: localised[gi].note,
    rows: group.rows.map((row, ri) => ({
      figure: localised[gi].rows[ri][0],
      value: row.value.replace("bees", beesWord),
      measures: localised[gi].rows[ri][1],
      source: localised[gi].rows[ri][2],
      headline: row.headline,
    })),
  }));
}

/** Reported results in the requested language ("en" | "de" | "ur"). */
export function getReportedResults(lang: string): ReportedResultGroup[] {
  if (lang === "de") return localise(reportedResultsDe, "Bienen");
  if (lang === "ur") return localise(reportedResultsUr, "مکھیاں");
  return reportedResults;
}
