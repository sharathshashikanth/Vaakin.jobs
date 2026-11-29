import { NextResponse } from "next/server";
import { z } from "zod";
import { config } from "@/lib/config";
import { geocode } from "@/lib/geo";
import { SampleJobSource } from "@/lib/jobs/sampleSource";
import type { JobSource } from "@/lib/jobs/JobSource";
import type { JobsResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

// Add a real portal adapter to this list later; results are merged and sorted by score.
const SOURCES: JobSource[] = [SampleJobSource];

const query = z.object({
  skills: z.string().default(""),
  place: z.string().max(120).default(""),
  shift: z.enum(config.jobs.shiftOptions).default("any"),
  distance: z.coerce.number().min(1).max(100).default(config.jobs.defaultDistanceKm),
});

export async function GET(req: Request) {
  const params = Object.fromEntries(new URL(req.url).searchParams);
  const p = query.safeParse(params);
  if (!p.success) return NextResponse.json({ error: "BAD_REQUEST" }, { status: 400 });

  const skillTags = p.data.skills.split(",").map((s) => s.trim()).filter(Boolean);
  const origin = await geocode(p.data.place);
  const q = { skillTags, place: p.data.place, shift: p.data.shift, distanceKm: p.data.distance };

  // No skill matched a job type: show nothing rather than unrelated openings.
  const noSkills = skillTags.length === 0;
  const lists = noSkills ? [] : await Promise.all(SOURCES.map((s) => s.search(q, origin).catch(() => [])));
  const openings = lists.flat().sort((a, b) => b.score - a.score).slice(0, config.jobs.openingsToShow);

  const body: JobsResponse = { openings, placeFound: origin !== null, placeName: origin?.name, placeSites: origin?.sites, usedTags: skillTags, noSkills };
  return NextResponse.json(body);
}
