import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { generateBilingualNewsDraft } from "@/lib/gemini";
import { checkRateLimit, getClientIp, rateLimitResponse, requireEditorOrAdmin } from "@/lib/security";

export const maxDuration = 60;

const TELUGU_CHAR_RE = /[\u0C00-\u0C7F]/;

/**
 * Backfills natural Telugu title_te & summary_te for existing articles that still hold
 * English text in Telugu columns (e.g. stories ingested before GEMINI_API_KEY was set).
 * Call with Bearer CRON_SECRET or an editor/admin session token.
 */
export async function GET(req: NextRequest) {
  const auth = req.headers.get("authorization");
  const secretOk = Boolean(process.env.CRON_SECRET && auth === `Bearer ${process.env.CRON_SECRET}`);
  if (!secretOk) {
    const denied = await requireEditorOrAdmin(req);
    if (denied) return denied;
    const rl = checkRateLimit(`backfill-te:${getClientIp(req)}`, 6, 10 * 60_000);
    if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);
  }

  if (!process.env.GEMINI_API_KEY) {
    return NextResponse.json(
      { ok: false, error: "GEMINI_API_KEY is not configured in Vercel yet." },
      { status: 503 },
    );
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json({ ok: false, error: "Supabase service key not configured." }, { status: 503 });
  }

  const { data: rows, error } = await admin
    .from("articles")
    .select("id,title_en,title_te,summary_en,summary_te,source_name,updated_at")
    .in("status", ["draft", "submitted"])
    .order("created_at", { ascending: false })
    .limit(60);

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  const needsTelugu = (rows || []).filter(
    (r) => !TELUGU_CHAR_RE.test(r.title_te || "") || r.title_te === r.title_en,
  );

  const startedAt = Date.now();
  const MAX_PER_CALL = 10;
  let updated = 0;
  let failed = 0;

  for (const row of needsTelugu.slice(0, MAX_PER_CALL)) {
    if (Date.now() - startedAt > 45_000) break;
    try {
      const draft = await generateBilingualNewsDraft(
        `${row.title_en}\n${row.summary_en}`,
        row.source_name || "AT@NewsLo Wire",
      );
      const { error: updErr } = await admin
        .from("articles")
        .update({
          title_te: draft.title_te,
          summary_te: draft.summary_te,
          updated_at: new Date().toISOString(),
        })
        .eq("id", row.id)
        .eq("updated_at", row.updated_at)
        .in("status", ["draft", "submitted"]);
      if (updErr) failed++;
      else updated++;
    } catch {
      failed++;
    }
  }

  return NextResponse.json({
    ok: true,
    checked: (rows || []).length,
    remainingBeforeRun: needsTelugu.length,
    updated,
    failed,
    remainingEstimate: Math.max(0, needsTelugu.length - updated),
  });
}
