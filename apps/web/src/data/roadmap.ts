/** Roadmap tiers. Only T0 is current work. Everything else is planned or exploring. */
export interface RoadmapTier {
  tier: string;
  name: string;
  status: "Now (Phase 2 pending)" | "Planned" | "Exploring";
  description: string;
}

export const tiers: RoadmapTier[] = [
  {
    tier: "T0",
    name: "Photo disease check",
    status: "Now (Phase 2 pending)",
    description:
      "The two-stage photo check described on the Detector page. Blocked on model conversion, a labelled parity test set, and a passing parity report. No live demo until then.",
  },
  {
    tier: "T1",
    name: "Colony strength from frames",
    status: "Planned",
    description:
      "Estimating colony strength from frame photos. Research context in the FYP report (YOLO-based bee counting, research). No counting model is supplied with this site, so this tier is planned only.",
  },
  {
    tier: "T2",
    name: "Entrance monitoring",
    status: "Exploring",
    description:
      "Camera-based entrance activity: tracking, pollen, wasp and hornet sightings, dead bees. An idea from the master plan, not built work. Needs expert validation before any claim is made.",
  },
  {
    tier: "T3",
    name: "Hive sensing",
    status: "Exploring",
    description:
      "Weight, temperature, humidity, carbon dioxide, and vibration sensing. An idea from the master plan, not built work.",
  },
  {
    tier: "T4",
    name: "Acoustics",
    status: "Exploring",
    description:
      "Listening to hive sounds for health signals. An idea from the master plan, not built work. Not part of the image-based system in the report.",
  },
  {
    tier: "T5",
    name: "Fusion and forecasting",
    status: "Exploring",
    description:
      "Combining photo, sensor, and sound signals into forecasts. An idea from the master plan, not built work.",
  },
  {
    tier: "T6",
    name: "Pathogen-specific imaging",
    status: "Exploring",
    description:
      "Imaging aimed at specific pathogens. An idea from the master plan, not built work. Needs laboratory and expert validation.",
  },
];

export const sitePhases = [
  {
    phase: "Phase 0 — Foundations",
    status: "Done",
    description: "Site structure, design tokens, layout, release banner, noindex, and launch gate.",
  },
  {
    phase: "Phase 1 — Showcase",
    status: "Done",
    description: "All showcase pages filled from the report, with visible placeholders and pending markers for everything unconfirmed.",
  },
  {
    phase: "Phase 2 — Live detector",
    status: "Blocked on parity set and conversion",
    description: "Browser conversion of the two supplied models, a passing parity test, and the full detector interface (queue, history, exports). Scripts and run instructions are in ml/.",
  },
  {
    phase: "Phase 3 and later",
    status: "Planned",
    description: "Accounts and API, a mobile app, continuous monitoring, and a research hub. From the master plan §14. No dates are set.",
  },
];

/**
 * Localised roadmap (D3). Tier `status` values stay as internal codes; the
 * Roadmap page maps them to localised badge labels. Site-phase status is
 * display text and is translated here.
 */
const tiersDe: Array<Partial<RoadmapTier>> = [
  {
    name: "Foto-Krankheitsprüfung",
    description:
      "Die zweistufige Fotoprüfung, die auf der Detektor-Seite beschrieben ist. Blockiert durch die Modellkonvertierung, einen beschrifteten Paritätstest-Datensatz und einen bestandenen Paritätsbericht. Bis dahin keine Live-Demo.",
  },
  {
    name: "Volksstärke aus Wabenrahmen",
    description:
      "Schätzung der Volksstärke aus Fotos der Wabenrahmen. Forschungskontext im Abschlussbericht (YOLO-basierte Bienenzählung, Forschung). Mit dieser Website wird kein Zählmodell bereitgestellt, daher ist diese Stufe nur geplant.",
  },
  {
    name: "Flugloch-Überwachung",
    description:
      "Kamerabasierte Aktivität am Flugloch: Verfolgung, Pollen, Sichtungen von Wespen und Hornissen, tote Bienen. Eine Idee aus dem Masterplan, keine gebaute Arbeit. Erfordert eine Prüfung durch Fachleute, bevor eine Aussage gemacht wird.",
  },
  {
    name: "Sensorik im Bienenstock",
    description:
      "Messung von Gewicht, Temperatur, Luftfeuchtigkeit, Kohlendioxid und Vibration. Eine Idee aus dem Masterplan, keine gebaute Arbeit.",
  },
  {
    name: "Akustik",
    description:
      "Abhören der Geräusche im Bienenstock auf Gesundheitssignale. Eine Idee aus dem Masterplan, keine gebaute Arbeit. Kein Teil des bildbasierten Systems im Bericht.",
  },
  {
    name: "Fusion und Prognose",
    description:
      "Kombination von Foto-, Sensor- und Tonsignalen zu Prognosen. Eine Idee aus dem Masterplan, keine gebaute Arbeit.",
  },
  {
    name: "Erregerspezifische Bildgebung",
    description:
      "Bildgebung, die auf bestimmte Erreger ausgerichtet ist. Eine Idee aus dem Masterplan, keine gebaute Arbeit. Erfordert eine Prüfung im Labor und durch Fachleute.",
  },
];

const tiersUr: Array<Partial<RoadmapTier>> = [
  {
    name: "تصویر سے بیماری کی جانچ",
    description:
      "دو مرحلوں والی تصویری جانچ جس کی وضاحت ڈیٹیکٹر کے صفحے پر ہے۔ ماڈل کی تبدیلی، لیبل شدہ برابری (parity) ٹیسٹ سیٹ، اور پاس شدہ برابری رپورٹ کی وجہ سے رکی ہوئی ہے۔ اس وقت تک کوئی لائیو ڈیمو نہیں۔",
  },
  {
    name: "فریموں سے کالونی کی طاقت",
    description:
      "فریموں کی تصاویر سے کالونی کی طاقت کا اندازہ۔ فائنل ایئر منصوبے کی رپورٹ میں تحقیقی پس منظر (YOLO پر مبنی شہد کی مکھیوں کی گنتی، تحقیق)۔ اس سائٹ کے ساتھ کوئی گنتی ماڈل فراہم نہیں کیا گیا، اس لیے یہ مرحلہ صرف منصوبہ بند ہے۔",
  },
  {
    name: "داخلے کی نگرانی",
    description:
      "کیمرے پر مبنی داخلی سرگرمی: ٹریکنگ، پولن، بھڑوں اور زنبوروں کی موجودگی، مردہ شہد کی مکھیاں۔ ماسٹر پلان کا ایک خیال، بنی ہوئی چیز نہیں۔ کوئی دعویٰ کرنے سے پہلے ماہرین کی تصدیق ضروری ہے۔",
  },
  {
    name: "چھتے میں سینسر",
    description:
      "وزن، درجہ حرارت، نمی، کاربن ڈائی آکسائیڈ اور ارتعاش کی پیمائش۔ ماسٹر پلان کا ایک خیال، بنی ہوئی چیز نہیں۔",
  },
  {
    name: "آواز کا تجزیہ",
    description:
      "صحت کے اشاروں کے لیے چھتے کی آوازیں سننا۔ ماسٹر پلان کا ایک خیال، بنی ہوئی چیز نہیں۔ رپورٹ میں موجود تصویر پر مبنی نظام کا حصہ نہیں۔",
  },
  {
    name: "انضمام اور پیش گوئی",
    description:
      "تصویر، سینسر اور آواز کے اشاروں کو ملا کر پیش گوئیاں کرنا۔ ماسٹر پلان کا ایک خیال، بنی ہوئی چیز نہیں۔",
  },
  {
    name: "مخصوص جراثیم کے لیے تصویر کشی",
    description:
      "مخصوص جراثیم پر مرکوز تصویر کشی۔ ماسٹر پلان کا ایک خیال، بنی ہوئی چیز نہیں۔ لیبارٹری اور ماہرین کی تصدیق ضروری ہے۔",
  },
];

export function getTiers(lang: "en" | "de" | "ur"): RoadmapTier[] {
  if (lang === "en") return tiers;
  const overrides = lang === "de" ? tiersDe : tiersUr;
  return tiers.map((tier, i) => ({ ...tier, ...overrides[i] }));
}

const sitePhasesDe = [
  {
    phase: "Phase 0 — Grundlagen",
    status: "Fertig",
    description: "Seitenstruktur, Design-Tokens, Layout, Versionsbanner, noindex und Startfreigabe-Prüfung.",
  },
  {
    phase: "Phase 1 — Präsentation",
    status: "Fertig",
    description: "Alle Präsentationsseiten aus dem Bericht gefüllt, mit sichtbaren Platzhaltern und Ausstehende-Markierungen für alles Unbestätigte.",
  },
  {
    phase: "Phase 2 — Live-Detektor",
    status: "Blockiert durch Paritätsdatensatz und Konvertierung",
    description: "Browser-Konvertierung der zwei bereitgestellten Modelle, ein bestandener Paritätstest und die vollständige Detektor-Oberfläche (Warteschlange, Verlauf, Exporte). Skripte und Anleitungen stehen in ml/.",
  },
  {
    phase: "Phase 3 und später",
    status: "Geplant",
    description: "Konten und API, eine mobile App, kontinuierliche Überwachung und ein Forschungszentrum. Aus dem Masterplan §14. Es sind keine Daten festgelegt.",
  },
];

const sitePhasesUr = [
  {
    phase: "مرحلہ 0 — بنیادیں",
    status: "مکمل",
    description: "سائٹ کی ساخت، ڈیزائن ٹوکنز، لے آؤٹ، ریلیز بینر، noindex، اور لانچ گیٹ۔",
  },
  {
    phase: "مرحلہ 1 — نمائش",
    status: "مکمل",
    description: "تمام نمائشی صفحات رپورٹ سے بھرے گئے، ہر غیر تصدیق شدہ چیز کے لیے نمایاں پلیس ہولڈرز اور زیرِ التوا نشانات کے ساتھ۔",
  },
  {
    phase: "مرحلہ 2 — لائیو ڈیٹیکٹر",
    status: "برابری (parity) سیٹ اور تبدیلی کی وجہ سے رکا ہوا",
    description: "فراہم کردہ دو ماڈلز کی براؤزر تبدیلی، پاس شدہ برابری ٹیسٹ، اور مکمل ڈیٹیکٹر انٹرفیس (قطار، ہسٹری، ایکسپورٹس)۔ اسکرپٹس اور ہدایات ml/ میں ہیں۔",
  },
  {
    phase: "مرحلہ 3 اور اس کے بعد",
    status: "منصوبہ بند",
    description: "اکاؤنٹس اور API، موبائل ایپ، مسلسل نگرانی، اور تحقیقی مرکز۔ ماسٹر پلان §14 سے۔ کوئی تاریخ مقرر نہیں۔",
  },
];

export function getSitePhases(lang: "en" | "de" | "ur") {
  if (lang === "en") return sitePhases;
  return lang === "de" ? sitePhasesDe : sitePhasesUr;
}
