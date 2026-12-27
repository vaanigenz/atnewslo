import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
import { getAuthenticatedUser, logAuditEvent, requireEditorOrAdmin } from "@/lib/security";
import { DEFAULT_DISTRICT_ID, isAuthorizedEditorRole } from "@/lib/editorial-guards";

const ConfigSchema = z.object({
  kind: z.literal("config"),
  liveCricketEn: z.string().max(180).default(""),
  liveCricketTe: z.string().max(220).default(""),
  isStreamLive: z.boolean().default(false),
  liveStreamTitle: z.string().max(120).default("Markapuram Town Live Desk"),
  liveStreamUrl: z.string().max(300).default(""),
});

const JobSchema = z.object({
  kind: z.literal("job"),
  lastDate: z.string().date().or(z.literal("")).optional(),
  districtId: z
    .string()
    .regex(/^[a-z0-9-]+$/)
    .optional(),
  category: z.enum(["Govt", "Sales", "Automobile", "Medical", "Pharmacy"]),
  titleEn: z.string().min(3).max(140),
  titleTe: z.string().min(2).max(180),
  orgName: z.string().min(2).max(120),
  qualification: z.string().max(120).default(""),
  salary: z.string().min(2).max(80),
  location: z.string().min(2).max(100),
  phone: z.string().min(8).max(20),
});

const EventSchema = z.object({
  kind: z.literal("event"),
  districtId: z
    .string()
    .regex(/^[a-z0-9-]+$/)
    .optional(),
  category: z.string().min(2).max(40),
  mandalId: z.string().min(2).max(40),
  titleEn: z.string().min(3).max(140),
  titleTe: z.string().min(2).max(180),
  venue: z.string().min(2).max(140),
  eventDate: z.string().min(4),
});

const BannerSchema = z.object({
  kind: z.literal("banner"),
  until: z.string().date().or(z.literal("")).optional(),
  mandalId: z.string().optional(),
  ctaUrl: z.string().url().startsWith("https://").or(z.literal("")).optional(),
  districtId: z
    .string()
    .regex(/^[a-z0-9-]+$/)
    .optional(),
  bannerKind: z.enum(["ad", "wish", "festival"]),
  sponsorName: z.string().min(2).max(100),
  titleEn: z.string().min(3).max(140),
  titleTe: z.string().min(2).max(180),
  subtitleEn: z.string().max(240).default(""),
  subtitleTe: z.string().max(280).default(""),
  ctaLabel: z.string().max(40).default("Share on WhatsApp"),
});

export async function GET(req: NextRequest) {
  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json({ ok: false, error: "Supabase service key not configured." }, { status: 503 });
  }

  const rawDistrict = (req.nextUrl.searchParams.get("districtId") || DEFAULT_DISTRICT_ID).trim();
  if (!/^[a-z0-9-]{2,48}$/.test(rawDistrict) || rawDistrict === "all") {
    return NextResponse.json({ ok: false, error: "Invalid districtId" }, { status: 400 });
  }
  const districtId = rawDistrict;

  const authUser = await getAuthenticatedUser(req);
  const isPrivileged = Boolean(isAuthorizedEditorRole(authUser?.role));

  const [cfg, jobs, events, banners, polls, mandi] = await Promise.all([
    admin.from("app_config").select("*").eq("id", 1).maybeSingle(),
    admin
      .from("jobs")
      .select("*")
      .eq("is_active", true)
      .not("phone", "in", "(9000000000,9000000001,9000000002,9000000003,9000000004)")
      .eq("district_id", districtId)
      .order("created_at", { ascending: false })
      .limit(20),
    admin
      .from("events")
      .select("*")
      .eq("is_active", true)
      .not(
        "title_en",
        "in",
        '("Sri Lakshmi Chennakesava Swamy Utsavam","Free Eye Screening for Farmers","Inter-College Cricket Cup")',
      )
      .eq("district_id", districtId)
      .gte("event_date", new Date().toISOString())
      .order("event_date", { ascending: true })
      .limit(20),
    admin
      .from("banners")
      .select("*")
      .eq("district_id", districtId)
      .eq("is_active", true)
      .not("sponsor_name", "ilike", "%Demo%")
      .order("created_at", { ascending: false })
      .limit(15),
    admin
      .from("polls")
      .select("*")
      .eq("district_id", districtId)
      .neq("question_en", "Which Markapur issue should AT@NewsLo investigate first?")
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(5),
    admin
      .from("mandi_prices")
      .select("*")
      .eq("district_id", districtId)
      .order("updated_at", { ascending: false })
      .limit(10),
  ]);

  if ([jobs, events, banners, polls, cfg].some((r) => r.error))
    return NextResponse.json({ ok: false, error: "Listings unavailable" }, { status: 503 });
  if (cfg.data?.live_cricket_en?.includes("Live updates in CMS")) {
    cfg.data.live_cricket_en = "";
    cfg.data.live_cricket_te = "";
  }
  let pushTokenCount: number | undefined;
  let pushSentToday: number | undefined;
  if (isPrivileged) {
    const startOfDay = new Date(Date.now() + 19800000);
    startOfDay.setUTCHours(0, 0, 0, 0);
    const [tokenCount, pushToday, webCount] = await Promise.all([
      admin.from("push_tokens").select("id", { count: "exact", head: true }).eq("alerts_enabled", true),
      admin
        .from("push_logs")
        .select("id", { count: "exact", head: true })
        .gte("sent_at", new Date(startOfDay.getTime() - 19800000).toISOString()),
      admin.from("browser_alerts").select("id", { count: "exact", head: true }),
    ]);
    pushTokenCount = (tokenCount.count || 0) + (webCount.count || 0);
    pushSentToday = pushToday.count || 0;
  }

  return NextResponse.json({
    ok: true,
    districtId,
    config: cfg.data,
    jobs: jobs.data || [],
    events: events.data || [],
    banners: (banners.data || []).filter(
      (b) =>
        isPrivileged ||
        ((!b.active_from || Date.parse(b.active_from) <= Date.now()) &&
          (!b.active_until || Date.parse(b.active_until) > Date.now())),
    ),
    polls: polls.data || [],
    mandiPrices: mandi.error ? [] : mandi.data || [],
    ...(isPrivileged ? { pushTokenCount, pushSentToday } : {}),
  });
}

export async function POST(req: NextRequest) {
  const denied = await requireEditorOrAdmin(req);
  if (denied) return denied;
  try {
    const raw = await req.json();
    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json({ ok: false, error: "Supabase service key not configured." }, { status: 503 });
    }

    if (raw?.kind === "config") {
      const p = ConfigSchema.parse(raw);
      const { error } = await admin.from("app_config").upsert({
        id: 1,
        live_cricket_en: p.liveCricketEn,
        live_cricket_te: p.liveCricketTe,
        is_stream_live: p.isStreamLive,
        live_stream_title: p.liveStreamTitle,
        live_stream_url: p.liveStreamUrl,
        updated_at: new Date().toISOString(),
      });
      if (error) {
        logAuditEvent("modules.config_failed", { code: error.code });
        return NextResponse.json({ ok: false, error: "Could not save config." }, { status: 400 });
      }
      return NextResponse.json({ ok: true });
    }

    if (raw?.kind === "job") {
      const p = JobSchema.parse(raw);
      const { error } = await admin.from("jobs").insert({
        category: p.category,
        title_en: p.titleEn,
        title_te: p.titleTe,
        org_name: p.orgName,
        qualification: p.qualification,
        salary: p.salary,
        location: p.location,
        phone: p.phone,
        last_date: p.lastDate || null,
        posted_ago: "Just now",
        district_id: p.districtId || DEFAULT_DISTRICT_ID,
        is_active: true,
      });
      if (error) {
        logAuditEvent("modules.job_failed", { code: error.code });
        return NextResponse.json({ ok: false, error: "Could not save job." }, { status: 400 });
      }
      return NextResponse.json({ ok: true }, { status: 201 });
    }

    if (raw?.kind === "event") {
      const p = EventSchema.parse(raw);
      const { error } = await admin.from("events").insert({
        category: p.category,
        district_id: p.districtId || DEFAULT_DISTRICT_ID,
        mandal_id: p.mandalId,
        title_en: p.titleEn,
        title_te: p.titleTe,
        venue: p.venue,
        event_date: new Date(
          p.eventDate.length === 16 ? p.eventDate + ":00+05:30" : p.eventDate,
        ).toISOString(),
        is_active: true,
      });
      if (error) {
        logAuditEvent("modules.event_failed", { code: error.code });
        return NextResponse.json({ ok: false, error: "Could not save event." }, { status: 400 });
      }
      return NextResponse.json({ ok: true }, { status: 201 });
    }

    if (raw?.kind === "banner") {
      const p = BannerSchema.parse(raw);
      const { error } = await admin.from("banners").insert({
        kind: p.bannerKind,
        mandal_id: p.mandalId && p.mandalId !== "all" ? p.mandalId : null,
        active_until: p.until ? p.until + "T23:59:59+05:30" : null,
        cta_url: p.ctaUrl || null,
        scope: "local",
        district_id: p.districtId || DEFAULT_DISTRICT_ID,
        sponsor_name: p.sponsorName,
        title_en: p.titleEn,
        title_te: p.titleTe,
        subtitle_en: p.subtitleEn,
        subtitle_te: p.subtitleTe,
        cta_label: p.ctaLabel,
        is_active: true,
      });
      if (error) {
        logAuditEvent("modules.banner_failed", { code: error.code });
        return NextResponse.json({ ok: false, error: "Could not save banner." }, { status: 400 });
      }
      return NextResponse.json({ ok: true }, { status: 201 });
    }

    return NextResponse.json({ ok: false, error: "Unknown module kind" }, { status: 400 });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const denied = await requireEditorOrAdmin(req);
  if (denied) return denied;
  const { searchParams } = new URL(req.url);
  const table = searchParams.get("table");
  const id = searchParams.get("id");
  if (!table || !id || !["jobs", "events", "banners"].includes(table)) {
    return NextResponse.json({ ok: false, error: "Invalid table or id" }, { status: 400 });
  }
  const admin = getSupabaseAdmin();
  if (!admin)
    return NextResponse.json({ ok: false, error: "Supabase service key not configured." }, { status: 503 });

  const { data, error } = await admin.from(table).delete().eq("id", id).select("id");
  if (error) {
    logAuditEvent("modules.delete_failed", { table, code: error.code });
    return NextResponse.json({ ok: false, error: "Could not delete item." }, { status: 400 });
  }
  if (!data || data.length === 0) {
    return NextResponse.json({ ok: false, error: "Item not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true, deletedId: data[0].id });
}
