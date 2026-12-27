import { notifyWeb } from "@/lib/browser-alerts";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
import { logAuditEvent, requireEditorOrAdmin } from "@/lib/security";
import { isValidMandalId } from "@/lib/markapur-data";
import { DEFAULT_DISTRICT_ID } from "@/lib/editorial-guards";

const PushSchema = z.object({
  storyCode: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]{3,16}$/)
    .optional(),
  title: z.string().min(3).max(90),
  body: z.string().min(5).max(180),
  mandalId: z.string().default("all"),
  districtId: z
    .string()
    .regex(/^[a-z0-9-]+$/)
    .optional(),
  isBreakingOverride: z.boolean().default(false),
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
        { ok: false, error: "Invalid mandalId. Select a district mandal or 'all'." },
        { status: 400 },
      );
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json({ ok: false, error: "Supabase service key not configured." }, { status: 503 });
    }

    // Quiet hours guard (10 PM - 7 AM IST)
    if (isQuietHoursIST() && !payload.isBreakingOverride) {
      return NextResponse.json(
        {
          ok: false,
          error: "Quiet hours active (10 PM - 7 AM IST). Check Breaking Override only for emergencies.",
        },
        { status: 429 },
      );
    }

    // 4/day frequency cap guard
    const startOfDay = new Date(Date.now() + 19800000);
    startOfDay.setUTCHours(0, 0, 0, 0);
    const { count: sentToday, error: capError } = await admin
      .from("push_logs")
      .select("id", { count: "exact", head: true })
      .gte("sent_at", new Date(startOfDay.getTime() - 19800000).toISOString());

    if (capError) return NextResponse.json({ ok: false, error: "Cannot check alert limit" }, { status: 503 });
    if ((sentToday || 0) >= 4 && !payload.isBreakingOverride) {
      return NextResponse.json(
        {
          ok: false,
          error: `Daily cap reached (${sentToday}/4 sent today). Use Breaking Override only for emergencies.`,
        },
        { status: 429 },
      );
    }

    const tokens: string[] = [];
    for (let start = 0; ; start += 500) {
      let tokenQuery = admin
        .from("push_tokens")
        .select("expo_push_token")
        .eq("alerts_enabled", true)
        .order("id")
        .range(start, start + 499);
      if (payload.mandalId !== "all") {
        tokenQuery = tokenQuery.or(`mandal_id.eq.all,mandal_id.eq.${payload.mandalId}`);
      }

      const { data: tokenRows, error: tokErr } = await tokenQuery;
      if (tokErr) {
        logAuditEvent("push.token_query_failed", { code: tokErr.code });
        return NextResponse.json({ ok: false, error: "Could not load subscribers." }, { status: 500 });
      }

      for (const row of tokenRows || [])
        if (/^(Expo|Exponent)PushToken\[/.test(row.expo_push_token)) tokens.push(row.expo_push_token);
      if ((tokenRows || []).length < 500) break;
    }
    let url = "/";
    if (payload.storyCode) {
      const { data } = await admin
        .from("articles")
        .select("slug")
        .eq("status", "published")
        .eq("short_code", payload.storyCode)
        .single();
      if (!data)
        return NextResponse.json(
          { ok: false, error: "Story code must match a published story." },
          { status: 400 },
        );
      url = "/?story=" + encodeURIComponent(data.slug);
    }
    // Reserve the daily-cap slot before sending so two rapid taps cannot both pass the 4/day guard.
    const { data: logRow, error: logError } = await admin
      .from("push_logs")
      .insert({
        title: payload.title,
        body: payload.body,
        scope: payload.mandalId === "all" ? "district" : "mandal",
        district_id: payload.districtId || DEFAULT_DISTRICT_ID,
        is_breaking_override: payload.isBreakingOverride,
      })
      .select("id")
      .single();

    if (logError || !logRow) {
      logAuditEvent("push.log_reserve_failed", { code: logError?.code });
      return NextResponse.json({ ok: false, error: "Cannot record alert limit." }, { status: 503 });
    }

    const web = await notifyWeb(
      admin,
      payload.mandalId,
      JSON.stringify({ title: payload.title, body: payload.body, url }),
    );
    if (!tokens.length && !web.attempted) {
      await admin.from("push_logs").delete().eq("id", logRow.id);
      return NextResponse.json({ ok: false, error: "No subscribed devices in this area." }, { status: 409 });
    }
    let accepted = web.accepted;
    for (let i = 0; i < tokens.length; i += 100) {
      const batch = tokens.slice(i, i + 100).map((to) => ({
        to,
        sound: "default",
        title: payload.title,
        body: payload.body,
        channelId: "breaking",
        data: { mandalId: payload.mandalId, url },
      }));
      try {
        const res = await fetch("https://exp.host/--/api/v2/push/send", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(batch),
          signal: AbortSignal.timeout(10_000),
        });
        if (res.ok) {
          const response = await res.json();
          if (Array.isArray(response.data))
            accepted += response.data.filter((ticket: { status: string }) => ticket.status === "ok").length;
        }
      } catch {
        logAuditEvent("push.expo_batch_failed", { count: batch.length });
      }
    }

    if (!accepted) {
      await admin.from("push_logs").delete().eq("id", logRow.id);
      return NextResponse.json({ ok: false, error: "No notifications accepted." }, { status: 502 });
    }

    return NextResponse.json({
      ok: true,
      registeredTokens: tokens.length + web.attempted,
      accepted,
      logRecorded: true,
      sentToday: (sentToday || 0) + 1,
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid push payload." }, { status: 400 });
  }
}
