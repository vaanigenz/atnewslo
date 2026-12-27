import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
import { checkRateLimit, getClientIp, isSafeHttpsUrl, logAuditEvent, rateLimitResponse, requireEditorOrAdmin } from "@/lib/security";
import { DEFAULT_DISTRICT_ID, normalizeIndianPhone } from "@/lib/editorial-guards";

const CreateAdSchema = z.object({
  businessName: z.string().trim().min(2).max(120),
  contactName: z.string().trim().min(2).max(80),
  phone: z
    .string()
    .trim()
    .transform((v) => normalizeIndianPhone(v))
    .refine((v): v is string => v !== null, {
      message: "Enter a valid 10-digit Indian mobile number (e.g., 9876543210 or +91 9876543210).",
    }),
  districtId: z.string().regex(/^[a-z0-9-]+$/).optional(),
  mandalId: z.string().regex(/^(all|[a-z0-9-]+)$/).default("all"),
  adFormat: z.enum(["card", "full_image", "video"]).default("card"),
  headline: z.string().trim().min(4).max(140),
  details: z.string().trim().max(400).optional(),
  mediaUrl: z.string().refine(isSafeHttpsUrl, "Use a valid public https:// URL.").optional().or(z.literal("")),
  budgetInr: z.number().int().min(100).max(500000).default(500)
});

const UpdateAdSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["pending", "approved", "paid", "rejected"])
});

export async function POST(req: NextRequest) {
  const rl = checkRateLimit(`ad-req:${getClientIp(req)}`, 6, 15 * 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  try {
    const body = CreateAdSchema.parse(await req.json());
    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json({ ok: false, error: "Supabase service key not configured." }, { status: 503 });
    }

    const { data, error } = await admin
      .from("ad_requests")
      .insert({
        business_name: body.businessName,
        contact_name: body.contactName,
        phone: body.phone,
        district_id: body.districtId || DEFAULT_DISTRICT_ID,
        mandal_id: body.mandalId,
        ad_format: body.adFormat,
        headline: body.headline,
        details: body.details || null,
        media_url: body.mediaUrl || null,
        budget_inr: body.budgetInr,
        status: "pending"
      })
      .select("id,status,created_at")
      .single();

    if (error) {
      logAuditEvent("ads.create_failed", { code: error.code });
      return NextResponse.json({ ok: false, error: "Could not save ad request." }, { status: 400 });
    }
    return NextResponse.json({ ok: true, request: data }, { status: 201 });
  } catch (err) {
    const message = err instanceof z.ZodError ? err.issues[0]?.message || "Invalid ad booking request." : "Invalid ad booking request.";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}

export async function GET(req: NextRequest) {
  const denied = await requireEditorOrAdmin(req);
  if (denied) return denied;

  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ ok: false, error: "Supabase service key not configured." }, { status: 503 });

  const { data, error } = await admin
    .from("ad_requests")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    logAuditEvent("ads.list_failed", { code: error.code });
    return NextResponse.json({ ok: false, error: "Could not load ad requests." }, { status: 500 });
  }
  return NextResponse.json({ ok: true, items: data || [] });
}

export async function PATCH(req: NextRequest) {
  const denied = await requireEditorOrAdmin(req);
  if (denied) return denied;

  try {
    const body = UpdateAdSchema.parse(await req.json());
    const admin = getSupabaseAdmin();
    if (!admin) return NextResponse.json({ ok: false, error: "Supabase service key not configured." }, { status: 503 });

    const { data, error } = await admin
      .from("ad_requests")
      .update({ status: body.status })
      .eq("id", body.id)
      .select("*")
      .single();

    if (error) {
      logAuditEvent("ads.update_failed", { code: error.code });
      return NextResponse.json({ ok: false, error: "Could not update ad request." }, { status: 400 });
    }
    return NextResponse.json({ ok: true, item: data });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid update." }, { status: 400 });
  }
}
