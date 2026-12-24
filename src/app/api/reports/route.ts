import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/security";

const ReportSchema = z.object({
  articleId: z.string().min(1).max(100),
  reason: z.string().min(3).max(200),
  details: z.string().max(1000).optional()
});

export async function POST(req: NextRequest) {
  const rl = checkRateLimit(`reports:${getClientIp(req)}`, 10, 10 * 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  try {
    const body = ReportSchema.parse(await req.json());
    const admin = getSupabaseAdmin();
    if (admin) {
      await admin.from("content_reports").insert({
        article_id: body.articleId.length === 36 ? body.articleId : null,
        reason: body.reason,
        details: body.details || `story:${body.articleId}`
      });
    }
    return NextResponse.json({ ok: true, storedInDb: Boolean(admin) });
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : "Invalid report" }, { status: 400 });
  }
}
