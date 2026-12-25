import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { translateNews } from "@/lib/translate-news";
import { isTelugu, missingTelugu } from "@/lib/telugu";
import { checkRateLimit, getClientIp, rateLimitResponse, requireEditorOrAdmin } from "@/lib/security";

export const maxDuration = 60;

// Retry missing translations on every import. Only untouched automated wire
// stories may be repaired after publication. Reviewed local text stays locked.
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

  const query = () =>
    admin
      .from("articles")
      .select("id,title_en,title_te,summary_en,summary_te,status,updated_at")
      .or(missingTelugu)
      .order("created_at", { ascending: false });
  const [wire, queue] = await Promise.all([
    query()
      .eq("status", "published")
      .in("source_type", ["official_govt", "partner_rss"])
      .eq("author_name", "AT@NewsLo Wire")
      .neq("scope", "local")
      .eq("sensitivity_flag", "normal")
      .is("l1_reviewer_id", null)
      .is("l2_reviewer_id", null)
      .limit(60),
    query().in("status", ["draft", "submitted"]).limit(10),
  ]);
  if (wire.error || queue.error)
    return NextResponse.json({ ok: false, error: "Cannot load translations." }, { status: 503 });
  const rows = [...wire.data, ...queue.data];
  const deadline = Date.now() + 38000;
  let updated = 0,
    failed = 0,
    attempted = 0;
  for (let start = 0; start < rows.length && Date.now() + 4500 < deadline; start += 10) {
    const batch = rows.slice(start, start + 10);
    attempted += batch.length;
    try {
      const results = await translateNews(
        batch.map((r) => ({ title: r.title_en, summary: r.summary_en })),
        Math.min(22000, deadline - Date.now()),
      );
      await Promise.all(
        batch.map(async (row, i) => {
          const value = results[i];
          if (!value) {
            failed++;
            return;
          }
          const { data, error } = await admin
            .from("articles")
            .update({
              title_te: isTelugu(row.title_te) ? row.title_te : value.title,
              summary_te: isTelugu(row.summary_te) ? row.summary_te : value.summary,
              updated_at: new Date().toISOString(),
            })
            .eq("id", row.id)
            .eq("status", row.status)
            .eq("updated_at", row.updated_at)
            .select("id")
            .maybeSingle();
          if (error) failed++;
          else if (data) updated++;
        }),
      );
    } catch {
      failed += batch.length;
      break;
    }
  }
  const hardFail = updated === 0 && failed > 0 && rows.length > 0;
  return NextResponse.json(
    {
      ok: failed === 0,
      partial: updated > 0 && failed > 0,
      checked: rows.length,
      attempted,
      updated,
      failed,
      remainingEstimate: rows.length - updated,
    },
    { status: hardFail ? 503 : 200, headers: { "Cache-Control": "no-store" } },
  );
}
