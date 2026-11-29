import { z } from "zod";
import { FIELDS, FIELD_MAP, SKILL_TAGS, type FieldKey } from "./fields";
import { config } from "./config";
import { NONE, type FieldValue, type Values } from "./types";
import { capFirst, titleCase } from "./text";

const fieldKeys = FIELDS.map((f) => f.key) as [FieldKey, ...FieldKey[]];

export const extractRequestSchema = z.object({
  text: z.string().trim().min(1).max(2000),
  lang: z.string().min(2).max(10),
  mode: z.enum(["open", "single"]),
  field: z.enum(fieldKeys).optional(),
  missing: z.array(z.enum(fieldKeys)).max(FIELDS.length).default([]),
});

// What we ask the AI to return. Loose on purpose; we clean it ourselves below.
const rawValue = z.union([z.string(), z.number(), z.array(z.union([z.string(), z.number()])), z.null()]);
export const aiOutputSchema = z.object({
  values: z.record(z.string(), rawValue).default({}),
  needs_confirmation: z.array(z.string()).default([]),
  skill_tags: z.array(z.string()).default([]),
  job_title: z.string().nullable().optional(),
});
export type AiOutput = z.infer<typeof aiOutputSchema>;

const MAX_TEXT = 80;
const MAX_LIST = 12;

/** Lead-in words to remove per field, e.g. "my name is". They come from the UI text files
 * (key "f.<field>.fillers", comma separated), so every language has its own list as data. */
export type Fillers = Partial<Record<FieldKey, string[]>>;

const listOf = (raw?: string) => (raw ?? "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);

/** "and" words of a language, used to split spoken lists. */
export function joinersFrom(...sources: Record<string, string>[]): string[] {
  return [...new Set(sources.flatMap((m) => listOf(m.listWords)))].sort((a, b) => b.length - a.length);
}

/** Words that show an answer belongs to something else (e.g. age words for experience): "f.<field>.notThis". */
export function notThisFrom(...sources: Record<string, string>[]): Partial<Record<FieldKey, string[]>> {
  const out: Partial<Record<FieldKey, string[]>> = {};
  for (const f of FIELDS) {
    const w = [...new Set(sources.flatMap((m) => listOf(m[`f.${f.key}.notThis`])))];
    if (w.length) out[f.key] = w;
  }
  return out;
}

/** Spoken digits: UI text keys "numberWords" ("0: zero, ಸೊನ್ನೆ, ಜೀರೋ; 1: one, ...") and "repeatWords"
 * ("2: double; 3: triple"). Each language lists its own number words AND English number words written in
 * its script, since speech apps often write "seven two zero" as "ಸೆವೆನ್ ಟು ಜೀರೋ". Merged from every source. */
export interface NumberWords { digits: Map<string, string>; repeats: Map<string, number> }
export function numberWordsFrom(...sources: Record<string, string>[]): NumberWords {
  const digits = new Map<string, string>();
  const repeats = new Map<string, number>();
  for (const m of sources) {
    for (const [key, target] of [["numberWords", digits], ["repeatWords", repeats]] as const) {
      for (const group of (m[key] ?? "").split(";")) {
        const [n, list] = group.split(":");
        if (!list || !/^\s*\d\s*$/.test(n)) continue;
        for (const w of listOf(list)) (target as Map<string, string | number>).set(w, key === "numberWords" ? n.trim() : Number(n));
      }
    }
  }
  return { digits, repeats };
}

/** Indian-script digits (೯೮೪, ९८४, ৯৮৪, ౯, ௯, ൯) to 0-9. These blocks keep their digits at code points xx66-xx6F. */
export function asciiDigits(text: string): string {
  return text.replace(/\p{Nd}/gu, (c) => {
    const cp = c.codePointAt(0)!;
    return cp >= 0x900 && cp <= 0xdff ? String((cp - 0x6) & 0xf) : c;
  });
}

/** Spoken numbers to digits: "ನೈನ್ ಎಯ್ಟ್ ಡಬಲ್ ಫೋರ್" -> "9 8 4 4". minRun: only runs of at least this many
 * number words are changed (open answers use 3, so "five years" or "ಒಂದು" in a sentence stay as they are). */
export function spokenDigits(text: string, nw?: NumberWords, minRun = 1): string {
  const t = asciiDigits(text);
  if (!nw || (!nw.digits.size && !nw.repeats.size)) return t;
  const tokens = t.split(/(\s+|[,.;:!?।-]+)/u);
  const core = (s: string) => s.toLowerCase();
  const out: string[] = [];
  let run: string[] = [];        // digits of the current run of number words
  let runRaw: string[] = [];     // the original pieces, put back when the run is too short
  let pendingRepeat = 0;
  const flush = () => {
    if (run.length >= minRun) out.push(run.join(""));
    else out.push(...runRaw);
    run = []; runRaw = []; pendingRepeat = 0;
  };
  for (const tok of tokens) {
    if (!tok) continue;
    if (/^(\s+|[,.;:!?।-]+)$/u.test(tok)) { if (run.length) runRaw.push(tok); else out.push(tok); continue; }
    const w = core(tok);
    if (nw.repeats.has(w)) { pendingRepeat = nw.repeats.get(w)!; runRaw.push(tok); continue; }
    const d = nw.digits.get(w) ?? (/^\d+$/.test(w) ? w : undefined);
    if (d !== undefined) { run.push(pendingRepeat ? d.repeat(pendingRepeat) : d); runRaw.push(tok); pendingRepeat = 0; continue; }
    if (run.length || runRaw.length) flush();
    out.push(tok);
  }
  if (run.length || runRaw.length) flush();
  return out.join("").replace(/\s+/g, " ").trim();
}

/** Hesitation sounds ("ah", "hmm", "ಅ", "अं"...), UI text key "hesitations". Merged from every source given. */
export function hesitationsFrom(...sources: Record<string, string>[]): string[] {
  return [...new Set(sources.flatMap((m) => listOf(m.hesitations)).map(squeeze))];
}
// "ummm" -> "um", "hmmm" -> "hm", "aaah" -> "ah": a stretched sound counts as the same sound.
const squeeze = (s: string) => s.toLowerCase().replace(/(\p{L}|\p{M})\1+/gu, "$1");
const EDGE_PUNCT = /^[\s.,;:!?।…'"“”‘’()-]+|[\s.,;:!?।…'"“”‘’()-]+$/gu;

/** Remove hesitation sounds spoken between real words ("my number is ah 98450 hmm 12345"). */
export function dropHesitations(text: string, sounds: string[] = []): string {
  if (!sounds.length || !text) return text;
  const set = new Set(sounds);
  const kept = text.split(/\s+/).filter((w) => {
    const core = w.replace(EDGE_PUNCT, "");
    return !core || !set.has(squeeze(core));
  });
  return kept.join(" ")
    .replace(/\s+([,.;:!?।])/gu, "$1")            // no space before punctuation
    .replace(/([,;:])(\s*[,.;:!?।])+/gu, "$2")   // "my name, , is" -> "my name, is"
    .replace(/^[\s,;:]+/u, "")                    // nothing dangling at the start
    .trim();
}

/** Greetings and small talk ("hello, how are you"), UI text key "smallTalk". Merged from every source given. */
export function smallTalkFrom(...sources: Record<string, string>[]): string[] {
  return [...new Set(sources.flatMap((m) => listOf(m.smallTalk)).map((x) => x.toLowerCase()))].sort((a, b) => b.length - a.length);
}

/** Lead-in words per field, merged from every source given (the language's own + English, so people who
 * mix in English, or a new language with no text file yet, still get "my name is ..." removed). */
export function fillersFrom(...sources: Record<string, string>[]): Fillers {
  const out: Fillers = {};
  for (const f of FIELDS) {
    const all = [...new Set(sources.flatMap((m) => listOf(m[`f.${f.key}.fillers`])))];
    if (all.length) out[f.key] = all.sort((a, b) => b.length - a.length);
  }
  return out;
}

const EDGE = /^[\s.,;:!?।'"“”‘’()-]+|[\s.,;:!?।'"“”‘’()-]+$/gu;
export const words = (s: string) => s.trim().split(/\s+/).filter(Boolean);

/** Remove lead-in words from the start and the end, e.g. "my name is Ravi" -> "Ravi". */
export function stripFillers(value: string, list: string[] = []): string {
  let s = value.replace(EDGE, "");
  let changed = true;
  while (changed && s) {
    changed = false;
    const low = s.toLowerCase();
    for (const f of list) {
      if (low === f) { s = ""; break; }
      if (low.startsWith(f + " ") || low.startsWith(f + ",")) { s = s.slice(f.length).replace(EDGE, ""); changed = true; break; }
      if (low.endsWith(" " + f)) { s = s.slice(0, s.length - f.length).replace(EDGE, ""); changed = true; break; }
    }
  }
  return s;
}

export interface CleanResult {
  values: Values;
  needsConfirmation: FieldKey[];
  phoneDigits?: number; // set when a phone number had the wrong number of digits
}

export function phoneFrom(raw: string): { phone?: string; digits: number } {
  let d = raw.replace(/\D/g, "");
  const cc = config.phone.countryCode.replace(/\D/g, "");
  if (d.length === config.phone.digits + cc.length && d.startsWith(cc)) d = d.slice(cc.length);
  if (d.length === config.phone.digits + 1 && d.startsWith("0")) d = d.slice(1);
  if (d.length !== config.phone.digits) return { digits: d.length };
  return { phone: `${config.phone.countryCode} ${d}`, digits: d.length };
}

/** Split a spoken list on commas and on the language's own "and" words (UI text key "listWords"). */
function toList(v: unknown, joiners: string[] = []): string[] {
  // A spoken list may come as one string or as items that still hold several things ("tailoring and
  // embroidery", "Designing. Wiring."): split on commas, the language's "and" words and sentence ends.
  const pieces = (Array.isArray(v) ? v : [v]).flatMap((item) => {
    let s = String(item ?? "");
    for (const j of joiners) s = s.split(new RegExp(`(^|\\s)${j.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=\\s|$)`, "giu")).filter((x, i) => i % 2 === 0).join(",");
    return s.split(/[,;\n]|[.।](?:\s|$)/u);
  });
  const out: string[] = [];
  for (const item of pieces) {
    const s = capFirst(item).slice(0, MAX_TEXT);
    if (s && !out.some((o) => o.toLowerCase() === s.toLowerCase())) out.push(s);
  }
  return out.slice(0, MAX_LIST);
}

/** Clean one value for one field. Returns undefined when nothing usable was given. */
export function cleanValue(
  key: FieldKey,
  v: unknown,
  out: CleanResult,
  ctx: { fillers?: Fillers; input?: string; joiners?: string[] } = {},
): FieldValue | undefined {
  if (v === null || v === undefined || v === "") return undefined;
  const def = FIELD_MAP[key];
  if (v === NONE || v === "na" || v === "none") {
    if (def.skippable || key === "gender") return NONE;
    return undefined;
  }
  switch (def.kind) {
    case "phone": {
      const r = phoneFrom(String(v));
      if (!r.phone) {
        if (r.digits > 0) out.phoneDigits = r.digits;
        return undefined;
      }
      return r.phone;
    }
    case "years": {
      // The FIRST number only: "one or two" must not become 12, "2019 and 2020" not 20192020.
      const nums = typeof v === "number" ? [String(v)] : String(v).match(/\d+(?:\.\d+)?/g) ?? [];
      const n = nums.length ? parseFloat(nums[0]) : NaN;
      if (!Number.isFinite(n) || n < 0) return undefined;
      if (def.maxValue !== undefined && n > def.maxValue) return undefined; // e.g. a calendar year: ask again
      const check = (def.checkAbove !== undefined && n > def.checkAbove) || (def.checkZero && n === 0) || nums.length > 1;
      if (check && !out.needsConfirmation.includes(key)) out.needsConfirmation.push(key);
      return String(Math.round(n * 2) / 2);
    }
    case "choice": {
      const s = String(v).toLowerCase().trim();
      const hit = def.options?.find((o) => s === o || s.startsWith(o));
      return hit;
    }
    case "list": {
      const l = toList(v, ctx.joiners);
      return l.length ? l : undefined;
    }
    default: {
      const raw = stripFillers(String(v).replace(/\s+/g, " "), ctx.fillers?.[key]).slice(0, MAX_TEXT);
      // Clean look on the resume: no stray punctuation; names / places in Title Case, others start with a capital.
      const s = def.titleCase ? titleCase(raw) : capFirst(raw);
      if (!s) return undefined;
      // Too long, or just the whole answer repeated back: ask "Is your X Y?" instead of trusting it.
      const tooLong = def.maxWords !== undefined && words(s).length > def.maxWords;
      const wholeInput = ctx.input !== undefined && words(ctx.input).length > 2 &&
        s.toLowerCase() === stripFillers(ctx.input.replace(/\s+/g, " "), []).toLowerCase();
      if ((tooLong || wholeInput) && !out.needsConfirmation.includes(key)) out.needsConfirmation.push(key);
      return s;
    }
  }
}

export function cleanAiOutput(
  ai: AiOutput,
  allowed: FieldKey[],
  ctx: { fillers?: Fillers; input?: string; joiners?: string[] } = {},
): CleanResult & { skillTags: string[]; jobTitle?: string } {
  const out: CleanResult = { values: {}, needsConfirmation: [] };
  for (const key of allowed) {
    const v = cleanValue(key, ai.values[key], out, ctx);
    if (v !== undefined) out.values[key] = v;
  }
  for (const k of ai.needs_confirmation) {
    const key = k as FieldKey;
    if (out.values[key] !== undefined && !out.needsConfirmation.includes(key)) out.needsConfirmation.push(key);
  }
  // Items that always get a "Is your X Y?" check
  for (const key of Object.keys(out.values) as FieldKey[]) {
    if (FIELD_MAP[key].confirm && out.values[key] !== NONE && !out.needsConfirmation.includes(key))
      out.needsConfirmation.push(key);
  }
  const known = new Set(SKILL_TAGS.map((s) => s.id));
  const skillTags = [...new Set(ai.skill_tags.map((s) => s.toLowerCase().trim()))].filter((s) => known.has(s));
  const jobTitle = ai.job_title?.trim().slice(0, MAX_TEXT) || undefined;
  return { ...out, skillTags, jobTitle };
}

/** Skill keywords per tag from UI text ("tag.<id>.words", comma separated). Merge several sources. */
export type TagWords = Record<string, string[]>;
export function tagWordsFrom(...sources: Record<string, string>[]): TagWords {
  const out: TagWords = {};
  for (const t of SKILL_TAGS) {
    const all = sources.flatMap((m) => (m[`tag.${t.id}.words`] ?? "").split(","));
    out[t.id] = [...new Set(all.map((w) => w.trim().toLowerCase()).filter(Boolean))];
  }
  return out;
}

/** Spoken words for each option of a choice item, from UI text "opt.<field>.<option>.words" (comma separated)
 * plus the option's own label. "na" is the "prefer not to say" option of skippable items. Merge several sources. */
export type ChoiceWords = Partial<Record<FieldKey, Record<string, string[]>>>;
export function choiceWordsFrom(...sources: Record<string, string>[]): ChoiceWords {
  const out: ChoiceWords = {};
  for (const f of FIELDS) {
    if (f.kind !== "choice") continue;
    const ids = [...(f.options ?? []), ...(f.skippable ? ["na"] : [])];
    const byId: Record<string, string[]> = {};
    for (const id of ids) {
      const all = sources.flatMap((m) => [...listOf(m[`opt.${f.key}.${id}.words`]), ...listOf(m[`opt.${f.key}.${id}`])]);
      byId[id] = [...new Set(all.map((w) => w.replace(/\s+/g, " ")))];
    }
    out[f.key] = byId;
  }
  return out;
}

/** Which option a spoken answer names, by its words. A phrase matches anywhere; a single word matches the
 * start of a spoken word (so word endings in Indian languages still match). Words of two options: no answer. */
export function matchChoice(text: string, byId: Record<string, string[]> = {}): string | undefined {
  const norm = text.toLowerCase().replace(/\s+/g, " ");
  const tokens = norm.split(/[\s.,;:!?।'"“”‘’()-]+/u).filter(Boolean);
  const said = (w: string) => (w.includes(" ") ? norm.includes(w) : tokens.some((t) => t.startsWith(w)));
  if (byId.na?.some(said)) return NONE;
  const hits = Object.keys(byId).filter((id) => id !== "na" && byId[id].some(said));
  return hits.length === 1 ? hits[0] : undefined;
}

/** Keyword matching of skills to tags, used when no AI is available (works in any language with data). */
export function basicSkillTags(items: string[], words: TagWords): string[] {
  const text = items.join(" ").toLowerCase();
  return SKILL_TAGS.filter((t) => (words[t.id] ?? []).some((w) => saysWord(text, w))).map((t) => t.id);
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Is this keyword said as a word? English: the whole word (plus plural "s"/"es"), so "mechanic" is not found
 * in "mechanical". Indian scripts: the start of a word, so word endings still match ("ಡ್ರೈವರ್‌ಆಗಿ"). */
export function saysWord(text: string, keyword: string): boolean {
  const k = escapeRe(keyword.toLowerCase());
  if (/[a-z]/.test(keyword)) return new RegExp(`(^|[^\\p{L}\\p{M}])${k}(e?s)?(?=$|[^\\p{L}\\p{M}])`, "u").test(text);
  return new RegExp(`(^|[\\s,.;:!?।()'"-])${k}`, "u").test(text);
}
