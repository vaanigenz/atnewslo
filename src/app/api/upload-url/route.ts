import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createR2PresignedUpload, isR2Configured } from "@/lib/r2";
import {
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
  requireVerifiedUserOrEditor
} from "@/lib/security";

const BodySchema = z.object({
  bytes: z.number().int().positive().max(30 * 1024 * 1024),
  contentType: z.enum(["image/webp", "image/jpeg", "image/png", "video/mp4"])
});

export async function POST(req: NextRequest) {
  const denied = await requireVerifiedUserOrEditor(req);
  if (denied) return denied;

  const rl = checkRateLimit(`upload-url:${getClientIp(req)}`, 20, 10 * 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  try {
    const { bytes, contentType } = BodySchema.parse(await req.json());
    if (!isR2Configured()) {
      return NextResponse.json(
        { error: "Cloudflare R2 env keys not set yet. Add them to .env.local privately." },
        { status: 503 }
      );
    }
    if (contentType !== "video/mp4" && bytes > 8 * 1024 * 1024) return NextResponse.json({error:"Photo exceeds 8 MB"},{status:413});
    const safe = crypto.randomUUID() + "." + contentType.split("/")[1];
    const key = `news/${new Date().toISOString().slice(0, 10)}/${Date.now()}-${safe}`;
    const result = await createR2PresignedUpload(key, contentType, bytes);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Bad request" },
      { status: 400 }
    );
  }
}
