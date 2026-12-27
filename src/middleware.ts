import { NextRequest, NextResponse } from "next/server";

const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname.startsWith("/api/")) {
    // Reject cross-origin browser mutations (CSRF protection) while allowing non-browser/cron Bearer requests with no Origin header.
    if (MUTATING.has(req.method) && !pathname.startsWith("/api/cron/")) {
      const origin = req.headers.get("origin");
      const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
      if (origin && host) {
        let allowed = false;
        try {
          allowed = new URL(origin).host === host;
        } catch {
          allowed = false;
        }
        if (!allowed) {
          return NextResponse.json({ ok: false, error: "Forbidden cross-origin request." }, { status: 403 });
        }
      }
    }

    const res = NextResponse.next();
    res.headers.set("x-request-id", req.headers.get("x-request-id") || crypto.randomUUID());
    return res;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/api/:path*"],
};
