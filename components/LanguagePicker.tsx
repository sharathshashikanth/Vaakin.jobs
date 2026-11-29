"use client";
import { LANGUAGES, guessLanguage } from "@/lib/i18n";
import { useAppCtx } from "./AppProvider";
import { Icon } from "./Icon";

/** First-run list of large buttons, each language in its own script. The manual choice always wins. */
export function LanguagePicker() {
  const { t, lang, setLang } = useAppCtx();
  const current = lang ?? guessLanguage();
  return (
    <div style={{ maxWidth: 420, margin: "0 auto" }}>
      <div style={{ fontSize: 20, fontWeight: 500, margin: "8px 0 2px" }}>{t("chooseLanguage")}</div>
      <div className="muted" style={{ fontSize: 15, marginBottom: 10 }}>{t("tapOneToContinue")}</div>
      <div className="card">
        {LANGUAGES.map((l) => {
          const sel = l.code === current;
          return (
            <button key={l.code} className={`row${sel ? " sel" : ""}`} onClick={() => setLang(l.code)}
              style={{ width: "100%", textAlign: "left", background: sel ? undefined : "transparent", border: "none", borderBottom: "1px solid var(--border)", padding: "10px 14px" }}>
              <span style={{ flex: 1 }}>
                <span style={{ fontSize: 21, display: "block" }}>{l.native}</span>
                <span className="muted" style={{ fontSize: 14 }}>
                  {l.english}{!lang && sel ? ` · ${t("fromYourDevice")}` : ""}
                </span>
              </span>
              {sel && <Icon name="check" size={22} color="var(--green)" />}
            </button>
          );
        })}
      </div>
      <div className="muted" style={{ fontSize: 14, marginTop: 10 }}>{t("changeAnyTime")}</div>
    </div>
  );
}
