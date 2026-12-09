/**
 * Learn content. Disease notes are kept to what the FYP report states about
 * visible signs, plus general guidance from the FAO beekeeping manual and
 * university extension sources named per disease. The whole page is pending
 * expert review. Guidance is general information, not a prescription for any
 * colony. No detection figures are shown. Uncertain items (acidified syrup,
 * DWV severe-case destruction advice, DWV variants, a universal mite
 * threshold) are deliberately NOT published here; they are questions for the
 * expert reviewer, not page content.
 */
export interface DiseaseGuidance {
  signs: string[];
  spread: string[];
  firstSteps: string[];
  cautions: string[];
  source: string;
}

export interface DiseaseNote {
  label: string;
  reportNotes: string[];
  source: string;
  /** General guidance from FAO / extension sources, pending expert review. */
  guidance?: DiseaseGuidance;
  /** Illustrative photo (freely licensed, not project field work). Width and
   * height are the file's pixel dimensions, for layout stability. */
  image?: { file: string; alt: string; caption: string; width: number; height: number };
}

export const diseases: DiseaseNote[] = [
  {
    label: "Varroa Mite Infestation",
    reportNotes: [
      "Caused by the Varroa mite, a parasite visible on bees. The report describes detection from close bee images and severity bands by mite count: light (1–2 mites), moderate (3–5), heavy (6 or more).",
      "The report notes that mites can be hard to see on poor-quality photos. Photo quality matters more than any other single factor.",
    ],
    source: "FYP report §4.5.2",
    guidance: {
      signs: [
        "Mites visible on adult bees, on the hive bottom board, or as brown-reddish spots on white pupae after decapping. Most mites hide inside capped brood, so mites seen on adults usually mean a high infestation.",
        "Scattered brood pattern with perforated cappings holding dead bees at the end of metamorphosis.",
        "Deformed bees with stunted abdomens or deformed wings.",
        "Visible signs usually mean a severe infestation is already present.",
      ],
      spread: [
        "Direct contact between bees; drifting bees and drones entering other hives; robbing of infested hives; mites passed at flowers.",
        "Beekeeper actions: moving parasitised bees or brood combs, and migratory beekeeping with infested colonies.",
      ],
      firstSteps: [
        "Count mites before deciding: 24-hour natural mite fall on the bottom board, or an alcohol wash, soapy wash, or sugar-shake sample. Sample regularly through the season.",
        "Compare counts with a local threshold. No single number applies everywhere: thresholds vary by area and season, so track mite fall against colony losses in your own apiaries. A US extension figure of about 2 mites per 100 bees is US guidance only, not a rule for Pakistan.",
        "Use integrated pest management: combine biotechnical methods (drone-brood removal, brood breaks, screened bottom boards) with acaricides. Treat all colonies in the apiary at the same time, use only products registered for bees, never treat during nectar flow, and rotate active ingredients to slow resistance.",
        "Monitor mite fall after treatment to check it worked.",
      ],
      cautions: [
        "A photo alone cannot confirm how heavy an infestation is. Counting is needed.",
        "Do not use plant-registered pesticides on bees.",
      ],
      source:
        "FAO (2020), Good beekeeping practices, Ch. 3; Penn State Extension, Methods to Control Varroa Mites. Accessed 12 Nov 2026. Pending expert review.",
    },
    image: {
      file: "images/stock/varroa.jpg",
      alt: "A Varroa mite on a bee nymph, magnified",
      caption: "Illustrative image. A Varroa mite on a bee nymph, magnified.",
      width: 960,
      height: 643,
    },
  },
  {
    label: "Deformed Wing Virus (DWV)",
    reportNotes: [
      "Shows as deformed wings. The report compares wing appearance against healthy wings.",
      "Bees with deformed wings may be unable to fly normally. Early cases can be subtle in photos.",
    ],
    source: "FYP report §4.5.2 (named 'Deformed Wing Disease' in parts of the report; this site uses the labels-file name)",
    guidance: {
      signs: [
        "Stubby, flightless or deformed wings; shortened, rounded, darkened abdomens; leg and wing paralysis; smaller body size; very short life.",
        "Obvious symptoms usually indicate a severe infection. Deformed wings often appear with Parasitic Mite Syndrome: spotty brood, sunken larvae, removed cappings, and a dwindling adult population.",
        "Many infected colonies show no visible symptoms. Deformed wings alone do not prove DWV: the same signs appear with heavy Varroa.",
      ],
      spread: [
        "Mainly through Varroa mites, which carry the virus between bees and drive it to damaging levels. Controlling mites is the main control for DWV.",
        "Also through faeces, royal jelly, saliva, contaminated food and flowers, queen-to-brood, and beekeeper movement of frames and equipment.",
      ],
      firstSteps: [
        "Control Varroa first: uncontrolled mite populations are the main driver of DWV infections. Follow the Varroa steps above.",
        "There is no specific treatment for the virus itself. No chemical treatment for viral infections is commercially available.",
        "Reduce spread and stress: do not move frames from symptomatic colonies, clean tools and equipment after inspecting them, keep colonies well fed, and rotate out old combs.",
        "Exact diagnosis needs PCR testing in a specialised laboratory.",
      ],
      cautions: [
        "A low mite count at the time deformed wings appear does not rule out DWV: mites and virus were probably both involved earlier.",
        "Experimental findings (thymol, propolis, fungal extracts) are not commercially available treatments and are not advice here.",
      ],
      source:
        "FAO (2020), Good beekeeping practices, Ch. 12; Penn State Extension, Viruses in Honey Bees. Accessed 12 Nov 2026. Pending expert review.",
    },
    image: {
      file: "images/stock/deformed_wing.jpg",
      alt: "A honeybee with deformed wings and a visible Varroa mite",
      caption: "Illustrative image. A honeybee with deformed wings and a visible Varroa mite.",
      width: 960,
      height: 742,
    },
  },
  {
    label: "Chalkbrood Disease",
    reportNotes: [
      "A brood disease. The report describes recognition from hive and brood images.",
      "The report lists chalkbrood among the three diseases in scope, alongside Varroa and DWV.",
    ],
    source: "FYP report §1.4.2 and §4.5.2",
    guidance: {
      signs: [
        "Mummified larvae: soft at first, taking the hexagonal shape of the cell, then drying hard. White to grey-black in colour.",
        "Mummies found in brood combs, on the bottom board, or at the hive entrance — often described as 'little stones'.",
        "Brood at frame edges and drone brood are hit hardest. Weaker, less-populated colonies are more susceptible.",
        "Chalkbrood mummies sit loose in the cell and feel sponge-like; stonebrood mummies are hard to crush and stick to the cell walls. The two must not be confused — get an expert check if unsure.",
      ],
      spread: [
        "Larvae ingest spores with food; spores germinate in the gut and larvae usually die after capping. Each dead larva produces billions of spores.",
        "Between hives through robbing, drifting, shared water, and contaminated equipment or combs. Spores can stay infectious in equipment and soil for many years.",
        "Favoured by chilled brood, low temperatures, high humidity, poor ventilation, and weak colonies.",
      ],
      firstSteps: [
        "There is no recommended chemical treatment. Colonies often recover on their own as the population grows under favourable conditions.",
        "Improve husbandry: sunny, dry hive sites with ventilation that does not chill the brood; avoid long cold inspections and poorly timed splits; keep food reserves up.",
        "Requeen with resistant stock where available, support hygienic behaviour (quick mummy removal), never transfer combs from infected colonies, and replace old brood comb regularly.",
        "Check colony strength and Varroa levels too: chalkbrood is stress-related and weaker colonies suffer more.",
      ],
      cautions: [
        "Colour alone does not stage the disease precisely.",
        "Spore persistence makes eradication impossible; management is about keeping colonies strong, not eliminating every spore.",
      ],
      source:
        "FAO (2020), Good beekeeping practices, Ch. 10; UF/IFAS Extension, Chalkbrood Recommendations (ENY116/AA138). Accessed 12 Nov 2026. Pending expert review.",
    },
    image: {
      file: "images/stock/chalkbrood.jpg",
      alt: "Chalkbrood mummies on a hive entrance board, with worker bees",
      caption: "Illustrative image. Chalkbrood mummies on a hive entrance board, with worker bees.",
      width: 768,
      height: 512,
    },
  },
  {
    label: "Healthy Honey Bee or Healthy Beehive",
    reportNotes: [
      "The Stage 2 'healthy' label means the model found no visible sign of the three diseases above in that photo.",
      "A healthy label is not proof that a colony is disease-free. Some diseases show no visible signs, or signs outside the photo.",
    ],
    source: "Labels file, Stage 2 label 0; FYP report §6.3.1 (limits of visual-only detection)",
    image: {
      file: "images/stock/bee_closeup.jpg",
      alt: "A honeybee, close up",
      caption: "Illustrative image. A honeybee, close up.",
      width: 960,
      height: 704,
    },
  },
];

/** Photo guidance from the report's input requirements. */
export const photoTips: string[] = [
  "Use a clear, well-lit photo in natural daylight, taken close to the bees or hive (the report suggests 12–18 inches).",
  "Accepted formats in the report's prototype: JPEG, PNG, WebP. Minimum size 640 by 480 pixels.",
  "Avoid blurry, dark, or distant photos. The report's preprocessing checks image quality first, and poor photos give unreliable results.",
  "One subject per photo works best: a single bee, a small group, or one frame area. Do not expect a wide shot of a whole apiary to support a health judgement.",
];

/**
 * Localised Learn content (D3). German (formal "Sie") and Urdu (Western
 * digits) drafts, pending expert review like the English original. Facts,
 * figures, source names, and dates are preserved from the English entries
 * above; only the wording is translated.
 */
export type LearnLang = "en" | "de" | "ur";

const diseasesDe: DiseaseNote[] = [
  {
    label: "Varroamilbenbefall",
    reportNotes: [
      "Verursacht durch die Varroamilbe, einen Parasiten, der auf Bienen sichtbar ist. Der Bericht beschreibt die Erkennung anhand von Nahaufnahmen von Bienen und Schweregrade nach Milbenzahl: leicht (1–2 Milben), mittel (3–5), schwer (6 oder mehr).",
      "Der Bericht weist darauf hin, dass Milben auf Fotos von schlechter Qualität schwer zu sehen sein können. Die Fotoqualität ist wichtiger als jeder andere einzelne Faktor.",
    ],
    source: "FYP-Bericht §4.5.2",
    guidance: {
      signs: [
        "Milben, die auf erwachsenen Bienen, auf dem Bodenbrett des Bienenstocks oder als braun-rötliche Flecken auf weißen Puppen nach dem Entdeckeln sichtbar sind. Die meisten Milben verstecken sich in verdeckelter Brut, sodass auf erwachsenen Bienen gesehene Milben in der Regel einen starken Befall bedeuten.",
        "Lückenhaftes Brutnest mit durchlöcherten Verdeckelungen, in denen sich tote Bienen am Ende der Metamorphose befinden.",
        "Missgebildete Bienen mit verkümmerten Hinterleibern oder missgebildeten Flügeln.",
        "Sichtbare Anzeichen bedeuten in der Regel, dass bereits ein schwerer Befall vorliegt.",
      ],
      spread: [
        "Direkter Kontakt zwischen Bienen; verflogene Bienen und Drohnen, die in andere Stöcke eindringen; Räuberei an befallenen Stöcken; Milben, die an Blüten weitergegeben werden.",
        "Handlungen der Imkerin oder des Imkers: das Umsetzen parasitierter Bienen oder Brutwaben und Wanderimkerei mit befallenen Völkern.",
      ],
      firstSteps: [
        "Zählen Sie die Milben, bevor Sie entscheiden: natürlicher Milbenfall über 24 Stunden auf dem Bodenbrett oder eine Alkoholwäsche, Seifenwäsche oder Puderzuckerprobe. Nehmen Sie während der Saison regelmäßig Proben.",
        "Vergleichen Sie die Zahlen mit einem örtlichen Schwellenwert. Keine einzelne Zahl gilt überall: Schwellenwerte unterscheiden sich je nach Gebiet und Saison, verfolgen Sie daher den Milbenfall im Verhältnis zu den Völkerverlusten in Ihren eigenen Bienenständen. Eine Angabe der US-Beratung von etwa 2 Milben pro 100 Bienen ist nur eine US-Empfehlung, keine Regel für Pakistan.",
        "Wenden Sie integrierten Pflanzenschutz an: Kombinieren Sie biotechnische Verfahren (Entfernung von Drohnenbrut, Brutpausen, Gitterböden) mit Akariziden. Behandeln Sie alle Völker im Bienenstand zur gleichen Zeit, verwenden Sie nur für Bienen zugelassene Produkte, behandeln Sie niemals während der Tracht und wechseln Sie die Wirkstoffe, um Resistenz zu verlangsamen.",
        "Überwachen Sie den Milbenfall nach der Behandlung, um zu prüfen, ob sie gewirkt hat.",
      ],
      cautions: [
        "Ein Foto allein kann nicht bestätigen, wie schwer ein Befall ist. Zählen ist nötig.",
        "Verwenden Sie keine für Pflanzen zugelassenen Pestizide bei Bienen.",
      ],
      source:
        "FAO (2020), Good beekeeping practices, Kap. 3; Penn State Extension, Methods to Control Varroa Mites. Abgerufen am 12. Nov. 2026. Fachliche Prüfung ausstehend.",
    },
    image: {
      file: "images/stock/varroa.jpg",
      alt: "Eine Varroamilbe auf einer Bienenlarve, vergrößert",
      caption: "Illustratives Bild. Eine Varroamilbe auf einer Bienenlarve, vergrößert.",
      width: 960,
      height: 643,
    },
  },
  {
    label: "Flügeldeformationsvirus (DWV)",
    reportNotes: [
      "Zeigt sich an missgebildeten Flügeln. Der Bericht vergleicht das Aussehen der Flügel mit gesunden Flügeln.",
      "Bienen mit missgebildeten Flügeln können möglicherweise nicht normal fliegen. Frühe Fälle können auf Fotos unauffällig sein.",
    ],
    source: "FYP-Bericht §4.5.2 (in Teilen des Berichts als „Deformed Wing Disease“ bezeichnet; diese Website verwendet den Namen aus der Beschriftungsdatei)",
    guidance: {
      signs: [
        "Stummelige, flugunfähige oder missgebildete Flügel; verkürzte, gerundete, dunklere Hinterleiber; Lähmung von Beinen und Flügeln; kleinere Körpergröße; sehr kurze Lebensdauer.",
        "Deutliche Symptome deuten in der Regel auf eine schwere Infektion hin. Missgebildete Flügel treten oft zusammen mit dem Parasitic Mite Syndrome auf: lückenhaftes Brutnest, eingesunkene Larven, entfernte Verdeckelungen und eine schwindende Zahl erwachsener Bienen.",
        "Viele infizierte Völker zeigen keine sichtbaren Symptome. Missgebildete Flügel allein beweisen DWV nicht: Dieselben Anzeichen treten bei starkem Varroabefall auf.",
      ],
      spread: [
        "Hauptsächlich durch Varroamilben, die das Virus zwischen Bienen übertragen und es auf schädliche Werte treiben. Die Kontrolle der Milben ist die wichtigste Maßnahme gegen DWV.",
        "Außerdem durch Kot, Gelée royale, Speichel, verunreinigtes Futter und Blüten, von der Königin auf die Brut sowie durch das Umsetzen von Rähmchen und Geräten durch die Imkerin oder den Imker.",
      ],
      firstSteps: [
        "Kontrollieren Sie zuerst die Varroamilben: Unkontrollierte Milbenpopulationen sind der Hauptantrieb für DWV-Infektionen. Folgen Sie den oben genannten Varroa-Schritten.",
        "Es gibt keine spezifische Behandlung für das Virus selbst. Eine chemische Behandlung von Virusinfektionen ist kommerziell nicht verfügbar.",
        "Verringern Sie Ausbreitung und Stress: Setzen Sie keine Rähmchen aus Völkern mit Symptomen um, reinigen Sie Werkzeuge und Geräte nach deren Kontrolle, halten Sie die Völker gut versorgt und tauschen Sie alte Waben aus.",
        "Eine genaue Diagnose erfordert einen PCR-Test in einem spezialisierten Labor.",
      ],
      cautions: [
        "Eine niedrige Milbenzahl zu dem Zeitpunkt, an dem missgebildete Flügel auftreten, schließt DWV nicht aus: Milben und Virus waren wahrscheinlich beide früher beteiligt.",
        "Experimentelle Befunde (Thymol, Propolis, Pilzextrakte) sind keine kommerziell verfügbaren Behandlungen und hier keine Empfehlung.",
      ],
      source:
        "FAO (2020), Good beekeeping practices, Kap. 12; Penn State Extension, Viruses in Honey Bees. Abgerufen am 12. Nov. 2026. Fachliche Prüfung ausstehend.",
    },
    image: {
      file: "images/stock/deformed_wing.jpg",
      alt: "Eine Honigbiene mit missgebildeten Flügeln und einer sichtbaren Varroamilbe",
      caption: "Illustratives Bild. Eine Honigbiene mit missgebildeten Flügeln und einer sichtbaren Varroamilbe.",
      width: 960,
      height: 742,
    },
  },
  {
    label: "Kalkbrut",
    reportNotes: [
      "Eine Brutkrankheit. Der Bericht beschreibt die Erkennung anhand von Bildern des Bienenstocks und der Brut.",
      "Der Bericht führt die Kalkbrut neben Varroa und DWV unter den drei Krankheiten im Umfang auf.",
    ],
    source: "FYP-Bericht §1.4.2 und §4.5.2",
    guidance: {
      signs: [
        "Mumifizierte Larven: zunächst weich, sie nehmen die sechseckige Form der Zelle an und trocknen dann hart aus. Weiß bis grau-schwarz gefärbt.",
        "Mumien, die in Brutwaben, auf dem Bodenbrett oder am Flugloch gefunden werden — oft als „kleine Steine“ beschrieben.",
        "Brut an den Rähmchenrändern und Drohnenbrut sind am stärksten betroffen. Schwächere, weniger bevölkerte Völker sind anfälliger.",
        "Kalkbrutmumien liegen locker in der Zelle und fühlen sich schwammartig an; Steinbrutmumien sind schwer zu zerdrücken und haften an den Zellwänden. Die beiden dürfen nicht verwechselt werden — lassen Sie es von einer Fachperson prüfen, wenn Sie unsicher sind.",
      ],
      spread: [
        "Larven nehmen Sporen mit dem Futter auf; die Sporen keimen im Darm und die Larven sterben in der Regel nach der Verdeckelung. Jede tote Larve produziert Milliarden von Sporen.",
        "Zwischen Stöcken durch Räuberei, Verflug, gemeinsames Wasser und verunreinigte Geräte oder Waben. Sporen können in Geräten und im Boden viele Jahre infektiös bleiben.",
        "Begünstigt durch verkühlte Brut, niedrige Temperaturen, hohe Luftfeuchtigkeit, schlechte Belüftung und schwache Völker.",
      ],
      firstSteps: [
        "Es gibt keine empfohlene chemische Behandlung. Völker erholen sich oft von selbst, wenn die Population unter günstigen Bedingungen wächst.",
        "Verbessern Sie die Haltung: sonnige, trockene Standorte mit Belüftung, die die Brut nicht verkühlt; vermeiden Sie lange kalte Kontrollen und schlecht getimte Ableger; halten Sie die Futtervorräte hoch.",
        "Weiseln Sie, wo verfügbar, mit resistentem Bestand um, unterstützen Sie hygienisches Verhalten (schnelles Entfernen der Mumien), übertragen Sie niemals Waben aus infizierten Völkern und ersetzen Sie alte Brutwaben regelmäßig.",
        "Prüfen Sie auch die Volksstärke und die Varroawerte: Kalkbrut ist stressbedingt und schwächere Völker leiden stärker.",
      ],
      cautions: [
        "Die Farbe allein bestimmt das Stadium der Krankheit nicht genau.",
        "Die Persistenz der Sporen macht eine Ausrottung unmöglich; bei der Behandlung geht es darum, die Völker stark zu halten, nicht jede Spore zu beseitigen.",
      ],
      source:
        "FAO (2020), Good beekeeping practices, Kap. 10; UF/IFAS Extension, Chalkbrood Recommendations (ENY116/AA138). Abgerufen am 12. Nov. 2026. Fachliche Prüfung ausstehend.",
    },
    image: {
      file: "images/stock/chalkbrood.jpg",
      alt: "Kalkbrutmumien auf einem Anflugbrett, mit Arbeiterinnen",
      caption: "Illustratives Bild. Kalkbrutmumien auf einem Anflugbrett, mit Arbeiterinnen.",
      width: 768,
      height: 512,
    },
  },
  {
    label: "Gesunde Honigbiene oder gesunder Bienenstock",
    reportNotes: [
      "Die Beschriftung „gesund“ in Stufe 2 bedeutet, dass das Modell in diesem Foto kein sichtbares Anzeichen der drei oben genannten Krankheiten gefunden hat.",
      "Eine gesunde Beschriftung ist kein Beweis dafür, dass ein Volk krankheitsfrei ist. Manche Krankheiten zeigen keine sichtbaren Anzeichen oder Anzeichen außerhalb des Fotos.",
    ],
    source: "Beschriftungsdatei, Stufe 2, Beschriftung 0; FYP-Bericht §6.3.1 (Grenzen der rein visuellen Erkennung)",
    image: {
      file: "images/stock/bee_closeup.jpg",
      alt: "Eine Honigbiene, Nahaufnahme",
      caption: "Illustratives Bild. Eine Honigbiene, Nahaufnahme.",
      width: 960,
      height: 704,
    },
  },
];

const photoTipsDe: string[] = [
  "Verwenden Sie ein klares, gut beleuchtetes Foto bei natürlichem Tageslicht, nahe an den Bienen oder dem Stock aufgenommen (der Bericht schlägt 12–18 Zoll vor).",
  "Akzeptierte Formate im Prototyp des Berichts: JPEG, PNG, WebP. Mindestgröße 640 mal 480 Pixel.",
  "Vermeiden Sie unscharfe, dunkle oder entfernte Fotos. Die Vorverarbeitung des Berichts prüft zuerst die Bildqualität, und schlechte Fotos liefern unzuverlässige Ergebnisse.",
  "Ein Motiv pro Foto funktioniert am besten: eine einzelne Biene, eine kleine Gruppe oder ein Rähmchenbereich. Erwarten Sie nicht, dass eine Weitaufnahme eines ganzen Bienenstands eine Gesundheitsbeurteilung trägt.",
];

const diseasesUr: DiseaseNote[] = [
  {
    label: "ویروا مائٹ کا انفیسٹیشن (Varroa Mite Infestation)",
    reportNotes: [
      "یہ ویروا مائٹ کی وجہ سے ہوتا ہے، جو ایک طفیلی ہے اور مکھیوں پر نظر آتا ہے۔ رپورٹ میں مکھیوں کی قریبی تصاویر سے شناخت اور مائٹس کی تعداد کے مطابق شدت کے درجے بیان کیے گئے ہیں: ہلکا (1–2 مائٹس)، درمیانہ (3–5)، شدید (6 یا اس سے زیادہ)۔",
      "رپورٹ میں بتایا گیا ہے کہ خراب معیار کی تصاویر میں مائٹس دیکھنا مشکل ہو سکتا ہے۔ تصویر کا معیار کسی بھی دوسرے واحد عنصر سے زیادہ اہم ہے۔",
    ],
    source: "FYP رپورٹ §4.5.2",
    guidance: {
      signs: [
        "بالغ مکھیوں پر، چھتے کے نچلے بورڈ پر، یا ڈھکن کھولنے کے بعد سفید پیوپا پر بھورے سرخی مائل دھبوں کی صورت میں نظر آنے والے مائٹس۔ زیادہ تر مائٹس بند بروڈ کے اندر چھپے ہوتے ہیں، اس لیے بالغ مکھیوں پر مائٹس نظر آنے کا مطلب عام طور پر زیادہ انفیسٹیشن ہوتا ہے۔",
        "بکھرا ہوا بروڈ پیٹرن جس میں سوراخ دار ڈھکن ہوں اور ان میں میٹامورفوسس کے اختتام پر مردہ مکھیاں ہوں۔",
        "بدشکل مکھیاں جن کے پیٹ سکڑے ہوئے ہوں یا پر بدشکل ہوں۔",
        "نظر آنے والی علامات کا مطلب عام طور پر یہ ہوتا ہے کہ شدید انفیسٹیشن پہلے سے موجود ہے۔",
      ],
      spread: [
        "مکھیوں کے درمیان براہ راست رابطہ؛ بھٹکی ہوئی مکھیاں اور ڈرونز کا دوسرے چھتوں میں داخل ہونا؛ متاثرہ چھتوں کی لوٹ مار؛ پھولوں پر مائٹس کا منتقل ہونا۔",
        "شہد کی مکھیاں پالنے والے کے اقدامات: طفیلی زدہ مکھیوں یا بروڈ کومبز کو منتقل کرنا، اور متاثرہ کالونیوں کے ساتھ نقل مکانی والی مکھی پالنا۔",
      ],
      firstSteps: [
        "فیصلہ کرنے سے پہلے مائٹس گنیں: نچلے بورڈ پر 24 گھنٹے کا قدرتی مائٹ فال، یا الکحل واش، صابن واش، یا شوگر شیک نمونہ۔ موسم بھر باقاعدگی سے نمونے لیں۔",
        "اعداد کا مقامی حد سے موازنہ کریں۔ کوئی ایک عدد ہر جگہ لاگو نہیں ہوتا: حدیں علاقے اور موسم کے مطابق مختلف ہوتی ہیں، اس لیے اپنے ایپیئریز میں کالونیوں کے نقصان کے مقابلے میں مائٹ فال کا حساب رکھیں۔ امریکی ایکسٹینشن کا تقریباً 2 مائٹس فی 100 مکھیوں کا عدد صرف امریکی رہنمائی ہے، پاکستان کے لیے کوئی اصول نہیں۔",
        "انٹیگریٹڈ پیسٹ مینجمنٹ استعمال کریں: بائیو ٹیکنیکل طریقوں (ڈرون بروڈ کو ہٹانا، بروڈ وقفے، جالی دار نچلے بورڈ) کو ایکری سائیڈز کے ساتھ ملائیں۔ ایپیئری کی تمام کالونیوں کا ایک ہی وقت میں علاج کریں، صرف مکھیوں کے لیے رجسٹرڈ مصنوعات استعمال کریں، نیکٹر فلو کے دوران کبھی علاج نہ کریں، اور مزاحمت کو سست کرنے کے لیے فعال اجزاء بدلیں۔",
        "علاج کے بعد مائٹ فال کی نگرانی کریں تاکہ معلوم ہو کہ علاج کارگر ہوا۔",
      ],
      cautions: [
        "صرف تصویر سے یہ تصدیق نہیں ہو سکتی کہ انفیسٹیشن کتنا شدید ہے۔ گنتی ضروری ہے۔",
        "مکھیوں پر پودوں کے لیے رجسٹرڈ کیڑے مار ادویات استعمال نہ کریں۔",
      ],
      source:
        "FAO (2020)، Good beekeeping practices، باب 3؛ Penn State Extension، Methods to Control Varroa Mites۔ 12 نومبر 2026 کو حاصل کیا گیا۔ ماہرانہ جائزہ زیر التوا ہے۔",
    },
    image: {
      file: "images/stock/varroa.jpg",
      alt: "مکھی کے نمف پر ایک ویروا مائٹ، بڑا کر کے دکھایا گیا",
      caption: "مثالی تصویر۔ مکھی کے نمف پر ایک ویروا مائٹ، بڑا کر کے دکھایا گیا۔",
      width: 960,
      height: 643,
    },
  },
  {
    label: "بدشکل پر وائرس (Deformed Wing Virus, DWV)",
    reportNotes: [
      "یہ بدشکل پروں کی صورت میں ظاہر ہوتا ہے۔ رپورٹ میں پروں کی شکل کا صحت مند پروں سے موازنہ کیا گیا ہے۔",
      "بدشکل پروں والی مکھیاں معمول کے مطابق اڑنے کے قابل نہیں ہو سکتیں۔ ابتدائی کیسز تصاویر میں معمولی ہو سکتے ہیں۔",
    ],
    source: "FYP رپورٹ §4.5.2 (رپورٹ کے بعض حصوں میں اسے 'Deformed Wing Disease' کہا گیا ہے؛ یہ سائٹ لیبلز فائل کا نام استعمال کرتی ہے)",
    guidance: {
      signs: [
        "چھوٹے، اڑنے سے قاصر یا بدشکل پر؛ چھوٹے، گول، گہرے رنگ کے پیٹ؛ ٹانگوں اور پروں کا فالج؛ جسامت کا چھوٹا ہونا؛ بہت مختصر عمر۔",
        "واضح علامات عام طور پر شدید انفیکشن کی نشاندہی کرتی ہیں۔ بدشکل پر اکثر پیراسائٹک مائٹ سنڈروم کے ساتھ ظاہر ہوتے ہیں: دھبے دار بروڈ، دھنسے ہوئے لاروا، ہٹائے گئے ڈھکن، اور بالغ مکھیوں کی گھٹتی ہوئی آبادی۔",
        "بہت سی متاثرہ کالونیوں میں کوئی نظر آنے والی علامات نہیں ہوتیں۔ صرف بدشکل پر DWV کو ثابت نہیں کرتے: یہی علامات شدید ویروا کے ساتھ بھی ظاہر ہوتی ہیں۔",
      ],
      spread: [
        "بنیادی طور پر ویروا مائٹس کے ذریعے، جو وائرس کو مکھیوں کے درمیان منتقل کرتے ہیں اور اسے نقصان دہ سطح تک لے جاتے ہیں۔ مائٹس پر قابو پانا DWV کا بنیادی کنٹرول ہے۔",
        "اس کے علاوہ فضلے، رائل جیلی، لعاب، آلودہ خوراک اور پھولوں، ملکہ سے بروڈ تک، اور مکھی پالنے والے کے فریموں اور آلات کی منتقلی کے ذریعے بھی۔",
      ],
      firstSteps: [
        "پہلے ویروا پر قابو پائیں: بے قابو مائٹ آبادی DWV انفیکشنز کی بنیادی وجہ ہے۔ اوپر دیے گئے ویروا کے اقدامات پر عمل کریں۔",
        "وائرس کے لیے کوئی مخصوص علاج نہیں ہے۔ وائرل انفیکشنز کا کوئی کیمیائی علاج تجارتی طور پر دستیاب نہیں ہے۔",
        "پھیلاؤ اور دباؤ کم کریں: علامات والی کالونیوں سے فریم منتقل نہ کریں، ان کا معائنہ کرنے کے بعد اوزار اور آلات صاف کریں، کالونیوں کو اچھی خوراک دیں، اور پرانے کومبز بدلیں۔",
        "درست تشخیص کے لیے خصوصی لیبارٹری میں PCR ٹیسٹنگ ضروری ہے۔",
      ],
      cautions: [
        "بدشکل پر ظاہر ہونے کے وقت مائٹس کی کم تعداد DWV کو خارج نہیں کرتی: مائٹس اور وائرس دونوں غالباً پہلے شامل تھے۔",
        "تجرباتی نتائج (تھائیمول، پروپولس، فنگل عرق) تجارتی طور پر دستیاب علاج نہیں ہیں اور یہاں مشورہ نہیں ہیں۔",
      ],
      source:
        "FAO (2020)، Good beekeeping practices، باب 12؛ Penn State Extension، Viruses in Honey Bees۔ 12 نومبر 2026 کو حاصل کیا گیا۔ ماہرانہ جائزہ زیر التوا ہے۔",
    },
    image: {
      file: "images/stock/deformed_wing.jpg",
      alt: "بدشکل پروں اور نظر آنے والے ویروا مائٹ کے ساتھ ایک شہد کی مکھی",
      caption: "مثالی تصویر۔ بدشکل پروں اور نظر آنے والے ویروا مائٹ کے ساتھ ایک شہد کی مکھی۔",
      width: 960,
      height: 742,
    },
  },
  {
    label: "چاک بروڈ بیماری (Chalkbrood Disease)",
    reportNotes: [
      "یہ بروڈ کی بیماری ہے۔ رپورٹ میں چھتے اور بروڈ کی تصاویر سے شناخت بیان کی گئی ہے۔",
      "رپورٹ میں چاک بروڈ کو ویروا اور DWV کے ساتھ دائرہ کار میں شامل تین بیماریوں میں شمار کیا گیا ہے۔",
    ],
    source: "FYP رپورٹ §1.4.2 اور §4.5.2",
    guidance: {
      signs: [
        "ممی بنے ہوئے لاروا: پہلے نرم، سیل کی شش پہلو شکل اختیار کرتے ہیں، پھر خشک ہو کر سخت ہو جاتے ہیں۔ رنگ سفید سے سرمئی سیاہ تک۔",
        "بروڈ کومبز میں، نچلے بورڈ پر، یا چھتے کے داخلی راستے پر پائی جانے والی ممیز — جنہیں اکثر 'چھوٹے پتھر' کہا جاتا ہے۔",
        "فریم کے کناروں پر بروڈ اور ڈرون بروڈ سب سے زیادہ متاثر ہوتے ہیں۔ کمزور، کم آبادی والی کالونیاں زیادہ حساس ہوتی ہیں۔",
        "چاک بروڈ کی ممیز سیل میں ڈھیلی پڑی ہوتی ہیں اور اسفنج جیسی محسوس ہوتی ہیں؛ اسٹون بروڈ کی ممیز کچلنا مشکل ہوتا ہے اور وہ سیل کی دیواروں سے چپکی ہوتی ہیں۔ دونوں کو آپس میں گڈمڈ نہیں کرنا چاہیے — اگر شک ہو تو ماہر سے جانچ کروائیں۔",
      ],
      spread: [
        "لاروا خوراک کے ساتھ اسپورز نگل لیتے ہیں؛ اسپورز آنت میں اگتے ہیں اور لاروا عام طور پر ڈھکن بند ہونے کے بعد مر جاتے ہیں۔ ہر مردہ لاروا اربوں اسپورز پیدا کرتا ہے۔",
        "چھتوں کے درمیان لوٹ مار، بھٹکنے، مشترکہ پانی، اور آلودہ آلات یا کومبز کے ذریعے۔ اسپورز آلات اور مٹی میں کئی سال تک متعدی رہ سکتے ہیں۔",
        "ٹھنڈے بروڈ، کم درجہ حرارت، زیادہ نمی، خراب ہوا داری، اور کمزور کالونیوں سے اسے فروغ ملتا ہے۔",
      ],
      firstSteps: [
        "کوئی تجویز کردہ کیمیائی علاج نہیں ہے۔ سازگار حالات میں آبادی بڑھنے کے ساتھ کالونیاں اکثر خود ٹھیک ہو جاتی ہیں۔",
        "دیکھ بھال بہتر بنائیں: دھوپ والے، خشک چھتے کے مقامات جن میں ہوا داری ہو مگر بروڈ ٹھنڈا نہ ہو؛ طویل سرد معائنوں اور غلط وقت پر تقسیم سے بچیں؛ خوراک کے ذخائر برقرار رکھیں۔",
        "جہاں دستیاب ہو، مزاحم اسٹاک کے ساتھ ملکہ بدلیں، حفظان صحت کے رویے کی حمایت کریں (ممیز کو جلد ہٹانا)، متاثرہ کالونیوں سے کومبز کبھی منتقل نہ کریں، اور پرانے بروڈ کومب باقاعدگی سے بدلیں۔",
        "کالونی کی طاقت اور ویروا کی سطح بھی جانچیں: چاک بروڈ دباؤ سے متعلق ہے اور کمزور کالونیاں زیادہ متاثر ہوتی ہیں۔",
      ],
      cautions: [
        "صرف رنگ بیماری کے مرحلے کا درست تعین نہیں کرتا۔",
        "اسپورز کی بقا خاتمے کو ناممکن بنا دیتی ہے؛ انتظام کا مقصد کالونیوں کو مضبوط رکھنا ہے، ہر اسپور کو ختم کرنا نہیں۔",
      ],
      source:
        "FAO (2020)، Good beekeeping practices، باب 10؛ UF/IFAS Extension، Chalkbrood Recommendations (ENY116/AA138)۔ 12 نومبر 2026 کو حاصل کیا گیا۔ ماہرانہ جائزہ زیر التوا ہے۔",
    },
    image: {
      file: "images/stock/chalkbrood.jpg",
      alt: "چھتے کے داخلی بورڈ پر چاک بروڈ کی ممیز، ورکر مکھیوں کے ساتھ",
      caption: "مثالی تصویر۔ چھتے کے داخلی بورڈ پر چاک بروڈ کی ممیز، ورکر مکھیوں کے ساتھ۔",
      width: 768,
      height: 512,
    },
  },
  {
    label: "صحت مند شہد کی مکھی یا صحت مند چھتہ (Healthy Honey Bee or Healthy Beehive)",
    reportNotes: [
      "مرحلہ 2 کے 'صحت مند' لیبل کا مطلب ہے کہ ماڈل کو اس تصویر میں اوپر دی گئی تین بیماریوں کی کوئی نظر آنے والی علامت نہیں ملی۔",
      "صحت مند لیبل اس بات کا ثبوت نہیں ہے کہ کالونی بیماری سے پاک ہے۔ بعض بیماریوں کی کوئی نظر آنے والی علامات نہیں ہوتیں، یا علامات تصویر سے باہر ہوتی ہیں۔",
    ],
    source: "لیبلز فائل، مرحلہ 2 لیبل 0؛ FYP رپورٹ §6.3.1 (صرف بصری شناخت کی حدود)",
    image: {
      file: "images/stock/bee_closeup.jpg",
      alt: "ایک شہد کی مکھی، قریب سے",
      caption: "مثالی تصویر۔ ایک شہد کی مکھی، قریب سے۔",
      width: 960,
      height: 704,
    },
  },
];

const photoTipsUr: string[] = [
  "قدرتی دن کی روشنی میں واضح، اچھی روشنی والی تصویر استعمال کریں، جو مکھیوں یا چھتے کے قریب سے لی گئی ہو (رپورٹ میں 12–18 انچ تجویز کیا گیا ہے)۔",
  "رپورٹ کے پروٹوٹائپ میں قبول شدہ فارمیٹس: JPEG، PNG، WebP۔ کم از کم سائز 640 بائی 480 پکسلز۔",
  "دھندلی، تاریک، یا دور سے لی گئی تصاویر سے بچیں۔ رپورٹ کی پری پروسیسنگ پہلے تصویر کے معیار کی جانچ کرتی ہے، اور خراب تصاویر ناقابل اعتماد نتائج دیتی ہیں۔",
  "فی تصویر ایک موضوع بہترین کام کرتا ہے: ایک مکھی، ایک چھوٹا گروپ، یا فریم کا ایک حصہ۔ پورے ایپیئری کی وسیع تصویر سے صحت کے فیصلے کی توقع نہ رکھیں۔",
];

export const diseasesByLang: Record<LearnLang, DiseaseNote[]> = {
  en: diseases,
  de: diseasesDe,
  ur: diseasesUr,
};

export const photoTipsByLang: Record<LearnLang, string[]> = {
  en: photoTips,
  de: photoTipsDe,
  ur: photoTipsUr,
};
