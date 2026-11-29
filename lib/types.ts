import type { FieldKey } from "./fields";
import type { Shift } from "./config";

/** "—" style marker for "I do not have this" / "Prefer not to say". */
export const NONE = "__none__";

export type FieldValue = string | string[];
export type Values = Partial<Record<FieldKey, FieldValue>>;

export interface Profile {
  values: Values;
  skillTags: string[]; // English tag ids from SKILL_TAGS, used for job matching
  jobTitle?: string;
}

// ---- /api/extract ----
export interface ExtractRequest {
  text: string;
  lang: string;
  mode: "open" | "single";
  field?: FieldKey;
  missing: FieldKey[];
}

export type ErrorCode =
  | "KEY_NOT_SET"
  | "NOTHING_FOUND"
  | "NOT_THIS_ITEM" // heard clearly, but it isn't an answer to the item asked (e.g. a greeting)
  | "AI_TIMEOUT"
  | "AI_ERROR"
  | "RATE_LIMITED"
  | "BAD_REQUEST";

export type ExtractResponse =
  | {
      ok: true;
      values: Values;
      needsConfirmation: FieldKey[];
      skillTags: string[];
      jobTitle?: string;
      phoneDigits?: number; // a phone number was heard but had the wrong number of digits
      source: "ai" | "basic";
    }
  | { ok: false; code: ErrorCode };

// ---- /api/status ----
export interface StatusResponse {
  aiKeySet: boolean;
  provider: string;
  dailyLimitEnabled: boolean;
}

// ---- /api/jobs ----
export interface JobQuery {
  skillTags: string[];
  place: string;
  shift: Shift;
  distanceKm: number;
}

export interface JobMatch {
  id: string;
  tag: string; // skill tag id (title is shown in the user's language)
  employer: string;
  town: string;
  shift: Shift;
  km: number | null;
  score: number;
  sample: true;
}

export interface JobsResponse {
  openings: JobMatch[];
  placeFound: boolean;
  placeName?: string; // the place's English name, for job-site searches
  placeSites?: Record<string, string>; // job sites' own city names (e.g. apna: "mysore-mysuru")
  usedTags: string[];
  noSkills: boolean; // no skill matched any job type: no openings are shown rather than unrelated ones
}

// ---- /api/places ----
export interface PlaceResult {
  id: string;
  name: string;
  tag: string; // which skill this place may hire for
  km: number | null;
  address: string | null;
  lat: number;
  lon: number;
}

export interface PlacesResponse {
  places: PlaceResult[];
  source: "osm" | "sample";
}
