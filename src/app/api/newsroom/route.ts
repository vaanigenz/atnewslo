import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/security";
import { isAuthorizedEditorRole } from "@/lib/editorial-guards";
export async function GET(req: NextRequest) {
  const u = await getAuthenticatedUser(req);
  if (!u || (!isAuthorizedEditorRole(u.role) && u.role !== "reporter"))
    return NextResponse.json({ ok: false }, { status: u ? 403 : 401 });
  return NextResponse.json(
    {
      ok: true,
      name: u.fullName,
      role: u.role,
      ref: u.userId.slice(0, 8).toUpperCase(),
      verified: u.kycStatus === "verified",
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
