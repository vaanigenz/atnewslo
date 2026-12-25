import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/security";

const request = z
  .object({
    kind: z.enum(["help", "privacy", "correction", "deletion"]),
    email: z.string().trim().max(254).email(),
    message: z.string().trim().max(1500),
  })
  .strict()
  .refine((row) => row.kind === "deletion" || row.message.length >= 3);

export async function POST(req: NextRequest) {
  const fail = (status: number) => NextResponse.json({ ok: false }, { status });
  if (req.headers.get("content-type")?.split(";")[0] !== "application/json") return fail(415);
  if (Number(req.headers.get("content-length")) > 12000) return fail(413);
  const limit = checkRateLimit("support:" + getClientIp(req), 5, 600000);
  if (!limit.allowed) return rateLimitResponse(limit.retryAfterSec);
  const parsed = request.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400);
  const db = getSupabaseAdmin();
  if (!db) return fail(503);
  // A deletion request is a ticket only. Staff must verify ownership independently.
  const { data, error } = await db.from("support_requests").insert(parsed.data).select("id").single();
  if (error || !data) return fail(503);
  return NextResponse.json({ ok: true, id: data.id }, { status: 201 });
}
