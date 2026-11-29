"use client";
import { config } from "@/lib/config";
import { useAppCtx } from "./AppProvider";
import { Icon } from "./Icon";
import { Portraits } from "./Portraits";

export function Header() {
  const { t, language, setShowLang, isWide } = useAppCtx();
  const z = isWide ? { b: 26, p: 222, h: 88, l: 17, m: 46, i: 20 } : { b: 17, p: 136, h: 64, l: 14, m: 40, i: 17 };
  return (
    <div className="head-grid" style={{ ["--pw" as string]: `${z.p}px`, ["--hh" as string]: `${z.h}px` }}>
      <span className="brand" style={{ fontSize: z.b }}>{config.appName}</span>
      <div className="ports" style={{ width: z.p, lineHeight: 0 }}><Portraits label={t("workersPicture")} /></div>
      <button className="lang" onClick={() => setShowLang(true)} aria-label={t("changeLanguage")}
        style={{ fontSize: z.l, minHeight: z.m, padding: `0 ${isWide ? 14 : 10}px` }}>
        <Icon name="globe" size={z.i} />{language.native}
      </button>
    </div>
  );
}
