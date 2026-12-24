import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "./supabase";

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

const ALLOWED_ROLES = new Set(["sub_editor", "senior_editor", "chief_editor", "admin"]);

/**
 * Verifies editor/admin authorization for sensitive write routes.
 * - Accepts Bearer CRON_SECRET for automation.
 * - Accepts Bearer Supabase user JWT whose profiles.role is in ALLOWED_ROLES.
 * - Opt-in strict enforcement via ENFORCE_ADMIN_AUTH=true so local/demo CMS stays usable
 *   until the owner promotes their email in public.profiles.
 */
export async function requireEditorOrAdmin(req: NextRequest): Promise<NextResponse | null> {
  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

  if (token && process.env.CRON_SECRET && token === process.env.CRON_SECRET) {
    return null;
  }

  if (token) {
    const admin = getSupabaseAdmin();
    if (admin) {
      const { data: userRes, error: userErr } = await admin.auth.getUser(token);
      if (!userErr && userRes?.user?.id) {
        const { data: profile } = await admin
          .from("profiles")
          .select("role")
          .eq("id", userRes.user.id)
          .maybeSingle();
        if (profile && ALLOWED_ROLES.has(profile.role)) {
          return null;
        }
        return NextResponse.json({ ok: false, error: "Forbidden: editor or admin role required." }, { status: 403 });
      }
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
