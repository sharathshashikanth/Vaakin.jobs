import { NextResponse } from "next/server";
import { geocode } from "@/lib/geo";
import { nearbyPlaces, samplePlacesNear } from "@/lib/places/osm";
import { config } from "@/lib/config";

export const dynamic = "force-dynamic";

/** "Places that may hire": nearby businesses from OpenStreetMap, with a sample fallback. */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const place = (sp.get("place") ?? "").slice(0, 120);
  const skillTags = (sp.get("skills") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const km = Number(sp.get("distance")) || config.jobs.defaultDistanceKm; // same distance as the Jobs filter
  const origin = await geocode(place);
  const result = origin ? await nearbyPlaces(origin, skillTags, km) : samplePlacesNear(null, skillTags, km);
  return NextResponse.json(result);
}
