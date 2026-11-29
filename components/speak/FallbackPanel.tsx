"use client";
import { useState } from "react";
import { FIELD_MAP } from "@/lib/fields";
import { config } from "@/lib/config";
import { years } from "@/lib/format";
import type { MessageKey } from "@/lib/i18n";
import { useAppCtx } from "../AppProvider";

// Number pad keys: the delete symbol and the OK key (its text comes from the language files).
const DEL = "⌫";
const OK = "ok";

/** After repeated failures: number pad for the phone, option buttons for experience / education / gender. */
export function FallbackPanel() {
  const a = useAppCtx();
  const { t, fallbackField: key } = a;
  const [pad, setPad] = useState("");
  if (!key) return null; // also shown when correcting an item that already has a value
  const def = FIELD_MAP[key];
  // Choice items (gender) already show their option buttons in the question card: don't repeat them.
  if (def.kind === "choice") return null;
  const label = t(`f.${key}.label` as MessageKey);

  const optLabel = (o: string) =>
    key === "experience" ? (o === "10" ? t("opt.experience.10") : years(o, t)) : t(`opt.${key}.${o}` as MessageKey);

  return (
    <div className="card" style={{ padding: 12, marginBottom: 12 }}>
      <div style={{ fontSize: 16, fontWeight: 500, marginBottom: 8 }}>{t("fbTitle", { label })}</div>
      {def.fallback === "pad" ? (
        <>
          <div style={{ fontSize: 24, letterSpacing: 2, minHeight: 36, borderBottom: "2px solid var(--green)", marginBottom: 8 }}>
            {pad || <span className="muted" style={{ fontSize: 15, letterSpacing: 0 }}>{t("enterPhone")}</span>}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
            {["1", "2", "3", "4", "5", "6", "7", "8", "9", DEL, "0", OK].map((k) => (
              <button key={k} className={`pad${k === OK ? " go" : ""}`} aria-label={k === DEL ? t("deleteDigit") : k === OK ? t("ok") : k}
                onClick={() => {
                  if (k === DEL) setPad((p) => p.slice(0, -1));
                  else if (k === OK) { if (a.commitPhone(pad)) setPad(""); }
                  else if (pad.length < config.phone.digits) setPad((p) => p + k);
                }}>{k === OK ? t("ok") : k}</button>
            ))}
          </div>
        </>
      ) : (
        <div>{def.options!.map((o) => <button key={o} className="opt" onClick={() => a.chooseOption(key, o)}>{optLabel(o)}</button>)}</div>
      )}
      <button className="lk" style={{ padding: 0 }} onClick={a.closeFallback}>{t("useMicAgain")}</button>
    </div>
  );
}
