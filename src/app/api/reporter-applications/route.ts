import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";
import {
  checkRateLimit,
  getAuthenticatedUser,
  getClientIp,
  logAuditEvent,
  rateLimitResponse,
  requireEditorOrAdmin,
} from "@/lib/security";
import {
  isValidReporterIdCode,
  normalizeIndianPhone,
} from "@/lib/editorial-guards";
import { MARKAPUR_MANDALS } from "@/lib/markapur-data";

const ApplySchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name.").max(100),
  reporterIdCode: z
    .string()
    .trim()
    .refine((v) => isValidReporterIdCode(v), {
      message: "Enter a valid Reporter ID / Press Card number (e.g., AP-PRK-2026-104).",
    }),
  organization: z.string().trim().max(120).optional().or(z.literal("")),
  mandalId: z
    .string()
    .trim()
    .refine((v) => MARKAPUR_MANDALS.some((m) => m.id === v) || v === "other", {
      message: "Select your mandal or district.",
    }),
  phone: z
    .string()
    .trim()
    .transform((v) => normalizeIndianPhone(v))
    .refine((v): v is string => v !== null, {
      message: "Enter a valid 10-digit Indian mobile number.",
    }),
  details: z.string().trim().max(500).optional().or(z.literal("")),
});

const ReviewAppSchema = z.object({
  id: z.string().uuid(),
  decision: z.enum(["approved", "rejected"]),
  reviewNote: z.string().trim().max(300).optional().or(z.literal("")),
});

/**
 * GET /api/reporter-applications
 * - `?mine=1`: returns ONLY the authenticated caller's own application status.
 * - otherwise: requires editor/admin role and lists all applications newest-first.
 */
export async function GET(req: NextRequest) {
  const mine = req.nextUrl.searchParams.get("mine") === "1";
  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json({ ok: false, error: "Supabase service key not configured." }, { status: 503 });
  }

  if (mine) {
    const authUser = await getAuthenticatedUser(req);
    if (!authUser) {
      return NextResponse.json({ ok: false, error: "Please sign in." }, { status: 401 });
    }
    const { data, error } = await admin
      .from("reporter_applications")
      .select("id,user_id,full_name,email,reporter_id_code,organization,mandal_id,phone,details,status,review_note,reviewed_at,created_at,updated_at")
      .eq("user_id", authUser.userId)
      .maybeSingle();
    if (error) {
      return NextResponse.json({ ok: false, error: "Could not load application." }, { status: 500 });
    }
    return NextResponse.json({ ok: true, application: data || null });
  }

  const denied = await requireEditorOrAdmin(req);
  if (denied) return denied;

  const { data, error } = await admin
    .from("reporter_applications")
    .select("id,user_id,full_name,email,reporter_id_code,organization,mandal_id,phone,details,status,review_note,reviewed_by,reviewed_at,created_at,updated_at")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    return NextResponse.json({ ok: false, error: "Could not load reporter requests." }, { status: 500 });
  }
  return NextResponse.json({ ok: true, items: data || [] });
}

/**
 * POST /api/reporter-applications
 * Authenticated user submits (or re-submits) their Reporter ID for admin review.
 * Security invariant: ALWAYS stores status='pending' and NEVER elevates profiles.role.
 */
export async function POST(req: NextRequest) {
  const rl = checkRateLimit(`rep-app:${getClientIp(req)}`, 8, 15 * 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const authUser = await getAuthenticatedUser(req);
  if (!authUser) {
    return NextResponse.json({ ok: false, error: "Please sign in first." }, { status: 401 });
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json({ ok: false, error: "Supabase service key not configured." }, { status: 503 });
  }

  try {
    const parsed = ApplySchema.parse(await req.json());
    const now = new Date().toISOString();

    // Prevent an already-approved reporter from accidentally resetting themselves back to pending.
    const { data: existingApp } = await admin
      .from("reporter_applications")
      .select("status")
      .eq("user_id", authUser.userId)
      .maybeSingle();
    if (existingApp?.status === "approved") {
      return NextResponse.json(
        { ok: false, error: "Your reporter account is already verified." },
        { status: 409 },
      );
    }

    const { data, error } = await admin
      .from("reporter_applications")
      .upsert(
        {
          user_id: authUser.userId,
          full_name: parsed.fullName,
          email: authUser.email || "",
          reporter_id_code: parsed.reporterIdCode.toUpperCase(),
          organization: parsed.organization || null,
          mandal_id: parsed.mandalId,
          phone: parsed.phone,
          details: parsed.details || null,
          status: "pending",
          review_note: null,
          reviewed_by: null,
          reviewed_at: null,
          updated_at: now,
        },
        { onConflict: "user_id" },
      )
      .select("id,status,reporter_id_code,mandal_id,created_at,updated_at")
      .single();

    if (error) {
      return NextResponse.json({ ok: false, error: "Could not save reporter application." }, { status: 400 });
    }

    // Update name and KYC state ONLY — NEVER elevate profiles.role on signup/apply!
    await admin
      .from("profiles")
      .update({
        full_name: parsed.fullName,
        kyc_status: "pending",
      })
      .eq("id", authUser.userId);

    return NextResponse.json({ ok: true, application: data }, { status: 201 });
  } catch (err) {
    const message =
      err instanceof z.ZodError
        ? err.issues[0]?.message || "Check your reporter application details."
        : "Invalid reporter application.";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}

/**
 * PATCH /api/reporter-applications
 * Editor/Admin approves or rejects a pending reporter application.
 */
export async function PATCH(req: NextRequest) {
  const denied = await requireEditorOrAdmin(req);
  if (denied) return denied;

  const reviewer = await getAuthenticatedUser(req);

  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json({ ok: false, error: "Supabase service key not configured." }, { status: 503 });
  }

  try {
    const body = ReviewAppSchema.parse(await req.json());
    const now = new Date().toISOString();

    const { data: appRow, error: fetchErr } = await admin
      .from("reporter_applications")
      .select("id,user_id,status")
      .eq("id", body.id)
      .maybeSingle();
    if (fetchErr || !appRow) {
      return NextResponse.json({ ok: false, error: "Application not found." }, { status: 404 });
    }

    const { data: updated, error: updErr } = await admin
      .from("reporter_applications")
      .update({
        status: body.decision,
        review_note: body.reviewNote || null,
        reviewed_by: reviewer?.userId || null,
        reviewed_at: now,
        updated_at: now,
      })
      .eq("id", body.id)
      .select("*")
      .single();

    if (updErr) {
      return NextResponse.json({ ok: false, error: "Could not update application status." }, { status: 400 });
    }

    const profilePatch =
      body.decision === "approved"
        ? { role: "reporter", kyc_status: "verified" }
        : { role: "reader", kyc_status: "rejected" };

    const { error: profErr } = await admin
      .from("profiles")
      .update(profilePatch)
      .eq("id", appRow.user_id);

    if (profErr) {
      logAuditEvent("reporter_app.profile_sync_failed", { appId: body.id, code: profErr.code });
      // Roll back application status so reporter_applications and profiles stay consistent.
      await admin
        .from("reporter_applications")
        .update({ status: appRow.status, updated_at: new Date().toISOString() })
        .eq("id", body.id);
      return NextResponse.json(
        { ok: false, error: "Could not sync user role. Please retry." },
        { status: 500 },
      );
    }

    logAuditEvent("reporter_app.reviewed", {
      appId: body.id,
      decision: body.decision,
      reviewerId: reviewer?.userId || "admin_key",
    });

    return NextResponse.json({ ok: true, item: updated });
  } catch (err) {
    const message =
      err instanceof z.ZodError
        ? err.issues[0]?.message || "Invalid review payload."
        : "Invalid update.";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
