import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
import { checkRateLimit, getClientIp, rateLimitResponse, requireEditorOrAdmin } from "@/lib/security";
const invalid = () => NextResponse.json({ ok: false, error: "Invalid report" }, { status: 400 });
const unavailable = () => NextResponse.json({ ok: false, error: "Reports unavailable" }, { status: 503 });
export async function POST(req: NextRequest) {
  const rate = checkRateLimit("report:" + getClientIp(req), 10, 600000);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSec);
  const body = z
    .object({
      articleId: z.string().uuid(),
      reason: z.string().trim().min(3).max(200),
      details: z.string().max(1000).optional(),
    })
    .safeParse(await req.json().catch(() => null));
  if (!body.success) return invalid();
  const db = getSupabaseAdmin();
  if (!db) return unavailable();
  const { articleId, reason, details } = body.data;
  const story = await db
    .from("articles")
    .select("id")
    .eq("status", "published")
    .eq("id", articleId)
    .maybeSingle();
  if (story.error) return unavailable();
  if (!story.data) return invalid();
  const { data, error } = await db
    .from("content_reports")
    .insert({ article_id: articleId, reason, details })
    .select("id")
    .single();
  if (error || !data) return unavailable();
  return NextResponse.json({ ok: true, storedInDb: true, id: data.id }, { status: 201 });
}
export async function GET(req: NextRequest) {
  const denied = await requireEditorOrAdmin(req);
  if (denied) return denied;
  const db = getSupabaseAdmin();
  if (!db) return unavailable();
  const { data, error } = await db
    .from("content_reports")
    .select("id,reason,status,article_id,details,articles(title_en,slug)")
    .neq("status", "resolved")
    .order("created_at", { ascending: true })
    .limit(60);
  if (error) return unavailable();
  return NextResponse.json({ ok: true, items: data }, { headers: { "Cache-Control": "private, no-store" } });
}
export async function PATCH(req: NextRequest) {
  const denied = await requireEditorOrAdmin(req);
  if (denied) return denied;
  const db = getSupabaseAdmin();
  if (!db) return unavailable();
  const body = z
    .object({ id: z.string().uuid(), status: z.enum(["reviewed", "resolved"]) })
    .safeParse(await req.json().catch(() => null));
  if (!body.success) return invalid();
  const { error } = await db
    .from("content_reports")
    .update({ status: body.data.status })
    .eq("id", body.data.id)
    .select("id")
    .single();
  return error ? unavailable() : NextResponse.json({ ok: true });
}
