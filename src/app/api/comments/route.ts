import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/security";

const CommentSchema = z.object({
  articleId: z.string().min(1),
  authorName: z.string().min(1).max(60).default("Reader"),
  body: z.string().trim().min(1).max(600)
});

export async function GET(req: NextRequest) {
  const articleId = new URL(req.url).searchParams.get("articleId") || "";
  if (articleId.length !== 36) return NextResponse.json({ ok: true, items: [] });

  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ok:false},{status:503});

  const { data, error } = await admin
    .from("article_comments")
    .select("id,author_name,body,created_at")
    .eq("article_id", articleId)
    .eq("status", "visible")
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) return NextResponse.json({ok:false},{status:503});
  return NextResponse.json({ ok: true, items: data || [] });
}

export async function POST(req: NextRequest) {
  const rl = checkRateLimit(`comments-post:${getClientIp(req)}`, 12, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);
  try {
    const parsed = CommentSchema.parse(await req.json());
    const admin = getSupabaseAdmin();
    if (!admin || parsed.articleId.length !== 36) {
      return NextResponse.json({ok:false,error:"Could not save."},{status:503});
    }
    const { data, error } = await admin
      .from("article_comments")
      .insert({
        article_id: parsed.articleId,
        author_name: "Reader",
        body: parsed.body
      })
      .select("id,author_name,body,created_at")
      .single();
    if (error) return NextResponse.json({ ok: false, error: "Request failed" }, { status: 400 });
    return NextResponse.json({ ok: true, storedInDb: true, item: data }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : "Invalid comment" }, { status: 400 });
  }
}
