import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
import { logAuditEvent, requireEditorOrAdmin } from "@/lib/security";
import { isValidYouTubeChannelId, YOUTUBE_NEWS_CHANNELS } from "@/lib/video-feeds";

const CreateChannelSchema = z.object({
  channelId: z.string().trim().refine(isValidYouTubeChannelId, "Must be a valid YouTube channel ID (UC...)"),
  name: z.string().trim().min(2).max(80),
  nameTe: z.string().trim().min(2).max(100),
  region: z.enum(["ap", "ts", "india"]).default("ap"),
  trustTier: z.enum(["official_public", "partner", "broadcaster"]).default("partner"),
  notes: z.string().trim().max(240).optional()
});

const PatchChannelSchema = z.object({
  id: z.string().uuid(),
  isEnabled: z.boolean().optional(),
  trustTier: z.enum(["official_public", "partner", "broadcaster"]).optional(),
  sortOrder: z.number().int().min(0).max(999).optional()
});

export async function GET(req: NextRequest) {
  const denied = await requireEditorOrAdmin(req);
  if (denied) return denied;

  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json({
      ok: true,
      source: "default",
      items: YOUTUBE_NEWS_CHANNELS.map((c, idx) => ({
        id: c.channelId,
        channel_id: c.channelId,
        name: c.name,
        name_te: c.nameTe,
        region: c.region,
        trust_tier: c.trustTier || "broadcaster",
        is_enabled: true,
        sort_order: idx + 1
      }))
    });
  }

  const { data, error } = await admin
    .from("video_channels")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({
      ok: true,
      source: "default",
      migrationPending: true,
      items: YOUTUBE_NEWS_CHANNELS.map((c, idx) => ({
        id: c.channelId,
        channel_id: c.channelId,
        name: c.name,
        name_te: c.nameTe,
        region: c.region,
        trust_tier: c.trustTier || "broadcaster",
        is_enabled: true,
        sort_order: idx + 1
      }))
    });
  }

  return NextResponse.json({ ok: true, source: "supabase", items: data || [] });
}

export async function POST(req: NextRequest) {
  const denied = await requireEditorOrAdmin(req);
  if (denied) return denied;

  try {
    const body = CreateChannelSchema.parse(await req.json());
    const admin = getSupabaseAdmin();
    if (!admin) return NextResponse.json({ ok: false, error: "Supabase service key not configured." }, { status: 503 });

    const { data, error } = await admin
      .from("video_channels")
      .insert({
        channel_id: body.channelId,
        name: body.name,
        name_te: body.nameTe,
        region: body.region,
        trust_tier: body.trustTier,
        is_enabled: true,
        notes: body.notes || null
      })
      .select("*")
      .single();

    if (error) {
      logAuditEvent("video_channels.create_failed", { code: error.code });
      return NextResponse.json({ ok: false, error: "Could not add channel." }, { status: 400 });
    }
    return NextResponse.json({ ok: true, item: data }, { status: 201 });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid channel payload." }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  const denied = await requireEditorOrAdmin(req);
  if (denied) return denied;

  try {
    const body = PatchChannelSchema.parse(await req.json());
    const admin = getSupabaseAdmin();
    if (!admin) return NextResponse.json({ ok: false, error: "Supabase service key not configured." }, { status: 503 });

    const patch: Record<string, unknown> = {};
    if (typeof body.isEnabled === "boolean") patch.is_enabled = body.isEnabled;
    if (body.trustTier) patch.trust_tier = body.trustTier;
    if (typeof body.sortOrder === "number") patch.sort_order = body.sortOrder;

    const { data, error } = await admin
      .from("video_channels")
      .update(patch)
      .eq("id", body.id)
      .select("*")
      .single();

    if (error) {
      logAuditEvent("video_channels.update_failed", { code: error.code });
      return NextResponse.json({ ok: false, error: "Could not update channel." }, { status: 400 });
    }
    return NextResponse.json({ ok: true, item: data });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid update payload." }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const denied = await requireEditorOrAdmin(req);
  if (denied) return denied;

  const id = req.nextUrl.searchParams.get("id") || "";
  if (!/^[a-f0-9-]{36}$/i.test(id)) {
    return NextResponse.json({ ok: false, error: "Valid channel UUID required" }, { status: 400 });
  }

  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ ok: false, error: "Supabase service key not configured." }, { status: 503 });

  const { error } = await admin.from("video_channels").delete().eq("id", id);
  if (error) {
    logAuditEvent("video_channels.delete_failed", { code: error.code });
    return NextResponse.json({ ok: false, error: "Could not delete channel." }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
