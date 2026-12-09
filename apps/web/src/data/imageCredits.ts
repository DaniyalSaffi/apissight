/**
 * Site photo credits. Generated from the Wikimedia Commons metadata recorded at
 * collection time (see public/images/CREDITS.md). Do not hand-edit licence or
 * author fields; re-run the collection log instead.
 */
export interface ImageCredit {
  file: string;
  caption: string;
  author: string;
  licence: string;
  licenceUrl: string;
  sourceUrl: string;
}

export const imageCredits: ImageCredit[] = [
  {
    file: "images/stock/bee_closeup.jpg",
    caption: "A honeybee, close up.",
    author: "Thomas Bresson",
    licence: "CC BY 3.0",
    licenceUrl: "https://creativecommons.org/licenses/by/3.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:2012-07-25_16-50-44-apis-mellifera.jpg",
  },
  {
    file: "images/stock/bee_on_flower.jpg",
    caption: "A honeybee on a flower.",
    author: "Flocci Nivis",
    licence: "CC BY 4.0",
    licenceUrl: "https://creativecommons.org/licenses/by/4.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:20200530_Apis_mellifera_08.jpg",
  },
  {
    file: "images/stock/beehive_apiary.jpg",
    caption: "Beehives in an apiary.",
    author: "Alexkom000",
    licence: "CC BY 4.0",
    licenceUrl: "https://creativecommons.org/licenses/by/4.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:2026-05-24_Apiary_at_Passadi%C3%A7os_do_Mondego_1.jpg",
  },
  {
    file: "images/stock/chalkbrood.jpg",
    caption: "Chalkbrood mummies on a hive entrance board, with worker bees.",
    author: "Jeff Pettis from United States",
    licence: "CC BY 3.0 us",
    licenceUrl: "https://creativecommons.org/licenses/by/3.0/us/deed.en",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Ascosphaera_apis_(Maasen_ex_Claussen)_L.S._Olive_%26_Spiltoir_1324048.jpg",
  },
  {
    file: "images/stock/deformed_wing.jpg",
    caption: "A honeybee with deformed wings and a visible Varroa mite.",
    author: "Stefan de Konink",
    licence: "CC0",
    licenceUrl: "http://creativecommons.org/publicdomain/zero/1.0/deed.en",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Honey_bee_with_Deformed_Wing_Virus_and_Varroa_destructor.jpg",
  },
  {
    file: "images/stock/honeycomb.jpg",
    caption: "An abandoned honeycomb.",
    author: "Charles J. Sharp",
    licence: "CC BY-SA 4.0",
    licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Abandoned_bee_honeycomb.jpg",
  },
  {
    file: "images/stock/varroa.jpg",
    caption: "A Varroa mite on a bee nymph, magnified.",
    author: "Gilles San Martin from Namur, Belgium",
    licence: "CC BY-SA 2.0",
    licenceUrl: "https://creativecommons.org/licenses/by-sa/2.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Female_Varroa_destructor_on_the_head_of_a_bee_nymph_(5048099307).jpg",
  },
];

/**
 * Localised captions (D3). Only the caption wording is translated; file,
 * author, licence, and URLs are carried over unchanged from the entries
 * above, in the same order.
 */
export type ImageCreditsLang = "en" | "de" | "ur";

const captionsDe: string[] = [
  "Eine Honigbiene, Nahaufnahme.",
  "Eine Honigbiene auf einer Blüte.",
  "Bienenstöcke in einem Bienenstand.",
  "Kalkbrutmumien auf einem Anflugbrett, mit Arbeiterinnen.",
  "Eine Honigbiene mit missgebildeten Flügeln und einer sichtbaren Varroamilbe.",
  "Eine verlassene Bienenwabe.",
  "Eine Varroamilbe auf einer Bienenlarve, vergrößert.",
];

const captionsUr: string[] = [
  "ایک شہد کی مکھی، قریب سے۔",
  "پھول پر ایک شہد کی مکھی۔",
  "ایپیئری میں چھتے۔",
  "چھتے کے داخلی بورڈ پر چاک بروڈ کی ممیز، ورکر مکھیوں کے ساتھ۔",
  "بدشکل پروں اور نظر آنے والے ویروا مائٹ کے ساتھ ایک شہد کی مکھی۔",
  "ایک چھوڑا ہوا شہد کا چھتہ۔",
  "مکھی کے نمف پر ایک ویروا مائٹ، بڑا کر کے دکھایا گیا۔",
];

export const imageCreditsByLang: Record<ImageCreditsLang, ImageCredit[]> = {
  en: imageCredits,
  de: imageCredits.map((credit, index) => ({ ...credit, caption: captionsDe[index] })),
  ur: imageCredits.map((credit, index) => ({
    ...credit,
    caption: captionsUr[index],
    // Author names stay; only the English "from" is localised.
    author: credit.author
      .replace(" from United States", "، امریکہ سے")
      .replace(" from Namur, Belgium", "، نامور، بیلجیم سے"),
  })),
};
