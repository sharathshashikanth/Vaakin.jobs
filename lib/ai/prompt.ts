import prompts from "@/config/prompts.json";
import { FIELD_MAP, SKILL_TAGS, FIELDS, type FieldKey } from "../fields";
import { getLanguage } from "../i18n";

// Prompt text lives in config/prompts.json; this file only fills in the {slots}.
export function fill(template: string | string[], vars: Record<string, string>): string {
  let s = Array.isArray(template) ? template.join("\n") : template;
  for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(v);
  return s;
}

export function buildExtractPrompt(opts: { text: string; lang: string; fields: FieldKey[]; asked?: FieldKey | null }) {
  const fields = opts.fields
    .map((k) => `- "${k}": ${FIELD_MAP[k].aiHint}${FIELD_MAP[k].kind === "list" ? " (JSON array of strings)" : ""}`)
    .join("\n");
  const language = getLanguage(opts.lang).english;
  // One item was asked: say which, so a short answer goes there and other items are filled only when clearly said.
  const asked = opts.asked ? "\n\n" + fill(prompts.extractAsked, { asked: opts.asked }) : "";
  return {
    system: fill(prompts.extract, { language, fields, skillTags: SKILL_TAGS.map((t) => t.id).join(", ") }) + asked,
    user: fill(prompts.extractUser, { text: opts.text }),
  };
}

export function buildTranslatePrompt(lang: string, keep: readonly string[]): string {
  return fill(prompts.translate, { language: getLanguage(lang).english, keep: keep.join(", ") });
}

export const ALL_FIELD_KEYS = FIELDS.map((f) => f.key);
