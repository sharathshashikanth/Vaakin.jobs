import aiConfig from "@/config/ai.json";

/**
 * AI access through small adapters.
 * - Which provider, model, endpoint and tuning: config/ai.json (defaults) and .env (overrides).
 * - The API key: .env only (AI_API_KEY). It never reaches the browser.
 * - This file only knows the three request FORMATS. A new provider that speaks one of them
 *   (e.g. Groq, OpenRouter, a local server use the "openai" format) needs only a config entry.
 */

export class AiError extends Error {
  constructor(public code: "AI_TIMEOUT" | "AI_ERROR", message: string) {
    super(message);
  }
}

interface ProviderConfig { format: string; baseUrl: string; defaultModel?: string; headers?: Record<string, string> }
interface Call { key: string; model: string; baseUrl: string; headers: Record<string, string>; temperature: number; maxTokens: number }

const PROVIDERS = aiConfig.providers as Record<string, ProviderConfig>;

// Request formats. Each turns (system, user) into one HTTP call and pulls the text out of the reply.
const FORMATS: Record<string, (c: Call, system: string, user: string) => Promise<string>> = {
  gemini: async (c, system, user) => {
    const res = await post(`${c.baseUrl}/models/${encodeURIComponent(c.model)}:generateContent`, { "x-goog-api-key": c.key, ...c.headers }, {
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig: { responseMimeType: "application/json", temperature: c.temperature, maxOutputTokens: c.maxTokens },
    });
    return res?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "";
  },
  openai: async (c, system, user) => {
    const res = await post(`${c.baseUrl}/chat/completions`, { Authorization: `Bearer ${c.key}`, ...c.headers }, {
      model: c.model,
      temperature: c.temperature,
      max_tokens: c.maxTokens,
      response_format: { type: "json_object" },
      messages: [{ role: "system", content: system }, { role: "user", content: user }],
    });
    return res?.choices?.[0]?.message?.content ?? "";
  },
  anthropic: async (c, system, user) => {
    const res = await post(`${c.baseUrl}/messages`, { "x-api-key": c.key, ...c.headers }, {
      model: c.model,
      max_tokens: c.maxTokens,
      temperature: c.temperature,
      system,
      messages: [{ role: "user", content: user }],
    });
    return res?.content?.map((p: { text?: string }) => p.text ?? "").join("") ?? "";
  },
};

// A placeholder copied from .env.example ("your-...") counts as not set, so the app still says "key not set".
const setting = (value?: string) => {
  const v = value?.trim() ?? "";
  return v.startsWith(aiConfig.placeholderPrefix) ? "" : v;
};

export function aiSettings() {
  const provider = (setting(process.env.AI_PROVIDER) || aiConfig.defaultProvider).toLowerCase();
  const p = PROVIDERS[provider];
  const key = setting(process.env.AI_API_KEY);
  const model = setting(process.env.AI_MODEL) || p?.defaultModel || "";
  const baseUrl = (setting(process.env.AI_BASE_URL) || p?.baseUrl || "").replace(/\/$/, "");
  const format = p && FORMATS[p.format] ? p.format : "";
  // Usable only when the provider is known and key + model are set.
  return { provider, format, key, model, baseUrl, headers: p?.headers ?? {}, keySet: Boolean(format && key && model && baseUrl) };
}

async function post(url: string, headers: Record<string, string>, body: unknown) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), aiConfig.timeoutMs);
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw new AiError("AI_TIMEOUT", "AI request timed out");
    throw new AiError("AI_ERROR", `AI request failed: ${(e as Error).message}`);
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) throw new AiError("AI_ERROR", `AI provider returned ${res.status}`);
  return res.json();
}

/** Send a prompt to the configured AI and return its raw JSON text. */
export async function completeJson(system: string, user: string): Promise<string> {
  const s = aiSettings();
  if (!s.keySet) throw new AiError("AI_ERROR", "AI not configured");
  const text = await FORMATS[s.format](
    { key: s.key, model: s.model, baseUrl: s.baseUrl, headers: s.headers, temperature: aiConfig.temperature, maxTokens: aiConfig.maxOutputTokens },
    system,
    user,
  );
  if (!text) throw new AiError("AI_ERROR", "empty AI reply");
  return text;
}

export const aiRetries = aiConfig.retries;

/** Pulls the first JSON object out of a reply, in case a model wraps it in text. */
export function parseJsonLoose(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    const m = text.match(/\{[\s\S]*\}/);
    if (!m) throw new AiError("AI_ERROR", "reply was not JSON");
    return JSON.parse(m[0]);
  }
}
