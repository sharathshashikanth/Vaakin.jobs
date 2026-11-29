"use client";
import { forwardRef, useLayoutEffect, useRef, useState } from "react";
import { has, list, show } from "@/lib/format";
import { tidySentence } from "@/lib/text";
import type { T } from "@/lib/i18n";
import type { Values } from "@/lib/types";
import { Qr, contactCard } from "./Qr";
import { config } from "@/lib/config";

function Chips({ items }: { items: string[] }) {
  return <>{items.map((s) => <span key={s} className="chip">{s}</span>)}</>;
}

/** "About me" sentence built from the details, shared by the PDF and the Status picture. */
function aboutText(values: Values, t: T): string {
  const name = show("name", values.name, t);
  return [
    t("aboutTemplate", { name, place: show("place", values.place, t), exp: show("experience", values.experience, t) }),
    has(values, "skills") ? t("skilledIn", { skills: show("skills", values.skills, t) }) : "",
    t("speaks", { langs: show("languages", values.languages, t) }),
  ].filter(Boolean).map((s) => tidySentence(s)).join(" ")
    // one full stop per sentence, even when a value already ended with one ("Skilled in Wiring..")
    .replace(/([.।])(\s*[.।])+/gu, "$1");
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="rs-sec"><h3>{title}</h3><div>{children}</div></div>;
}

/** One-page resume (the PDF). Text only: no photo, no illustrations. */
export const ResumeView = forwardRef<HTMLDivElement, { values: Values; t: T }>(function ResumeView({ values, t }, ref) {
  const name = show("name", values.name, t);
  const exp = show("experience", values.experience, t);
  const about = aboutText(values, t);
  return (
    <div ref={ref} className="card" style={{ overflow: "hidden" }}>
      <div style={{ background: "var(--green)", color: "#fff", padding: 16, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 24, fontWeight: 500 }}>{name}</div>
          <div style={{ fontSize: 15, marginTop: 3 }}>{show("phone", values.phone, t)}</div>
          <div style={{ fontSize: 15 }}>{show("place", values.place, t)}</div>
          {has(values, "gender") && <div style={{ fontSize: 15 }}>{show("gender", values.gender, t)}</div>}
        </div>
        <Qr text={contactCard(name, String(values.phone ?? ""))} size={64} label={t("qrCode")} />
      </div>
      <div style={{ padding: "14px 16px 16px" }}>
        <Section title={t("aboutMe")}>{about}</Section>
        <Section title={t("experience")}>{t("expTotal", { exp })}</Section>
        {has(values, "skills") && <Section title={t("skills")}><Chips items={list(values.skills)} /></Section>}
        {has(values, "education") && <Section title={t("education")}>{show("education", values.education, t)}</Section>}
        <Section title={t("languages")}>{show("languages", values.languages, t)}</Section>
        <div className="muted" style={{ fontSize: 13, textAlign: "center", marginTop: 16 }}>{t("builtUsing")}</div>
      </div>
    </div>
  );
});

/** WhatsApp Status picture (9:16), in the same style as the PDF: green header with the QR code,
 * green section headings, skill chips. Shorter than the PDF so it reads at a glance. */
export const StatusView = forwardRef<HTMLDivElement, { values: Values; t: T }>(function StatusView({ values, t }, ref) {
  const { statusWidthPx: w, statusHeightPx: h } = config.resume;
  const name = show("name", values.name, t);
  const scale = 312 / w; // on-screen preview size; the saved picture is full size

  // Fit everything on the picture: first try with "About me"; if the text would have to shrink a lot,
  // leave "About me" out (the PDF still has it), then shrink the rest evenly as much as needed.
  const boxRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [showAbout, setShowAbout] = useState(true);
  const [fit, setFit] = useState(1);
  const key = JSON.stringify(values) + t("aboutMe");
  const [fontsReady, setFontsReady] = useState(false);
  useLayoutEffect(() => { document.fonts?.ready.then(() => setFontsReady(true)); }, []);
  // Measure again when the details, the language or the web fonts change
  useLayoutEffect(() => { setShowAbout(true); setFit(1); }, [key, fontsReady]);
  useLayoutEffect(() => {
    const box = boxRef.current, inner = innerRef.current;
    if (!box || !inner || fit !== 1) return;
    const room = box.clientHeight - 4;
    const need = inner.offsetHeight;
    if (need <= room) return;
    if (showAbout && room / need < config.resume.statusMinTextScale) { setShowAbout(false); return; }
    setFit(Math.max(room / need, config.resume.statusMinTextScale * 0.85));
  }, [key, showAbout, fit]);

  return (
    <div style={{ width: w * scale, maxWidth: "100%", height: h * scale, margin: "0 auto", overflow: "hidden" }}>
      <div style={{ transform: `scale(${scale})`, transformOrigin: "0 0", width: w }}>
        <div ref={ref} className="rs-status" style={{ width: w, height: h, background: "var(--bg)", padding: 14, display: "flex" }}>
          <div className="card" style={{ flex: 1, overflow: "hidden", display: "flex", flexDirection: "column" }}>
            <div style={{ background: "var(--green)", color: "#fff", padding: "20px 18px 18px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 30, fontWeight: 500, lineHeight: 1.2 }}>{name}</div>
                <div style={{ fontSize: 21, fontWeight: 600, marginTop: 6, whiteSpace: "nowrap" }}>{show("phone", values.phone, t)}</div>
                <div style={{ fontSize: 18 }}>{show("place", values.place, t)}</div>
                {has(values, "gender") && <div style={{ fontSize: 18 }}>{show("gender", values.gender, t)}</div>}
              </div>
              <Qr text={contactCard(name, String(values.phone ?? ""))} size={76} label={t("qrCode")} />
            </div>
            <div ref={boxRef} style={{ padding: "2px 18px 0", flex: 1, minHeight: 0, overflow: "hidden" }}>
              {/* Shrunk to fit when a resume is long; the text is laid out wider, then scaled down evenly. */}
              <div ref={innerRef} style={{ display: "flow-root", width: `${100 / fit}%`, transform: `scale(${fit})`, transformOrigin: "0 0" }}>
                {showAbout && <div className="rs-about"><Section title={t("aboutMe")}>{aboutText(values, t)}</Section></div>}
                <Section title={t("experience")}>{t("expTotal", { exp: show("experience", values.experience, t) })}</Section>
                {has(values, "skills") && <Section title={t("skills")}><Chips items={list(values.skills)} /></Section>}
                {has(values, "education") && <Section title={t("education")}>{show("education", values.education, t)}</Section>}
                <Section title={t("languages")}>{show("languages", values.languages, t)}</Section>
              </div>
            </div>
            <div className="muted" style={{ fontSize: 14, textAlign: "center", padding: "8px 0 12px" }}>{t("builtUsing")}</div>
          </div>
        </div>
      </div>
    </div>
  );
});