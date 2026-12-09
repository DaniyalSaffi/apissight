/** FAQ answers. No invented facts, no processing-time claims. Accuracy answers point to the reported-results section. */
export type FaqCategory =
  | "Detector"
  | "Accuracy & limits"
  | "Privacy"
  | "Project"
  | "Contact";

export interface FaqItem {
  question: string;
  answer: string;
  category: FaqCategory;
}

export const faqs: FaqItem[] = [
  {
    question: "What does the detector do?",
    category: "Detector",
    answer:
      "It checks a photo in two stages. Stage 1 asks whether the photo shows a honeybee or a beehive. Only photos that pass Stage 1 go to Stage 2, which assigns one of four labels: Healthy, Deformed Wing Virus (DWV), Varroa Mite Infestation, or Chalkbrood Disease. Photos that fail Stage 1 never reach Stage 2. The converted models are published in this repository and run on your device.",
  },
  {
    question: "Is this a diagnosis?",
    category: "Accuracy & limits",
    answer:
      "No. The detector is decision support only. Confirm any result with a qualified apiary inspector or lab. Some bee diseases must be reported to authorities. The system cannot detect diseases that show no visible signs in a photo, and early or subtle cases are the hardest to judge from images alone.",
  },
  {
    question: "How accurate is it?",
    category: "Accuracy & limits",
    answer:
      "Reported project results from the final report and the project poster are published on the Research page, each with its exact source. Three values are withheld until the team confirms in writing that each was independently measured in this project and on which test set. None of those figures describes the two demo models. Independent measurement of the demo models is pending; only measured figures from a labelled set will appear on the Models and data page.",
  },
  {
    question: "Does it count bees or assess colony strength?",
    category: "Detector",
    answer:
      "No. The live detector planned here classifies photos only. YOLO-based bee counting (research) and colony-strength assessment from images are research context from the report and are labelled as planned work on the Roadmap page. No counting model is part of the demo.",
  },
  {
    question: "Which diseases does it cover?",
    category: "Detector",
    answer:
      "Three, plus a healthy label: Deformed Wing Virus (DWV), Varroa Mite Infestation, and Chalkbrood Disease. It does not detect Nosema, foulbrood, or other conditions. The Learn page explains what the labels mean and is pending expert review.",
  },
  {
    question: "Are my photos uploaded?",
    category: "Privacy",
    answer:
      "No. Images are analysed on your device and are not uploaded. See the Privacy page.",
  },
  {
    question: "Who built this?",
    category: "Project",
    answer:
      "A final-year project team at the Department of Computer Science, Namal University, with SAWiE Ecosystem as industrial partner. Names on the Team page are shown with consent status for each person.",
  },
  {
    question: "Where is the research paper?",
    category: "Project",
    answer:
      "The paper is under review. No title, abstract, figures, or full text are published here until the team confirms the journal and what its sharing policy allows.",
  },
  {
    question: "Can I use the models or the code?",
    category: "Project",
    answer:
      "All rights reserved. No licence is granted. Contact the team for reuse. The converted models are published in the public repository for the live detector; that does not grant reuse rights.",
  },
  {
    question: "How do I contact the team?",
    category: "Contact",
    answer:
      "Email, LinkedIn, and WhatsApp details are on the Contact page. The message form sends nothing until the team supplies its form key.",
  },
];

/**
 * Localised FAQ content (D3). German (formal "Sie") and Urdu (Western
 * digits) drafts. Category keys stay in English so filtering is unchanged;
 * only the displayed labels are translated.
 */
export type FaqLang = "en" | "de" | "ur";

export const faqCategoryLabels: Record<FaqLang, Record<"All" | FaqCategory, string>> = {
  en: {
    All: "All",
    Detector: "Detector",
    "Accuracy & limits": "Accuracy & limits",
    Privacy: "Privacy",
    Project: "Project",
    Contact: "Contact",
  },
  de: {
    All: "Alle",
    Detector: "Detektor",
    "Accuracy & limits": "Genauigkeit & Grenzen",
    Privacy: "Datenschutz",
    Project: "Projekt",
    Contact: "Kontakt",
  },
  ur: {
    All: "تمام",
    Detector: "ڈیٹیکٹر",
    "Accuracy & limits": "درستگی اور حدود",
    Privacy: "پرائیویسی",
    Project: "منصوبہ",
    Contact: "رابطہ",
  },
};

const faqsDe: FaqItem[] = [
  {
    question: "Was macht der Detektor?",
    category: "Detector",
    answer:
      "Er prüft ein Foto in zwei Stufen. Stufe 1 fragt, ob das Foto eine Honigbiene oder einen Bienenstock zeigt. Nur Fotos, die Stufe 1 bestehen, gelangen zu Stufe 2, die eine von vier Beschriftungen vergibt: Gesund, Flügeldeformationsvirus (DWV), Varroamilbenbefall oder Kalkbrut. Fotos, die Stufe 1 nicht bestehen, erreichen Stufe 2 nie. Die konvertierten Modelle sind in diesem Repository veröffentlicht und laufen auf Ihrem Gerät.",
  },
  {
    question: "Ist das eine Diagnose?",
    category: "Accuracy & limits",
    answer:
      "Nein. Der Detektor dient nur der Entscheidungsunterstützung. Lassen Sie jedes Ergebnis von einer qualifizierten Imkerei-Inspektorin, einem Inspektor oder einem Labor bestätigen. Einige Bienenkrankheiten müssen den Behörden gemeldet werden. Das System kann keine Krankheiten erkennen, die auf einem Foto keine sichtbaren Anzeichen zeigen, und frühe oder unauffällige Fälle sind allein anhand von Bildern am schwersten zu beurteilen.",
  },
  {
    question: "Wie genau ist er?",
    category: "Accuracy & limits",
    answer:
      "Berichtete Projektergebnisse aus dem Abschlussbericht und dem Projektposter sind auf der Seite Forschung veröffentlicht, jeweils mit ihrer genauen Quelle. Drei Werte werden zurückgehalten, bis das Team schriftlich bestätigt, dass jeder in diesem Projekt unabhängig gemessen wurde und an welchem Testdatensatz. Keine dieser Zahlen beschreibt die beiden Demo-Modelle. Die unabhängige Messung der Demo-Modelle steht noch aus; nur gemessene Zahlen aus einem beschrifteten Datensatz werden auf der Seite Modelle und Daten erscheinen.",
  },
  {
    question: "Zählt er Bienen oder beurteilt er die Volksstärke?",
    category: "Detector",
    answer:
      "Nein. Der hier geplante Live-Detektor klassifiziert nur Fotos. Die YOLO-basierte Bienenzählung (Forschung) und die Beurteilung der Volksstärke anhand von Bildern sind Forschungskontext aus dem Bericht und auf der Seite Fahrplan als geplante Arbeit gekennzeichnet. Kein Zählmodell ist Teil der Demo.",
  },
  {
    question: "Welche Krankheiten deckt er ab?",
    category: "Detector",
    answer:
      "Drei, plus eine Gesund-Beschriftung: Flügeldeformationsvirus (DWV), Varroamilbenbefall und Kalkbrut. Er erkennt weder Nosema noch Faulbrut oder andere Zustände. Die Seite Lernen erklärt, was die Beschriftungen bedeuten, und wartet auf fachliche Prüfung.",
  },
  {
    question: "Werden meine Fotos hochgeladen?",
    category: "Privacy",
    answer:
      "Nein. Bilder werden auf Ihrem Gerät analysiert und nicht hochgeladen. Siehe die Seite Datenschutz.",
  },
  {
    question: "Wer hat das gebaut?",
    category: "Project",
    answer:
      "Ein Team eines Abschlussprojekts am Department of Computer Science der Namal University, mit SAWiE Ecosystem als Industriepartner. Namen auf der Seite Team werden für jede Person mit ihrem Einwilligungsstatus gezeigt.",
  },
  {
    question: "Wo ist die Forschungsarbeit?",
    category: "Project",
    answer:
      "Die Arbeit befindet sich in Begutachtung. Kein Titel, keine Zusammenfassung, keine Abbildungen und kein Volltext werden hier veröffentlicht, bis das Team die Zeitschrift und das bestätigt, was deren Weitergaberichtlinie erlaubt.",
  },
  {
    question: "Kann ich die Modelle oder den Code verwenden?",
    category: "Project",
    answer:
      "Alle Rechte vorbehalten. Es wird keine Lizenz gewährt. Wenden Sie sich für eine Wiederverwendung an das Team. Die konvertierten Modelle sind für den Live-Detektor im öffentlichen Repository veröffentlicht; das gewährt keine Rechte zur Wiederverwendung.",
  },
  {
    question: "Wie kontaktiere ich das Team?",
    category: "Contact",
    answer:
      "E-Mail-, LinkedIn- und WhatsApp-Angaben stehen auf der Seite Kontakt. Das Nachrichtenformular sendet nichts, bis das Team seinen Formularschlüssel bereitstellt.",
  },
];

const faqsUr: FaqItem[] = [
  {
    question: "ڈیٹیکٹر کیا کرتا ہے؟",
    category: "Detector",
    answer:
      "یہ ایک تصویر کو دو مراحل میں جانچتا ہے۔ مرحلہ 1 پوچھتا ہے کہ آیا تصویر میں شہد کی مکھی ہے یا چھتہ۔ صرف وہ تصاویر جو مرحلہ 1 پاس کرتی ہیں مرحلہ 2 تک جاتی ہیں، جو چار لیبلز میں سے ایک دیتا ہے: صحت مند، بدشکل پر وائرس (DWV)، ویروا مائٹ کا انفیسٹیشن، یا چاک بروڈ بیماری۔ جو تصاویر مرحلہ 1 میں ناکام ہوتی ہیں وہ کبھی مرحلہ 2 تک نہیں پہنچتیں۔ تبدیل شدہ ماڈلز اس ریپوزٹری میں شائع ہیں اور آپ کے آلے پر چلتے ہیں۔",
  },
  {
    question: "کیا یہ تشخیص ہے؟",
    category: "Accuracy & limits",
    answer:
      "نہیں۔ ڈیٹیکٹر صرف فیصلے میں معاونت کے لیے ہے۔ کسی بھی نتیجے کی تصدیق مستند شہد کی مکھیوں کے معائنہ کار یا لیب سے کروائیں۔ کچھ شہد کی مکھیوں کی بیماریوں کی اطلاع حکام کو دینا ضروری ہے۔ یہ نظام ان بیماریوں کا پتہ نہیں لگا سکتا جو تصویر میں نظر آنے والی علامات نہیں دکھاتیں، اور ابتدائی یا معمولی کیسز کا صرف تصاویر سے اندازہ لگانا سب سے مشکل ہوتا ہے۔",
  },
  {
    question: "یہ کتنا درست ہے؟",
    category: "Accuracy & limits",
    answer:
      "حتمی رپورٹ اور پراجیکٹ پوسٹر سے رپورٹ شدہ پراجیکٹ نتائج تحقیق کے صفحے پر شائع ہیں، ہر ایک اپنے درست ماخذ کے ساتھ۔ تین اقدار اس وقت تک روکی گئی ہیں جب تک ٹیم تحریری طور پر تصدیق نہ کرے کہ ہر ایک اس پراجیکٹ میں آزادانہ طور پر ماپی گئی تھی اور کس ٹیسٹ سیٹ پر۔ ان میں سے کوئی بھی عدد دو ڈیمو ماڈلز کو بیان نہیں کرتا۔ ڈیمو ماڈلز کی آزادانہ پیمائش زیر التوا ہے؛ ماڈلز اور ڈیٹا کے صفحے پر صرف لیبل شدہ سیٹ سے ماپے گئے اعداد ظاہر ہوں گے۔",
  },
  {
    question: "کیا یہ مکھیاں گنتا ہے یا کالونی کی طاقت کا اندازہ لگاتا ہے؟",
    category: "Detector",
    answer:
      "نہیں۔ یہاں منصوبہ بند لائیو ڈیٹیکٹر صرف تصاویر کی درجہ بندی کرتا ہے۔ YOLO پر مبنی مکھیوں کی گنتی (تحقیق) اور تصاویر سے کالونی کی طاقت کا اندازہ رپورٹ کا تحقیقی سیاق و سباق ہیں اور روڈ میپ کے صفحے پر منصوبہ بند کام کے طور پر نشان زد ہیں۔ کوئی گنتی ماڈل ڈیمو کا حصہ نہیں ہے۔",
  },
  {
    question: "یہ کن بیماریوں کا احاطہ کرتا ہے؟",
    category: "Detector",
    answer:
      "تین، اس کے علاوہ ایک صحت مند لیبل: بدشکل پر وائرس (DWV)، ویروا مائٹ کا انفیسٹیشن، اور چاک بروڈ بیماری۔ یہ Nosema، فاؤل بروڈ، یا دیگر حالتوں کا پتہ نہیں لگاتا۔ سیکھیں کا صفحہ بتاتا ہے کہ لیبلز کا کیا مطلب ہے اور ماہرانہ جائزے کا منتظر ہے۔",
  },
  {
    question: "کیا میری تصاویر اپ لوڈ ہوتی ہیں؟",
    category: "Privacy",
    answer: "نہیں۔ تصاویر کا تجزیہ آپ کے آلے پر ہوتا ہے اور وہ اپ لوڈ نہیں ہوتیں۔ پرائیویسی کا صفحہ دیکھیں۔",
  },
  {
    question: "یہ کس نے بنایا؟",
    category: "Project",
    answer:
      "Namal University کے شعبہ کمپیوٹر سائنس میں فائنل ایئر پراجیکٹ کی ایک ٹیم نے، SAWiE Ecosystem کے صنعتی شراکت دار کے طور پر۔ ٹیم کے صفحے پر نام ہر شخص کی رضامندی کی حیثیت کے ساتھ دکھائے گئے ہیں۔",
  },
  {
    question: "تحقیقی مقالہ کہاں ہے؟",
    category: "Project",
    answer:
      "مقالہ زیر جائزہ ہے۔ یہاں کوئی عنوان، خلاصہ، اشکال، یا مکمل متن اس وقت تک شائع نہیں کیا جاتا جب تک ٹیم جریدے کی اور اس بات کی تصدیق نہ کرے کہ اس کی شیئرنگ پالیسی کیا اجازت دیتی ہے۔",
  },
  {
    question: "کیا میں ماڈلز یا کوڈ استعمال کر سکتا ہوں؟",
    category: "Project",
    answer:
      "تمام حقوق محفوظ ہیں۔ کوئی لائسنس نہیں دیا جاتا۔ دوبارہ استعمال کے لیے ٹیم سے رابطہ کریں۔ تبدیل شدہ ماڈلز لائیو ڈیٹیکٹر کے لیے عوامی ریپوزٹری میں شائع ہیں؛ اس سے دوبارہ استعمال کے حقوق نہیں ملتے۔",
  },
  {
    question: "میں ٹیم سے کیسے رابطہ کروں؟",
    category: "Contact",
    answer:
      "ای میل، LinkedIn، اور WhatsApp کی تفصیلات رابطے کے صفحے پر ہیں۔ پیغام فارم اس وقت تک کچھ نہیں بھیجتا جب تک ٹیم اپنی فارم کلید فراہم نہ کرے۔",
  },
];

export const faqsByLang: Record<FaqLang, FaqItem[]> = {
  en: faqs,
  de: faqsDe,
  ur: faqsUr,
};
