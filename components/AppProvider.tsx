"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { FIELDS, FIELD_MAP, upgradeSaved, type FieldKey } from "@/lib/fields";
import { config } from "@/lib/config";
import { DEFAULT_LANG, getLanguage, guessLanguage, makeEnglish, makeT, type MessageKey, type Messages, type T, type Vars } from "@/lib/i18n";
import { NONE, type FieldValue, type Profile, type StatusResponse } from "@/lib/types";
import { api, OfflineError } from "@/lib/api";
import { load, save, clearAll, loadTab, saveTab } from "@/lib/storage";
import { canStartResume, recordResume } from "@/lib/limits";
import { show } from "@/lib/format";
import { isInAppBrowser, useSpeech, type SpeechError } from "@/hooks/useSpeech";
import sampleProfile from "@/data/sample-profile.json";

export type Step = 1 | 2 | 3;
export interface Notice { type: "w" | "e"; key: MessageKey; vars?: Vars; typeLink?: boolean }
export interface Banner { key: MessageKey; vars?: Vars; sample?: boolean; chrome?: boolean }

const EMPTY: Profile = { values: {}, skillTags: [] };

function useApp() {
  // ---------- device ----------
  const [isTouch, setIsTouch] = useState(true);
  const [isWide, setIsWide] = useState(false);
  const [mounted, setMounted] = useState(false);

  // ---------- saved on the device ----------
  const [lang, setLangState] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile>(EMPTY);
  const [privacyOk, setPrivacyOk] = useState(false);
  const [sampleMode, setSampleMode] = useState(false);

  // ---------- screen state ----------
  const [showLang, setShowLang] = useState(false);
  const [step, setStep] = useState<Step>(1);
  const [selected, setSelected] = useState<FieldKey | null>(null);
  const [confirmQueue, setConfirmQueue] = useState<FieldKey[]>([]);
  const [echo, setEcho] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [fails, setFails] = useState<Partial<Record<FieldKey, number>>>({});
  const [fallbackField, setFallbackField] = useState<FieldKey | null>(null);
  const [typing, setTyping] = useState(false);
  const [micOff, setMicOff] = useState(false);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState("");
  const [inlineError, setInlineError] = useState("");
  const [helpOpen, setHelpOpen] = useState(false);
  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [aiDown, setAiDown] = useState(false); // AI is set up but failing: ask one item at a time
  const [welcome, setWelcome] = useState(false); // "Welcome back" card for a returning person (once per visit)
  // Provider limits are usually per minute: try the AI again after a short break.
  useEffect(() => {
    if (!aiDown) return;
    const id = setTimeout(() => setAiDown(false), config.aiBusyRetryMs);
    return () => clearTimeout(id);
  }, [aiDown]);

  // UI text for the chosen language (or the guessed one while the picker is open).
  const [messages, setMessages] = useState<Messages>({});
  const textLang = lang ?? (mounted ? guessLanguage() : DEFAULT_LANG);
  useEffect(() => {
    if (!mounted) return;
    document.documentElement.lang = textLang;
    const cacheKey = `text:${textLang}`;
    setMessages(load<Messages>(cacheKey, {}));
    let cancelled = false;
    api.text(textLang)
      .then((r) => { if (!cancelled) { setMessages(r.messages); save(cacheKey, r.messages); } })
      .catch(() => { /* keep cached text; English source is the last fallback */ });
    return () => { cancelled = true; };
  }, [textLang, mounted]);

  const t: T = useMemo(() => makeT(messages, isTouch), [messages, isTouch]);
  // English line under selected messages (config.i18n.alsoInEnglish)
  const en = useMemo(() => makeEnglish(t, isTouch, config.i18n.alsoInEnglish), [t, isTouch]);
  const language = getLanguage(textLang);

  // ---------- start-up ----------
  useEffect(() => {
    const wq = matchMedia("(min-width: 900px)");
    const tq = matchMedia("(pointer: coarse)");
    const upd = () => { setIsWide(wq.matches); setIsTouch(tq.matches); };
    upd();
    wq.addEventListener("change", upd);
    tq.addEventListener("change", upd);

    const savedLang = load<string | null>("lang", null);
    setLangState(savedLang);
    if (!savedLang) setShowLang(true);
    const raw = load<Profile>("profile", EMPTY);
    // Details saved by an older version are brought up to date (e.g. gender "man" -> "male")
    const saved: Profile = raw && typeof raw === "object" && raw.values
      ? { ...raw, values: upgradeSaved(raw.values, NONE), skillTags: Array.isArray(raw.skillTags) ? raw.skillTags : [] }
      : EMPTY;
    setProfile(saved);
    // Returning with a finished resume: open on the Resume tab instead of Speak.
    if (savedLang && FIELDS.every((f) => saved.values[f.key] !== undefined)) setStep(2);
    // Anything saved from an earlier visit: greet them, with a one-tap way to start fresh (shared phones).
    setPrivacyOk(load("privacyOk", false));
    // Sample mode is a temporary preview: never restored on reopen (older versions saved it).
    try { localStorage.removeItem("vaakin:sampleMode"); } catch { /* ignore */ }
    // Same browser tab reloaded (Back from a job site, or the phone reloaded it in the background):
    // go back to where the person was, sample mode included. A new tab or visit starts as usual.
    const view = savedLang ? loadTab<{ sample?: boolean; step?: number } | null>("view", null) : null;
    if (view && [1, 2, 3].includes(view.step ?? 0)) {
      if (view.sample) { setProfile(sampleProfile as Profile); setSampleMode(true); setPrivacyOk(true); }
      setStep(view.step as Step);
    } else if (savedLang && Object.keys(saved.values).length > 0) setWelcome(true);
    if (isInAppBrowser()) { setMicOff(true); setBanner({ key: "inApp", chrome: true }); }
    setMounted(true);

    api.status().then(setStatus).catch(() => setBanner({ key: "offline" }));
    return () => { wq.removeEventListener("change", upd); tq.removeEventListener("change", upd); };
  }, []);

  // The person's own details are saved on the device; sample details never are.
  useEffect(() => { if (mounted && !sampleMode) save("profile", profile); }, [profile, mounted, sampleMode]);
  // Where the person is, for this browser tab only (see loadTab): restored after a reload of the same tab.
  useEffect(() => { if (mounted && lang) saveTab("view", { sample: sampleMode, step }); }, [mounted, lang, sampleMode, step]);

  // No key: say so once, and answer one item at a time. Not for someone coming back to a finished resume:
  // there's nothing left to answer, so the notice would only push their resume down.
  useEffect(() => {
    if (status && !status.aiKeySet && !complete) setBanner((b) => b ?? { key: "noKey", sample: true });
  }, [status]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- derived ----------
  const values = profile.values;
  const missing = FIELDS.filter((f) => values[f.key] === undefined).map((f) => f.key);
  // Answers still waiting for "Is this right?". They are not counted as done, and keep their "?" until
  // answered. While the person is changing another item, the question waits and comes back afterwards.
  const toCheck = confirmQueue.filter((k) => values[k] !== undefined);
  const confirmKey = selected ? null : toCheck[0] ?? null;
  const filled = FIELDS.length - missing.length - toCheck.length;
  const complete = missing.length === 0;
  const keyless = status ? !status.aiKeySet : false;
  // Without a key, the app asks one item at a time.
  const target: FieldKey | null = selected ?? (keyless || aiDown || config.promptStrategy === "one-by-one" ? missing[0] ?? null : null);

  // Count a finished resume once (for the optional daily limit).
  const wasComplete = useRef(false);
  useEffect(() => {
    if (complete && !wasComplete.current && mounted && !sampleMode) recordResume();
    wasComplete.current = complete;
  }, [complete, mounted, sampleMode]);

  // ---------- helpers ----------
  const setValue = useCallback((key: FieldKey, v: FieldValue, tags?: string[]) => {
    setProfile((p) => {
      const values = { ...p.values, [key]: v };
      let skillTags = p.skillTags;
      if (tags) skillTags = tags;
      else if (key === "skills") skillTags = []; // set here only by "I do not have this"
      return { ...p, values, skillTags };
    });
  }, []);

  const resetSpeak = () => {
    setSelected(null); setConfirmQueue([]); setEcho(""); setNotice(null); setFails({});
    setFallbackField(null); setDraft(""); setInlineError(""); setTyping(false);
  };

  const fail = useCallback((key: FieldKey | null, n: Notice) => {
    if (!key) { setNotice(n); return; }
    const count = (fails[key] ?? 0) + 1;
    setFails((f) => ({ ...f, [key]: count }));
    if (count >= config.voice.failuresBeforeFallback) {
      if (FIELD_MAP[key].fallback) {
        setFallbackField(key);
        setSelected(key);
        setNotice({ type: "w", key: "differentWay" });
      } else {
        setTyping(true);
        setNotice({ type: "w", key: "pleaseType" });
      }
    } else setNotice(n);
  }, [fails]);

  const afterSet = (key: FieldKey, v: FieldValue, needsCheck: boolean) => {
    setFails((f) => ({ ...f, [key]: 0 }));
    setFallbackField(null);
    setNotice(null);
    setDraft("");
    // This item's check comes first; checks still waiting for other items follow.
    if (needsCheck) { setConfirmQueue((q) => [key, ...q.filter((k) => k !== key)]); setEcho(""); }
    else setConfirmQueue((q) => q.filter((k) => k !== key)); // chosen with a button: nothing to check
    if (!needsCheck) setEcho(v === NONE ? "" : t("echo", { label: t(`f.${key}.label` as MessageKey), value: show(key, v, t) }));
    setSelected(null);
  };

  // ---------- speech ----------
  // The mic adds to what is already in the box (e.g. text Wispr Flow typed earlier) instead of replacing it.
  const speechBase = useRef("");
  // Words that came from the app's own mic are saved by themselves when the mic stops (one tap less);
  // typed or Wispr Flow words keep the Save answer button.
  const micHeard = useRef(false);
  const onSpeechText = useCallback((text: string) => {
    if (text.trim()) micHeard.current = true;
    setDraft(speechBase.current + text); setInlineError("");
  }, []);
  const onSpeechError = useCallback((e: SpeechError) => {
    if (e === "denied") { setMicOff(true); setNotice({ type: "e", key: "micDenied" }); }
    else if (e === "unsupported") { setMicOff(true); setNotice({ type: "w", key: "voiceUnavailable" }); }
    else if (e === "network") setBanner({ key: "offline" });
    else fail(target, { type: "w", key: "noSpeech", typeLink: true });
  }, [fail, target]);
  const speech = useSpeech(onSpeechText, onSpeechError);

  useEffect(() => {
    if (mounted && !speech.supported) setMicOff(true);
  }, [mounted, speech.supported]);

  const micTap = () => {
    if (busy) return;
    if (speech.recording) speech.stop();
    else {
      setNotice(null);
      speechBase.current = draft.trim() ? draft.trim() + " " : "";
      speech.start(language.speech);
    }
  };

  // ---------- save answer ----------
  const saveAnswer = async () => {
    if (busy) return;
    micHeard.current = false; // saving now: the mic stopping below must not save a second time
    if (speech.recording) speech.stop();
    const text = draft.trim();
    if (!text) { setInlineError(t("sayFirst")); return; }
    if (!canStartResume() && Object.keys(values).length === 0) {
      setNotice({ type: "e", key: "limit", vars: { n: config.dailyLimit.resumesPerDay } });
      return;
    }
    const field = target;
    const mode = field ? "single" : "open";
    // Resume already complete and no AI to work out which item the words are for (e.g. sample mode, or a
    // returning user): keep the words in the box and ask them to tap the item they want to change.
    if (mode === "open" && (keyless || aiDown)) { setNotice({ type: "w", key: "tapToChange" }); return; }
    setBusy(true);
    setNotice(null);
    try {
      const r = await api.extract({ text, lang: lang ?? DEFAULT_LANG, mode, field: field ?? undefined, missing });
      if (!r.ok) {
        if (r.code === "KEY_NOT_SET") {
          setStatus((s) => (s ? { ...s, aiKeySet: false } : s));
          setBanner({ key: "noKey", sample: !sampleMode }); // no "Try a sample" link while already in the sample
          setSelected(missing[0] ?? null);
        } else if (r.code === "NOTHING_FOUND") fail(field, { type: "w", key: "nothingFound", typeLink: true });
        else if (r.code === "NOT_THIS_ITEM") fail(field, { type: "w", key: "notThisItem", typeLink: true });
        else if (r.code === "RATE_LIMITED") setNotice({ type: "w", key: "rateLimited" });
        else if ((r.code === "AI_ERROR" || r.code === "AI_TIMEOUT") && mode === "open") {
          // The AI is busy or failing: switch to one item at a time (the server reads those with simple rules).
          // The words stay in the box: saving them now fills the first item asked (e.g. "my name is Asha, ..."
          // gives the name); the message points to the question. Speaking still works: only reading needs the AI.
          setAiDown(true);
          // Nothing left to ask (sample mode, finished resume): there is no "question above", so point to the items.
          setNotice({ type: "w", key: missing.length ? "aiDown" : "aiDownFull" });
        } else setNotice({ type: "e", key: "aiError" });
        return;
      }
      if (r.phoneDigits) {
        fail("phone", { type: "e", key: "phoneDigits", vars: { n: r.phoneDigits, total: config.phone.digits }, typeLink: true });
      }
      const keys = Object.keys(r.values) as FieldKey[];
      if (!keys.length) return;
      setProfile((p) => {
        const tags = [...new Set([...(keys.includes("skills") ? [] : p.skillTags), ...r.skillTags])];
        return { ...p, values: { ...p.values, ...r.values }, skillTags: tags, jobTitle: r.jobTitle ?? p.jobTitle };
      });
      setFails((f) => { const n = { ...f }; keys.forEach((k) => (n[k] = 0)); return n; });
      setFallbackField(null);
      if (!r.phoneDigits) setNotice(null);
      setDraft((d) => (d.trim() === text ? "" : d.replace(text, "").trim()));
      setSelected(null);
      const checks = r.needsConfirmation.filter((k) => keys.includes(k));
      // New checks first, then any still waiting from before (never dropped unanswered). Items that just got
      // a new answer lose their old check.
      setConfirmQueue((q) => [...checks, ...q.filter((k) => !keys.includes(k))]);
      if (checks.length) setEcho("");
      else if (keys.length === 1) {
        const k = keys[0];
        const v = r.values[k]!;
        setEcho(v === NONE ? "" : t("echo", { label: t(`f.${k}.label` as MessageKey), value: show(k, v, t) }));
      } else setEcho("");
    } catch (e) {
      if (e instanceof OfflineError) setBanner({ key: "offline" });
      else setNotice({ type: "e", key: "aiError" });
    } finally {
      setBusy(false);
    }
  };

  // ---------- small actions ----------
  const stopListening = () => { if (speech.recording) speech.stop(); };

  // The mic just stopped (tap or silence) with words it heard: save them.
  const wasRecording = useRef(false);
  useEffect(() => {
    if (wasRecording.current && !speech.recording && micHeard.current && draft.trim() && !busy) {
      micHeard.current = false;
      void saveAnswer();
    }
    wasRecording.current = speech.recording;
  }, [speech.recording]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (key: FieldKey) => {
    if (busy) return;
    stopListening();
    // Checks still waiting ("Is this right?") are kept, not silently accepted: they come back once this item
    // is answered or closed. A new answer for a waiting item replaces its check (see saveAnswer / afterSet).
    setEcho(""); setInlineError("");
    setFallbackField(null);
    // "Tap an item below" has been done: that hint (and an old message about another item) no longer applies.
    setNotice(null);
    setSelected((s) => (s === key ? null : key));
  };
  const confirmYes = () => { const k = confirmKey; setConfirmQueue((q) => q.filter((x) => x !== k)); };
  // Edit opens the item; its check stays until a new answer replaces it (closing without one asks again).
  const confirmEdit = () => { setSelected(confirmKey); };
  const skip = (key: FieldKey) => { setValue(key, NONE); afterSet(key, NONE, false); };
  const chooseOption = (key: FieldKey, id: string) => {
    if (key === "gender") { setValue(key, id); afterSet(key, id, false); return; }
    const v = key === "education" ? t(`opt.education.${id}` as MessageKey) : id;
    setValue(key, v);
    afterSet(key, v, false);
  };
  const commitPhone = (digits: string) => {
    if (digits.length !== config.phone.digits) {
      setNotice({ type: "e", key: "phoneDigits", vars: { n: digits.length, total: config.phone.digits } });
      return false;
    }
    const v = `${config.phone.countryCode} ${digits}`;
    setValue("phone", v);
    afterSet("phone", v, false);
    return true;
  };
  const closeFallback = () => { if (fallbackField) setFails((f) => ({ ...f, [fallbackField]: 0 })); setFallbackField(null); setNotice(null); };

  const go = (s: Step) => { stopListening(); setStep(s); };
  const setLang = (code: string) => { setLangState(code); save("lang", code); setShowLang(false); };
  const okPrivacy = () => { setPrivacyOk(true); save("privacyOk", true); };

  // Sample mode only shows sample details on screen. The person's own saved details stay untouched,
  // and "Exit" brings them back exactly as they were.
  const trySample = () => {
    setProfile(sampleProfile as Profile);
    setSampleMode(true); okPrivacy(); setHelpOpen(false); resetSpeak(); setBanner(null); setStep(1); setWelcome(false);
  };
  const newResume = () => {
    setProfile(EMPTY); setSampleMode(false); resetSpeak(); setStep(1); setWelcome(false);
    save("applied", {}); // applications belong to the old resume
    if (keyless) setBanner({ key: "noKey", sample: true }); // back to real use with no key: show the notice again
  };
  const useMine = () => {
    const own = load<Profile>("profile", EMPTY);
    const ownDone = FIELDS.every((f) => own.values?.[f.key] !== undefined);
    setProfile(own); setSampleMode(false); resetSpeak(); setHelpOpen(false);
    // A finished resume of their own opens on Resume (as on a return visit), without the "key not set" notice.
    setStep(ownDone ? 2 : 1);
    if (keyless && !ownDone) setBanner({ key: "noKey", sample: true });
    else setBanner(null);
  };
  const clearData = () => {
    clearAll();
    if (lang) save("lang", lang);
    setPrivacyOk(false);
    newResume();
  };

  return {
    mounted, isTouch, isWide, t, en, messages, lang, language, profile, values, missing, filled, complete, keyless, aiDown, target,
    welcome, closeWelcome: () => setWelcome(false),
    privacyOk, sampleMode, showLang, step, selected, confirmKey, toCheck, echo, notice, banner, fails, fallbackField,
    typing, micOff, busy, draft, inlineError, helpOpen, status,
    recording: speech.recording,
    // Typing (by hand or by Wispr Flow) while the mic listens: stop the mic and keep the text.
    // Typing (or Wispr Flow) takes over the box: the mic's words are no longer saved by themselves.
    setDraft: (s: string) => { micHeard.current = false; stopListening(); setDraft(s); setInlineError(""); },
    setShowLang: (v: boolean) => { if (v) stopListening(); setShowLang(v); },
    setTyping, setLang, setHelpOpen, setNotice, setBanner,
    okPrivacy, micTap, saveAnswer, pick, confirmYes, confirmEdit, skip, chooseOption, commitPhone, closeFallback,
    go, trySample, useMine, newResume, clearData,
  };
}

export type App = ReturnType<typeof useApp>;
const Ctx = createContext<App | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const app = useApp();
  return <Ctx.Provider value={app}>{children}</Ctx.Provider>;
}

export function useAppCtx(): App {
  const a = useContext(Ctx);
  if (!a) throw new Error("useAppCtx outside AppProvider");
  return a;
}
