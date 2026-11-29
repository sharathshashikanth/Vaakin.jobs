import { NextResponse } from "next/server";
import { aiSettings } from "@/lib/ai/provider";
import { config } from "@/lib/config";
import type { StatusResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

/** Tells the UI whether the AI key is set, so it can show "key not set" instead of failing. */
export async function GET() {
  const s = aiSettings();
  const body: StatusResponse = {
    aiKeySet: s.keySet,
    provider: s.provider,
    dailyLimitEnabled: config.dailyLimit.enabled,
  };
  return NextResponse.json(body);
}
