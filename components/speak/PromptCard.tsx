"use client";
import { useEffect, useRef } from "react";
import { FIELD_MAP } from "@/lib/fields";
import { config } from "@/lib/config";
import { show } from "@/lib/format";
import type { MessageKey } from "@/lib/i18n";
import { useAppCtx } from "../AppProvider";
import { NoticeBox } from "../Notices";
import { Icon } from "../Icon";
import { NONE } from "@/lib/types";

/** The question at the top of Speak: open prompt, one item, a check, or "ready". */
export function PromptCard() {
  const a = useAppCtx();
  const { t, values, missing, confirmKey, target, echo, notice } = a;
  const label = (k: string) => t(`f.${k}.label` as MessageKey);

  // Phone: opens the Resume screen. Wide screen: the resume is already on the right, so bring it into view
  // and highlight it for a moment; otherwise the click would seem to do nothing.
  const seeResume = () => {
    a.go(2);
    if (!a.isWide) return;
    const pane = document.getElementById("resume-pane");
    if (!pane) return;
    pane.style.scrollMarginTop = `${(document.querySelector(".wide-top")?.getBoundingClientRect().bottom ?? 0) + 8}px`;
    pane.scrollIntoView({ block: "start", behavior: "smooth" });
    pane.classList.remove("flash");
    void pane.offsetWidth; // restart the highlight if tapped again
    pane.classList.add("flash");
  };

  // A new message or "Is this right?" appears in this card, above the answer box. If the page is scrolled
  // down (short screen, phone keyboard open), bring the card into view so the person sees the reply.
  const cardRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = cardRef.current;
    if (!el || (!notice && !confirmKey && !echo)) return;
    // The visible area starts below the sticky header (wide screens) or the top of the phone's scroll area.
    const wideHeader = document.querySelector(".wide-top")?.getBoundingClientRect().bottom ?? 0;
    const phoneArea = el.closest(".phs")?.getBoundingClientRect().top ?? 0;
    const visibleTop = Math.max(wideHeader, phoneArea, 0);
    if (el.getBoundingClientRect().top < visibleTop) {
      el.style.scrollMarginTop = `${(wideHeader || 0) + 8}px`;
      el.scrollIntoView({ block: "start", behavior: "smooth" });
    }
  }, [notice, confirmKey, echo]);

  const noticeEl = notice && (
    <NoticeBox type={notice.type} text={t(notice.key, notice.vars)} onClose={() => a.setNotice(null)}>
      {notice.typeLink && !a.typing && !a.micOff && (
        <><br /><button className="lk" style={{ color: "inherit", padding: 0 }} onClick={() => a.setTyping(true)}>{t("typeInstead")}</button></>
      )}
    </NoticeBox>
  );

  let body: React.ReactNode;
  if (confirmKey) {
    const def = FIELD_MAP[confirmKey];
    body = (
      <>
        <div className="tag"><Icon name={def.icon} size={16} />{t("pleaseCheck", { label: label(confirmKey) })}</div>
        <div className="q">{t("isYour", { label: label(confirmKey).toLowerCase(), value: show(confirmKey, values[confirmKey], t) })}</div>
        <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
          <button className="bs2 go" onClick={a.confirmYes}>{t("yes")}</button>
          <button className="bs2" onClick={a.confirmEdit}>{t("edit")}</button>
        </div>
      </>
    );
  } else if (target) {
    const def = FIELD_MAP[target];
    const has = values[target] !== undefined;
    body = (
      <>
        <div className="tag"><Icon name={def.icon} size={16} />{t(has ? "updating" : "asking", { label: label(target) })}</div>
        <div className="q">{t("pleaseTell", { ask: t(`f.${target}.ask` as MessageKey) })}</div>
        <div className="qx">{t(`f.${target}.ex` as MessageKey)}</div>
        {def.kind === "choice" && (
          <div style={{ marginTop: 10 }}>
            {def.options!.map((o) => (
              <button key={o} className="opt" onClick={() => a.chooseOption(target, o)}>{t(`opt.${target}.${o}` as MessageKey)}</button>
            ))}
          </div>
        )}
        {def.skippable && values[target] !== NONE && (
          <button className="lk" style={{ padding: 0, marginTop: 4 }} onClick={() => a.skip(target)}>
            {def.skippable === "prefer-not" ? t("preferNot") : t("dontHave")}
          </button>
        )}
      </>
    );
  } else if (missing.length === Object.keys(FIELD_MAP).length) {
    body = (<><div className="q">{t("promptAll")}</div><div className="qx">{t("promptAllExample")}</div></>);
  } else if (missing.length) {
    const items = missing.slice(0, config.missingItemsPerPrompt).map((k) => label(k).toLowerCase()).join(", ");
    body = (<><div className="q">{t("stillNeed", { items })}</div><div className="qx">{t("stillNeedHint")}</div></>);
  } else {
    body = (
      <>
        <div className="q">{t("ready")}</div>
        {(a.keyless || a.aiDown) && notice?.key !== "tapToChange" && notice?.key !== "aiDownFull" && <div className="qx">{t("tapToChange")}</div>}
        <button className="bs2 go" style={{ width: "100%", marginTop: 10 }} onClick={seeResume}>{t("seeResume")}</button>
      </>
    );
  }

  return (
    <div ref={cardRef} className="card" style={{ padding: "10px 12px", margin: "6px 0 8px" }} aria-live="polite">
      {noticeEl}
      {echo && !confirmKey && <div className="echo"><Icon name="check" size={18} />{echo}</div>}
      {body}
    </div>
  );
}
