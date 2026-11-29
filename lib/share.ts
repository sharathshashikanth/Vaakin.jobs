// Turns the on-screen resume into a PDF or PNG and shares or downloads it.
import { toJpeg, toPng } from "html-to-image";
import languages from "@/config/languages.json";
import theme from "@/config/theme.json";

// The picture needs its fonts built in. Left alone, the picture tool builds in EVERY font file the page
// knows (8 families x 4 weights x all character sets: 116 files, about 5.5 MB to download and copy into each
// picture — slow and heavy on cheap phones). Instead we build in only the page's OWN font files that this
// resume needs: for each letter on it, the first font in the app's font list that has that letter
// (e.g. Baloo 2 for English letters, Noto Sans Kannada for Kannada). Same files as the page (already in the
// browser cache), so the picture looks exactly like the screen. (Google's "text=" trimmed fonts were tried:
// they render a little wider inside the picture and broke the layout.)
const STACKS = [
  [theme.boxFont, ...languages.map((l) => l.font), theme.textFont], // --font-box (the resume)
  [theme.textFont, ...languages.map((l) => l.font)],                // --font-sans
];
const fontCssCache = new Map<string, Promise<string | undefined>>();
let pageFontCss: Promise<string> | null = null;

async function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

interface Face { family: string; ranges: [number, number][]; css: string }
function parseFaces(css: string): Face[] {
  return css.split("@font-face").slice(1).map((b) => {
    const block = "@font-face" + b.slice(0, b.indexOf("}") + 1);
    const family = (block.match(/font-family:\s*'([^']+)'/) ?? [])[1] ?? "";
    const ur = (block.match(/unicode-range:\s*([^;]+);/) ?? [])[1] ?? "U+0-10FFFF";
    const ranges = ur.split(",").map((r) => {
      const [a, b2] = r.trim().replace(/^U\+/i, "").split("-");
      const lo = parseInt(a.replace(/\?/g, "0"), 16);
      const hi = b2 ? parseInt(b2, 16) : parseInt(a.replace(/\?/g, "F"), 16);
      return [lo, hi] as [number, number];
    });
    return { family, ranges, css: block };
  });
}

/** Font rules for just the letters on this resume, with the page's own font files built in (cached).
 * Undefined when it can't be worked out: then the picture tool uses its own (heavier) way. */
function fontCssFor(node: HTMLElement): Promise<string | undefined> {
  const codes = [...new Set([...(node.textContent ?? "")].map((c) => c.codePointAt(0)!))].filter((c) => c > 32).sort((a, b) => a - b);
  const key = codes.join(",");
  if (!fontCssCache.has(key)) {
    const job = (async () => {
      const href = document.querySelector<HTMLLinkElement>('link[rel="stylesheet"][href*="fonts.googleapis"]')?.href;
      if (!href) return undefined;
      pageFontCss ??= fetch(href).then((r) => r.text());
      const faces = parseFaces(await pageFontCss);
      const covers = (f: Face, c: number) => f.ranges.some(([lo, hi]) => c >= lo && c <= hi);
      // For each letter and each font list, the first family that has it; keep that family's faces for it
      const keep = new Set<Face>();
      for (const stack of STACKS) {
        for (const c of codes) {
          const family = stack.find((fam) => faces.some((f) => f.family === fam && covers(f, c)));
          if (family) faces.filter((f) => f.family === family && covers(f, c)).forEach((f) => keep.add(f));
        }
      }
      let css = [...keep].map((f) => f.css).join("\n");
      for (const u of new Set([...css.matchAll(/url\((https:[^)]+)\)/g)].map((m) => m[1]))) {
        css = css.split(u).join(await toDataUrl(await (await fetch(u)).blob()));
      }
      return css.includes("@font-face") ? css : undefined;
    })().catch(() => undefined);
    fontCssCache.set(key, job);
    job.then((v) => { if (!v) fontCssCache.delete(key); }); // try again next time if it failed
  }
  return fontCssCache.get(key)!;
}

export async function nodeToPng(node: HTMLElement, pixelRatio = 3): Promise<string> {
  // Wait for web fonts so Indian scripts render correctly in the picture
  if (document.fonts?.ready) await document.fonts.ready;
  const fontEmbedCSS = await fontCssFor(node);
  return toPng(node, { pixelRatio, backgroundColor: "#ffffff", ...(fontEmbedCSS ? { fontEmbedCSS } : {}) });
}

/** Compressed picture for the PDF, so the file stays small enough for WhatsApp. */
export async function nodeToJpeg(node: HTMLElement): Promise<string> {
  if (document.fonts?.ready) await document.fonts.ready;
  const fontEmbedCSS = await fontCssFor(node);
  return toJpeg(node, { pixelRatio: 2, quality: 0.9, backgroundColor: "#ffffff", ...(fontEmbedCSS ? { fontEmbedCSS } : {}) });
}

export async function pngToPdfBlob(dataUrl: string, widthPx: number, heightPx: number): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "mm", format: "a4", compress: true });
  const pageW = 210;
  const margin = 12;
  const w = pageW - margin * 2;
  const h = Math.min((heightPx / widthPx) * w, 297 - margin * 2);
  pdf.addImage(dataUrl, dataUrl.startsWith("data:image/jpeg") ? "JPEG" : "PNG", margin, margin, w, h);
  return pdf.output("blob");
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  return (await fetch(dataUrl)).blob();
}

export function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Share a file through the phone's share sheet. Returns false when not possible. */
export async function shareFile(blob: Blob, filename: string, text: string): Promise<boolean> {
  const file = new File([blob], filename, { type: blob.type });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], text });
      return true;
    } catch (e) {
      if ((e as Error).name === "AbortError") return true; // user closed the sheet
    }
  }
  return false;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function safeName(s: string): string {
  return (s || "resume").replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 40) || "resume";
}
