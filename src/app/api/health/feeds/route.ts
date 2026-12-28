import { NextRequest, NextResponse } from "next/server";
import { TELUGU_STATE_FEEDS } from "@/lib/telugu-news";
import { PUBLIC_FEEDS } from "@/lib/rss-parser";
import { YOUTUBE_NEWS_CHANNELS, toYouTubeShortsPlaylistId } from "@/lib/video-feeds";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const HEALTH_CACHE_MS = 60_000;
let cachedHealth: { at: number; body: Record<string, unknown> } | null = null;

type HealthStatus = "ok" | "stale" | "empty" | "error";

interface FeedCheckResult {
  name: string;
  group: "live_te" | "ingest" | "shorts";
  url: string;
  status: HealthStatus;
  httpStatus: number;
  latencyMs: number;
  items: number;
  withImage: number;
  latestAt: string | null;
  note?: string;
  error?: string;
}

const STALE_MS = 12 * 3600_000;

async function probeXmlFeed(
  name: string,
  group: FeedCheckResult["group"],
  url: string,
  isAtom: boolean,
  fallbackUrl?: string,
): Promise<FeedCheckResult> {
  const started = Date.now();
  const c = new AbortController();
  const timer = setTimeout(() => c.abort(), 5000);
  const headers = {
    "User-Agent": isAtom
      ? "ATNewsLo-VideoDesk/1.0 (+https://atnewslo.vercel.app)"
      : "Mozilla/5.0 (compatible; ATNewsLo-Health/1.0)",
    Accept: "application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8",
  };
  try {
    let activeUrl = url;
    let res = await fetch(activeUrl, {
      ...(isAtom ? { next: { revalidate: 300 } } : { cache: "no-store" }),
      headers,
      signal: c.signal,
    });
    if (!res.ok && fallbackUrl) {
      activeUrl = fallbackUrl;
      res = await fetch(activeUrl, {
        ...(isAtom ? { next: { revalidate: 300 } } : { cache: "no-store" }),
        headers,
        signal: c.signal,
      });
    }
    const latencyMs = Date.now() - started;
    if (!res.ok) {
      return { name, group, url: activeUrl, status: "error", httpStatus: res.status, latencyMs, items: 0, withImage: 0, latestAt: null, error: `HTTP ${res.status}` };
    }
    const xml = await res.text();
    const blocks = isAtom
      ? xml.match(/<entry[\s\S]*?<\/entry>/gi) || []
      : xml.match(/<item[\s\S]*?<\/item>/gi) || [];
    const withImage = isAtom
      ? blocks.length
      : blocks.filter((b) =>
          /<(?:media:content|media:thumbnail|enclosure)[^>]+url=|src=["']https?:\/\/[^"']+\.(?:jpg|jpeg|png|webp)/i.test(b),
        ).length;

    const dateTag = isAtom ? "published" : "pubDate";
    const rawDate = (blocks[0]?.match(new RegExp(`<${dateTag}[^>]*>([\\s\\S]*?)</${dateTag}>`, "i"))?.[1] || "")
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
      .trim();
    const parsedTs = Date.parse(rawDate);
    const latestAt = Number.isFinite(parsedTs) ? new Date(parsedTs).toISOString() : null;
    const isStale = Boolean(latestAt && Date.now() - parsedTs > STALE_MS);

    const status: HealthStatus = blocks.length === 0 ? "empty" : isStale ? "stale" : "ok";
    return {
      name,
      group,
      url: activeUrl,
      status,
      httpStatus: res.status,
      latencyMs,
      items: blocks.length,
      withImage,
      latestAt,
      ...(activeUrl !== url ? { note: "channel_feed_fallback" } : {}),
    };
  } catch (err) {
    return {
      name,
      group,
      url,
      status: "error",
      httpStatus: 0,
      latencyMs: Date.now() - started,
      items: 0,
      withImage: 0,
      latestAt: null,
      error: err instanceof Error && err.name === "AbortError" ? "Timeout" : "Fetch failed",
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * GET /api/health/feeds
 * Live diagnostics across all Telugu RSS feeds, ingest feeds, and YouTube Shorts channels.
 * Exposes public feed availability only — zero secrets or private user data.
 */
export async function GET(req: NextRequest) {
  const rl = checkRateLimit(`health-feeds:${getClientIp(req)}`, 10, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  if (cachedHealth && Date.now() - cachedHealth.at < HEALTH_CACHE_MS) {
    return NextResponse.json(
      { ...cachedHealth.body, cached: true },
      { headers: { "Cache-Control": "public, max-age=30, s-maxage=60" } },
    );
  }

  const seenUrls = new Set<string>();
  const rssTargets: Array<{ name: string; group: FeedCheckResult["group"]; url: string }> = [];
  for (const f of TELUGU_STATE_FEEDS) {
    if (!seenUrls.has(f.url)) {
      seenUrls.add(f.url);
      rssTargets.push({ name: f.source, group: "live_te", url: f.url });
    }
  }
  for (const f of PUBLIC_FEEDS) {
    if (!seenUrls.has(f.url)) {
      seenUrls.add(f.url);
      rssTargets.push({ name: f.sourceName, group: "ingest", url: f.url });
    }
  }

  const [rss, videos] = await Promise.all([
    Promise.all(rssTargets.map((t) => probeXmlFeed(t.name, t.group, t.url, false))),
    Promise.all(
      YOUTUBE_NEWS_CHANNELS.map((ch) =>
        probeXmlFeed(
          ch.name,
          "shorts",
          `https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(toYouTubeShortsPlaylistId(ch.channelId))}`,
          true,
          `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(ch.channelId)}`,
        ),
      ),
    ),
  ]);

  const rssOk = rss.filter((r) => r.status === "ok").length;
  const videoOk = videos.filter((v) => v.status === "ok").length;

  const body = {
    ok: rssOk > 0 && videoOk > 0,
    summary: {
      rssTotal: rss.length,
      rssOk,
      rssStale: rss.filter((r) => r.status === "stale").length,
      rssError: rss.filter((r) => r.status === "error" || r.status === "empty").length,
      videoTotal: videos.length,
      videoOk,
    },
    rss,
    videos,
    checkedAt: new Date().toISOString(),
  };
  cachedHealth = { at: Date.now(), body };

  return NextResponse.json(body, {
    headers: { "Cache-Control": "public, max-age=30, s-maxage=60, stale-while-revalidate=60" },
  });
}
