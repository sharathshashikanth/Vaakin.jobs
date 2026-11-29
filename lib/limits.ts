import { config } from "./config";
import { load, save } from "./storage";

// Daily resume limit. OFF for the hackathon (config.dailyLimit.enabled = false),
// but kept here so it can be switched on without code changes.
const today = () => new Date().toISOString().slice(0, 10);

export function resumesToday(): number {
  const r = load<{ day: string; n: number }>("limit", { day: today(), n: 0 });
  return r.day === today() ? r.n : 0;
}

export function canStartResume(): boolean {
  if (!config.dailyLimit.enabled) return true;
  return resumesToday() < config.dailyLimit.resumesPerDay;
}

export function recordResume() {
  save("limit", { day: today(), n: resumesToday() + 1 });
}
