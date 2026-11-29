// The only file the UI uses to talk to the backend. Swap the UI freely; keep these calls.
import type { ExtractRequest, ExtractResponse, JobsResponse, PlacesResponse, StatusResponse } from "./types";

export class OfflineError extends Error {}

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch {
    throw new OfflineError("network");
  }
  return (await res.json()) as T;
}

export const api = {
  text: (lang: string) =>
    getJson<{ lang: string; messages: Record<string, string>; source: string }>(`/api/i18n?lang=${encodeURIComponent(lang)}`),
  status: () => getJson<StatusResponse>("/api/status"),
  extract: (body: ExtractRequest) =>
    getJson<ExtractResponse>("/api/extract", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  jobs: (q: { skills: string[]; place: string; shift: string; distance: number }) =>
    getJson<JobsResponse>(
      `/api/jobs?${new URLSearchParams({ skills: q.skills.join(","), place: q.place, shift: q.shift, distance: String(q.distance) })}`,
    ),
  places: (q: { skills: string[]; place: string; distance: number }) =>
    getJson<PlacesResponse>(`/api/places?${new URLSearchParams({ skills: q.skills.join(","), place: q.place, distance: String(q.distance) })}`),
};
