import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { vapid, subscription } from "@/lib/browser-alerts";
import { MARKAPUR_MANDALS } from "@/lib/markapur-data";
import { getSupabaseAdmin } from "@/lib/supabase";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/security";

export async function POST(req: NextRequest) {
  const rl = checkRateLimit("subscribe:" + getClientIp(req), 15, 60000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);
  const db = getSupabaseAdmin();
  if (!db || !vapid()) return NextResponse.json({ ok: false }, { status: 503 });
  const parsed = z
    .object({
      subscription,
      mandal: z.string().refine((v) => v === "all" || MARKAPUR_MANDALS.some((m) => m.id === v)),
      enabled: z.boolean(),
    })
    .safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 });
  const { subscription: sub, mandal, enabled } = parsed.data;
  const rows = db.from("browser_alerts");
  const result = enabled
    ? await rows.upsert({ ...sub, mandal_id: mandal }, { onConflict: "endpoint" })
    : await rows.delete().eq("endpoint", sub.endpoint).eq("keys->>auth", sub.keys.auth);
  return NextResponse.json({ ok: !result.error }, { status: result.error ? 503 : 200 });
}
