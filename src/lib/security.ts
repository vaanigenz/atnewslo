import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "./supabase";
import { isAuthorizedEditorRole } from "./editorial-guards";

export const ADMIN_KEY_COOKIE = "at_admin_key";
const ADMIN_KEY_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return crypto.timingSafeEqual(ab, bb);
}

export function isValidAdminSecretKey(candidate?: string | null): boolean {
  const configured = process.env.ADMIN_ACCESS_KEY?.trim();
  if (!configured || configured.length < 8 || !candidate) return false;
  return safeEqual(candidate.trim(), configured);
}

export function signAdminKeyCookie(expiresAt: number): string | null {
  const configured = process.env.ADMIN_ACCESS_KEY?.trim();
  if (!configured || configured.length < 8) return null;
  const payload = String(expiresAt);
  const sig = crypto.createHmac("sha256", configured).update(`atnewslo-admin:${payload}`).digest("base64url");
  return `${payload}.${sig}`;
}

export function hasValidAdminKeyAccess(req: NextRequest): boolean {
  const configured = process.env.ADMIN_ACCESS_KEY?.trim();
  if (!configured || configured.length < 8) return false;
  const headerKey = req.headers.get("x-admin-key");
  if (headerKey && isValidAdminSecretKey(headerKey)) return true;

  const cookieVal = req.cookies.get(ADMIN_KEY_COOKIE)?.value || "";
  const dot = cookieVal.indexOf(".");
  if (dot <= 0) return false;
  const payload = cookieVal.slice(0, dot);
  const sig = cookieVal.slice(dot + 1);
  const exp = Number(payload);
  if (!Number.isFinite(exp) || exp <= Date.now()) return false;
  const expected = crypto.createHmac("sha256", configured).update(`atnewslo-admin:${payload}`).digest("base64url");
  return safeEqual(sig, expected);
}

export function adminKeyCookieOptions(expiresAt = Date.now() + ADMIN_KEY_TTL_MS) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(expiresAt),
  };
}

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
  windowMs: number,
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
    { status: 429, headers: { "Retry-After": String(retryAfterSec) } },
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
      fullName: profile?.full_name || null,
    };
  } catch {
    return null;
  }
}

// Automation credentials are checked only by the two scheduled routes.
async function authorize(req: NextRequest, reporter: boolean) {
  // Server-verified Admin Secret Key (ADMIN_ACCESS_KEY env var, HttpOnly HMAC cookie or header)
  if (hasValidAdminKeyAccess(req)) return null;
  const user = await getAuthenticatedUser(req);
  if (!user) return NextResponse.json({ ok: false, error: "Please sign in." }, { status: 401 });
  if (isAuthorizedEditorRole(user.role) || (reporter && user.role === "reporter")) return null;
  return NextResponse.json({ ok: false, error: "Newsroom access required." }, { status: 403 });
}

export function requireEditorOrAdmin(req: NextRequest) {
  return authorize(req, false);
}
export function requireVerifiedUserOrEditor(req: NextRequest) {
  return authorize(req, true);
}

const PRIVATE_HOST_RE =
  /^(localhost|127\.\d+\.\d+\.\d+|0\.0\.0\.0|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|169\.254\.\d+\.\d+|\[::1\]|::1|\[?f[cd][0-9a-f]{2}:|\[?fe80:)/i;

/** SSRF guard: allows only public http(s) URLs with no embedded credentials or private/metadata hosts. */
export function isSafeExternalUrl(raw: string): boolean {
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    if (u.username || u.password) return false;
    if (!u.hostname || PRIVATE_HOST_RE.test(u.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

/** Verifies browser Origin matches the request host to block cross-origin CSRF mutations. */
export function isAllowedCsrfOrigin(origin: string | null, host: string | null): boolean {
  if (!origin || !host) return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

const SECRET_KEY_RE = /key|token|secret|password|auth|cookie/i;

/** Structured single-line JSON audit logger with automatic secret-field redaction (₹0 Vercel Runtime Logs). */
export function logAuditEvent(event: string, meta: Record<string, string | number | boolean | null | undefined> = {}) {
  const safe: Record<string, unknown> = { ts: new Date().toISOString(), event };
  for (const [k, v] of Object.entries(meta)) {
    safe[k] = SECRET_KEY_RE.test(k) ? "[REDACTED]" : v;
  }
  console.info(JSON.stringify(safe));
}
