"use client";
import { useEffect, useRef } from "react";
import { useAppCtx } from "../AppProvider";
import { Icon } from "../Icon";

/** Big round mic, the text box (also where Wispr Flow types), Type/Speak switch and Save answer. */
export function Composer() {
  const a = useAppCtx();
  const { t, recording, busy, micOff, typing, target, isTouch } = a;
  const tp = typing || micOff;
  // The person CHOSE to type the phone number by hand ("Type instead", or asked to type after failed tries):
  // number keyboard and digits only. Not when the box is in typing mode only because the mic is off (blocked
  // mic, Firefox, in-app browser): then Wispr Flow is their voice, and it may write the number as words.
  const phoneByHand = target === "phone" && typing;
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (tp) ref.current?.focus(); }, [tp]);
  // Desktop: keep the cursor in the answer box (on load, after saving, after the mic), so Wispr Flow
  // dictation always lands there. Phones: no auto-focus, so the keyboard doesn't pop up.
  // Wispr Flow types into whichever box has the cursor; with none, it only copies the words. So after any
  // tap or click (Save, tiles, Yes/Edit, options, notices, Help, tabs...) the cursor goes back to the answer
  // box: always on a computer; on a phone only while the person is using the box (it had the cursor just
  // before the tap), so the keyboard never pops up by itself.
  const usingBox = useRef(false);
  useEffect(() => {
    // At the touch, BEFORE the cursor moves: was the person using the answer box?
    const onDown = (e: Event) => {
      const box = ref.current;
      usingBox.current = !isTouch || document.activeElement === box || e.target === box;
    };
    const onClick = () => setTimeout(() => {
      const el = ref.current;
      if ((isTouch && !usingBox.current) || !el || !el.isConnected) return;
      const act = document.activeElement as HTMLElement | null;
      if (act && (act === el || act.matches("input, textarea, select, [contenteditable='true']"))) return;
      el.focus({ preventScroll: true });
    }, 0);
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("click", onClick, true);
    };
  }, [isTouch]);
  // After the app finishes reading an answer, and when the question changes: back to the box
  // (on a phone only if the person was using it).
  useEffect(() => {
    if (!busy && (!isTouch || usingBox.current)) ref.current?.focus({ preventScroll: true });
  }, [isTouch, busy, target, recording]);
  const keepFocus = (e: React.MouseEvent) => { if (!isTouch) e.preventDefault(); };

  return (
    <div style={{ margin: "0 0 16px" }}>
      {/* One message per problem: when the "microphone is off" notice is already up, this note stays hidden */}
      {micOff && a.notice?.key !== "micDenied" && a.notice?.key !== "voiceUnavailable" && (
        <div className="nt w" style={{ margin: "0 0 10px" }}>
          <Icon name="mic-off" size={22} /><span style={{ flex: 1 }}>{t("voiceUnavailable")}</span>
        </div>
      )}
      {!tp && (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginBottom: 2 }}>
          <div className={`mw${recording ? " on" : ""}${busy ? " busy" : ""}`}>
            <button className="micb" onMouseDown={keepFocus} onClick={a.micTap} disabled={busy} aria-label={recording ? t("stopListening") : t("tapToSpeak")}>
              <Icon name={recording ? "stop" : "mic"} size={42} />
            </button>
          </div>
          <div style={{ fontSize: 14, margin: "4px 0 6px", color: recording ? "var(--red)" : "var(--green-dk)" }}>
            {recording ? t("listening") : t("tapToSpeak")}
          </div>
        </div>
      )}
      <label htmlFor="answer" className="sr">{t("yourAnswer")}</label>
      <div style={{ position: "relative" }}>
      <textarea
        id="answer" ref={ref} className={`answer${tp ? " typing" : ""}`}
        style={{ height: tp ? 104 : 72 }}
        // Number keyboard only when typing the phone by hand. In voice mode the box stays a normal text box:
        // dictation apps (Wispr Flow on Android) can't type words like "nine eight..." or "+91" into a number-only box.
        inputMode={phoneByHand ? "numeric" : "text"}
        placeholder={tp ? t("placeholderType") : t("placeholderVoice")}
        value={a.draft}
        // Typing the phone by hand: only digits (any script, e.g. ೯೮), spaces, + and - are taken; letters are
        // ignored (typed or pasted). Voice mode stays open: speech and Wispr Flow may write the number as words.
        onChange={(e) => a.setDraft(phoneByHand ? e.target.value.replace(/[^\p{Nd}+\-\s]/gu, "").replace(/^\s+/, "").replace(/\s{2,}/g, " ") : e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); a.saveAnswer(); } }}
      />
      {a.draft && (
        // One tap empties the box (speech often goes wrong; backspacing on a phone is slow). Only unsaved words.
        <button className="clr" onMouseDown={keepFocus} onClick={() => { a.setDraft(""); if (!isTouch) ref.current?.focus(); }}
          disabled={busy} aria-label={t("clearAnswer")} title={t("clearAnswer")}>
          <Icon name="x" size={18} />
        </button>
      )}
      </div>
      <div style={{ fontSize: 14, color: "var(--red)", margin: "2px 6px 0", minHeight: 4 }}>{a.inlineError}</div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 12 }}>
        {micOff ? <span style={{ flex: 1 }} /> : (
          <button className="lk" style={{ flex: 1, display: "flex", alignItems: "center", gap: 6, textDecoration: "none", fontWeight: 500 }}
            onClick={() => a.setTyping(!tp)}>
            <Icon name={tp ? "mic" : "keyboard"} size={20} />{tp ? t("speakInstead") : t("typeInstead")}
          </button>
        )}
        <button className="bp" style={{ width: "auto", minHeight: 44, borderRadius: 22, padding: "0 22px", fontSize: 16, opacity: busy ? 0.75 : 1 }}
          onMouseDown={keepFocus} onClick={a.saveAnswer} disabled={busy}>
          <Icon name={busy ? "loader" : "check"} size={20} className={busy ? "spin" : undefined} />
          {busy ? t("understanding") : t("saveAnswer")}
        </button>
      </div>
    </div>
  );
}
