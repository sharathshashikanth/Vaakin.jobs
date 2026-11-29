import type { Metadata, Viewport } from "next";
import "./globals.css";
import languages from "@/config/languages.json";
import theme from "@/config/theme.json";
import { config } from "@/lib/config";

// Fonts come from config: the box font, the text font, and one font per language script.
const families = [theme.boxFont, theme.textFont, ...languages.map((l) => l.font)];
const fontsUrl = theme.fontsUrl.replace(
  "{families}",
  families.map((f) => `family=${f.replace(/ /g, "+")}:wght@400;500;600;700`).join("&"),
);
const stack = (first: string) => [first, ...languages.map((l) => l.font), theme.textFont].map((f) => `"${f}"`).join(", ");

export const metadata: Metadata = {
  title: config.appName,
  description: "Speak your details, get a resume, share it and find matching jobs near you.",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0F6E56",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={languages[0].code}>
      <head>
                {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href={fontsUrl}
        />
      </head>
      <body style={{ ["--font-box" as string]: `${stack(theme.boxFont)}, system-ui, sans-serif`, ["--font-sans" as string]: `${stack(theme.textFont)}, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif` }}>
        {children}
      </body>
    </html>
  );
}
