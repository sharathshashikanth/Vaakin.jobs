// Resume items and skill tags come from config files, not code:
//   config/fields.json      the resume items (order, kind, icon, checks, fallbacks, AI hints)
//   config/skill-tags.json  skill tags for job matching (label, OpenStreetMap filters)
import fieldsJson from "@/config/fields.json";
import skillTagsJson from "@/config/skill-tags.json";

export type FieldKey = string;
export type FieldKind = "text" | "phone" | "years" | "list" | "choice";

export interface FieldDef {
  key: FieldKey;
  kind: FieldKind;
  icon: string;
  required: boolean;
  confirm?: boolean; // show "Is your X Y?  Yes / Edit"
  confirmWithoutAi?: boolean; // same check, but only when the simple rules (no AI) read the answer
  skippable?: "none" | "prefer-not"; // "I do not have this" / "Prefer not to say"
  fallback?: "pad" | "options"; // shown after repeated failures
  options?: string[]; // option ids; labels come from the UI text ("opt.<field>.<id>")
  oldValues?: Record<string, string>; // option ids saved by older versions -> today's id (e.g. "man" -> "male")
  checkAbove?: number; // numbers above this get the "Is your X Y?" check
  maxValue?: number; // numbers above this cannot be right (e.g. a year like 2019 said for experience): asked again
  checkZero?: boolean; // 0 (e.g. "Fresher") always gets the "Is your X Y?" check
  titleCase?: boolean; // every word starts with a capital (names, places): "ravi kumar" -> "Ravi Kumar"
  maxWords?: number; // longer answers get the "Is your X Y?" check instead of being accepted
  aiHint: string; // English description for the AI (never shown to users)
}

// Keywords for each tag live in the UI text files ("tag.<id>.words"), one list per language.
export interface SkillTag { id: string; label: string; role: string; osm: string[] } // role: English job word used for job-site searches

export const FIELDS = fieldsJson as FieldDef[];
export const FIELD_MAP: Record<FieldKey, FieldDef> = Object.fromEntries(FIELDS.map((f) => [f.key, f]));
export const SKILL_TAGS = skillTagsJson as SkillTag[];

/** Details saved on the device by an older version of the app: choice values renamed since then are
 * updated ("man" -> "male"); a value that is no longer an option, or an item that no longer exists, is
 * dropped so the app simply asks for it again (never shows a raw "opt.gender.man"). */
export function upgradeSaved<V>(values: Record<string, V>, none: unknown): Record<string, V> {
  const out: Record<string, V> = {};
  for (const [k, v] of Object.entries(values ?? {})) {
    const def = FIELD_MAP[k];
    if (!def) continue;
    if (def.kind === "choice" && v !== none) {
      const id = typeof v === "string" ? (def.oldValues?.[v] ?? v) : "";
      if (def.options?.includes(id)) out[k] = id as V;
      continue;
    }
    out[k] = v;
  }
  return out;
}
