"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { FIELDS, type FieldKey } from "@/lib/fields";
import { has, list, show } from "@/lib/format";
import type { MessageKey } from "@/lib/i18n";
import { useAppCtx } from "../AppProvider";

/** Wide screens, while the resume is still being spoken: the right side shows it taking shape, in the
 * resume's own look. Filled items show their value; missing ones a faint empty line. Uses only the item
 * labels that already exist in every language, so no new screen text is needed. */
export function LivePreview() {
  const { t, values, toCheck } = useAppCtx();
  const label = (k: FieldKey) => t(`f.${k}.label` as MessageKey);
  const gap = (w: string, light = false) => (
    <span style={{ display: "block", height: 10, width: w, borderRadius: 5, margin: "6px 0",
      background: light ? "rgba(255,255,255,.35)" : "var(--line, #e6dfcc)" }} />
  );
  const head: FieldKey[] = ["phone", "place", "gender"];
  const body = FIELDS.map((f) => f.key).filter((k) => k !== "name" && !head.includes(k));
  // A value still waiting for "Is this right?" shows a small "?" so it is not mistaken for approved.
  const mark = (k: FieldKey) => (toCheck.includes(k) ? " ?" : "");

  // The Speak side is longer (the item tiles): the preview stays in view beside it while scrolling,
  // just below the sticky header, so the person always sees their resume filling in.
  const ref = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState(0);
  useLayoutEffect(() => {
    const measure = () => setTop((document.querySelector(".wide-top")?.getBoundingClientRect().height ?? 0) + 10);
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  return (
    // Tall enough to fill the visible height beside the Speak side (capped), sections spread evenly.
    <div ref={ref} className="card" aria-label={t("resumeAppearsHere")}
      style={{ overflow: "hidden", marginTop: 10, position: "sticky", top, display: "flex", flexDirection: "column",
        minHeight: `min(calc(100vh - ${top + 24}px), 720px)` }}>
      <div style={{ background: "var(--green)", color: "#fff", padding: 16, minHeight: 92 }}>
        {has(values, "name")
          ? <div style={{ fontSize: 24, fontWeight: 500 }}>{show("name", values.name, t)}{mark("name")}</div>
          : <div style={{ opacity: 0.85, fontSize: 15 }}>{label("name")}{gap("55%", true)}</div>}
        {head.map((k) => (has(values, k)
          ? <div key={k} style={{ fontSize: 15 }}>{show(k, values[k], t)}{mark(k)}</div>
          : <div key={k}>{gap(k === "phone" ? "35%" : "25%", true)}</div>))}
      </div>
      <div style={{ padding: "14px 16px 16px", flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-around" }}>
        {body.map((k) => (
          <div key={k} className="rs-sec">
            <h3>{label(k)}</h3>
            <div>
              {!has(values, k) ? gap("45%")
                : FIELDS.find((f) => f.key === k)?.kind === "list"
                  ? <>{list(values[k]).map((s) => <span key={s} className="chip">{s}</span>)}{mark(k)}</>
                  : <>{show(k, values[k], t)}{mark(k)}</>}
            </div>
          </div>
        ))}
        <div className="muted" style={{ fontSize: 14, textAlign: "center", marginTop: 14 }}>{t("speakOnLeft")}</div>
      </div>
    </div>
  );
}
