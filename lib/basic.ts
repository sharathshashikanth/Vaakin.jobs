// Rule-based reading of one answer, used when no AI is available. Pure: no server-only imports,
// so the same logic can run on the server or in the browser.
import { FIELD_MAP, type FieldKey } from "./fields";
import { BASE, type Messages } from "./i18n";
import { basicSkillTags, choiceWordsFrom, cleanValue, dropHesitations, hesitationsFrom, matchChoice, numberWordsFrom, spokenDigits, type NumberWords, smallTalkFrom, stripFillers, words, fillersFrom, joinersFrom, notThisFrom, tagWordsFrom, type ChoiceWords, type CleanResult, type Fillers, type TagWords } from "./schema";
import type { ExtractResponse } from "./types";

export function asList(v: unknown): string[] {
  return Array.isArray(v) ? v.map(String) : typeof v === "string" ? [v] : [];
}

export interface BasicCtx { fillers?: Fillers; joiners?: string[]; words?: TagWords; notThis?: Partial<Record<FieldKey, string[]>>; smallTalk?: string[]; choices?: ChoiceWords; hesitations?: string[]; numbers?: NumberWords }

/** Everything the rules need for one language, from its UI text (plus the English source). */
export function basicCtx(messages: Messages): BasicCtx {
  return {
    fillers: fillersFrom(messages, BASE),
    joiners: joinersFrom(BASE, messages),
    words: tagWordsFrom(BASE, messages),
    notThis: notThisFrom(BASE, messages),
    smallTalk: smallTalkFrom(BASE, messages),
    choices: choiceWordsFrom(BASE, messages),
    hesitations: hesitationsFrom(BASE, messages),
    numbers: numberWordsFrom(BASE, messages),
  };
}

/** Rule-based cleaning for one item (no AI). Language-neutral: no phrase lists. */

export function basicExtract(field: FieldKey, text: string, ctx: BasicCtx = {}): ExtractResponse {
  const out: CleanResult = { values: {}, needsConfirmation: [] };
  // "ah", "hmm", "ಅ"... between the real words are not part of the answer
  text = dropHesitations(text, ctx.hesitations);
  if (!text) return { ok: false, code: "NOTHING_FOUND" };
  // Numbers said as words ("ಸೆವೆನ್ ಟು ಜೀರೋ…", "ಐದು ವರ್ಷ") become digits for the phone and years items
  const kind = FIELD_MAP[field].kind;
  if (kind === "phone" || kind === "years") text = spokenDigits(text, ctx.numbers, 1);
  // The answer is clearly about something else (e.g. age given for experience): ask again.
  const low = text.toLowerCase();
  if ((ctx.notThis?.[field] ?? []).some((w) => low.includes(w))) return { ok: false, code: "NOT_THIS_ITEM" };
  const def = FIELD_MAP[field];
  if (def.kind === "text") {
    // No AI to understand a sentence, so: drop greetings and lead-in words, keep the first real phrase,
    // and ask again if nothing short enough is left ("Hi, hello, how are you" is not a name).
    const drop = [...(ctx.fillers?.[field] ?? []), ...(ctx.smallTalk ?? [])].sort((a, b) => b.length - a.length);
    const first = text.split(/[,.;:!?।\n]+/u).map((p) => stripFillers(p.replace(/\s+/g, " "), drop)).find(Boolean);
    if (!first || (def.maxWords !== undefined && words(first).length > def.maxWords)) return { ok: false, code: "NOT_THIS_ITEM" };
    text = first;
  }
  // Choice items (gender): look for that option's words in the user's language or English, e.g. "I am female".
  // Words of two options ("male or female") or none: nothing is guessed, the item is asked again.
  const v = def.kind === "choice"
    ? matchChoice(text, ctx.choices?.[field])
    : cleanValue(field, text, out, { fillers: ctx.fillers, joiners: ctx.joiners });
  if (v !== undefined) {
    out.values[field] = v;
    if ((FIELD_MAP[field].confirm || FIELD_MAP[field].confirmWithoutAi) && !out.needsConfirmation.includes(field)) out.needsConfirmation.push(field);
  } else if (!out.phoneDigits) {
    return { ok: false, code: "NOTHING_FOUND" };
  }
  const skillTags = field === "skills" ? basicSkillTags(asList(out.values.skills), ctx.words ?? {}) : [];
  return { ok: true, values: out.values, needsConfirmation: out.needsConfirmation, skillTags, phoneDigits: out.phoneDigits, source: "basic" };
}
