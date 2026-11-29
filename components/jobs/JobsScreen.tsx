"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { config } from "@/lib/config";
import { api, OfflineError } from "@/lib/api";
import { load, save } from "@/lib/storage";
import { list, show } from "@/lib/format";
import type { MessageKey } from "@/lib/i18n";
import type { JobMatch, PlaceResult } from "@/lib/types";
import { useAppCtx } from "../AppProvider";
import { NoticeBox } from "../Notices";
import { Icon } from "../Icon";
import { NotReady } from "../resume/ResumeScreen";
import { buildSearchUrl, searchKeywords } from "@/lib/searchLinks";
import { basicSkillTags, tagWordsFrom } from "@/lib/schema";
import { BASE } from "@/lib/i18n";

/** "Jobs matching your resume": sample openings near the user + places that may hire. */
export function JobsScreen() {
  const a = useAppCtx();
  const { t, values, profile, complete, language } = a;
  const place = String(values.place ?? "");
  const allTags = profile.skillTags;

  // One button per skill the person SAID (their own words, e.g. "Mechanical designing", "C programming").
  // Each is matched to a job type when it is one (whole words, so "mechanical" is not "mechanic"); a skill
  // with no job type still searches the job sites with its own words. The AI's job types fill in for skills
  // written in words the keyword lists don't have.
  const tagWords = useMemo(() => tagWordsFrom(BASE, a.messages), [a.messages]);
  const skillItems = useMemo(() => {
    const said = list(values.skills);
    const own = said.map((s) => basicSkillTags([s], tagWords)[0] ?? null);
    const spare = allTags.filter((tg) => !own.includes(tg));
    // The AI's job types fill in only for skills in Indian scripts; English skills are checked word by word,
    // so a look-alike guess ("Mechanical designing" -> mechanic) is not used.
    const latin = (s: string) => /^[\x20-\x7E]+$/.test(s);
    const items = said.map((s, i) => ({ label: s, tag: own[i] ?? (latin(s) ? null : spare.shift() ?? null) }));
    return items.length ? items : allTags.map((tg) => ({ label: "", tag: tg as string | null }));
  }, [values.skills, tagWords, allTags.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps

  // ONE skill at a time: openings, nearby places and the job-site searches all follow it. Searching several
  // jobs at once ("mechanic caregiver farm worker jobs") finds nothing on job sites.
  const [selIdx, setSelIdx] = useState(0);
  const selItem = skillItems[Math.min(selIdx, skillItems.length - 1)];
  const sel = selItem?.tag ?? "";
  const tags = sel ? [sel] : [];
  const [distance, setDistance] = useState<number>(config.jobs.defaultDistanceKm);
  const [loading, setLoading] = useState(true);
  const [openings, setOpenings] = useState<JobMatch[]>([]);
  const [places, setPlaces] = useState<PlaceResult[]>([]);
  const [placesSource, setPlacesSource] = useState<"osm" | "sample">("sample");
  const [note, setNote] = useState<MessageKey | null>(null);
  // Applications are remembered on the phone (job id -> date), so a returning user sees what they applied to.
  // Sample mode never saves them.
  const [applied, setApplied] = useState<Record<string, string>>(() => (a.sampleMode ? {} : load<Record<string, string>>("applied", {})));
  const apply = (id: string) => {
    const next = { ...applied, [id]: new Date().toISOString().slice(0, 10) };
    setApplied(next);
    if (!a.sampleMode) save("applied", next);
  };
  const appliedText = (day: string) => {
    if (day === new Date().toISOString().slice(0, 10)) return t("appliedToday");
    let date = day;
    try { date = new Date(day).toLocaleDateString(language.speech, { day: "numeric", month: "short" }); } catch { /* keep ISO date */ }
    return t("appliedOn", { date });
  };
  const [openPlace, setOpenPlace] = useState<string | null>(null);
  const [placeName, setPlaceName] = useState<string>("");
  const [placeSites, setPlaceSites] = useState<Record<string, string>>({});

  useEffect(() => { if (selIdx >= skillItems.length) setSelIdx(0); }, [skillItems.length, selIdx]);

  // The skills strip: fade its right edge only while some skills are hidden to the right.
  const stripRef = useRef<HTMLDivElement>(null);
  const [moreRight, setMoreRight] = useState(false);
  const checkStrip = () => {
    const el = stripRef.current;
    setMoreRight(!!el && el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
  };
  useEffect(() => {
    checkStrip();
    window.addEventListener("resize", checkStrip);
    return () => window.removeEventListener("resize", checkStrip);
  }); // every render: language, skills and fonts can change the widths

  // Openings (fast, from the app) and nearby places (from the map service, can be slow) load separately,
  // so the openings never wait for the map.
  useEffect(() => {
    if (!complete) return;
    let cancelled = false;
    setLoading(true);
    setNote(null);
    // No shift filter on screen (owner: keeps the filters on one line); each opening shows its shift.
    // A skill with no job type has no sample openings (job sites still search it); the place still loads.
    api.jobs({ skills: tags.length ? tags : ["__none__"], place, shift: "any", distance })
      .then((j) => {
        if (cancelled) return;
        setOpenings(j.openings);
        setPlaceName(j.placeName ?? "");
        setPlaceSites(j.placeSites ?? {});
        if (!j.placeFound) setNote("locationUnknown");
      })
      .catch((e) => { if (!cancelled && e instanceof OfflineError) a.setBanner({ key: "offline" }); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [complete, tags.join(","), place, distance]); // eslint-disable-line react-hooks/exhaustive-deps

  // Places for ALL the person's skills (the chosen one is listed first below), so the list is not
  // empty or one-item when the chosen skill has few places nearby. No reload when the skill changes.
  const [placesLoading, setPlacesLoading] = useState(true);
  useEffect(() => {
    if (!complete) return;
    let cancelled = false;
    setPlacesLoading(true);
    api.places({ skills: allTags, place, distance })
      .then((p) => { if (!cancelled) { setPlaces(p.places); setPlacesSource(p.source); } })
      .catch(() => { /* the openings and job sites still work */ })
      .finally(() => { if (!cancelled) setPlacesLoading(false); });
    return () => { cancelled = true; };
  }, [complete, allTags.join(","), place, distance]); // eslint-disable-line react-hooks/exhaustive-deps
  const placesShown = useMemo(
    () => [...places].sort((x, y) => Number(y.tag === sel) - Number(x.tag === sel) || (x.km ?? 0) - (y.km ?? 0)).slice(0, config.jobs.placesToShow),
    [places, sel],
  );

  const using = useMemo(() => {
    const u = [...list(values.skills)];
    if (place) u.push(place);
    if (values.experience !== undefined) u.push(show("experience", values.experience, t));
    return u.join(" · ");
  }, [values, place, t]);

  if (!complete) return <NotReady />;

  // Job sites work in English: the English job word for the chosen skill (or the AI's English job title
  // when no skill matched a job type), English place name when known.
  const searchPlace = placeName || place;
  // Job-site words: the job type's English word; for a skill with no job type, its own words when they are
  // in English letters (job sites search in English), else the AI's English job title.
  const ownWords = selItem?.label ? [selItem.label] : [];
  const keywords = tags.length ? searchKeywords(tags)
    : /^[\x20-\x7E]+$/.test(selItem?.label ?? "") && ownWords.length ? ownWords
    : searchKeywords([], profile.jobTitle).length ? searchKeywords([], profile.jobTitle) : ownWords;

  const tagLabel = (id: string) => t(`tag.${id}` as MessageKey);
  const nextDistance = () => {
    const opts = config.jobs.distanceOptionsKm;
    setDistance(opts[(opts.indexOf(distance as never) + 1) % opts.length]);
  };
  const biggerKm = config.jobs.distanceOptionsKm.find((d) => d > distance);

  const exportJson = () => {
    const data = { schema: "vaakin.profile/v1", language: a.lang, ...profile, createdWith: config.appName };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const el = document.createElement("a");
    el.href = url; el.download = "vaakin-profile.json"; el.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  return (
    <div>
      <div style={{ fontSize: 18, fontWeight: 500, marginTop: 8 }}>{t("jobsTitle")}</div>
      <div className="muted" style={{ fontSize: 13, margin: "0 0 6px" }}>{t("using", { x: using })}</div>
      {note === "locationUnknown" && <NoticeBox type="w" text={t(note)} onClose={() => setNote(null)} />}

      {/* One skill at a time: it decides the openings, nearby places and job-site searches below */}
      {/* Always one line: the skills slide sideways when they don't fit; the distance stays at the right */}
      <div className="fbar">
        <div ref={stripRef} className={`fskills${moreRight ? " more" : ""}`} role="radiogroup" aria-label={t("skills")} onScroll={checkStrip}>
          {skillItems.map((s, i) => {
            const on = selItem === s;
            return (
              <button key={i} role="radio" aria-checked={on} className={`fc sm${on ? " sel" : ""}`}
                onClick={(e) => { setSelIdx(i); e.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" }); }}>
                {on && <Icon name="check" size={14} />}{s.label || (s.tag ? tagLabel(s.tag) : "")}
              </button>
            );
          })}
        </div>
        <button className="fc sm fkm" onClick={nextDistance}><Icon name="map-pin" size={14} />{t("km", { n: distance })}</button>
      </div>

      {loading ? (
        <>
          <div style={{ fontSize: 17, fontWeight: 500, marginTop: 8 }}>{t("findingJobs")}</div>
          <div className="sk1" style={{ width: "70%" }} /><div className="sk1" /><div className="sk1" style={{ width: "85%" }} />
        </>
      ) : (
        <>
          <div className="sec">{t("openingsTitle")}</div>
          <div className="sub">{openings.length ? t("openingsSub", { n: openings.length }) : t("demoData")}</div>
          {!sel ? (
            <div className="card" style={{ padding: 14, textAlign: "center" }}>
              <div style={{ fontSize: 16 }}>{t("noSkillMatch")}</div>
            </div>
          ) : openings.length === 0 ? (
            <div className="card" style={{ padding: 14, textAlign: "center" }}>
              <div style={{ fontSize: 17, fontWeight: 500 }}>{t("noOpenings", { km: distance })}</div>
              <div className="muted" style={{ fontSize: 15, margin: "4px 0 10px" }}>{t("noOpeningsHint")}</div>
              {biggerKm && <button className="bs2" style={{ width: "100%" }} onClick={() => setDistance(biggerKm)}>{t("tryKm", { km: biggerKm })}</button>}
            </div>
          ) : (
            openings.map((j) => (
              // Compact card: job, employer, shift and distance on the left; a small Apply on the right
              <div key={j.id} className="card jc2">
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="jt">{tagLabel(j.tag)}<span className="badge">{t("sample")}</span></div>
                  <div className="jm">
                    {j.employer} · {t(`shift_${j.shift}` as MessageKey)}{j.km !== null && <> · <b className="kmt">{t("km", { n: j.km })}</b></>}
                  </div>
                  {applied[j.id] && <div className="muted" style={{ fontSize: 12 }}>{t("appliedNote")}</div>}
                </div>
                {applied[j.id]
                  ? <div className="apd"><Icon name="check" size={16} />{appliedText(applied[j.id]).replace(/^✓\s*/, "")}</div>
                  : <button className="ap sm" onClick={() => apply(j.id)}>{t("apply")}</button>}
              </div>
            ))
          )}

          {/* Job sites: one line of small buttons, searching the skill chosen above */}
          <div className="sec">{t("searchElsewhere")}</div>
          <div className="sites">
            {config.searchLinks.map((l) => (
              <a key={l.id} className="site" target="_blank" rel="noopener noreferrer"
                href={buildSearchUrl(l.urls, keywords, searchPlace, placeSites[l.id])}>
                <Icon name="external" size={13} /><span>{l.label}</span>
              </a>
            ))}
          </div>
          {config.jobs.showProfileExport && (
            <button className="fc" style={{ marginTop: 6 }} onClick={exportJson}><Icon name="json" size={16} />{t("exportJson")}</button>
          )}

          {placesLoading && (
            <><div className="sec">{t("placesTitle")}</div><div className="sk1" style={{ width: "80%" }} /><div className="sk1" style={{ width: "60%" }} /></>
          )}
          {!placesLoading && places.length > 0 && (
            <>
              <div className="sec">{t("placesTitle")}</div>
              <div className="sub">{t("placesSub")}{placesSource === "sample" && note !== "locationUnknown" && <> {t("mapUnavailable")}</>}</div>
              <div className="card clip">
                {placesShown.map((p) => {
                  const open = openPlace === p.id;
                  return (
                    <div key={p.id}>
                      <div className={`pl${open ? " open" : ""}`} role="button" tabIndex={0} aria-expanded={open}
                        onClick={() => setOpenPlace(open ? null : p.id)}
                        onKeyDown={(e) => { if (e.key === "Enter") setOpenPlace(open ? null : p.id); }}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 15, fontWeight: 500 }}>{p.name}</div>
                          <div className="muted" style={{ fontSize: 13 }}>{tagLabel(p.tag)}{p.km !== null ? ` · ${t("km", { n: p.km })}` : ""}</div>
                        </div>
                        <Icon name={open ? "chev-up" : "chev-down"} size={22} color="var(--ink-2)" />
                      </div>
                      {open && (
                        <div className="dt">
                          <div className="rw"><Icon name="map-pin" size={20} color="var(--green-dk)" />
                            <div><div className="rw-l">{t("address")}</div>{p.address ?? <span style={{ color: "var(--saffron-ink)" }}>{t("addressNa")}</span>}</div></div>
                          <div className="rw"><Icon name="bulb" size={20} color="var(--green-dk)" />
                            <div><div className="rw-l">{t("tip")}</div>{t("tipAsk", { skill: tagLabel(p.tag) })}</div></div>
                          <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                            <a className="b1" target="_blank" rel="noopener noreferrer"
                              href={config.places.mapUrl.replace("{lat}", String(p.lat)).replace("{lon}", String(p.lon))}><Icon name="map" size={18} />{t("openMaps")}</a>
                            <a className="b2" target="_blank" rel="noopener noreferrer"
                              href={config.places.webSearchUrl.replace("{query}", encodeURIComponent(`${p.name} ${place}`))}><Icon name="search" size={18} />{t("searchGoogle")}</a>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}

        </>
      )}

      <div className="warn"><Icon name="warn" size={18} />{t("neverPay")}</div>
      {placesSource === "osm" && <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>{t("osmCredit")}</div>}
    </div>
  );
}
