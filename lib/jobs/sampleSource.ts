import sample from "@/data/sample-jobs.json";
import { distanceKm, type Point } from "../geo";
import type { JobMatch, JobQuery } from "../types";
import type { JobSource } from "./JobSource";
import type { Shift } from "../config";

// Sample openings sit AROUND the person's own town (offsets from it, like the sample places), so every
// place gets a few openings for every skill. They are always marked "Sample" on screen.
interface SampleJob {
  id: string;
  tag: string;
  employer: string;
  shift: string;
  dLat: number;
  dLon: number;
}

/** Simple, explainable scoring (no AI): skill match matters most, then distance, then shift. */
export function scoreJob(job: SampleJob, q: JobQuery, km: number | null): number {
  let score = 0;
  if (q.skillTags.includes(job.tag)) score += 100;
  if (km !== null) score += Math.max(0, 50 - km * 2);
  if (q.shift === "any" || job.shift === "any" || job.shift === q.shift) score += 10;
  return Math.round(score);
}

export const SampleJobSource: JobSource = {
  id: "sample",
  async search(q, origin: Point | null) {
    const jobs = sample.jobs as SampleJob[];
    const out: JobMatch[] = [];
    for (const j of jobs) {
      const km = origin ? distanceKm(origin, { lat: origin.lat + j.dLat, lon: origin.lon + j.dLon }) : null;
      if (km !== null && km > q.distanceKm) continue;
      if (q.shift !== "any" && j.shift !== "any" && j.shift !== q.shift) continue;
      if (q.skillTags.length && !q.skillTags.includes(j.tag)) continue;
      out.push({
        id: j.id,
        tag: j.tag,
        employer: j.employer,
        town: origin?.name ?? q.place,
        shift: j.shift as Shift,
        km,
        score: scoreJob(j, q, km),
        sample: true,
      });
    }
    return out.sort((a, b) => b.score - a.score);
  },
};
