import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
import { checkRateLimit, getClientIp, rateLimitResponse, requireEditorOrAdmin } from "@/lib/security";

const UpdateGrievanceSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["open", "in_progress", "resolved"]),
  resolutionNote: z.string().max(1000).optional()
});

export async function GET(req: NextRequest) {
  const denied = await requireEditorOrAdmin(req);
  if (denied) return denied;

  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json({ok:false,error:"Unavailable"},{status:503});
  }

  const { data, error } = await admin
    .from("grievances")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) return NextResponse.json({ ok: false, error: "Request failed" }, { status: 500 });
  return NextResponse.json({ ok: true, source: "supabase", items: data || [] });
}

export async function PATCH(req: NextRequest) {
  const rl = checkRateLimit(`grievances-patch:${getClientIp(req)}`, 30, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const denied = await requireEditorOrAdmin(req);
  if (denied) return denied;

  try {
    const body = UpdateGrievanceSchema.parse(await req.json());
    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json({ ok: false, error: "Supabase service key not configured." }, { status: 503 });
    }

    const { data, error } = await admin
      .from("grievances")
      .update({
        status: body.status,
        resolution_note: body.resolutionNote ?? null
      })
      .eq("id", body.id)
      .select("*")
      .single();

    if (error) return NextResponse.json({ ok: false, error: "Request failed" }, { status: 400 });
    return NextResponse.json({ ok: true, item: data });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Invalid grievance update" },
      { status: 400 }
    );
  }
}
