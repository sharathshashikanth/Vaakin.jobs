import { NextResponse } from "next/server";
import { extractRequestSchema } from "@/lib/schema";
import { extract } from "@/lib/extract";
import { allow, clientIp } from "@/lib/rateLimit";
import type { ExtractResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

/** Save answer -> cleaned resume values. The AI key never leaves the server. */
export async function POST(req: Request) {
  if (!allow(clientIp(req))) {
    return NextResponse.json<ExtractResponse>({ ok: false, code: "RATE_LIMITED" }, { status: 429 });
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json<ExtractResponse>({ ok: false, code: "BAD_REQUEST" }, { status: 400 });
  }
  const parsed = extractRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json<ExtractResponse>({ ok: false, code: "BAD_REQUEST" }, { status: 400 });
  }
  const result = await extract(parsed.data);
  return NextResponse.json(result);
}
