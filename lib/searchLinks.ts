import { config } from "./config";
import { SKILL_TAGS } from "./fields";

/** English job keywords: the roles of the chosen skill tags, else the AI's English job title. */
export function searchKeywords(tagIds: string[], jobTitle?: string): string[] {
  const roles = SKILL_TAGS.filter((t) => tagIds.includes(t.id)).map((t) => t.role);
  if (roles.length) return [...new Set(roles)];
  return jobTitle ? [jobTitle] : [];
}

const plus = (s: string) => encodeURIComponent(s.trim()).replace(/%20/g, "+");
const slug = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Pick the first address (from config.searchLinks) whose placeholders are all known, and fill it. */
export function buildSearchUrl(
  urls: readonly string[],
  keywords: string[],
  place: string,
  siteCity?: string,
): string {
  const kw = keywords.join(" ");
  const values: Record<string, string> = {
    keywords: plus(kw),
    keywordsSlug: slug(kw),
    firstKeywordSlug: slug(keywords[0] ?? ""),
    place: plus(place),
    placeSlug: slug(place),
    siteCity: siteCity ?? "",
  };
  for (const u of urls) {
    const needed = [...u.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
    if (needed.every((k) => values[k])) return needed.reduce((acc, k) => acc.replace(`{${k}}`, values[k]), u);
  }
  // Nothing fits: the last address with whatever is known (never a raw "{placeholder}" in a link)
  const last = urls[urls.length - 1];
  return last.replace(/\{(\w+)\}/g, (_, k: string) => values[k] ?? "");
}

export const SEARCH_LINKS = config.searchLinks;
