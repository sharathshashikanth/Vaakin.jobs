"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { config } from "@/lib/config";

// Browser speech-to-text (Web Speech API). Wispr Flow needs nothing here: it types
// straight into the focused text box, and the same Save answer flow runs.

export type SpeechError = "no-speech" | "denied" | "unsupported" | "network" | "other";

interface Rec {
  lang: string; continuous: boolean; interimResults: boolean;
  start(): void; stop(): void; abort(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}

function getCtor(): (new () => Rec) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isInAppBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  return /FBAN|FBAV|Instagram|Line\/|; wv\)|WhatsApp/i.test(navigator.userAgent);
}

export function useSpeech(onText: (text: string) => void, onError: (e: SpeechError) => void) {
  const [recording, setRecording] = useState(false);
  const [supported, setSupported] = useState(true);
  const rec = useRef<Rec | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const heard = useRef("");
  const active = useRef(false); // false once stopped: late results from the browser are ignored

  useEffect(() => setSupported(getCtor() !== null), []);

  const stop = useCallback(() => {
    active.current = false;
    rec.current?.stop();
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const start = useCallback(
    (lang: string) => {
      const Ctor = getCtor();
      if (!Ctor) return onError("unsupported");
      const r = new Ctor();
      r.lang = lang;
      r.continuous = true;
      r.interimResults = true;
      heard.current = "";
      r.onresult = (e) => {
        if (!active.current) return;
        let finalText = "";
        let interim = "";
        for (let i = 0; i < e.results.length; i++) {
          const res = e.results[i];
          if (res.isFinal) finalText += res[0].transcript + " ";
          else interim += res[0].transcript;
        }
        heard.current = (finalText + interim).trim();
        onText(heard.current);
      };
      r.onerror = (e) => {
        const map: Record<string, SpeechError> = {
          "no-speech": "no-speech", "not-allowed": "denied", "service-not-allowed": "denied",
          "audio-capture": "denied", network: "network",
        };
        if (e.error !== "aborted") onError(map[e.error] ?? "other");
      };
      r.onend = () => {
        active.current = false;
        setRecording(false);
        if (timer.current) clearTimeout(timer.current);
      };
      rec.current = r;
      try {
        r.start();
        active.current = true;
        setRecording(true);
        timer.current = setTimeout(() => r.stop(), config.voice.maxListenMs);
      } catch {
        onError("other");
      }
    },
    [onText, onError],
  );

  useEffect(() => () => rec.current?.abort(), []);

  return { recording, supported, start, stop };
}
