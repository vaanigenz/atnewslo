import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
import {
  checkRateLimit,
  getAuthenticatedUser,
  getClientIp,
  hasValidAdminKeyAccess,
  isSafeHttpsUrl,
  logAuditEvent,
  rateLimitResponse,
  requireEditorOrAdmin,
} from "@/lib/security";
import {
  canTransitionStatus,
  headlineSimilarity,
  DEFAULT_DISTRICT_ID,
  DEFAULT_STATE_ID,
  isAuthorizedEditorRole,
} from "@/lib/editorial-guards";
import { teluguReady, isTelugu } from "@/lib/telugu";
import { mapDbRowToArticle, makeShortCode } from "@/lib/articles-repo";
import { MARKAPUR_MANDALS, isValidMandalId } from "@/lib/markapur-data";

const CreateSchema = z.object({
  place: z.string().uuid().optional(),
  titleEn: z.string().min(5).max(200),
  titleTe: z.string().max(240).optional(),
  summaryEn: z.string().min(10).max(900),
  summaryTe: z.string().max(1200).optional(),
  scope: z.enum(["local", "state", "national", "international"]).default("local"),
  stateId: z.enum(["ap", "ts"]).optional(),
  videoUrl: z.string().refine(isSafeHttpsUrl, "Use a valid public https:// video URL.").optional(),
  mandalId: z.string().nullable().optional(),
  category: z
    .enum([
      "Civic",
      "Politics",
      "Crime",
      "Weather",
      "Agri",
      "Jobs",
      "Education",
      "Health",
      "Festivals",
      "Sports",
      "Business",
      "Tech",
      "Entertainment",
    ])
    .default("Civic"),
  sensitivityFlag: z
    .enum([
      "normal",
      "sensitive_blur",
      "crime_legal",
      "politics_election",
      "health_medical",
      "pocso_restricted",
      "unverified_warning",
    ])
    .default("normal"),
  imageUrl: z.string().refine(isSafeHttpsUrl, "Use a valid public https:// image URL.").optional().or(z.literal("")),
  authorName: z.string().min(2).max(80).default("Citizen Reporter"),
  sourceName: z.string().min(2).max(120).default("Reporter App Submission"),
});

const ReviewSchema = z.object({
  id: z.string().uuid(),
  revision: z.string().max(50).optional(),
  breaking: z.boolean().optional(),
  toStatus: z.enum(["l1_verified", "l2_verified", "published", "rejected", "taken_down"]),
  note: z.string().max(400).optional(),
});

const filters = z.object({
  lang: z.enum(["te", "en"]).optional(),
  place: z.string().uuid().optional(),
  status: z.enum(["published", "queue", "mine", "all"]).default("published"),
  edition: z.enum(["all", "local", "ap", "ts", "india", "video", "breaking"]).default("all"),
  mandal: z.string().refine(isValidMandalId).default("all"),
  shortCode: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]{3,16}$/)
    .optional(),
  story: z.string().min(1).max(320).optional(),
  ids: z
    .string()
    .transform((v) => v.split(","))
    .pipe(z.array(z.string().uuid()).max(50))
    .optional(),
  q: z.string().trim().min(1).max(80).optional(),
  category: z.string().min(1).max(60).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(30),
  offset: z.coerce.number().int().min(0).max(100000).default(0),
});

const unavailable = () =>
  NextResponse.json({ ok: false, error: "News service unavailable." }, { status: 503 });

export async function GET(req: NextRequest) {
  const result = filters.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!result.success) return NextResponse.json({ ok: false, error: "Invalid filter" }, { status: 400 });
  const f = result.data;
  let author: string | undefined;
  if (f.status === "mine") {
    author = (await getAuthenticatedUser(req))?.userId;
    if (!author)
      return NextResponse.json({ ok: false, error: "Sign in to see submissions." }, { status: 401 });
  } else if (f.status !== "published") {
    const denied = await requireEditorOrAdmin(req);
    if (denied) return denied;
  }
  const db = getSupabaseAdmin();
  if (!db) return unavailable();
  try {
    const published = f.status === "published";
    let query = db
      .from("articles")
      .select("*")
      .not("source_name", "ilike", "%(Sample)%")
      .order(published ? "published_at" : "created_at", { ascending: false })
      .order("id", { ascending: false });
    if (published) query = query.eq("status", "published").lte("published_at", new Date().toISOString());
    // Public story feeds show only full-image cards (keeps lookups, search, saved & video intact).
    if (published && f.edition !== "video" && !f.shortCode && !f.story && !f.ids && !f.q) {
      query = query.not("image_url", "is", null).neq("image_url", "");
    }
    // Always return the exact same published story list for both Telugu and English (language is strictly a translation layer).
    if (author) query = query.eq("author_id", author);
    if (f.status === "queue")
      query = query.in("status", ["submitted", "draft", "l1_verified", "l2_verified"]);
    if (f.edition === "local") {
      query = query.eq("scope", "local").eq("district_id", DEFAULT_DISTRICT_ID);
      if (published && !f.category) {
        const day = 86400000,
          ist = 19800000;
        const start = (Math.floor((Date.now() + ist) / day) - 6) * day - ist;
        query = query.gte("published_at", new Date(start).toISOString());
      }
      if (f.place) query = query.eq("place_id", f.place);
      if (f.mandal !== "all") query = query.eq("mandal_id", f.mandal);
    }
    if (f.edition === "ap" || f.edition === "ts")
      query = query.eq("scope", "state").eq("state_id", f.edition);
    if (f.edition === "india") query = query.eq("scope", "national");
    if (f.edition === "video") query = query.not("video_url", "is", null);
    if (f.edition === "breaking")
      query = query
        .eq("is_breaking", true)
        .gte("published_at", new Date(Date.now() - 86400000).toISOString());
    if (f.shortCode) query = query.ilike("short_code", f.shortCode);
    if (f.story) query = query.eq("slug", f.story);
    if (f.ids) query = query.in("id", f.ids);
    if (f.category) query = query.eq("category", f.category);
    if (f.q) {
      const term = f.q.replace(/[^\p{L}\p{M}\p{N} ]/gu, " ").trim();
      if (!term) return NextResponse.json({ ok: true, items: [] });
      const fields = ["title_en", "title_te", "category", "short_code", "summary_en", "summary_te"];
      const clauses = fields.map((field) => field + ".ilike.*" + term + "*");
      for (const m of MARKAPUR_MANDALS)
        if (m.nameEn.toLowerCase().includes(term.toLowerCase()) || m.nameTe.includes(term))
          clauses.push("mandal_id.eq." + m.id);
      query = query.or(clauses.join(","));
    }
    const { data, error } = await query.range(f.offset, f.offset + f.limit - 1);
    if (error) return unavailable();
    const items = (data || [])
      .filter((row) => !published || f.lang !== "te" || teluguReady(row.title_te, row.summary_te))
      .map((row) => ({
        ...mapDbRowToArticle(row),
        ...(published && row.sensitivity_flag === "pocso_restricted"
          ? { imageUrl: "", videoUrl: undefined }
          : {}),
        ...(!published ? { revision: row.updated_at, reviewNote: row.rejection_reason } : {}),
      }));
    // Only shared public editions may use the CDN. Lookups and account data bypass it.
    const shared =
      published &&
      !f.q &&
      !f.ids &&
      !f.story &&
      !f.shortCode &&
      !f.place &&
      !req.headers.has("authorization") &&
      !req.headers.has("cookie") &&
      [...req.nextUrl.searchParams.keys()].every((k) =>
        ["edition", "lang", "mandal", "limit", "offset", "category"].includes(k),
      );
    return NextResponse.json(
      { ok: true, source: "supabase", items, article: f.shortCode ? items[0] || null : undefined },
      {
        headers: shared
          ? {
              "Cache-Control": "public, max-age=0, must-revalidate",
              "Vercel-CDN-Cache-Control": "public, s-maxage=30",
            }
          : { "Cache-Control": "private, no-store" },
      },
    );
  } catch {
    return unavailable();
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
    const slug = `${body.titleEn
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .slice(0, 48)}-${Date.now().toString(36)}`;
    const districtId = DEFAULT_DISTRICT_ID;
    if (!authUser)
      return NextResponse.json({ ok: false, error: "Sign in as a citizen or reporter before submitting." }, { status: 401 });
    // Any registered citizen ("reader"), reporter, or editor may submit — EVERY submission stays
    // in `status: "submitted"` with server-derived `author_verified` until L1/L2/L3 review!
    if (
      (body.scope === "state" && !body.stateId) ||
      (body.scope === "local" && !MARKAPUR_MANDALS.some((m) => m.id === body.mandalId))
    )
      return NextResponse.json({ ok: false, error: "Select a valid location." }, { status: 400 });
    for (const media of [body.imageUrl, body.videoUrl]) {
      if (!media) continue;
      const base = process.env.NEXT_PUBLIC_R2_PUBLIC_URL?.replace(/\/$/, "");
      const url = new URL(media);
      if (
        !base ||
        url.protocol !== "https:" ||
        !url.href.startsWith(base + "/news/") ||
        url.search ||
        url.hash
      )
        return NextResponse.json({ ok: false, error: "Use the newsroom upload." }, { status: 400 });
    }

    // Derive author verification strictly from server-verified profile/JWT (NEVER trust anonymous submissions)
    const isVerifiedAuthor = Boolean(
      authUser && (authUser.kycStatus === "verified" || isAuthorizedEditorRole(authUser.role)),
    );

    if (!admin) return unavailable();
    if (body.place) {
      const { data: place } = await admin
        .from("reader_places")
        .select("id")
        .eq("id", body.place)
        .eq("mandal_id", body.mandalId)
        .maybeSingle();
      if (!place || body.scope !== "local")
        return NextResponse.json({ ok: false, error: "Check village and mandal." }, { status: 400 });
    }
    const recent = await admin
      .from("articles")
      .select("title_en,title_te")
      .eq("scope", body.scope)
      .in("status", ["published", "submitted", "l1_verified", "l2_verified"])
      .order("created_at", { ascending: false })
      .limit(100);
    const similar = recent.data?.some(
      (a) =>
        a.title_en === body.titleEn ||
        headlineSimilarity(a.title_en, body.titleEn) >= 0.65 ||
        (body.titleTe && a.title_te && headlineSimilarity(a.title_te, body.titleTe) >= 0.65),
    );

    const { data, error } = await admin
      .from("articles")
      .insert({
        ...(body.place ? { place_id: body.place } : {}),
        slug,
        short_code: shortCode,
        scope: body.scope,
        state_id: body.scope === "local" ? DEFAULT_STATE_ID : body.scope === "state" ? body.stateId : null,
        district_id: body.scope === "local" ? districtId : null,
        mandal_id: body.scope === "local" ? body.mandalId || null : null,
        category: body.category,
        title_en: body.titleEn,
        title_te: body.titleTe || (isTelugu(body.titleEn) ? body.titleEn : ""),
        summary_en: body.summaryEn,
        summary_te: body.summaryTe || (isTelugu(body.summaryEn) ? body.summaryEn : ""),
        source_type: "local_reporter",
        source_name: body.sourceName,
        video_url: body.videoUrl || null,
        image_url: body.imageUrl || null,
        author_id: authUser?.userId || null,
        author_name: authUser.fullName || "Reporter",
        author_verified: isVerifiedAuthor,
        sensitivity_flag: body.sensitivityFlag,
        status: "submitted",
      })
      .select("*")
      .single();

    if (error) return NextResponse.json({ ok: false, error: "Unable to store article." }, { status: 400 });
    return NextResponse.json(
      { ok: true, storedInDb: true, similar, article: mapDbRowToArticle(data) },
      { status: 201 },
    );
  } catch (err) {
    logAuditEvent("articles.create_invalid", { kind: err instanceof z.ZodError ? "zod" : "unknown" });
    return NextResponse.json({ ok: false, error: "Invalid submission." }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  const adminKeyOk = hasValidAdminKeyAccess(req);
  const authUser = await getAuthenticatedUser(req);
  if (!adminKeyOk && !authUser) return NextResponse.json({ ok: false }, { status: 401 });
  if (!adminKeyOk && !isAuthorizedEditorRole(authUser?.role)) return NextResponse.json({ ok: false }, { status: 403 });
  try {
    const body = ReviewSchema.parse(await req.json());
    const admin = getSupabaseAdmin();
    if (!admin) return unavailable();
    const { data: existing, error: fetchErr } = await admin
      .from("articles")
      .select("id,status,updated_at")
      .eq("id", body.id)
      .single();
    if (fetchErr || !existing)
      return NextResponse.json({ ok: false, error: "Article not found" }, { status: 404 });

    if (body.revision && Date.parse(body.revision) !== Date.parse(existing.updated_at))
      return NextResponse.json(
        { ok: false, error: "This story changed. Refresh and review it again." },
        { status: 409 },
      );
    if (!canTransitionStatus(existing.status, body.toStatus))
      return NextResponse.json(
        { ok: false, error: "Invalid review step. Refresh the queue." },
        { status: 409 },
      );

    const now = new Date().toISOString();
    const patch: Record<string, string | null> = { status: body.toStatus, updated_at: now };
    if (body.toStatus === "rejected")
      patch.rejection_reason = body.note?.trim() || "Contact the editor for details.";
    if (body.toStatus === "l1_verified") {
      patch.l1_verified_at = now;
      patch.l1_reviewer_id = authUser?.userId || null;
    }
    if (body.toStatus === "l2_verified") {
      patch.l2_verified_at = now;
      patch.l2_reviewer_id = authUser?.userId || null;
    }
    if (body.toStatus === "published") {
      patch.l3_published_at = now;
      patch.published_at = now;
      patch.l3_reviewer_id = authUser?.userId || null;
    }

    const { error: updErr } = await admin
      .from("articles")
      .update({
        ...patch,
        ...(body.toStatus === "published" && body.breaking !== undefined
          ? { is_breaking: body.breaking }
          : {}),
      })
      .eq("id", body.id)
      .eq("status", existing.status)
      .eq("updated_at", existing.updated_at)
      .select("id")
      .single();
    if (updErr) return NextResponse.json({ ok: false, error: "Refresh and retry." }, { status: 400 });

    const actorLabel = authUser?.fullName || authUser?.email || (adminKeyOk ? "Admin Secret Key" : "Editorial CMS");
    await admin.from("editorial_audit_logs").insert({
      article_id: body.id,
      actor_id: authUser?.userId || null,
      action: body.toStatus,
      from_status: existing.status,
      to_status: body.toStatus,
      note: body.note || `Updated by ${actorLabel}`,
    });
    logAuditEvent("articles.review", {
      articleId: body.id,
      toStatus: body.toStatus,
      actor: authUser?.userId || "admin_key",
    });

    return NextResponse.json({ ok: true, storedInDb: true, revision: now, status: body.toStatus });
  } catch (err) {
    logAuditEvent("articles.review_invalid", { kind: err instanceof z.ZodError ? "zod" : "unknown" });
    return NextResponse.json({ ok: false, error: "Update failed." }, { status: 400 });
  }
}

// Content changes invalidate previous review decisions. Reporters can only
// revise their own returned work. Published articles require withdrawal.
export async function PUT(req: NextRequest) {
  const adminKeyOk = hasValidAdminKeyAccess(req);
  const user = await getAuthenticatedUser(req);
  if (!adminKeyOk && !user) return NextResponse.json({ ok: false }, { status: 401 });
  const editor = adminKeyOk || isAuthorizedEditorRole(user?.role);
  if (!editor && user?.role !== "reporter") return NextResponse.json({ ok: false }, { status: 403 });
  const db = getSupabaseAdmin();
  if (!db) return unavailable();
  const parsed = z
    .object({
      id: z.string().uuid(),
      titleEn: z.string().trim().min(5).max(200),
      titleTe: z.string().trim().min(5).max(240),
      summaryEn: z.string().trim().min(10).max(900),
      summaryTe: z.string().trim().min(10).max(1200),
    })
    .safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 });
  const p = parsed.data;
  const { data: old } = await db
    .from("articles")
    .select("id,status,author_id,updated_at")
    .eq("id", p.id)
    .maybeSingle();
  const editable =
    old &&
    ((editor && ["draft", "submitted", "l1_verified", "l2_verified"].includes(old.status)) ||
      (old.author_id === user?.userId && old.status === "rejected"));
  if (!editable) return NextResponse.json({ ok: false }, { status: 409 });
  const { error } = await db
    .from("articles")
    .update({
      title_en: p.titleEn,
      title_te: p.titleTe,
      summary_en: p.summaryEn,
      summary_te: p.summaryTe,
      updated_at: new Date().toISOString(),
      status: "submitted",
      rejection_reason: null,
      l1_reviewer_id: null,
      l1_verified_at: null,
      l2_reviewer_id: null,
      l2_verified_at: null,
    })
    .eq("id", p.id)
    .eq("status", old.status)
    .eq("updated_at", old.updated_at)
    .select("id")
    .single();
  if (error) return NextResponse.json({ ok: false }, { status: 409 });
  await db.from("editorial_audit_logs").insert({
    article_id: p.id,
    actor_id: user?.userId || null,
    action: "revised",
    from_status: old.status,
    to_status: "submitted",
  });
  return NextResponse.json({ ok: true });
}
