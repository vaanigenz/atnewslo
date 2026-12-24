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
  filename: z.string().min(3).max(120),
  contentType: z.enum(["image/webp", "image/jpeg", "image/png", "video/mp4"])
});

export async function POST(req: NextRequest) {
  const denied = await requireVerifiedUserOrEditor(req);
  if (denied) return denied;

  const rl = checkRateLimit(`upload-url:${getClientIp(req)}`, 20, 10 * 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  try {
    const { filename, contentType } = BodySchema.parse(await req.json());
    if (!isR2Configured()) {
      return NextResponse.json(
        { error: "Cloudflare R2 env keys not set yet. Add them to .env.local privately." },
        { status: 503 }
      );
    }
    const safe = filename.replace(/[^a-zA-Z0-9._-]/g, "-");
    const key = `news/${new Date().toISOString().slice(0, 10)}/${Date.now()}-${safe}`;
    const result = await createR2PresignedUpload(key, contentType);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Bad request" },
      { status: 400 }
    );
  }
}
