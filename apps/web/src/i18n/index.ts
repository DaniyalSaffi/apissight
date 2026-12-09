import { href, type LangCode } from "../site.config";
import { en, type Dictionary } from "./en";
import { de } from "./de";
import { ur } from "./ur";

export const dictionaries: Record<LangCode, Dictionary> = { en, de, ur };

export function getDict(lang: LangCode): Dictionary {
  return dictionaries[lang] ?? en;
}

export function dirFor(lang: LangCode): "ltr" | "rtl" {
  return lang === "ur" ? "rtl" : "ltr";
}

/** Localise a site path ("/project", "/project#how-it-works", "/") for a language. */
export function localizePath(path: string, lang: LangCode): string {
  if (lang === "en") return href(path);
  const [pathname, hash] = path.split("#");
  const clean = pathname === "/" ? `/${lang}/` : `/${lang}${pathname}`;
  return href(hash ? `${clean}#${hash}` : clean);
}

/** Strip base + language prefix from a pathname, returning the EN path ("/project/"). */
export function stripLang(pathname: string): { lang: LangCode; path: string } {
  const base = import.meta.env.BASE_URL ?? "/";
  let p = pathname;
  if (base !== "/" && p.startsWith(base)) p = `/${p.slice(base.length)}`;
  const match = p.match(/^\/(de|ur)(\/.*)?$/);
  if (match) return { lang: match[1] as LangCode, path: match[2] ?? "/" };
  return { lang: "en", path: p };
}

/** Same page in another language (keeps the current page in the switcher). */
export function alternatePath(pathname: string, target: LangCode): string {
  const { path } = stripLang(pathname);
  return localizePath(path === "" ? "/" : path, target);
}
