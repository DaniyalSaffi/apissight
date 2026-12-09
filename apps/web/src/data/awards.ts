/**
 * Awards data. Organiser-confirmed facts and team statements are kept separate.
 * Team placings are statements by the project team, never verified facts;
 * certificates are to be added.
 * Team statements below are the project lead's words of 12 Nov 2026, recorded
 * exactly. See the local research notes (entries #19–#25, #43–#46) and the
 * local open-items list (AWARD-1, AWARD-2).
 */
export interface Award {
  event: string;
  organiser: string;
  eventDate: string;
  organiserFacts: string;
  organiserUrl: string;
  teamClaim: string;
  status: "certificate to be added";
}

export const awards: Award[] = [
  {
    event: "AgriFusion 2025",
    organiser: "Office of Research, Innovation, and Commercialization (ORIC), Namal University, Mianwali",
    eventDate: "31 May 2025 (organiser-confirmed)",
    organiserFacts:
      "National Symposium on Agricultural Innovation: 'Multidisciplinary Technologies and Innovations for Sustainable Agriculture'. The programme included student-led agricultural projects, an idea pitch competition, panel discussions, and industry stalls. The organiser page checked names no winners.",
    organiserUrl:
      "https://namal.edu.pk/event/agrifusion-2025-highlights-multidisciplinary-innovations-for-a-sustainable-agricultural-future-0862",
    teamClaim:
      "Our team took 1st place in the overall AgriFusion competition, 1st in the Idea Pitch, and the Best Project category. (Statement by the project lead, 12 Nov 2026. Exact titles to be confirmed against the certificate or result page.)",
    status: "certificate to be added",
  },
  {
    event: "Innovative Lyallpur 3.0",
    organiser:
      "Department of Computer Sciences, The University of Faisalabad (TUF), with IEEE TUF Student Branch, IEEE ComSoc Lahore, and IEEE Faisalabad Sub-Section",
    eventDate: "approx. 29 May 2025 (tentative; organiser coverage dated 30 May 2025)",
    organiserFacts:
      "National project expo and innovation summit. The organiser's blog describes over 250 final-year projects from more than 35 universities and publishes the top three prizes only. No fourth place is published there.",
    organiserUrl:
      "https://blog.tuf.edu.pk/innovative-lyallpur-3-0-empowering-pakistans-youth-through-technology-and-innovation/",
    teamClaim:
      "Our team was 4th. Scope, overall or category, to be confirmed. (Statement by the project lead, 12 Nov 2026.)",
    status: "certificate to be added",
  },
];

/**
 * Localised awards (D3). EN export above stays the source for other importers.
 * Institution and event names are proper nouns and stay as published; the
 * team-statement attribution and certificate status keep their exact meaning.
 */
const awardsDe: Array<Partial<Award>> = [
  {
    eventDate: "31. Mai 2025 (vom Veranstalter bestätigt)",
    organiserFacts:
      "Nationales Symposium für landwirtschaftliche Innovation: „Multidisciplinary Technologies and Innovations for Sustainable Agriculture“. Das Programm umfasste von Studierenden geleitete landwirtschaftliche Projekte, einen Idea-Pitch-Wettbewerb, Podiumsdiskussionen und Industriestände. Die geprüfte Veranstalterseite nennt keine Gewinnerinnen oder Gewinner.",
    teamClaim:
      "Unser Team belegte den 1. Platz im Gesamtwettbewerb der AgriFusion, den 1. Platz beim Idea Pitch und die Kategorie „Best Project“. (Aussage der Projektleitung, 12. Nov. 2026. Die genauen Titel sind anhand der Urkunde oder der Ergebnisseite zu bestätigen.)",
  },
  {
    organiser:
      "Department of Computer Sciences, The University of Faisalabad (TUF), mit IEEE TUF Student Branch, IEEE ComSoc Lahore und IEEE Faisalabad Sub-Section",
    eventDate: "ca. 29. Mai 2025 (vorläufig; Berichterstattung des Veranstalters vom 30. Mai 2025)",
    organiserFacts:
      "Nationale Projektausstellung und Innovationsgipfel. Der Blog des Veranstalters beschreibt über 250 Abschlussprojekte von mehr als 35 Universitäten und veröffentlicht nur die ersten drei Preise. Ein vierter Platz ist dort nicht veröffentlicht.",
    teamClaim:
      "Unser Team belegte den 4. Platz. Der Geltungsbereich, insgesamt oder Kategorie, ist noch zu bestätigen. (Aussage der Projektleitung, 12. Nov. 2026.)",
  },
];

const awardsUr: Array<Partial<Award>> = [
  {
    eventDate: "31 مئی 2025 (منتظم کی تصدیق شدہ)",
    organiserFacts:
      "زرعی جدت پر قومی سمپوزیم: ’Multidisciplinary Technologies and Innovations for Sustainable Agriculture‘۔ پروگرام میں طلبہ کے زرعی منصوبے، آئیڈیا پچ مقابلہ، پینل مباحثے اور صنعتی اسٹال شامل تھے۔ منتظم کے جس صفحے کا جائزہ لیا گیا، اس میں کسی فاتح کا نام نہیں دیا گیا۔",
    teamClaim:
      "ہماری ٹیم نے مجموعی AgriFusion مقابلے میں پہلی پوزیشن، آئیڈیا پچ میں پہلی پوزیشن، اور بہترین منصوبہ کیٹیگری حاصل کی۔ (منصوبے کے سربراہ کا بیان، 12 نومبر 2026۔ درست عنوانات کی تصدیق سرٹیفکیٹ یا نتائج کے صفحے سے کی جانی ہے۔)",
  },
  {
    organiser:
      "Department of Computer Sciences, The University of Faisalabad (TUF)، IEEE TUF Student Branch، IEEE ComSoc Lahore اور IEEE Faisalabad Sub-Section کے ساتھ",
    eventDate: "تقریباً 29 مئی 2025 (عارضی؛ منتظم کی کوریج 30 مئی 2025 کی ہے)",
    organiserFacts:
      "قومی منصوبوں کی نمائش اور جدت کا سربراہی اجلاس۔ منتظم کا بلاگ 35 سے زائد جامعات کے 250 سے زائد فائنل ایئر منصوبوں کا ذکر کرتا ہے اور صرف پہلے تین انعامات شائع کرتا ہے۔ وہاں چوتھی پوزیشن شائع نہیں کی گئی۔",
    teamClaim:
      "ہماری ٹیم چوتھی پوزیشن پر رہی۔ دائرہ کار، مجموعی یا کیٹیگری، ابھی تصدیق طلب ہے۔ (منصوبے کے سربراہ کا بیان، 12 نومبر 2026۔)",
  },
];

export function getAwards(lang: "en" | "de" | "ur"): Award[] {
  if (lang === "en") return awards;
  const overrides = lang === "de" ? awardsDe : awardsUr;
  return awards.map((award, i) => ({ ...award, ...overrides[i] }));
}
