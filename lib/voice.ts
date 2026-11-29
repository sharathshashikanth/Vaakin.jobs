// Read-aloud voices. The voices come from the phone or computer, not from the app, so a language
// may have none installed. Then the caller tells the user instead of staying silent.

const norm = (s: string) => s.replace("_", "-").toLowerCase();

/** The device's voices; some browsers fill the list a moment after the page loads. */
async function voices(waitMs = 1500): Promise<SpeechSynthesisVoice[]> {
  const now = speechSynthesis.getVoices();
  if (now.length) return now;
  return new Promise((resolve) => {
    const done = () => { speechSynthesis.removeEventListener("voiceschanged", done); resolve(speechSynthesis.getVoices()); };
    speechSynthesis.addEventListener("voiceschanged", done);
    setTimeout(done, waitMs);
  });
}

/** A voice for a language code like "kn-IN": the exact one first, then any voice of the same language. */
export async function voiceFor(lang: string): Promise<SpeechSynthesisVoice | null> {
  if (typeof speechSynthesis === "undefined") return null;
  const want = norm(lang);
  const base = want.split("-")[0];
  const list = await voices();
  return list.find((v) => norm(v.lang) === want) ?? list.find((v) => norm(v.lang).split("-")[0] === base) ?? null;
}
