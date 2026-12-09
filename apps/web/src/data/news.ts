/**
 * News posts. Facts only: a post appears here only after something real
 * happened, with the real date. Nothing is invented to fill this list.
 * The RSS feed (pages/rss.xml.ts) reads the same data.
 */
export interface NewsPost {
  slug: string;
  title: string;
  /** ISO date (YYYY-MM-DD) of the event, not the writing date. */
  date: string;
  summary: string;
  body: string[];
  links: Array<{ label: string; path: string }>;
}

export const newsPosts: NewsPost[] = [
  {
    slug: "live-detector-models-published",
    title: "Live detector: converted models published",
    date: "2026-12-09",
    summary:
      "The converted Stage 1 and Stage 2 models are now published in the public repository, and the detector runs on your device. Independent measurement of the demo models is pending.",
    body: [
      "By the project lead's decision, the converted models are published in this repository under apps/web/public/models/ (model version 1.0.0-converted). The original .h5 files are not published.",
      "All rights reserved. No licence is granted. Contact the team for reuse.",
      "The detector uses Pillow-exact preprocessing in production. Browser parity passed in Chromium on 32 unlabelled images; parity is backend agreement, not accuracy. Independent measurement of the demo models is pending, and no accuracy figure is published for them.",
    ],
    links: [
      { label: "Detector", path: "/detector" },
      { label: "Models & data", path: "/models-data" },
    ],
  },
  {
    slug: "early-release-live-parity-passed",
    title: "Early release live; browser models pass parity testing",
    date: "2026-11-12",
    summary:
      "The ApisSight site is live in early release. The detector interface is built, and the converted models passed parity testing against the original Python pipeline on 32 images.",
    body: [
      "The early-release site went live on 12 November 2026. It carries the project story, the research summary, the team, and the detector interface.",
      "The detector interface — photo queue, history, exports, and charts — is built and runs in the browser. The converted models passed parity testing the same day: on 32 unlabelled images, the browser build agreed with the original Python pipeline on every top prediction for both stages, with maximum probability differences of 0.000001 (Stage 1) and 0.000003 (Stage 2). Parity is agreement between backends, not accuracy; the test set carries no verified labels.",
      "At that point the models were not published yet. They were published later by the project lead's decision. The research paper remains under review.",
    ],
    links: [
      { label: "Detector", path: "/detector" },
      { label: "Models & data", path: "/models-data" },
      { label: "Research", path: "/research" },
    ],
  },
];

/** Localised news posts (D3). Slugs, ISO dates, and link paths are unchanged. */
const newsDe: Array<Partial<NewsPost>> = [
  {
    title: "Live-Detektor: konvertierte Modelle veröffentlicht",
    summary:
      "Die konvertierten Modelle der Stufe 1 und Stufe 2 sind jetzt im öffentlichen Repository veröffentlicht, und der Detektor läuft auf Ihrem Gerät. Eine unabhängige Messung der Demo-Modelle steht noch aus.",
    body: [
      "Nach der Entscheidung der Projektleitung sind die konvertierten Modelle in diesem Repository unter apps/web/public/models/ veröffentlicht (Modellversion 1.0.0-converted). Die ursprünglichen .h5-Dateien sind nicht veröffentlicht.",
      "Alle Rechte vorbehalten. Es wird keine Lizenz gewährt. Wenden Sie sich für eine Wiederverwendung an das Team.",
      "Der Detektor verwendet in der Produktion eine Pillow-exakte Vorverarbeitung. Die Browser-Parität bestand in Chromium an 32 unbeschrifteten Bildern; Parität ist Übereinstimmung zwischen Backends, keine Genauigkeit. Eine unabhängige Messung der Demo-Modelle steht noch aus, und für sie wird keine Genauigkeitszahl veröffentlicht.",
    ],
    links: [
      { label: "Detektor", path: "/detector" },
      { label: "Modelle & Daten", path: "/models-data" },
    ],
  },
  {
    title: "Frühe Version live; Browser-Modelle bestehen Paritätstest",
    summary:
      "Die ApisSight-Website ist in einer frühen Version live. Die Detektor-Oberfläche ist gebaut, und die konvertierten Modelle bestanden den Paritätstest gegenüber der ursprünglichen Python-Pipeline an 32 Bildern.",
    body: [
      "Die Website in der frühen Version ging am 12. November 2026 live. Sie enthält die Projektgeschichte, die Forschungszusammenfassung, das Team und die Detektor-Oberfläche.",
      "Die Detektor-Oberfläche — Foto-Warteschlange, Verlauf, Exporte und Diagramme — ist gebaut und läuft im Browser. Die konvertierten Modelle bestanden den Paritätstest am selben Tag: An 32 unbeschrifteten Bildern stimmte die Browser-Version bei jeder Top-Vorhersage für beide Stufen mit der ursprünglichen Python-Pipeline überein, mit maximalen Wahrscheinlichkeitsunterschieden von 0.000001 (Stufe 1) und 0.000003 (Stufe 2). Parität ist Übereinstimmung zwischen Backends, keine Genauigkeit; der Testdatensatz trägt keine geprüften Beschriftungen.",
      "Zu diesem Zeitpunkt waren die Modelle noch nicht veröffentlicht. Sie wurden später nach der Entscheidung der Projektleitung veröffentlicht. Die Forschungsarbeit bleibt in Begutachtung.",
    ],
    links: [
      { label: "Detektor", path: "/detector" },
      { label: "Modelle & Daten", path: "/models-data" },
      { label: "Forschung", path: "/research" },
    ],
  },
];

const newsUr: Array<Partial<NewsPost>> = [
  {
    title: "لائیو ڈیٹیکٹر: تبدیل شدہ ماڈلز شائع کر دیے گئے",
    summary:
      "مرحلہ 1 اور مرحلہ 2 کے تبدیل شدہ ماڈلز اب عوامی ریپوزیٹری میں شائع ہیں، اور ڈیٹیکٹر آپ کے آلے پر چلتا ہے۔ ڈیمو ماڈلز کی آزاد پیمائش ابھی باقی ہے۔",
    body: [
      "منصوبے کے سربراہ کے فیصلے سے، تبدیل شدہ ماڈلز اس ریپوزیٹری میں apps/web/public/models/ کے تحت شائع ہیں (ماڈل ورژن 1.0.0-converted)۔ اصل .h5 فائلیں شائع نہیں کی گئیں۔",
      "تمام حقوق محفوظ ہیں۔ کوئی لائسنس نہیں دیا جاتا۔ دوبارہ استعمال کے لیے ٹیم سے رابطہ کریں۔",
      "ڈیٹیکٹر پروڈکشن میں Pillow کے عین مطابق پری پروسیسنگ استعمال کرتا ہے۔ براؤزر کی برابری (parity) Chromium میں 32 غیر لیبل شدہ تصاویر پر پاس ہوئی؛ برابری بیک اینڈز کے درمیان اتفاق ہے، درستگی نہیں۔ ڈیمو ماڈلز کی آزاد پیمائش ابھی باقی ہے، اور ان کے لیے درستگی کا کوئی عدد شائع نہیں کیا جاتا۔",
    ],
    links: [
      { label: "ڈیٹیکٹر", path: "/detector" },
      { label: "ماڈلز اور ڈیٹا", path: "/models-data" },
    ],
  },
  {
    title: "ابتدائی ریلیز لائیو؛ براؤزر ماڈلز نے برابری کا ٹیسٹ پاس کر لیا",
    summary:
      "ApisSight سائٹ ابتدائی ریلیز میں لائیو ہے۔ ڈیٹیکٹر انٹرفیس بن چکا ہے، اور تبدیل شدہ ماڈلز نے 32 تصاویر پر اصل Python پائپ لائن کے مقابلے میں برابری (parity) کا ٹیسٹ پاس کر لیا۔",
    body: [
      "ابتدائی ریلیز والی سائٹ 12 نومبر 2026 کو لائیو ہوئی۔ اس میں منصوبے کی کہانی، تحقیق کا خلاصہ، ٹیم اور ڈیٹیکٹر انٹرفیس شامل ہیں۔",
      "ڈیٹیکٹر انٹرفیس — تصاویر کی قطار، ہسٹری، ایکسپورٹس اور چارٹس — بن چکا ہے اور براؤزر میں چلتا ہے۔ تبدیل شدہ ماڈلز نے اسی دن برابری کا ٹیسٹ پاس کیا: 32 غیر لیبل شدہ تصاویر پر، براؤزر ورژن دونوں مرحلوں کی ہر سرفہرست پیش گوئی میں اصل Python پائپ لائن سے متفق تھا، زیادہ سے زیادہ احتمالی فرق 0.000001 (مرحلہ 1) اور 0.000003 (مرحلہ 2) کے ساتھ۔ برابری بیک اینڈز کے درمیان اتفاق ہے، درستگی نہیں؛ ٹیسٹ سیٹ پر تصدیق شدہ لیبل نہیں ہیں۔",
      "اس وقت ماڈلز ابھی شائع نہیں ہوئے تھے۔ وہ بعد میں منصوبے کے سربراہ کے فیصلے سے شائع کیے گئے۔ تحقیقی مقالہ زیرِ جائزہ ہے۔",
    ],
    links: [
      { label: "ڈیٹیکٹر", path: "/detector" },
      { label: "ماڈلز اور ڈیٹا", path: "/models-data" },
      { label: "تحقیق", path: "/research" },
    ],
  },
];

export function getNewsPosts(lang: "en" | "de" | "ur"): NewsPost[] {
  if (lang === "en") return newsPosts;
  const overrides = lang === "de" ? newsDe : newsUr;
  return newsPosts.map((post, i) => ({ ...post, ...overrides[i] }));
}
