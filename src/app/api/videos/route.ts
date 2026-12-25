import { NextRequest, NextResponse } from "next/server";
import {
  parseYouTubeFeedXml,
  YOUTUBE_NEWS_CHANNELS,
  type VideoFeedItem
} from "@/lib/video-feeds";

export const revalidate = 1800; // 30-minute ISR cache across all users

/**
 * Live AP, Telangana & India Telugu News Video Feed (₹0 — official YouTube RSS feeds).
 * Always uses official YouTube embeds + watch links with broadcaster credit.
 */
export async function GET(req: NextRequest) {
  const regionParam = (req.nextUrl.searchParams.get("region") || "all").toLowerCase();
  const limit = Math.min(36, Math.max(4, Number(req.nextUrl.searchParams.get("limit") || 24)));

  const channels =
    regionParam === "ap" || regionParam === "ts" || regionParam === "india"
      ? YOUTUBE_NEWS_CHANNELS.filter((c) => c.region === regionParam)
      : YOUTUBE_NEWS_CHANNELS;

  const results: VideoFeedItem[] = [];
  const errors: string[] = [];

  await Promise.all(
    channels.map(async (channel) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      try {
        const res = await fetch(
          `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channel.channelId)}`,
          {
            next: { revalidate: 1800 },
            headers: {
              "User-Agent": "ATNewsLo-VideoDesk/1.0 (+https://atnewslo.vercel.app)"
            },
            signal: controller.signal
          }
        );
        if (!res.ok) {
          errors.push(`${channel.name}: HTTP ${res.status}`);
          return;
        }
        const xml = await res.text();
        results.push(...parseYouTubeFeedXml(xml, channel, 10));
      } catch {
        errors.push(`${channel.name}: fetch failed`);
      } finally {
        clearTimeout(timer);
      }
    })
  );

  results.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

  return NextResponse.json(
    {
      ok: true,
      region: regionParam,
      count: Math.min(limit, results.length),
      items: results.slice(0, limit),
      errors,
      updatedAt: new Date().toISOString()
    },
    { headers: { "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=600" } }
  );
}
