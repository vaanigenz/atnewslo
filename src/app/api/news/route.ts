import { NextRequest, NextResponse } from "next/server";
import { getLiveTeluguNews, type NewsStateFilter } from "@/lib/telugu-news";

const VALID_STATES = new Set<NewsStateFilter>(["telangana", "andhra", "all"]);

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/news?state=telangana|andhra|all&limit=20
 * Real-time Telugu state news from live regional RSS feeds (server-side only, 60-sec cache),
 * with optional World News API fallback when WORLD_NEWS_API_KEY is configured.
 */
export async function GET(req: NextRequest) {
  const rawState = (req.nextUrl.searchParams.get("state") || "all").trim().toLowerCase();
  if (!VALID_STATES.has(rawState as NewsStateFilter)) {
    return NextResponse.json(
      { ok: false, error: "Invalid state parameter. Use telangana, andhra, or all." },
      { status: 400 }
    );
  }

  const rawLimit = Number(req.nextUrl.searchParams.get("limit") || 20);
  const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(50, Math.floor(rawLimit))) : 20;

  const data = await getLiveTeluguNews(rawState as NewsStateFilter, limit);
  return NextResponse.json(data, {
    status: data.ok ? 200 : 503,
    headers: {
      "Cache-Control": data.ok
        ? data.stale
          ? "public, max-age=15, must-revalidate"
          : "public, max-age=30, s-maxage=60, stale-while-revalidate=120"
        : "private, no-store"
    }
  });
}
