"use client";
import { useAppCtx } from "../AppProvider";
import { Icon } from "../Icon";
import { PromptCard } from "./PromptCard";
import { Composer } from "./Composer";
import { FallbackPanel } from "./FallbackPanel";
import { ItemTiles } from "./ItemTiles";

export function SpeakScreen() {
  const { t, privacyOk, okPrivacy } = useAppCtx();
  return (
    <div>
      {!privacyOk && (
        <div className="card" style={{ padding: "12px 14px", margin: "10px 0", display: "flex", gap: 10 }}>
          <Icon name="shield" size={26} color="var(--green)" />
          <div style={{ flex: 1, fontSize: 15 }}>
            {t("privacy")} {t("askMic")}
            <div style={{ marginTop: 8 }}><button className="bs2" style={{ width: "100%" }} onClick={okPrivacy}>{t("ok")}</button></div>
          </div>
        </div>
      )}
      <PromptCard />
      <FallbackPanel />
      <Composer />
      <ItemTiles />
    </div>
  );
}
