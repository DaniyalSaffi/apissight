/**
 * Team data. Names and roles follow the FYP report plus owner decisions of
 * 2026-11-12. Inclusion of every person named here is confirmed by the
 * project lead, 12 Nov 2026 (a statement by the project lead; written
 * confirmations can be added later). Student IDs are never shown. One-line
 * factual bios from the report are shown; full bios, photos, and quotes
 * were not supplied.
 * Both co-supervisors are listed: Shehzad Arif and Fritz Böhmler
 * (industry partner). Role order follows the project lead's decision:
 * supervisor, co-supervisors, then the two students.
 * See the local open-items list (TEAM-1 to TEAM-5), kept outside the repo.
 */
export type ConsentStatus = "pending" | "verbal" | "confirmed";

export interface TeamMember {
  name: string;
  role: string;
  source: string;
  consent: ConsentStatus;
  consentNote: string;
  bio: string | null;
  photo: string | null;
  links: { email: string | null; github: string | null; linkedin: string | null };
}

const CONFIRMED_NOTE =
  "Confirmed by the project lead, 12 Nov 2026. Written confirmations can be added later.";

export const team: TeamMember[] = [
  {
    name: "Mr. Muhammad Bilal",
    role: "Supervisor",
    source: "FYP report, Declaration (p. i) and Acknowledgments (p. ii)",
    consent: "confirmed",
    consentNote: CONFIRMED_NOTE,
    bio: "Supervisor of the final-year project, Department of Computer Science, Namal University.",
    photo: null,
    links: { email: null, github: null, linkedin: null },
  },
  {
    name: "Mr. Shehzad Arif",
    role: "Co-supervisor",
    source: "FYP report, Acknowledgments (p. ii)",
    consent: "confirmed",
    consentNote: CONFIRMED_NOTE,
    bio: "Co-supervisor of the final-year project, Department of Computer Science, Namal University.",
    photo: null,
    links: { email: null, github: null, linkedin: null },
  },
  {
    name: "Mr. Fritz Böhmler",
    role: "Co-supervisor (industry partner), CEO and Managing Director, SAWiE Ecosystem",
    source:
      "Project poster (co-supervisor line) and owner decision of 12 Nov 2026. The report names him as SAWiE CEO (§1.8).",
    consent: "confirmed",
    consentNote: CONFIRMED_NOTE,
    bio: "Chief Executive Officer and Managing Director of SAWiE Ecosystem, the project's primary industrial partner; industry co-supervisor of the project.",
    photo: null,
    links: { email: null, github: null, linkedin: null },
  },
  {
    name: "Muhammad Daniyal Saffi",
    role: "Co-author and project lead",
    source: "FYP report, title page and Declaration (p. i). Full name form confirmed by the owner on 12 Nov 2026; short form M. Daniyal Saffi is used in credits.",
    consent: "confirmed",
    consentNote: "Project lead. Publication of name and contact details confirmed by the person.",
    bio: "BSc Computer Science student (class of 2021–2025), Department of Computer Science, Namal University; co-author of the project report and project lead.",
    photo: null,
    links: {
      email: "daniyals0316@gmail.com",
      github: null,
      linkedin: "https://www.linkedin.com/in/muhammad-daniyal-saffi-91320322a",
    },
  },
  {
    name: "Amina Ahmad",
    role: "Co-author and project partner",
    source: "FYP report, title page and Declaration (p. i)",
    consent: "confirmed",
    consentNote: CONFIRMED_NOTE,
    bio: "BSc Computer Science student (class of 2021–2025), Department of Computer Science, Namal University; co-author of the project report and project partner.",
    photo: null,
    links: { email: null, github: null, linkedin: null },
  },
];

/** Localised team data (D3). Names stay as published; only the "Mr." title is localised. */
const CONFIRMED_NOTE_DE =
  "Bestätigt durch die Projektleitung, 12. Nov. 2026. Schriftliche Bestätigungen können später ergänzt werden.";
const CONFIRMED_NOTE_UR =
  "منصوبے کے سربراہ کی تصدیق، 12 نومبر 2026۔ تحریری تصدیقات بعد میں شامل کی جا سکتی ہیں۔";

const teamDe: Array<Partial<TeamMember>> = [
  {
    name: "Herr Muhammad Bilal",
    role: "Betreuer",
    source: "Abschlussbericht, Erklärung (S. i) und Danksagungen (S. ii)",
    consentNote: CONFIRMED_NOTE_DE,
    bio: "Betreuer des Abschlussprojekts, Department of Computer Science, Namal University.",
  },
  {
    name: "Herr Shehzad Arif",
    role: "Co-Betreuer",
    source: "Abschlussbericht, Danksagungen (S. ii)",
    consentNote: CONFIRMED_NOTE_DE,
    bio: "Co-Betreuer des Abschlussprojekts, Department of Computer Science, Namal University.",
  },
  {
    name: "Herr Fritz Böhmler",
    role: "Co-Betreuer (Industriepartner), CEO und Managing Director, SAWiE Ecosystem",
    source:
      "Projektposter (Zeile zum Co-Betreuer) und Entscheidung des Inhabers vom 12. Nov. 2026. Der Bericht nennt ihn als CEO von SAWiE (§1.8).",
    consentNote: CONFIRMED_NOTE_DE,
    bio: "Chief Executive Officer und Managing Director von SAWiE Ecosystem, dem wichtigsten Industriepartner des Projekts; Co-Betreuer des Projekts seitens der Industrie.",
  },
  {
    role: "Mitautor und Projektleitung",
    source: "Abschlussbericht, Titelseite und Erklärung (S. i). Die vollständige Namensform wurde vom Inhaber am 12. Nov. 2026 bestätigt; die Kurzform M. Daniyal Saffi wird in den Nachweisen verwendet.",
    consentNote: "Projektleitung. Die Veröffentlichung von Name und Kontaktdaten wurde von der Person bestätigt.",
    bio: "Student im BSc Computer Science (Jahrgang 2021–2025), Department of Computer Science, Namal University; Mitautor des Projektberichts und Projektleitung.",
  },
  {
    role: "Mitautorin und Projektpartnerin",
    source: "Abschlussbericht, Titelseite und Erklärung (S. i)",
    consentNote: CONFIRMED_NOTE_DE,
    bio: "Studentin im BSc Computer Science (Jahrgang 2021–2025), Department of Computer Science, Namal University; Mitautorin des Projektberichts und Projektpartnerin.",
  },
];

const teamUr: Array<Partial<TeamMember>> = [
  {
    name: "جناب Muhammad Bilal",
    role: "نگران",
    source: "فائنل ایئر منصوبے کی رپورٹ، اعلامیہ (صفحہ i) اور اظہارِ تشکر (صفحہ ii)",
    consentNote: CONFIRMED_NOTE_UR,
    bio: "فائنل ایئر منصوبے کے نگران، Department of Computer Science، Namal University۔",
  },
  {
    name: "جناب Shehzad Arif",
    role: "شریک نگران",
    source: "فائنل ایئر منصوبے کی رپورٹ، اظہارِ تشکر (صفحہ ii)",
    consentNote: CONFIRMED_NOTE_UR,
    bio: "فائنل ایئر منصوبے کے شریک نگران، Department of Computer Science، Namal University۔",
  },
  {
    name: "جناب Fritz Böhmler",
    role: "شریک نگران (صنعتی شراکت دار)، CEO اور Managing Director، SAWiE Ecosystem",
    source:
      "منصوبے کا پوسٹر (شریک نگران کی سطر) اور مالک کا 12 نومبر 2026 کا فیصلہ۔ رپورٹ میں انہیں SAWiE کا CEO کہا گیا ہے (§1.8)۔",
    consentNote: CONFIRMED_NOTE_UR,
    bio: "SAWiE Ecosystem کے Chief Executive Officer اور Managing Director، جو منصوبے کا بنیادی صنعتی شراکت دار ہے؛ منصوبے کے صنعتی شریک نگران۔",
  },
  {
    role: "شریک مصنف اور منصوبے کے سربراہ",
    source: "فائنل ایئر منصوبے کی رپورٹ، عنوان کا صفحہ اور اعلامیہ (صفحہ i)۔ نام کی مکمل صورت کی تصدیق مالک نے 12 نومبر 2026 کو کی؛ کریڈٹس میں مختصر صورت M. Daniyal Saffi استعمال ہوتی ہے۔",
    consentNote: "منصوبے کے سربراہ۔ نام اور رابطے کی تفصیلات کی اشاعت کی تصدیق خود اس شخص نے کی ہے۔",
    bio: "BSc Computer Science کے طالب علم (بیچ 2021–2025)، Department of Computer Science، Namal University؛ منصوبے کی رپورٹ کے شریک مصنف اور منصوبے کے سربراہ۔",
  },
  {
    role: "شریک مصنفہ اور منصوبے کی شراکت دار",
    source: "فائنل ایئر منصوبے کی رپورٹ، عنوان کا صفحہ اور اعلامیہ (صفحہ i)",
    consentNote: CONFIRMED_NOTE_UR,
    bio: "BSc Computer Science کی طالبہ (بیچ 2021–2025)، Department of Computer Science، Namal University؛ منصوبے کی رپورٹ کی شریک مصنفہ اور منصوبے کی شراکت دار۔",
  },
];

export function getTeam(lang: "en" | "de" | "ur"): TeamMember[] {
  if (lang === "en") return team;
  const overrides = lang === "de" ? teamDe : teamUr;
  return team.map((member, i) => ({ ...member, ...overrides[i] }));
}
