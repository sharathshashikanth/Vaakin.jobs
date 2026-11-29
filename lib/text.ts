// Tidying of answers for the resume, used when an answer is saved and again when it is shown (so answers saved
// by an older version look right too). Scripts without capital letters (Kannada, Hindi...) are left as they are.

const EDGE = /^[\s.,;:!?।…'"“”‘’()-]+|[\s.,;:!?।…'"“”‘’()-]+$/gu;

/** No stray punctuation or extra spaces around a value: "Designing wiring." -> "Designing wiring". */
export function tidy(s: string): string {
  return s.replace(/\s+/g, " ").replace(EDGE, "").trim();
}

/** First letter as a capital: "driving" -> "Driving" ("C programming", "12th standard" stay as they are). */
export function capFirst(s: string): string {
  const t = tidy(s);
  return t ? t.charAt(0).toLocaleUpperCase() + t.slice(1) : t;
}

/** Every word starting with a capital, for names and places: "ravi kumar" -> "Ravi Kumar". Words that already
 * have a capital inside ("McDonald") are kept. */
export function titleCase(s: string): string {
  return tidy(s).split(" ").map((w) => (w === w.toLocaleLowerCase() ? w.charAt(0).toLocaleUpperCase() + w.slice(1) : w)).join(" ");
}

/** One sentence end: "Driving, Cooking.." -> "Driving, Cooking." and no space before a full stop. */
export function tidySentence(s: string): string {
  return s.replace(/\s+([.,;:!?।])/gu, "$1").replace(/([.।])(\s*[.।])+/gu, "$1").replace(/\s{2,}/g, " ").trim();
}
