"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";

/** QR code holding the person's contact details, so an employer can save them by scanning. */
export function Qr({ text, size, label }: { text: string; size: number; label: string }) {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    QRCode.toString(text, { type: "svg", margin: 1, errorCorrectionLevel: "M" }).then(setSvg).catch(() => setSvg(""));
  }, [text]);
  return (
    <div role="img" aria-label={label} style={{ width: size, height: size, background: "#fff", flex: "none", lineHeight: 0, borderRadius: 4 }}
      dangerouslySetInnerHTML={{ __html: svg }} />
  );
}

export function contactCard(name: string, phone: string): string {
  return `MECARD:N:${name.replace(/[;:,]/g, " ")};TEL:${phone.replace(/\s/g, "")};;`;
}
