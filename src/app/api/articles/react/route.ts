import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/security";

const schema = z.object({
  articleId: z.string().uuid(),
  kind: z.enum(["like", "unlike", "dislike", "undislike", "share", "view"]),
});

export async function POST(req: NextRequest) {
  const rl = checkRateLimit(`react:${getClientIp(req)}`, 40, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 });
  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ ok: false }, { status: 503 });

  const { articleId, kind } = parsed.data;
  const { data, error } = await admin.rpc("increment_article_reaction", {
    p_article_id: articleId,
    p_kind: kind,
  });
  if (error) return NextResponse.json({ ok: false }, { status: 503 });
  const counts = data?.[0];
  if (!counts) return NextResponse.json({ ok: false }, { status: 404 });
  return NextResponse.json({ ok: true, storedInDb: true, counts });
}
