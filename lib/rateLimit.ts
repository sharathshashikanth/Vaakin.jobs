import { config } from "./config";

// Hidden safety cap: a small in-memory sliding window per client IP.
// Normal users never hit it; it only stops someone burning the AI key.
const hits = new Map<string, number[]>();

export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  return fwd?.split(",")[0].trim() || req.headers.get("x-real-ip") || "local";
}

export function allow(ip: string, now = Date.now()): boolean {
  const { windowMs, maxRequests } = config.rateLimit;
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= maxRequests) {
    hits.set(ip, recent);
    return false;
  }
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear(); // keep memory bounded
  return true;
}
