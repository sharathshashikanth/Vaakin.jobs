"use client";
import { useEffect, useRef, useState } from "react";
import { FIELDS } from "@/lib/fields";
import { resumeText, show } from "@/lib/format";
import { copyText, dataUrlToBlob, download, nodeToJpeg, nodeToPng, pngToPdfBlob, safeName, shareFile } from "@/lib/share";
import { useAppCtx } from "../AppProvider";
import { NoticeBox } from "../Notices";
import { Icon } from "../Icon";
import { ResumeView, StatusView } from "./ResumeViews";
import { config } from "@/lib/config";
import { voiceFor } from "@/lib/voice";

export function NotReady() {
  const { t, filled, go } = useAppCtx();
  return (
    <div className="card" style={{ padding: 18, marginTop: 10, textAlign: "center" }}>
      <div style={{ fontSize: 18, fontWeight: 500 }}>{t("notReady")}</div>
      <div className="muted" style={{ fontSize: 15, margin: "6px 0 12px" }}>{t("doneSoFar", { n: filled, total: FIELDS.length })}</div>
      <button className="bs2" style={{ width: "100%" }} onClick={() => go(1)}>{t("backToSpeak")}</button>
    </div>
  );
}

type Fmt = "pdf" | "image";
type FileOut = { blob: Blob; name: string };
type Job = { key: string; promise: Promise<FileOut>; file?: FileOut };

export function ResumeScreen() {
  const a = useAppCtx();
  const { t, values, complete, language } = a;
  const [fmt, setFmt] = useState<Fmt>("pdf");
  const [listening, setListening] = useState(false);
  const [working, setWorking] = useState(false);
  const [note, setNote] = useState("");
  const [voiceNote, setVoiceNote] = useState(""); // "no voice for this language" next to the Listen button
  const [dialog, setDialog] = useState<"new" | "clear" | null>(null);
  // Both files are made from copies kept off screen (fixed-width PDF, 9:16 Status image), so either is ready
  // whichever tab is showing.
  const fileRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLDivElement>(null);

  useEffect(() => () => { if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel(); }, []);

  // Make both files (PDF and image) in the background before the user taps Share. Phones open the share
  // sheet only within a few seconds of a tap, and making a file takes a moment, so it must be ready already.
  // Remade whenever the details or the language change. A tap while a file is still being made waits for
  // that one instead of starting a second copy.
  const dataKey = `${JSON.stringify(values)}|${language.code}|${t("aboutMe")}`;
  const jobs = useRef<Partial<Record<Fmt, Job>>>({});
  const makeFileRef = useRef<((f: Fmt) => Promise<FileOut>) | null>(null);
  const job = (f: Fmt): Job => {
    const cur = jobs.current[f];
    if (cur && cur.key === dataKey) return cur;
    const j: Job = { key: dataKey, promise: makeFileRef.current!(f) };
    j.promise.then((x) => { j.file = x; }, () => { if (jobs.current[f] === j) delete jobs.current[f]; });
    jobs.current[f] = j;
    return j;
  };
  useEffect(() => {
    if (!complete) return;
    jobs.current = {};
    let cancelled = false;
    const timer = setTimeout(async () => {
      for (const f of ["pdf", "image"] as const) { // one at a time, so the phone stays responsive
        if (cancelled) return;
        await job(f).promise.catch(() => { /* made again when the user taps */ });
      }
    }, config.resume.prepareDelayMs);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [dataKey, complete]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!complete) return <NotReady />;

  const text = resumeText(values, t);
  const fileBase = safeName(show("name", values.name, t));

  const listen = async () => {
    if (listening) { speechSynthesis.cancel(); setListening(false); return; }
    // Use a voice of the chosen language; if this phone has none, say so instead of reading in another language.
    const voice = await voiceFor(language.speech);
    const noVoice = () => setVoiceNote(t(a.isTouch ? "noVoice" : "noVoiceComputer"));
    if (!voice) { noVoice(); return; }
    setVoiceNote("");
    const u = new SpeechSynthesisUtterance(text.replace(t("builtUsing"), ""));
    u.voice = voice;
    u.lang = voice.lang;
    u.onend = () => setListening(false);
    // The device has the voice listed but cannot speak with it: say so instead of staying silent
    u.onerror = (e) => { setListening(false); if (e.error !== "canceled" && e.error !== "interrupted") noVoice(); };
    speechSynthesis.speak(u);
    setListening(true);
  };

  const makeFile = async (f: Fmt): Promise<FileOut> => {
    if (f === "image") return { blob: await dataUrlToBlob(await nodeToPng(imgRef.current!, config.resume.imagePixelRatio)), name: `${fileBase}.png` };
    const node = fileRef.current!;
    const jpg = await nodeToJpeg(node);
    return { blob: await pngToPdfBlob(jpg, node.offsetWidth, node.offsetHeight), name: `${fileBase}.pdf` };
  };
  makeFileRef.current = makeFile;

  const doDownload = async () => {
    setWorking(true); setNote("");
    try { const j = job(fmt); const f = j.file ?? await j.promise; download(f.blob, f.name); } finally { setWorking(false); }
  };

  const doShare = async () => {
    setWorking(true); setNote("");
    try {
      // File ready: the share sheet opens right away, still inside the tap. Otherwise wait for it.
      const j = job(fmt);
      const f = j.file ?? await j.promise;
      const shared = await shareFile(f.blob, f.name, text);
      if (!shared) {
        if (a.isTouch && (await copyText(text))) setNote(t("shareFailedText"));
        else { download(f.blob, f.name); setNote(t("shareFailedFile")); }
      }
    } finally {
      setWorking(false);
    }
  };

  const btn = (icon: string, label: string, onClick: () => void) => (
    <button className="bs" onClick={onClick} disabled={working}><Icon name={working ? "loader" : icon} size={20} className={working ? "spin" : undefined} />{label}</button>
  );

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", margin: "10px 0 8px" }} role="tablist">
        <button className={`cp${fmt === "pdf" ? " on" : ""}`} role="tab" aria-selected={fmt === "pdf"} onClick={() => setFmt("pdf")}>{t("pdf")}</button>
        <button className={`cp${fmt === "image" ? " on" : ""}`} role="tab" aria-selected={fmt === "image"} onClick={() => setFmt("image")}>{t("image")}</button>
        <span style={{ flex: 1 }} />
        <button className="cp" style={{ margin: 0 }} onClick={listen}><Icon name="volume" size={18} />{listening ? t("stop") : t("listen")}</button>
      </div>
      {/* Shown right under Listen: the user is looking here, not at the bottom of the page */}
      {voiceNote && <NoticeBox type="w" text={voiceNote} onClose={() => setVoiceNote("")} />}
      <div style={{ minHeight: 440, marginBottom: 8 }}>
        {fmt === "pdf" ? <ResumeView values={values} t={t} /> : <StatusView values={values} t={t} />}
      </div>
      <div aria-hidden style={{ position: "fixed", left: -10000, top: 0, width: config.resume.fileWidthPx, pointerEvents: "none" }}>
        {/* A small white margin around the card, so its rounded border is never cut off at the edges */}
        <div ref={fileRef} style={{ padding: 6, background: "#fff" }}><ResumeView values={values} t={t} /></div>
        <StatusView ref={imgRef} values={values} t={t} />
      </div>
      <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
        {fmt === "pdf"
          ? <>{btn("download", t("savePdf"), doDownload)}{btn("share", t("share"), doShare)}</>
          : <>{btn("download", t("download"), doDownload)}{btn("share", t("shareImage"), doShare)}</>}
      </div>
      {note && <NoticeBox type="w" text={note} onClose={() => setNote("")} />}
      <button className="ba" onClick={() => a.go(3)}><Icon name="search" size={24} />{t("findJobs")}</button>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8, flexWrap: "wrap" }}>
        <button className="lk2" onClick={() => a.go(1)}><Icon name="edit" size={20} />{t("editDetails")}</button>
        {a.sampleMode ? (
          // In the sample, "New resume" / "Clear my data" would wipe the person's OWN saved resume while they
          // think they are clearing the sample. Offer the way back to their own details instead.
          <button className="lk2" onClick={a.useMine}><Icon name="user" size={20} />{t("useMine")}</button>
        ) : (
          <>
            <button className="lk2" onClick={() => setDialog("new")}><Icon name="refresh" size={20} />{t("newResume")}</button>
            <button className="lk2 red" onClick={() => setDialog("clear")}><Icon name="trash" size={20} />{t("clearData")}</button>
          </>
        )}
      </div>
      {dialog && (
        <div className="card" style={{ padding: 12, marginTop: 10 }} role="alertdialog">
          <div style={{ fontSize: 16, marginBottom: 10 }}>{dialog === "new" ? t("confirmNew") : t("confirmClear")}</div>
          <div style={{ display: "flex", gap: 8 }}>
            <button className={`bs2 ${dialog === "clear" ? "danger" : "go"}`} onClick={() => { setDialog(null); if (dialog === "new") a.newResume(); else a.clearData(); }}>
              {dialog === "new" ? t("yesNew") : t("yesClear")}
            </button>
            <button className="bs2" onClick={() => setDialog(null)}>{t("cancel")}</button>
          </div>
        </div>
      )}
    </div>
  );
}
