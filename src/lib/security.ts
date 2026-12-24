import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "./supabase";
import { isAuthorizedEditorRole } from "./editorial-guards";

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();
let lastPrune = Date.now();

export function getClientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "unknown";
}

/**
 * Lightweight zero-cost in-memory rate limiter (bounded Map, auto-prunes expired entries).
 * For multi-region scale beyond 20k MAU, swap for Upstash Redis.
 */
export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  if (now - lastPrune > 60_000) {
    lastPrune = now;
    for (const [k, v] of buckets.entries()) {
      if (v.resetAt <= now) buckets.delete(k);
    }
  }

  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (existing.count >= maxRequests) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)) };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

export function rateLimitResponse(retryAfterSec: number) {
  return NextResponse.json(
    { ok: false, error: `Too many requests. Try again in ${retryAfterSec}s.` },
    { status: 429, headers: { "Retry-After": String(retryAfterSec) } }
  );
}

export interface AuthContext {
  userId: string;
  email: string | null;
  role: string;
  kycStatus: string;
  fullName: string | null;
}

function getBearerToken(req: NextRequest): string {
  const authHeader = req.headers.get("authorization") || "";
  return authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
}

/**
 * Verifies a Bearer Supabase JWT and returns the user's profile context (or null if invalid/absent).
 * NEVER throws; NEVER trusts unverified client headers.
 */
export async function getAuthenticatedUser(req: NextRequest): Promise<AuthContext | null> {
  const token = getBearerToken(req);
  if (!token) return null;
  const admin = getSupabaseAdmin();
  if (!admin) return null;

  try {
    const { data: userRes, error: userErr } = await admin.auth.getUser(token);
    if (userErr || !userRes?.user?.id) return null;

    const { data: profile } = await admin
      .from("profiles")
      .select("role,kyc_status,full_name")
      .eq("id", userRes.user.id)
      .maybeSingle();

    return {
      userId: userRes.user.id,
      email: userRes.user.email || null,
      role: profile?.role || "reader",
      kycStatus: profile?.kyc_status || "none",
      fullName: profile?.full_name || null
    };
  } catch {
    return null;
  }
}

/**
 * Verifies editor/admin authorization for sensitive write routes.
 * - Accepts Bearer CRON_SECRET for automation.
 * - Accepts Bearer Supabase user JWT whose profiles.role is an editorial/admin role.
 * - Strict enforcement toggled by ENFORCE_ADMIN_AUTH=true (default documented true in .env.example).
 */
export async function requireEditorOrAdmin(req: NextRequest): Promise<NextResponse | null> {
  const token = getBearerToken(req);

  if (token && process.env.CRON_SECRET && token === process.env.CRON_SECRET) {
    return null;
  }

  if (token) {
    const user = await getAuthenticatedUser(req);
    if (user) {
      if (isAuthorizedEditorRole(user.role)) return null;
      return NextResponse.json(
        { ok: false, error: "Forbidden: editor or admin role required." },
        { status: 403 }
      );
    }
  }

  if (process.env.ENFORCE_ADMIN_AUTH === "true") {
    return NextResponse.json(
      { ok: false, error: "Unauthorized: sign in as an editor/admin (or provide Bearer token)." },
      { status: 401 }
    );
  }

  return null;
}

/**
 * Protects cost-bearing or storage-writing routes (`/api/ai/draft`, `/api/upload-url`).
 * Allows Bearer CRON_SECRET OR any verified signed-in reporter/editor/admin JWT.
 */
export async function requireVerifiedUserOrEditor(req: NextRequest): Promise<NextResponse | null> {
  const token = getBearerToken(req);

  if (token && process.env.CRON_SECRET && token === process.env.CRON_SECRET) {
    return null;
  }

  if (token) {
    const user = await getAuthenticatedUser(req);
    if (user) return null;
    return NextResponse.json({ ok: false, error: "Unauthorized: invalid session token." }, { status: 401 });
  }

  if (process.env.ENFORCE_ADMIN_AUTH === "true") {
    return NextResponse.json(
      { ok: false, error: "Unauthorized: please sign in to use this newsroom tool." },
      { status: 401 }
    );
  }

  return null;
}
