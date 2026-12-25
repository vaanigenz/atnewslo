import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/security";

const MetricSchema = z.object({
  bannerId: z.string().min(1),
  kind: z.enum(["impression", "click"])
});

export async function POST(req: NextRequest) {
  const rl = checkRateLimit(`banner-metric:${getClientIp(req)}`, 60, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  try {
    const { bannerId, kind } = MetricSchema.parse(await req.json());
    const admin = getSupabaseAdmin();
    if (!admin || bannerId.length !== 36) {
      return NextResponse.json({ok:false,error:"Could not save."},{status:503});
    }

    const { data, error } = await admin.rpc("increment_banner_metric", {
      p_banner_id: bannerId,
      p_kind: kind
    });
    if (error) {
      return NextResponse.json({ ok: false, error: "Request failed" }, { status: 400 });
    }
    const row = Array.isArray(data) ? data[0] : data;
    return NextResponse.json({ ok: true, storedInDb: true, metrics: row || null });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Invalid metric" },
      { status: 400 }
    );
  }
}
