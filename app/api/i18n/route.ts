import { NextResponse } from "next/server";
import { loadMessages } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

/** UI text for one language: ready-made file, filled in by the configured AI when needed. */
export async function GET(req: Request) {
  const lang = new URL(req.url).searchParams.get("lang") ?? "";
  const { messages, source } = await loadMessages(lang);
  return NextResponse.json({ lang, messages, source });
}
