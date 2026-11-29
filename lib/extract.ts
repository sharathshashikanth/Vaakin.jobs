import { FIELD_MAP, type FieldKey } from "./fields";
import { aiSettings, aiRetries, completeJson, parseJsonLoose, AiError } from "./ai/provider";
import { buildExtractPrompt, ALL_FIELD_KEYS } from "./ai/prompt";
import { aiOutputSchema, basicSkillTags, cleanAiOutput, dropHesitations, spokenDigits, type AiOutput } from "./schema";
import { asList, basicCtx, basicExtract } from "./basic";
import { loadMessages } from "./i18n/server";
import type { ExtractRequest, ExtractResponse } from "./types";

/** The AI's values with hesitation sounds taken out of every text and list item (empty items dropped). */
function withoutHesitations(ai: AiOutput, sounds: string[] = []): AiOutput {
  const clean = (v: unknown) => (typeof v === "string" ? dropHesitations(v, sounds) : v);
  const values: AiOutput["values"] = {};
  for (const [k, v] of Object.entries(ai.values)) {
    values[k] = Array.isArray(v) ? v.map(clean).filter((x) => x !== "") as typeof v : (clean(v) as typeof v);
  }
  return { ...ai, values };
}

/**
 * Turns what the user said into resume values.
 * - With an AI key: the model extracts cleaned values, then we validate them.
 * - Without a key, or when the AI fails: only single-item answers work, cleaned with simple rules.
 */
export async function extract(req: ExtractRequest): Promise<ExtractResponse> {
  // Open mode reads every item (people may also correct one). One-item mode reads the asked item and, with the
  // AI, also any STILL EMPTY item the person clearly said in the same answer ("...and I studied mechanical
  // engineering" while Skills is asked): those extras always get "Is this right?" and never overwrite an answer.
  const asked: FieldKey | null = req.mode === "single" && req.field ? req.field : null;
  const extras = asked ? (req.missing ?? []).filter((k) => k !== asked) : [];
  const fields: FieldKey[] = asked ? [asked, ...extras] : ALL_FIELD_KEYS;

  // Lead-in words ("my name is", ...) for this language, from the UI text files.
  const { messages } = await loadMessages(req.lang);
  // Lead-in words, "and" words, skill keywords and "not this" words for this language (all data).
  const ctx = basicCtx(messages);
  const { fillers, joiners, words, hesitations, numbers } = ctx;

  if (!aiSettings().keySet) {
    if (req.mode !== "single" || !req.field) return { ok: false, code: "KEY_NOT_SET" };
    return basicExtract(req.field, req.text, ctx);
  }

  // Hesitation sounds ("ah", "hmm", "ಅ"...) are removed before the AI reads the words, and again from
  // its reply, so they never end up in the resume.
  // Spoken numbers become digits first: all of them when the phone or years item is asked, otherwise only
  // runs of 3+ number words (a phone number said as words) so "five years" in a sentence stays for the AI.
  const kind = req.mode === "single" && req.field ? FIELD_MAP[req.field].kind : null;
  const text = spokenDigits(dropHesitations(req.text, hesitations), numbers, kind === "phone" || kind === "years" ? 1 : 3);
  if (!text) return { ok: false, code: "NOTHING_FOUND" };
  const { system, user } = buildExtractPrompt({ text, lang: req.lang, fields, asked });
  let lastErr: AiError | null = null;

  for (let attempt = 0; attempt <= aiRetries; attempt++) {
    try {
      const raw = parseJsonLoose(await completeJson(system, user));
      const parsed = aiOutputSchema.safeParse(raw);
      if (!parsed.success) {
        lastErr = new AiError("AI_ERROR", "reply did not match schema");
        continue;
      }
      const fromAi = withoutHesitations(parsed.data, hesitations);
      // The AI sometimes returns the phone number still as words: turn them into digits too
      if (typeof fromAi.values.phone === "string") fromAi.values.phone = spokenDigits(fromAi.values.phone, numbers, 1);
      const c = cleanAiOutput(fromAi, fields, { fillers, joiners, input: text });
      // Items filled besides the one asked were not asked for: always "Is this right?"
      for (const k of Object.keys(c.values) as FieldKey[]) {
        if (asked && k !== asked && !c.needsConfirmation.includes(k)) c.needsConfirmation.push(k);
      }
      if (!Object.keys(c.values).length) {
        // One-item mode: fall back to the plain answer when the model found nothing
        if (req.mode === "single" && req.field) {
          const b = basicExtract(req.field, req.text, ctx);
          if (b.ok && Object.keys(b.values).length) return b;
          if (b.ok && b.phoneDigits) return b;
        }
        if (c.phoneDigits) return { ok: true, values: {}, needsConfirmation: [], skillTags: [], phoneDigits: c.phoneDigits, source: "ai" };
        return { ok: false, code: "NOTHING_FOUND" };
      }
      return {
        ok: true,
        values: c.values,
        needsConfirmation: c.needsConfirmation,
        skillTags: c.skillTags.length ? c.skillTags : basicSkillTags(asList(c.values.skills), words ?? {}),
        jobTitle: c.jobTitle,
        phoneDigits: c.phoneDigits,
        source: "ai",
      };
    } catch (e) {
      lastErr = e instanceof AiError ? e : new AiError("AI_ERROR", String(e));
      if (lastErr.code === "AI_TIMEOUT") break; // don't make the user wait twice
      // 4xx (limit reached 429, wrong key 401/403, unknown model 404): trying again at once cannot help and
      // would only use up more of the limit. Only server hiccups (5xx) and bad replies are retried.
      if (/returned 4\d\d/.test(lastErr.message)) break;
    }
  }
  console.error("[extract]", lastErr?.message);
  // The AI is set up but not working (wrong key, no quota, timeout, network): a one-item answer
  // still works with the simple rules, so the person is never stuck.
  if (req.mode === "single" && req.field) return basicExtract(req.field, req.text, ctx);
  return { ok: false, code: lastErr?.code ?? "AI_ERROR" };
}

