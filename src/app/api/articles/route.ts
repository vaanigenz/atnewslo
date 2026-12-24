import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
import {
  checkRateLimit,
  getAuthenticatedUser,
  getClientIp,
  rateLimitResponse,
  requireEditorOrAdmin
} from "@/lib/security";
import {
  canTransitionStatus,
  DEFAULT_DISTRICT_ID,
  DEFAULT_STATE_ID,
  isAuthorizedEditorRole
} from "@/lib/editorial-guards";
import { mapDbRowToArticle } from "@/lib/articles-repo";
import { SAMPLE_ARTICLES, SAMPLE_PENDING_DRAFTS } from "@/lib/demo-data";

const CreateSchema = z.object({
  titleEn: z.string().min(5).max(200),
  titleTe: z.string().max(240).optional(),
  summaryEn: z.string().min(10).max(900),
  summaryTe: z.string().max(1200).optional(),
  scope: z.enum(["local", "state", "national", "international"]).default("local"),
  districtId: z.string().regex(/^[a-z0-9-]+$/).optional(),
  mandalId: z.string().nullable().optional(),
  category: z.enum([
    "Civic", "Politics", "Crime", "Weather", "Agri", "Jobs",
    "Education", "Health", "Festivals", "Sports", "Business", "Tech", "Entertainment"
  ]).default("Civic"),
  sensitivityFlag: z.enum([
    "normal", "sensitive_blur", "crime_legal", "politics_election",
    "health_medical", "pocso_restricted", "unverified_warning"
  ]).default("normal"),
  imageUrl: z.string().url().optional().or(z.literal("")),
  authorName: z.string().min(2).max(80).default("Citizen Reporter"),
  sourceName: z.string().min(2).max(120).default("Reporter App Submission")
});

const ReviewSchema = z.object({
  id: z.string().min(1),
  toStatus: z.enum(["l1_verified", "l2_verified", "published", "rejected", "taken_down"]),
  note: z.string().max(400).optional(),
  actorName: z.string().max(80).optional()
});

function makeShortCode(): string {
  const chars = "abcdefghijkmnpqrstuvwxyz23456789";
  let out = "";
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status") || "published";
  const shortCode = searchParams.get("shortCode")?.trim().toLowerCase().replace(/^atn\.co\//, "");

  // Protect non-published drafts (including crime_legal / pocso_restricted submissions)
  if (!shortCode && status !== "published") {
    const denied = await requireEditorOrAdmin(req);
    if (denied) return denied;
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    if (shortCode) {
      const hit = SAMPLE_ARTICLES.find((a) => (a.shortCode || "").toLowerCase() === shortCode);
      return NextResponse.json({ ok: true, source: "sample", article: hit || null });
    }
    const items =
      status === "queue"
        ? SAMPLE_PENDING_DRAFTS
        : status === "all"
          ? [...SAMPLE_PENDING_DRAFTS, ...SAMPLE_ARTICLES]
          : SAMPLE_ARTICLES;
    return NextResponse.json({ ok: true, source: "sample", items });
  }

  try {
    if (shortCode) {
      const { data } = await admin
        .from("articles")
        .select("*")
        .ilike("short_code", shortCode)
        .eq("status", "published")
        .maybeSingle();
      if (data) return NextResponse.json({ ok: true, source: "supabase", article: mapDbRowToArticle(data) });
      const fallback = SAMPLE_ARTICLES.find((a) => (a.shortCode || "").toLowerCase() === shortCode) || null;
      return NextResponse.json({ ok: true, source: fallback ? "sample" : "supabase", article: fallback });
    }

    const limit = Math.min(50, Math.max(1, Number(searchParams.get("limit") || 30)));
    const offset = Math.max(0, Number(searchParams.get("offset") || 0));
    let query = admin
      .from("articles")
      .select("*")
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);
    if (status === "published") query = query.eq("status", "published");
    else if (status === "queue") query = query.in("status", ["draft", "submitted", "l1_verified", "l2_verified"]);

    const { data, error } = await query;
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, source: "supabase", items: (data || []).map(mapDbRowToArticle) });
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : "Database error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const rl = checkRateLimit(`articles-post:${getClientIp(req)}`, 10, 10 * 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  try {
    const body = CreateSchema.parse(await req.json());
    const authUser = await getAuthenticatedUser(req);
    const admin = getSupabaseAdmin();
    const shortCode = makeShortCode();
    const slug = `${body.titleEn.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 48)}-${Date.now().toString(36)}`;
    const districtId = body.districtId || DEFAULT_DISTRICT_ID;

    // Derive author verification strictly from server-verified profile/JWT (NEVER trust anonymous submissions)
    const isVerifiedAuthor = Boolean(
      authUser && (authUser.kycStatus === "verified" || isAuthorizedEditorRole(authUser.role))
    );

    if (!admin) {
      return NextResponse.json({
        ok: true,
        storedInDb: false,
        shortCode,
        authorVerified: isVerifiedAuthor,
        message: "Saved locally (Supabase service key not configured)."
      });
    }

    const { data, error } = await admin
      .from("articles")
      .insert({
        slug,
        short_code: shortCode,
        scope: body.scope,
        state_id: body.scope === "local" || body.scope === "state" ? DEFAULT_STATE_ID : null,
        district_id: body.scope === "local" ? districtId : null,
        mandal_id: body.scope === "local" ? body.mandalId || null : null,
        category: body.category,
        title_en: body.titleEn,
        title_te: body.titleTe || body.titleEn,
        summary_en: body.summaryEn,
        summary_te: body.summaryTe || body.summaryEn,
        source_type: "local_reporter",
        source_name: body.sourceName,
        image_url: body.imageUrl || null,
        author_id: authUser?.userId || null,
        author_name: authUser?.fullName || body.authorName,
        author_verified: isVerifiedAuthor,
        sensitivity_flag: body.sensitivityFlag,
        status: "submitted"
      })
      .select("*")
      .single();

    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true, storedInDb: true, article: mapDbRowToArticle(data) }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : "Invalid submission" }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  const denied = await requireEditorOrAdmin(req);
  if (denied) return denied;
  try {
    const body = ReviewSchema.parse(await req.json());
    const authUser = await getAuthenticatedUser(req);
    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json({ ok: true, storedInDb: false, status: body.toStatus });
    }

    // Only UUID rows exist in Supabase; skip gracefully for demo sample IDs
    if (body.id.length !== 36) {
      return NextResponse.json({ ok: true, storedInDb: false, status: body.toStatus });
    }

    const { data: existing, error: fetchErr } = await admin
      .from("articles")
      .select("id,status,sensitivity_flag")
      .eq("id", body.id)
      .single();
    if (fetchErr || !existing) return NextResponse.json({ ok: false, error: "Article not found" }, { status: 404 });

    const guard = canTransitionStatus(existing.status, body.toStatus, existing.sensitivity_flag);
    if (!guard.allowed) {
      return NextResponse.json({ ok: false, error: guard.reason }, { status: 409 });
    }

    const now = new Date().toISOString();
    const patch: Record<string, string | null> = { status: body.toStatus, updated_at: now };
    if (body.toStatus === "l1_verified") {
      patch.l1_verified_at = now;
      if (authUser?.userId) patch.l1_reviewer_id = authUser.userId;
    }
    if (body.toStatus === "l2_verified") {
      patch.l2_verified_at = now;
      if (authUser?.userId) patch.l2_reviewer_id = authUser.userId;
    }
    if (body.toStatus === "published") {
      patch.l3_published_at = now;
      patch.published_at = now;
      if (authUser?.userId) patch.l3_reviewer_id = authUser.userId;
    }

    const { error: updErr } = await admin.from("articles").update(patch).eq("id", body.id);
    if (updErr) return NextResponse.json({ ok: false, error: updErr.message }, { status: 400 });

    const actorLabel = authUser?.fullName || authUser?.email || body.actorName || "Editorial CMS";
    await admin.from("editorial_audit_logs").insert({
      article_id: body.id,
      actor_id: authUser?.userId || null,
      action: body.toStatus,
      from_status: existing.status,
      to_status: body.toStatus,
      note: body.note || `Updated by ${actorLabel}`
    });

    return NextResponse.json({ ok: true, storedInDb: true, status: body.toStatus });
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : "Update failed" }, { status: 400 });
  }
}
