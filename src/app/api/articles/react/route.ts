import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/security";

const ReactSchema = z.object({
  articleId: z.string().min(1),
  kind: z.enum(["like", "unlike", "dislike", "undislike", "share", "view"])
});

export async function POST(req: NextRequest) {
  const rl = checkRateLimit(`react:${getClientIp(req)}`, 40, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  try {
    const { articleId, kind } = ReactSchema.parse(await req.json());
    const admin = getSupabaseAdmin();
    if (!admin || articleId.length !== 36) {
      return NextResponse.json({ok:false,error:"Could not save."},{status:503});
    }

    const { data, error } = await admin.rpc("increment_article_reaction", {
      p_article_id: articleId,
      p_kind: kind
    });
    if (error) {
      return NextResponse.json({ ok: false, error: "Request failed" }, { status: 400 });
    }
    const row = Array.isArray(data) ? data[0] : data;
    return NextResponse.json({ ok: true, storedInDb: true, counts: row || null });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Invalid reaction" },
      { status: 400 }
    );
  }
}
