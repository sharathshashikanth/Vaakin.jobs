"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { show } from "@/lib/format";
import { useAppCtx } from "./AppProvider";
import { Icon } from "./Icon";
import { EnLine } from "./Notices";
import { initialOf } from "./Tabs";

/** The profile panel (opened from the profile button at the top right, like a Google / Facebook account
 * menu): who is saved on this device, quick actions, then "How it works" and the sample. */
export function HelpPanel() {
  const { t, en, helpOpen, setHelpOpen, sampleMode, trySample, useMine, values, newResume, go, isTouch, isWide } = useAppCtx();
  const [asking, setAsking] = useState(false);
  const hasOwn = !sampleMode && Object.keys(values).length > 0;
  useEffect(() => { if (!helpOpen) setAsking(false); }, [helpOpen]);

  // Wide screens: a small card right under the profile button, over the page (like a Google / Facebook account
  // menu), closed by a click outside it. Phones: full width in the page, as before.
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);
  useLayoutEffect(() => {
    if (!helpOpen || !isWide) { setPos(null); return; }
    const place = () => {
      const b = document.querySelector(".hlpb")?.getBoundingClientRect();
      if (b) setPos({ top: b.bottom + 8, right: Math.max(8, window.innerWidth - b.right - 4) });
    };
    place();
    const outside = (e: MouseEvent) => {
      const el = e.target as Node;
      if (ref.current?.contains(el) || (el instanceof Element && el.closest(".hlpb"))) return;
      setHelpOpen(false);
    };
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    document.addEventListener("mousedown", outside);
    return () => { window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); document.removeEventListener("mousedown", outside); };
  }, [helpOpen, isWide, setHelpOpen]);
  if (!helpOpen) return null;

  const name = typeof values.name === "string" ? values.name : "";
  const meta = [values.place, values.phone].filter((v) => typeof v === "string" && v).map((v) => show(v === values.place ? "place" : "phone", v, t)).join(" · ");

  return (
    <div ref={ref} className="card" style={pos
      ? { padding: "12px 14px", fontSize: 16, position: "fixed", top: pos.top, right: pos.right, width: 380, maxWidth: "calc(100vw - 16px)",
          maxHeight: `calc(100vh - ${pos.top + 12}px)`, overflowY: "auto", zIndex: 30, boxShadow: "0 8px 28px rgba(0,0,0,.18)" }
      : { padding: "12px 14px", margin: "8px auto 0", fontSize: 16, position: "relative", maxWidth: 465 }}>
      {/* Who is saved on this device */}
      {hasOwn ? (
        <>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginRight: 34 }}>
            <span className="avatar lg">{initialOf(name) || <Icon name="user" size={24} />}</span>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 18, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name || t("tabResume")}</div>
              {meta && <div className="muted" style={{ fontSize: 14 }}>{meta}</div>}
              <div className="muted" style={{ fontSize: 13 }}>{t(isTouch ? "savedOnPhone" : "savedOnComputer")}</div>
            </div>
          </div>
          {!asking ? (
            <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
              <button className="bs2 go" onClick={() => { setHelpOpen(false); go(2); }}>{t("seeResume")}</button>
              <button className="bs2" onClick={() => setAsking(true)}>{t("startNewResume")}</button>
            </div>
          ) : (
            <div style={{ marginTop: 12 }} role="alertdialog">
              <div style={{ fontSize: 15, marginBottom: 8 }}>{t("confirmNew")}</div>
              <div style={{ display: "flex", gap: 8 }}>
                <button className="bs2 danger" onClick={() => { newResume(); setAsking(false); setHelpOpen(false); }}>{t("yesNew")}</button>
                <button className="bs2" onClick={() => setAsking(false)}>{t("cancel")}</button>
              </div>
            </div>
          )}
        </>
      ) : (
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginRight: 34 }}>
          <span className="avatar lg" style={{ background: "var(--surface)", color: "var(--ink-2)", border: "1.5px solid var(--border)" }}><Icon name="user" size={24} /></span>
          <div style={{ fontSize: 16 }}>{sampleMode ? t("sampleExit") : t("noResumeYet")}</div>
        </div>
      )}

      {/* How it works */}
      <div style={{ borderTop: "1px solid var(--border)", marginTop: 12, paddingTop: 10 }}>
        <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 4 }}>{t("howItWorks")}</div>
        {(["how1", "how2", "how3"] as const).map((k, i) => (
          <div key={k} style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 30 }}>
            <span className="num">{i + 1}</span><span>{t(k)}</span>
          </div>
        ))}
      </div>

      {/* The sample */}
      <div style={{ borderTop: "1px solid var(--border)", marginTop: 10, paddingTop: 10 }}>
        <button className="b2" style={{ width: "100%" }} onClick={sampleMode ? useMine : trySample}>
          <span>{sampleMode ? t("useMine") : t("trySample")}<EnLine text={en(sampleMode ? "useMine" : "trySample")} /></span>
        </button>
      </div>

      <button aria-label={t("closeHelp")} onClick={() => setHelpOpen(false)}
        style={{ position: "absolute", top: 4, right: 4, border: "none", background: "transparent", width: 40, height: 40, color: "var(--ink-2)" }}>
        <Icon name="x" size={20} />
      </button>
    </div>
  );
}
