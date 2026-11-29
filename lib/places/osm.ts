import { config } from "../config";
import { SKILL_TAGS } from "../fields";
import { cached, distanceKm, fetchWithTimeout, store, type Point } from "../geo";
import samplePlaces from "@/data/sample-places.json";
import type { PlaceResult, PlacesResponse } from "../types";

interface OsmElement {
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

function addressOf(tags: Record<string, string>): string | null {
  const parts = [tags["addr:housenumber"], tags["addr:street"], tags["addr:suburb"] ?? tags["addr:city"]].filter(Boolean);
  return parts.length ? parts.join(", ") : null;
}

// When the map service fails, remember it for a while: the next visits get the sample places at once
// instead of each waiting for the full timeout again.
let downUntil = 0;

/** Businesses near a point that may hire for the given skills, from OpenStreetMap (Overpass). */
export async function nearbyPlaces(origin: Point, skillTags: string[], radiusKm: number): Promise<PlacesResponse> {
  if (Date.now() < downUntil) return samplePlacesNear(origin, skillTags, radiusKm);
  const km = Math.min(Math.max(radiusKm, 1), config.places.maxRadiusKm);
  const tags = SKILL_TAGS.filter((t) => skillTags.includes(t.id));
  const use = tags.length ? tags : SKILL_TAGS.slice(0, 3);
  const key = `places:${origin.lat.toFixed(3)},${origin.lon.toFixed(3)}:${km}:${use.map((t) => t.id).join(",")}`;
  const hit = cached<PlacesResponse>(key);
  if (hit) return hit;

  const r = Math.round(km * 1000);
  const parts = use.flatMap((t) => t.osm.map((f) => `nwr${f}["name"](around:${r},${origin.lat},${origin.lon});`));
  const query = `[out:json][timeout:8];(${parts.join("")});out center 40;`;

  try {
    // Ask every configured server at once; the first one that answers properly wins (same time limit as before).
    const ask = async (url: string) => {
      const res = await fetchWithTimeout(url, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: `data=${encodeURIComponent(query)}`,
      });
      if (!res.ok) throw new Error(`${new URL(url).host} ${res.status}`);
      const json = (await res.json()) as { elements?: OsmElement[] };
      if (!Array.isArray(json.elements)) throw new Error(`${new URL(url).host} bad reply`);
      return json as { elements: OsmElement[] };
    };
    const data = await Promise.any(config.places.overpassUrls.map(ask)).catch((e: AggregateError) => {
      throw new Error(e.errors?.map((x) => (x as Error).message).join(", ") || "all map servers failed");
    });
    const places: PlaceResult[] = [];
    for (const el of data.elements ?? []) {
      const lat = el.lat ?? el.center?.lat;
      const lon = el.lon ?? el.center?.lon;
      const t = el.tags ?? {};
      if (lat === undefined || lon === undefined || !t.name) continue;
      const tag = use.find((u) => u.osm.some((f) => matchesFilter(t, f)))?.id ?? use[0].id;
      places.push({ id: `osm${el.id}`, name: t.name, tag, lat, lon, address: addressOf(t), km: distanceKm(origin, { lat, lon }) });
    }
    places.sort((a, b) => (a.km ?? 0) - (b.km ?? 0));
    const out: PlacesResponse = { places: dedupe(places).slice(0, config.places.maxResults), source: "osm" };
    if (out.places.length) {
      store(key, out);
      return out;
    }
    return samplePlacesNear(origin, skillTags, km);
  } catch (e) {
    console.error("[places]", (e as Error).message, `- using sample places for ${config.places.failCacheMs / 60000} min`);
    downUntil = Date.now() + config.places.failCacheMs;
    return samplePlacesNear(origin, skillTags, km);
  }
}

function matchesFilter(tags: Record<string, string>, filter: string): boolean {
  const m = filter.match(/\["([^"]+)"(?:="([^"]+)")?\]/);
  if (!m) return false;
  return m[2] ? tags[m[1]] === m[2] : m[1] in tags;
}

function dedupe(list: PlaceResult[]): PlaceResult[] {
  const seen = new Set<string>();
  return list.filter((p) => (seen.has(p.name) ? false : (seen.add(p.name), true)));
}

/** Fallback list placed around the user's town so the screen still works offline. */
export function samplePlacesNear(origin: Point | null, skillTags: string[], radiusKm: number = config.jobs.defaultDistanceKm): PlacesResponse {
  const o = origin ?? { lat: 12.2958, lon: 76.6394 };
  const all = samplePlaces.places.map((p) => {
    const lat = o.lat + p.dLat;
    const lon = o.lon + p.dLon;
    return { id: p.id, name: p.name, tag: p.tag, address: p.address, lat, lon, km: origin ? distanceKm(o, { lat, lon }) : null };
  });
  const inRange = all.filter((p) => p.km === null || p.km <= radiusKm);
  const matching = inRange.filter((p) => skillTags.includes(p.tag));
  const list = (matching.length ? matching : inRange).sort((a, b) => (a.km ?? 0) - (b.km ?? 0));
  return { places: list.slice(0, config.places.maxResults), source: "sample" };
}
