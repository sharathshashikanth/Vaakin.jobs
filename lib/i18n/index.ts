// Languages and UI text are data, not code:
//   config/languages.json   which languages the app offers (add or remove a line)
//   locales/en.json         the source text; every other language is translated from it
//   locales/<code>.json     optional ready-made translations (used before / without the AI)
// The server fills any missing text with the configured AI and caches it (app/api/i18n).
import languagesJson from "@/config/languages.json";
import enJson from "@/locales/en.json";
import { SKILL_TAGS } from "../fields";

export interface LanguageDef { code: string; native: string; english: string; speech: string }

export const LANGUAGES = languagesJson as LanguageDef[];
export const DEFAULT_LANG = LANGUAGES[0].code;

export type Messages = Record<string, string>;
export type MessageKey = string;

/** Source text: locales/en.json plus the skill tag labels from config. */
export const BASE: Messages = {
  ...(enJson as Messages),
  ...Object.fromEntries(SKILL_TAGS.map((t) => [`tag.${t.id}`, t.label])),
};

export function getLanguage(code: string): LanguageDef {
  return LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0];
}

/** Guess the user's language from the browser, only to pre-select it in the picker. */
export function guessLanguage(): string {
  if (typeof navigator === "undefined") return DEFAULT_LANG;
  for (const p of navigator.languages ?? [navigator.language]) {
    const base = p.toLowerCase().split("-")[0];
    if (LANGUAGES.some((l) => l.code === base)) return base;
  }
  return DEFAULT_LANG;
}

export type Vars = Record<string, string | number>;
export type T = (key: MessageKey, vars?: Vars) => string;

export function makeT(messages: Messages, isTouch: boolean): T {
  const tap = isTouch ? "Tap" : "Click";
  return (key, vars = {}) => {
    let s = messages[key] ?? BASE[key] ?? key;
    const all: Vars = { tap, tapl: tap.toLowerCase(), ...vars };
    for (const [k, v] of Object.entries(all)) s = s.split(`{${k}}`).join(String(v));
    return s;
  };
}

/** Placeholders like {name} found in a string (used to check translations). */
export function placeholders(s: string): string[] {
  return (s.match(/\{[a-zA-Z]+\}/g) ?? []).sort();
}

/** English source text for a key (with the same {placeholders} filled), or "" when the
 * current text is already the same. Used for messages listed in config.i18n.alsoInEnglish. */
export function makeEnglish(t: T, isTouch: boolean, list: readonly string[]): (key: MessageKey, vars?: Vars) => string {
  const enT = makeT(BASE, isTouch);
  return (key, vars) => {
    if (!list.includes(key)) return "";
    const en = enT(key, vars);
    return en === t(key, vars) ? "" : en;
  };
}
