// Voice extraction tests: sends real-world answers to the running app and checks the results.
// Run the app first (npm run dev, or docker compose up), with your AI key in .env, then:
//   npm run test:voice                   (uses http://localhost:3000)
//   npm run test:voice -- http://localhost:3100
// Cases live in scripts/voice-tests.json, so you can add your own without touching code.
import { readFile } from "node:fs/promises";

const base = (process.argv[2] || "http://localhost:3000").replace(/\/$/, "");
const cases = JSON.parse(await readFile(new URL("./voice-tests.json", import.meta.url), "utf8"));

const status = await fetch(`${base}/api/status`).then((r) => r.json()).catch(() => null);
if (!status) {
  console.error(`Cannot reach the app at ${base}. Start it first.`);
  process.exit(1);
}
console.log(`App: ${base} | AI configured: ${status.aiKeySet ? "yes" : "NO (key not set)"}\n`);
if (!status.aiKeySet) console.log("Note: without an AI key only one-item answers are read, with simple rules.\n");

const norm = (v) => (Array.isArray(v) ? v.join(", ") : String(v ?? "")).toLowerCase();
let pass = 0, fail = 0, skip = 0;

// Free AI plans allow only a few requests a minute: VOICE_TEST_DELAY_MS=5000 waits between cases.
const delayMs = Number(process.env.VOICE_TEST_DELAY_MS || 0);

for (const c of cases.cases) {
  if (delayMs && status.aiKeySet && !(c.noAiOnly)) await new Promise((r) => setTimeout(r, delayMs));
  const body ={ text: c.text, lang: c.lang, mode: c.field ? "single" : "open", field: c.field, missing: [] };
  const r = await fetch(`${base}/api/extract`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
    .then((x) => x.json())
    .catch((e) => ({ ok: false, code: String(e) }));

  if (!status.aiKeySet && c.needsAi) { skip++; console.log(`SKIP  ${c.name}  (needs the AI)`); continue; }
  if (status.aiKeySet && c.noAiOnly) { skip++; console.log(`SKIP  ${c.name}  (checks the no-key rules)`); continue; }

  const problems = [];
  const values = r.ok ? r.values : {};
  const e = c.expect;
  if (e.nothing && r.ok && Object.keys(values).length) problems.push(`expected no values, got ${JSON.stringify(values)}`);
  for (const [k, any] of Object.entries(e.contains ?? {})) {
    const got = norm(values[k]);
    if (!any.some((w) => got.includes(w.toLowerCase()))) problems.push(`${k}: expected one of [${any.join(" | ")}], got "${got || "(empty)"}"`);
  }
  for (const [k, all] of Object.entries(e.containsAll ?? {})) {
    const got = norm(values[k]);
    const miss = all.filter((w) => !got.includes(w.toLowerCase()));
    if (miss.length) problems.push(`${k}: missing [${miss.join(", ")}], got "${got || "(empty)"}"`);
  }
  for (const [k, n] of Object.entries(e.minItems ?? {})) {
    const items = Array.isArray(values[k]) ? values[k].length : values[k] ? 1 : 0;
    if (items < n) problems.push(`${k}: expected at least ${n} separate items, got ${items} ("${norm(values[k]) || "(empty)"}")`);
  }
  for (const [k, want] of Object.entries(e.equals ?? {})) {
    if (norm(values[k]) !== String(want).toLowerCase()) problems.push(`${k}: expected "${want}", got "${norm(values[k]) || "(empty)"}"`);
  }
  for (const k of e.absent ?? []) if (values[k] !== undefined) problems.push(`${k} should be empty, got "${norm(values[k])}"`);
  for (const t of e.tags ?? []) if (!(r.skillTags ?? []).includes(t)) problems.push(`skill tag "${t}" missing (got [${(r.skillTags ?? []).join(", ")}])`);
  for (const t of e.notTags ?? []) if ((r.skillTags ?? []).includes(t)) problems.push(`skill tag "${t}" should not be there`);
  for (const k of e.absentOrCheck ?? []) {
    if (values[k] !== undefined && !(r.needsConfirmation ?? []).includes(k)) problems.push(`${k} = "${norm(values[k])}" accepted without a check`);
  }

  if (problems.length) { fail++; console.log(`FAIL  ${c.name}\n      said: ${c.text}`); problems.forEach((p) => console.log(`      - ${p}`)); }
  else { pass++; console.log(`PASS  ${c.name}`); }
  if (process.env.SHOW) console.log("      ->", JSON.stringify(r));
}

console.log(`\n${pass} passed, ${fail} failed, ${skip} skipped`);
process.exit(fail ? 1 : 0);
