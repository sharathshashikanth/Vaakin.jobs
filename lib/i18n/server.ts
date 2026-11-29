import "server-only";
import { readFile } from "fs/promises";
import path from "path";
import { BASE, getLanguage, placeholders, type Messages } from "./index";
import { aiSettings, completeJson, parseJsonLoose } from "../ai/provider";
import { buildTranslatePrompt } from "../ai/prompt";
import { config } from "../config";

// Server-side text loading: ready-made file first, then the AI fills the gaps; cached in memory.
const cache = new Map<string, Messages>();
const OPTIONAL = ["{tap}", "{tapl}"];

async function readLocaleFile(code: string): Promise<Messages> {
  if (!/^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(code)) return {};
  try {
    const raw = await readFile(path.join(process.cwd(), config.i18n.localesDir, `${code}.json`), "utf8");
    return JSON.parse(raw) as Messages;
  } catch {
    return {};
  }
}

/** Keep only translations that exist in the source and keep every {placeholder}. */
function valid(source: Messages, candidate: Messages): Messages {
  const out: Messages = {};
  for (const [k, v] of Object.entries(candidate)) {
    if (typeof v !== "string" || !(k in source) || !v.trim()) continue;
    // Every placeholder must survive, except the optional {tap}/{tapl} verb slots.
    const need = placeholders(source[k]).filter((p) => !OPTIONAL.includes(p));
    if (need.some((p) => !v.includes(p))) continue;
    out[k] = v;
  }
  return out;
}

async function translateWithAi(code: string, missing: Messages): Promise<Messages> {
  const system = buildTranslatePrompt(code, config.i18n.keepAsIs);
  const entries = Object.entries(missing);
  const out: Messages = {};
  for (let i = 0; i < entries.length; i += config.i18n.batchSize) {
    const batch = Object.fromEntries(entries.slice(i, i + config.i18n.batchSize));
    try {
      const raw = parseJsonLoose(await completeJson(system, JSON.stringify(batch))) as Messages;
      Object.assign(out, valid(batch, raw));
    } catch (e) {
      console.error("[i18n]", code, (e as Error).message);
    }
  }
  return out;
}

export type TextSource = "file" | "ai" | "partial";

export async function loadMessages(code: string): Promise<{ messages: Messages; source: TextSource }> {
  const lang = getLanguage(code);
  if (lang.code === config.i18n.sourceLang) return { messages: BASE, source: "file" };
  const hit = cache.get(lang.code);
  if (hit) return { messages: hit, source: "file" };

  const fromFile = valid(BASE, await readLocaleFile(lang.code));
  const missing = Object.fromEntries(Object.entries(BASE).filter(([k]) => !(k in fromFile)));
  let messages = fromFile;
  let source: TextSource = "file";

  if (Object.keys(missing).length) {
    if (aiSettings().keySet) {
      const fromAi = await translateWithAi(lang.code, missing);
      messages = { ...fromFile, ...fromAi };
      source = Object.keys(fromAi).length ? "ai" : "partial";
    } else source = "partial";
  }
  // Cache only when nothing is missing, so a later attempt can fill the gaps.
  if (Object.keys(messages).length >= Object.keys(BASE).length) cache.set(lang.code, messages);
  return { messages, source };
}
