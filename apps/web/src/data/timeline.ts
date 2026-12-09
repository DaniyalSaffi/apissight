/** Journey timeline. Dates come from the report or public sources; tentative dates are marked approx. */
export interface TimelineEntry {
  dateLabel: string;
  title: string;
  body: string;
  status?: "certificate to be added" | "photos to be added" | "placeholder" | "confirmed";
}

export const timeline: TimelineEntry[] = [
  {
    dateLabel: "2021–2025",
    title: "Degree cohort",
    body: "BSc Computer Science cohort, Department of Computer Science, Namal University. (FYP report, title page.)",
    status: "confirmed",
  },
  {
    dateLabel: "approx. Sep 2024",
    title: "Project starts",
    body: "The final-year project begins.",
  },
  {
    dateLabel: "Date to be added",
    title: "Industry collaboration with SAWiE Ecosystem",
    body: "SAWiE Ecosystem is the project's industrial partner, providing mentorship and technical guidance. Fritz Böhmler visited Namal University and the team collaborated by video call. (FYP report §1.8.) Dates are not stated in the report, and no public source states a start date.",
    status: "placeholder",
  },
  {
    dateLabel: "Date to be added",
    title: "Workshops and site visits at HBRI and NARC, Islamabad",
    body: "Team statement: workshops and site visits at the Honeybee Research Institute (HBRI) and the National Agricultural Research Centre (NARC), Islamabad. Dates, photos, and written confirmations are still to be supplied.",
    status: "photos to be added",
  },
  {
    dateLabel: "24 May 2025",
    title: "Namal Open House & Career Fair 2025",
    body: "11th Open House and 2nd Career Fair at Namal University, where final-year projects were showcased. The project is listed in the CDC Open House 2025 projects under its full report title. (Namal event page; CDC listing.)",
    status: "confirmed",
  },
  {
    dateLabel: "approx. 29 May 2025",
    title: "Innovative Lyallpur 3.0",
    body: "National project expo at The University of Faisalabad. The date is tentative (a participating university's album page; the organiser's blog gives no date). The team's placing is a team statement; certificate to be added. See the Awards page.",
    status: "certificate to be added",
  },
  {
    dateLabel: "31 May 2025",
    title: "AgriFusion 2025",
    body: "National Symposium on Agricultural Innovation at Namal University, organised by ORIC. The team's placing is a team statement; certificate to be added. See the Awards page.",
    status: "certificate to be added",
  },
  {
    dateLabel: "29 Nov 2025",
    title: "3rd Convocation, Class of 2025",
    body: "Namal University's 3rd Convocation for the Class of 2025. (Event listing: 29 Nov 2025; a Namal recap is dated 4 Dec 2025.)",
    status: "confirmed",
  },
  {
    dateLabel: "Date to be added",
    title: "Research paper under review",
    body: "The research paper is under review. No title, abstract, or journal name is published here until the team confirms what may be shared.",
    status: "placeholder",
  },
  {
    dateLabel: "Nov 2026",
    title: "Website early release",
    body: "This site is built from the final-year project report and the two supplied models. The converted models passed browser parity testing, and the live detector followed in the early release.",
    status: "confirmed",
  },
];

/** Localised timeline (D3). Status codes stay internal; badges are labelled in the page. */
const timelineDe: Array<Partial<TimelineEntry>> = [
  {
    title: "Studienjahrgang",
    body: "BSc-Computer-Science-Jahrgang, Department of Computer Science, Namal University. (Abschlussbericht, Titelseite.)",
  },
  { dateLabel: "ca. Sept. 2024", title: "Projektbeginn", body: "Das Abschlussprojekt beginnt." },
  {
    dateLabel: "Datum wird noch ergänzt",
    title: "Industriekooperation mit SAWiE Ecosystem",
    body: "SAWiE Ecosystem ist der Industriepartner des Projekts und bietet Mentoring und technische Anleitung. Fritz Böhmler besuchte die Namal University, und das Team arbeitete per Videoanruf zusammen. (Abschlussbericht §1.8.) Daten werden im Bericht nicht genannt, und keine öffentliche Quelle nennt ein Startdatum.",
  },
  {
    dateLabel: "Datum wird noch ergänzt",
    title: "Workshops und Besuche vor Ort bei HBRI und NARC, Islamabad",
    body: "Aussage des Teams: Workshops und Besuche vor Ort beim Honeybee Research Institute (HBRI) und beim National Agricultural Research Centre (NARC), Islamabad. Daten, Fotos und schriftliche Bestätigungen sind noch vorzulegen.",
  },
  {
    dateLabel: "24. Mai 2025",
    body: "11. Open House und 2. Career Fair an der Namal University, bei denen Abschlussprojekte vorgestellt wurden. Das Projekt ist in den CDC-Open-House-2025-Projekten unter seinem vollständigen Berichtstitel aufgeführt. (Veranstaltungsseite der Namal University; CDC-Liste.)",
  },
  {
    dateLabel: "ca. 29. Mai 2025",
    body: "Nationale Projektausstellung an der University of Faisalabad. Das Datum ist vorläufig (Albumseite einer teilnehmenden Universität; der Blog des Veranstalters nennt kein Datum). Die Platzierung des Teams ist eine Aussage des Teams; die Urkunde wird noch ergänzt. Siehe Seite „Auszeichnungen“.",
  },
  {
    dateLabel: "31. Mai 2025",
    body: "Nationales Symposium für landwirtschaftliche Innovation an der Namal University, organisiert von ORIC. Die Platzierung des Teams ist eine Aussage des Teams; die Urkunde wird noch ergänzt. Siehe Seite „Auszeichnungen“.",
  },
  {
    dateLabel: "29. Nov. 2025",
    title: "3. Abschlussfeier, Jahrgang 2025",
    body: "3. Abschlussfeier der Namal University für den Jahrgang 2025. (Veranstaltungseintrag: 29. Nov. 2025; ein Rückblick der Namal University ist auf den 4. Dez. 2025 datiert.)",
  },
  {
    dateLabel: "Datum wird noch ergänzt",
    title: "Forschungsarbeit in Begutachtung",
    body: "Die Forschungsarbeit befindet sich in Begutachtung. Titel, Zusammenfassung und Name der Zeitschrift werden hier nicht veröffentlicht, bis das Team bestätigt, was geteilt werden darf.",
  },
  {
    dateLabel: "Nov. 2026",
    title: "Frühe Version der Website",
    body: "Diese Website wurde aus dem Abschlussbericht und den zwei bereitgestellten Modellen erstellt. Die konvertierten Modelle bestanden den Paritätstest im Browser, und der Live-Detektor folgte in der frühen Version.",
  },
];

const timelineUr: Array<Partial<TimelineEntry>> = [
  {
    title: "ڈگری کا بیچ",
    body: "BSc Computer Science کا بیچ، Department of Computer Science، Namal University۔ (فائنل ایئر منصوبے کی رپورٹ، عنوان کا صفحہ۔)",
  },
  { dateLabel: "تقریباً ستمبر 2024", title: "منصوبے کا آغاز", body: "فائنل ایئر منصوبہ شروع ہوتا ہے۔" },
  {
    dateLabel: "تاریخ بعد میں شامل کی جائے گی",
    title: "SAWiE Ecosystem کے ساتھ صنعتی تعاون",
    body: "SAWiE Ecosystem منصوبے کا صنعتی شراکت دار ہے، جو رہنمائی اور تکنیکی ہدایت فراہم کرتا ہے۔ Fritz Böhmler نے Namal University کا دورہ کیا اور ٹیم نے ویڈیو کال کے ذریعے تعاون کیا۔ (فائنل ایئر منصوبے کی رپورٹ §1.8۔) رپورٹ میں تاریخیں نہیں دی گئیں، اور کوئی عوامی ذریعہ آغاز کی تاریخ نہیں بتاتا۔",
  },
  {
    dateLabel: "تاریخ بعد میں شامل کی جائے گی",
    title: "HBRI اور NARC، اسلام آباد میں ورکشاپس اور دورے",
    body: "ٹیم کا بیان: Honeybee Research Institute (HBRI) اور National Agricultural Research Centre (NARC)، اسلام آباد میں ورکشاپس اور دورے۔ تاریخیں، تصاویر اور تحریری تصدیقات ابھی فراہم کی جانی ہیں۔",
  },
  {
    dateLabel: "24 مئی 2025",
    body: "Namal University میں 11واں Open House اور دوسرا Career Fair، جہاں فائنل ایئر منصوبے پیش کیے گئے۔ منصوبہ CDC Open House 2025 کے منصوبوں میں اپنے مکمل رپورٹ عنوان کے تحت درج ہے۔ (Namal کی تقریب کا صفحہ؛ CDC فہرست۔)",
  },
  {
    dateLabel: "تقریباً 29 مئی 2025",
    body: "The University of Faisalabad میں قومی منصوبوں کی نمائش۔ تاریخ عارضی ہے (شریک یونیورسٹی کا البم صفحہ؛ منتظم کا بلاگ کوئی تاریخ نہیں دیتا)۔ ٹیم کی پوزیشن ٹیم کا بیان ہے؛ سرٹیفکیٹ بعد میں شامل کیا جائے گا۔ ایوارڈز کا صفحہ دیکھیں۔",
  },
  {
    dateLabel: "31 مئی 2025",
    body: "Namal University میں زرعی جدت پر قومی سمپوزیم، جس کا اہتمام ORIC نے کیا۔ ٹیم کی پوزیشن ٹیم کا بیان ہے؛ سرٹیفکیٹ بعد میں شامل کیا جائے گا۔ ایوارڈز کا صفحہ دیکھیں۔",
  },
  {
    dateLabel: "29 نومبر 2025",
    title: "تیسرا کانووکیشن، کلاس 2025",
    body: "کلاس 2025 کے لیے Namal University کا تیسرا کانووکیشن۔ (تقریب کا اندراج: 29 نومبر 2025؛ Namal کا ایک خلاصہ 4 دسمبر 2025 کا ہے۔)",
  },
  {
    dateLabel: "تاریخ بعد میں شامل کی جائے گی",
    title: "تحقیقی مقالہ زیرِ جائزہ",
    body: "تحقیقی مقالہ زیرِ جائزہ ہے۔ جب تک ٹیم تصدیق نہ کرے کہ کیا شیئر کیا جا سکتا ہے، یہاں عنوان، خلاصہ یا جریدے کا نام شائع نہیں کیا جاتا۔",
  },
  {
    dateLabel: "نومبر 2026",
    title: "ویب سائٹ کی ابتدائی ریلیز",
    body: "یہ سائٹ فائنل ایئر منصوبے کی رپورٹ اور فراہم کردہ دو ماڈلز سے بنائی گئی ہے۔ تبدیل شدہ ماڈلز نے براؤزر میں برابری (parity) کا ٹیسٹ پاس کیا، اور ابتدائی ریلیز میں لائیو ڈیٹیکٹر شامل ہوا۔",
  },
];

export function getTimeline(lang: "en" | "de" | "ur"): TimelineEntry[] {
  if (lang === "en") return timeline;
  const overrides = lang === "de" ? timelineDe : timelineUr;
  return timeline.map((entry, i) => ({ ...entry, ...overrides[i] }));
}
