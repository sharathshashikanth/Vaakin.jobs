"use client";
import { useEffect } from "react";
import { config } from "@/lib/config";
import { useAppCtx } from "./AppProvider";
import { Icon } from "./Icon";

/** The English line shown under a message (empty when not needed). */
export function EnLine({ text, block = true }: { text: string; block?: boolean }) {
  if (!text) return null;
  return block
    ? <span lang="en" style={{ display: "block", fontSize: "0.92em", opacity: 0.85, marginTop: 2, fontFamily: "var(--font-sans)" }}>{text}</span>
    : <span lang="en" style={{ opacity: 0.85 }}> · {text}</span>;
}

export function NoticeBox({ type, text, onClose, children }: { type: "w" | "e"; text: string; onClose?: () => void; children?: React.ReactNode }) {
  const { t } = useAppCtx();
  return (
    <div className={`nt ${type}`} role="alert">
      <Icon name={type === "e" ? "warn" : "alert"} size={22} />
      <span style={{ flex: 1 }}>{text}{children}</span>
      {onClose && (
        <button className="x" aria-label={t("dismiss")} onClick={onClose}><Icon name="x" size={20} /></button>
      )}
    </div>
  );
}

/** Problems that affect the whole app: offline, key not set, in-app browser. */
export function TopBanner() {
  const { t, en, banner, setBanner, trySample, helpOpen } = useAppCtx();
  // Help already offers "Try a sample"; while it is open, don't repeat it here.
  const showSample = banner?.sample && !helpOpen;
  if (!banner) return null;
  const openChrome = () => {
    const url = location.href.replace(/^https?:\/\//, "");
    location.href = `intent://${url}#Intent;scheme=https;package=com.android.chrome;end`;
  };
  return (
    <div style={{ marginTop: 8 }}>
      <NoticeBox type="w" text={t(banner.key, banner.vars)} onClose={() => setBanner(null)}>
        <EnLine text={en(banner.key, banner.vars)} />
        {banner.chrome && (<><br /><button className="lk" style={{ color: "inherit", padding: 0 }} onClick={openChrome}>{t("openChrome")}</button></>)}
        {showSample && (
          <span style={{ display: "block", marginTop: 8, paddingTop: 8, borderTop: "1px solid var(--saffron)" }}>
            {t("noKeyHint")}<EnLine text={en("noKeyHint")} />
          </span>
        )}
        {showSample && (
          <button className="lk" style={{ color: "inherit", padding: 0, display: "block", textAlign: "left", marginTop: 4 }} onClick={trySample}>
            {t("trySample")}<EnLine text={en("trySample")} />
          </button>
        )}
      </NoticeBox>
    </div>
  );
}

/** A small "Welcome back, Ravi" note for a returning person: shown once when the app opens with details saved
 * from an earlier visit, and gone by itself after a few seconds (tap to close sooner). Everything else — the
 * saved details, "Start a new resume" — is in the profile panel behind the initial at the top right. */
export function WelcomeBack() {
  const { t, welcome, closeWelcome, values, sampleMode } = useAppCtx();
  useEffect(() => {
    if (!welcome) return;
    const id = setTimeout(closeWelcome, config.welcomeNoteMs);
    return () => clearTimeout(id);
  }, [welcome]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!welcome || sampleMode) return null;
  const name = typeof values.name === "string" ? values.name : "";
  return (
    <div className="welcome-note" role="status" onClick={closeWelcome}>
      <span aria-hidden="true">👋</span> {name ? t("welcomeBack", { name }) : t("welcomeBackNoName")}
    </div>
  );
}

/** Subtle chip shown while sample details are loaded, with a way back. */
export function SampleChip() {
  const { t, en, sampleMode, useMine } = useAppCtx();
  if (!sampleMode) return null;
  return (
    <div style={{ margin: "6px 0 0" }}>
      <button className="chipx" onClick={useMine}><Icon name="info" size={16} />{t("sampleExit")}<EnLine text={en("sampleExit")} block={false} /></button>
    </div>
  );
}
