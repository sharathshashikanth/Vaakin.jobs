import { config } from "./config";
import townsData from "@/data/towns.json";

export interface Point { lat: number; lon: number; name?: string; sites?: Record<string, string> } // name: English place name; sites: job-site city names

export function distanceKm(a: Point, b: Point): number {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)) * 10) / 10;
}

// Small time-based cache shared by the map lookups.
const cache = new Map<string, { at: number; value: unknown }>();
export function cached<T>(key: string): T | undefined {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < config.places.cacheMs) return hit.value as T;
  return undefined;
}
export function store(key: string, value: unknown) {
  if (cache.size > 500) cache.clear();
  cache.set(key, { at: Date.now(), value });
}

export async function fetchWithTimeout(url: string, init: RequestInit = {}): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), config.places.timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: ctrl.signal,
      headers: { "User-Agent": config.places.userAgent, ...(init.headers ?? {}) },
    });
  } finally {
    clearTimeout(timer);
  }
}

/** Place name -> coordinates. Offline town list first, then OpenStreetMap Nominatim. */
export async function geocode(place: string): Promise<Point | null> {
  const q = place.trim().toLowerCase();
  if (!q) return null;
  const town = townsData.towns.find((t) => t.names.some((n) => q.includes(n.toLowerCase())));
  if (town) return { lat: town.lat, lon: town.lon, name: town.names[0].replace(/\b\w/g, (c) => c.toUpperCase()), sites: (town as { sites?: Record<string, string> }).sites };

  const key = `geo:${q}`;
  const hit = cached<Point | null>(key);
  if (hit !== undefined) return hit;
  try {
    const url = `${config.places.nominatimUrl}?format=jsonv2&limit=1&countrycodes=in&accept-language=en&q=${encodeURIComponent(place)}`;
    const res = await fetchWithTimeout(url);
    if (!res.ok) return null;
    const data = (await res.json()) as { lat: string; lon: string; name?: string }[];
    const p = data[0] ? { lat: parseFloat(data[0].lat), lon: parseFloat(data[0].lon), name: data[0].name || undefined } : null;
    store(key, p);
    return p;
  } catch {
    return null;
  }
}
