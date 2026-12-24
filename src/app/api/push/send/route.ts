import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
import { requireEditorOrAdmin } from "@/lib/security";
import { DEFAULT_DISTRICT_ID, isValidMandalId } from "@/lib/editorial-guards";

const PushSchema = z.object({
  title: z.string().min(3).max(90),
  body: z.string().min(5).max(180),
  mandalId: z.string().default("all"),
  districtId: z.string().regex(/^[a-z0-9-]+$/).optional(),
  isBreakingOverride: z.boolean().default(false)
});

function isQuietHoursIST(): boolean {
  const istHour = (new Date().getUTCHours() + 5 + (new Date().getUTCMinutes() + 30 >= 60 ? 1 : 0)) % 24;
  return istHour >= 22 || istHour < 7;
}

/**
 * Zero-cost Breaking Alert Broadcaster via Expo Push API (https://exp.host/--/api/v2/push/send).
 * Enforces max 4 notifications/day, 10 PM-7 AM IST quiet hours, and strict mandalId allowlist validation.
 */
export async function POST(req: NextRequest) {
  const denied = await requireEditorOrAdmin(req);
  if (denied) return denied;
  try {
    const payload = PushSchema.parse(await req.json());
    if (!isValidMandalId(payload.mandalId)) {
      return NextResponse.json(
        { ok: false, error: "Invalid mandalId. Use 'all' or lowercase letters, numbers, and hyphens only." },
        { status: 400 }
      );
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json({ ok: false, error: "Supabase service key not configured." }, { status: 503 });
    }

    // Quiet hours guard (10 PM - 7 AM IST)
    if (isQuietHoursIST() && !payload.isBreakingOverride) {
      return NextResponse.json(
        { ok: false, error: "Quiet hours active (10 PM - 7 AM IST). Check Breaking Override only for emergencies." },
        { status: 429 }
      );
    }

    // 4/day frequency cap guard
    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);
    const { count: sentToday } = await admin
      .from("push_logs")
      .select("id", { count: "exact", head: true })
      .gte("sent_at", startOfDay.toISOString());

    if ((sentToday || 0) >= 4 && !payload.isBreakingOverride) {
      return NextResponse.json(
        { ok: false, error: `Daily cap reached (${sentToday}/4 sent today). Use Breaking Override only for emergencies.` },
        { status: 429 }
      );
    }

    let tokenQuery = admin
      .from("push_tokens")
      .select("expo_push_token")
      .eq("alerts_enabled", true)
      .limit(1000);
    if (payload.mandalId !== "all") {
      tokenQuery = tokenQuery.or(`mandal_id.eq.all,mandal_id.eq.${payload.mandalId}`);
    }

    const { data: tokenRows, error: tokErr } = await tokenQuery;
    if (tokErr) {
      return NextResponse.json({ ok: false, error: tokErr.message }, { status: 500 });
    }

    const tokens = (tokenRows || [])
      .map((t) => t.expo_push_token as string)
      .filter((t) => typeof t === "string" && t.startsWith("ExponentPushToken"));

    let delivered = 0;
    for (let i = 0; i < tokens.length; i += 100) {
      const batch = tokens.slice(i, i + 100).map((to) => ({
        to,
        sound: "default",
        title: payload.title,
        body: payload.body,
        channelId: "breaking",
        data: { mandalId: payload.mandalId }
      }));
      const res = await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(batch)
      });
      if (res.ok) delivered += batch.length;
    }

    await admin.from("push_logs").insert({
      title: payload.title,
      body: payload.body,
      scope: payload.mandalId === "all" ? "district" : "mandal",
      district_id: payload.districtId || DEFAULT_DISTRICT_ID,
      is_breaking_override: payload.isBreakingOverride
    });

    return NextResponse.json({
      ok: true,
      registeredTokens: tokens.length,
      delivered,
      sentToday: (sentToday || 0) + 1
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Invalid push payload" },
      { status: 400 }
    );
  }
}
