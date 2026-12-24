import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateBilingualNewsDraft } from "@/lib/gemini";
import {
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
  requireVerifiedUserOrEditor
} from "@/lib/security";

const BodySchema = z.object({
  rawText: z.string().min(20).max(8000),
  sourceName: z.string().min(2).max(120).default("Official Press Release")
});

export async function POST(req: NextRequest) {
  const denied = await requireVerifiedUserOrEditor(req);
  if (denied) return denied;

  const rl = checkRateLimit(`ai-draft:${getClientIp(req)}`, 8, 10 * 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  try {
    const body = BodySchema.parse(await req.json());
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        {
          error: "GEMINI_API_KEY is not configured yet.",
          howToFix: "Create a key at aistudio.google.com and paste it into .env.local privately."
        },
        { status: 503 }
      );
    }
    const draft = await generateBilingualNewsDraft(body.rawText, body.sourceName);
    return NextResponse.json({ ok: true, draft });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Invalid request" },
      { status: 400 }
    );
  }
}
