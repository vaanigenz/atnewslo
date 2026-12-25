import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/security";

const VoteSchema = z.object({
  pollId: z.string().min(1),
  optionId: z.string().min(1).max(40)
});

export async function POST(req: NextRequest) {
  const rl = checkRateLimit(`poll-vote:${getClientIp(req)}`, 15, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  try {
    const { pollId, optionId } = VoteSchema.parse(await req.json());
    const admin = getSupabaseAdmin();
    if (!admin || pollId.length !== 36) {
      return NextResponse.json({ok:false,error:"Could not save."},{status:503});
    }

    const { data, error } = await admin.rpc("vote_poll", {
      p_poll_id: pollId,
      p_option_id: optionId
    });
    if (error) {
      return NextResponse.json({ ok: false, error: "Request failed" }, { status: 400 });
    }
    return NextResponse.json({ ok: true, storedInDb: true, options: data || null });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Invalid vote" },
      { status: 400 }
    );
  }
}
