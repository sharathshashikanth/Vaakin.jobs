import { FIELD_MAP, type FieldKey } from "./fields";
import type { T } from "./i18n";
import { NONE, type FieldValue, type Values } from "./types";
import { capFirst, titleCase } from "./text";

/** How a stored value is shown to the user, in their language. */
export function show(key: FieldKey, v: FieldValue | undefined, t: T): string {
  if (v === undefined) return "";
  if (v === NONE) return key === "gender" ? t("opt.gender.na") : t("notGiven");
  const def = FIELD_MAP[key];
  if (Array.isArray(v)) return list(v).join(", ");
  if (def.kind === "choice") return t(`opt.${key}.${v}` as never);
  if (def.kind === "years") return years(v, t);
  // Tidied again on display, so answers saved by an older version look right too
  return def.titleCase ? titleCase(v) : def.kind === "phone" ? v : capFirst(v);
}

export function years(v: string, t: T): string {
  const n = parseFloat(v);
  if (!Number.isFinite(n)) return v;
  if (n === 0) return t("opt.experience.0");
  if (n === 1) return t("year");
  if (n >= 10 && v === "10") return t("opt.experience.10");
  return t("years", { n });
}

export function has(values: Values, key: FieldKey): boolean {
  const v = values[key];
  return v !== undefined && v !== NONE && !(Array.isArray(v) && v.length === 0);
}

export function list(v: FieldValue | undefined): string[] {
  if (!v || v === NONE) return [];
  // Each item starts with a capital and has no stray punctuation ("designing wiring." -> "Designing wiring")
  return (Array.isArray(v) ? v : [v]).map(capFirst).filter(Boolean);
}

/** Plain-text resume, used for Listen, share fallback and copy. */
export function resumeText(values: Values, t: T): string {
  const lines = [show("name", values.name, t), show("phone", values.phone, t), show("place", values.place, t)];
  lines.push("", `${t("experience")}: ${show("experience", values.experience, t)}`);
  if (has(values, "skills")) lines.push(`${t("skills")}: ${show("skills", values.skills, t)}`);
  if (has(values, "education")) lines.push(`${t("education")}: ${show("education", values.education, t)}`);
  lines.push(`${t("languages")}: ${show("languages", values.languages, t)}`, "", t("builtUsing"));
  return lines.join("\n");
}
