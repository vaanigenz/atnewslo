import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_KEY_COOKIE,
  adminKeyCookieOptions,
  checkRateLimit,
  getClientIp,
  hasValidAdminKeyAccess,
  isValidAdminSecretKey,
  logAuditEvent,
  rateLimitResponse,
  signAdminKeyCookie,
} from "@/lib/security";

export const runtime = "nodejs";

/** GET /api/admin-key — reports whether the current browser holds a valid server-signed Admin key cookie. */
export async function GET(req: NextRequest) {
  const configured = Boolean((process.env.ADMIN_ACCESS_KEY?.trim() || "").length >= 8);
  return NextResponse.json({
    ok: true,
    configured,
    unlocked: hasValidAdminKeyAccess(req),
  });
}

/** POST /api/admin-key — verifies ADMIN_ACCESS_KEY server-side (timing-safe, rate-limited) and sets HttpOnly cookie. */
export async function POST(req: NextRequest) {
  const rl = checkRateLimit(`admin-key:${getClientIp(req)}`, 5, 15 * 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const configured = process.env.ADMIN_ACCESS_KEY?.trim() || "";
  if (configured.length < 8) {
    return NextResponse.json(
      { ok: false, error: "ADMIN_ACCESS_KEY is not configured in server environment variables." },
      { status: 503 },
    );
  }

  let key = "";
  try {
    const body = (await req.json()) as { key?: unknown };
    key = typeof body?.key === "string" ? body.key : "";
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }

  if (!isValidAdminSecretKey(key)) {
    logAuditEvent("admin_key.unlock_failed", { ip: getClientIp(req) });
    return NextResponse.json({ ok: false, error: "Invalid admin secret key." }, { status: 401 });
  }

  const expiresAt = Date.now() + 12 * 60 * 60 * 1000;
  const token = signAdminKeyCookie(expiresAt);
  if (!token) {
    return NextResponse.json({ ok: false, error: "Could not issue admin session." }, { status: 500 });
  }

  logAuditEvent("admin_key.unlocked", { ip: getClientIp(req) });
  const res = NextResponse.json({ ok: true, unlocked: true });
  res.cookies.set(ADMIN_KEY_COOKIE, token, adminKeyCookieOptions(expiresAt));
  return res;
}

/** DELETE /api/admin-key — locks the Admin CMS immediately by clearing the cookie. */
export async function DELETE(req: NextRequest) {
  logAuditEvent("admin_key.locked", { ip: getClientIp(req) });
  const res = NextResponse.json({ ok: true, unlocked: false });
  res.cookies.set(ADMIN_KEY_COOKIE, "", { ...adminKeyCookieOptions(0), maxAge: 0 });
  return res;
}
