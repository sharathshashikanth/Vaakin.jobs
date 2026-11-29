"use client";
import { useAppCtx, type Step } from "./AppProvider";
import { Icon } from "./Icon";

/** First letter of a name as one whole letter (so "ರವಿ" gives "ರ", not a broken half). */
export function initialOf(name: string): string {
  const s = name.trim();
  if (!s) return "";
  const Seg = (Intl as unknown as { Segmenter?: new (l?: string, o?: { granularity: string }) => { segment(t: string): Iterable<{ segment: string }> } }).Segmenter;
  if (Seg) for (const g of new Seg(undefined, { granularity: "grapheme" }).segment(s)) return g.segment.toUpperCase();
  return [...s][0].toUpperCase();
}

export function Tabs() {
  const { t, step, go, helpOpen, setHelpOpen, values, sampleMode } = useAppCtx();
  const tabs: [Step, string, string][] = [[1, t("tabSpeak"), "mic"], [2, t("tabResume"), "file"], [3, t("tabJobs"), "briefcase"]];
  // Profile button (like a Google / Facebook account picture): the person's initial in a green circle when a
  // resume of their own is saved on this device; a plain person outline when nothing is saved (or in the sample).
  const hasOwn = !sampleMode && Object.keys(values).length > 0;
  const initial = hasOwn && typeof values.name === "string" ? initialOf(values.name) : "";
  return (
    <div className="tabs" role="tablist">
      <span className="hlps" aria-hidden="true" />
      {tabs.map(([s, label, icon]) => (
        <button key={s} role="tab" aria-selected={step === s} className={step === s ? "on" : ""} onClick={() => go(s)}>
          <Icon name={icon} size={26} />{label}
        </button>
      ))}
      <button className="hb hlpb" onClick={() => setHelpOpen(!helpOpen)} aria-label={t("account")} aria-expanded={helpOpen}>
        {hasOwn
          ? <span className="avatar">{initial || <Icon name="user" size={18} />}</span>
          : <Icon name="user" size={25} />}
      </button>
    </div>
  );
}
