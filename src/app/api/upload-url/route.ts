import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createR2PresignedUpload, isR2Configured } from "@/lib/r2";
import {
  checkRateLimit,
  getAuthenticatedUser,
  getClientIp,
  hasValidAdminKeyAccess,
  rateLimitResponse,
} from "@/lib/security";

const BodySchema = z.object({
  bytes: z.number().int().positive().max(30 * 1024 * 1024),
  contentType: z.enum(["image/webp", "image/jpeg", "image/png", "video/mp4", "video/webm", "video/quicktime"])
});

const EXT_MAP: Record<string, string> = {
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/png": "png",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
};

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user && !hasValidAdminKeyAccess(req)) {
    return NextResponse.json({ ok: false, error: "Please sign in to upload media." }, { status: 401 });
  }

  const rl = checkRateLimit(`upload-url:${user?.userId || getClientIp(req)}`, 15, 10 * 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  try {
    const { bytes, contentType } = BodySchema.parse(await req.json());
    if (!isR2Configured()) {
      return NextResponse.json(
        { error: "Cloudflare R2 env keys not set yet. Add them to .env.local privately." },
        { status: 503 }
      );
    }
    if (!contentType.startsWith("video/") && bytes > 8 * 1024 * 1024) return NextResponse.json({error:"Photo exceeds 8 MB"},{status:413});
    const safe = crypto.randomUUID() + "." + (EXT_MAP[contentType] || "bin");
    const key = `news/${new Date().toISOString().slice(0, 10)}/${Date.now()}-${safe}`;
    const result = await createR2PresignedUpload(key, contentType, bytes);
    return NextResponse.json({ ok: true, ...result });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid upload request." }, { status: 400 });
  }
}
