import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
import { requireEditorOrAdmin } from "@/lib/security";

const ConfigSchema = z.object({
  kind: z.literal("config"),
  liveCricketEn: z.string().max(180).default(""),
  liveCricketTe: z.string().max(220).default(""),
  isStreamLive: z.boolean().default(false),
  liveStreamTitle: z.string().max(120).default("Markapuram Town Live Desk"),
  liveStreamUrl: z.string().max(300).default("")
});

const JobSchema = z.object({
  kind: z.literal("job"),
  category: z.enum(["Govt", "Sales", "Automobile", "Medical", "Pharmacy"]),
  titleEn: z.string().min(3).max(140),
  titleTe: z.string().min(2).max(180),
  orgName: z.string().min(2).max(120),
  qualification: z.string().max(120).default(""),
  salary: z.string().min(2).max(80),
  location: z.string().min(2).max(100),
  phone: z.string().min(8).max(20)
});

const EventSchema = z.object({
  kind: z.literal("event"),
  category: z.string().min(2).max(40),
  mandalId: z.string().min(2).max(40),
  titleEn: z.string().min(3).max(140),
  titleTe: z.string().min(2).max(180),
  venue: z.string().min(2).max(140),
  eventDate: z.string().min(4)
});

const BannerSchema = z.object({
  kind: z.literal("banner"),
  bannerKind: z.enum(["ad", "wish", "festival"]),
  sponsorName: z.string().min(2).max(100),
  titleEn: z.string().min(3).max(140),
  titleTe: z.string().min(2).max(180),
  subtitleEn: z.string().max(240).default(""),
  subtitleTe: z.string().max(280).default(""),
  ctaLabel: z.string().max(40).default("Share on WhatsApp")
});

export async function GET() {
  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json({ ok: false, error: "Supabase service key not configured." }, { status: 503 });
  }

  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);

  const [cfg, jobs, events, banners, tokenCount, pushToday] = await Promise.all([
    admin.from("app_config").select("*").eq("id", 1).maybeSingle(),
    admin.from("jobs").select("*").order("created_at", { ascending: false }).limit(20),
    admin.from("events").select("*").order("event_date", { ascending: true }).limit(20),
    admin.from("banners").select("*").order("created_at", { ascending: false }).limit(15),
    admin.from("push_tokens").select("id", { count: "exact", head: true }).eq("alerts_enabled", true),
    admin.from("push_logs").select("id", { count: "exact", head: true }).gte("sent_at", startOfDay.toISOString())
  ]);

  return NextResponse.json({
    ok: true,
    config: cfg.data,
    jobs: jobs.data || [],
    events: events.data || [],
    banners: banners.data || [],
    pushTokenCount: tokenCount.count || 0,
    pushSentToday: pushToday.count || 0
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
        updated_at: new Date().toISOString()
      });
      if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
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
        posted_ago: "Just now",
        district_id: "markapur",
        is_active: true
      });
      if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true }, { status: 201 });
    }

    if (raw?.kind === "event") {
      const p = EventSchema.parse(raw);
      const { error } = await admin.from("events").insert({
        category: p.category,
        district_id: "markapur",
        mandal_id: p.mandalId,
        title_en: p.titleEn,
        title_te: p.titleTe,
        venue: p.venue,
        event_date: new Date(p.eventDate).toISOString(),
        is_active: true
      });
      if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true }, { status: 201 });
    }

    if (raw?.kind === "banner") {
      const p = BannerSchema.parse(raw);
      const { error } = await admin.from("banners").insert({
        kind: p.bannerKind,
        scope: "local",
        district_id: "markapur",
        sponsor_name: p.sponsorName,
        title_en: p.titleEn,
        title_te: p.titleTe,
        subtitle_en: p.subtitleEn,
        subtitle_te: p.subtitleTe,
        cta_label: p.ctaLabel,
        is_active: true
      });
      if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true }, { status: 201 });
    }

    return NextResponse.json({ ok: false, error: "Unknown module kind" }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : "Invalid request" }, { status: 400 });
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
  if (!admin) return NextResponse.json({ ok: false, error: "Supabase service key not configured." }, { status: 503 });

  const { error } = await admin.from(table).delete().eq("id", id);
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
