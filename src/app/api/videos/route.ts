import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import {
  extractYouTubeId,
  isEmbedBlockedChannel,
  parseYouTubeFeedXml,
  rankTrendingVideos,
  toYouTubeEmbedUrl,
  toYouTubeShortsPlaylistId,
  YOUTUBE_NEWS_CHANNELS,
  type VideoFeedItem,
  type VideoTrustTier,
  type YouTubeChannelDef
} from "@/lib/video-feeds";

export const revalidate = 300; // 5-minute edge cache matching live reader refresh

interface OwnArticleVideoRow {
  id: string;
  short_code?: string | null;
  title_en: string;
  title_te?: string | null;
  scope?: string | null;
  state_id?: string | null;
  image_url?: string | null;
  video_url: string;
  views_count?: number | null;
  published_at?: string | null;
  author_name?: string | null;
  source_name?: string | null;
}

/**
 * Unified Trending Video Feed:
 *  1. AT@NewsLo's OWN published videos (R2 MP4s / reporter reels) ALWAYS come FIRST (0% copyright risk).
 *  2. Enabled approved YouTube channels follow (managed 1-click from /admin, migration 012).
 */
export async function GET(req: NextRequest) {
  const regionParam = (req.nextUrl.searchParams.get("region") || "all").toLowerCase();
  const limit = Math.min(36, Math.max(4, Number(req.nextUrl.searchParams.get("limit") || 24)));
  const langParam = (req.nextUrl.searchParams.get("lang") || "te").toLowerCase();

  const ownVideos: VideoFeedItem[] = [];
  let activeChannels: YouTubeChannelDef[] = YOUTUBE_NEWS_CHANNELS;
  let channelSource: "supabase" | "default" = "default";

  const admin = getSupabaseAdmin();
  if (admin) {
    const [ownRes, chRes] = await Promise.all([
      admin
        .from("articles")
        .select("id,short_code,title_en,title_te,scope,state_id,image_url,video_url,views_count,published_at,author_name,source_name")
        .eq("status", "published")
        .not("video_url", "is", null)
        .order("views_count", { ascending: false })
        .order("published_at", { ascending: false })
        .limit(12),
      admin
        .from("video_channels")
        .select("channel_id,name,name_te,region,trust_tier,is_enabled,sort_order")
        .eq("is_enabled", true)
        .order("sort_order", { ascending: true })
    ]);

    if (!ownRes.error && Array.isArray(ownRes.data)) {
      for (const row of ownRes.data as OwnArticleVideoRow[]) {
        if (!row.video_url) continue;
        const ytId = extractYouTubeId(row.video_url);
        const ytEmbed = ytId ? toYouTubeEmbedUrl(ytId) : null;
        const region: "ap" | "ts" | "india" =
          row.state_id === "ts" ? "ts" : row.scope === "national" ? "india" : "ap";
        if (regionParam !== "all" && regionParam !== region) continue;

        ownVideos.push({
          id: `own-${row.id}`,
          youtubeId: ytId || "",
          title: (langParam === "te" && row.title_te ? row.title_te : row.title_en) || row.title_en,
          channel: row.author_name || "AT@NewsLo Original",
          channelTe: "AT@NewsLo ఒరిజినల్",
          region,
          thumbnail:
            row.image_url ||
            (ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : ""),
          embedUrl: ytEmbed || row.video_url,
          watchUrl: ytId ? `https://www.youtube.com/watch?v=${ytId}` : row.video_url,
          publishedAt: row.published_at || new Date().toISOString(),
          sourceKind: "own",
          playType: ytEmbed ? "youtube" : "direct_mp4",
          mediaUrl: ytEmbed || row.video_url,
          trustTier: "original",
          views: Number(row.views_count || 0)
        });
      }
    }

    if (!chRes.error && Array.isArray(chRes.data)) {
      const allowedFromDb = chRes.data
        .filter((c) => !isEmbedBlockedChannel(c.channel_id, c.name))
        .map((c) => ({
          channelId: c.channel_id,
          name: c.name,
          nameTe: c.name_te,
          region: (c.region === "ts" || c.region === "india" ? c.region : "ap") as "ap" | "ts" | "india",
          trustTier: (c.trust_tier as Exclude<VideoTrustTier, "original">) || "broadcaster",
          isEnabled: true,
          sortOrder: Number(c.sort_order || 10)
        }));
      if (allowedFromDb.length > 0) {
        channelSource = "supabase";
        activeChannels = allowedFromDb;
      }
      // If DB only had embed-blocked channels (e.g. ETV), keep verified embed-friendly defaults
      const existingIds = new Set(activeChannels.map((c) => c.channelId));
      for (const def of YOUTUBE_NEWS_CHANNELS) {
        if (activeChannels.length >= 6) break;
        if (!existingIds.has(def.channelId)) {
          activeChannels.push(def);
          existingIds.add(def.channelId);
        }
      }
    }
  }

  const filteredChannels = (
    regionParam === "ap" || regionParam === "ts" || regionParam === "india"
      ? activeChannels.filter((c) => c.region === regionParam)
      : activeChannels
  ).filter((c) => !isEmbedBlockedChannel(c.channelId, c.name));

  const embedVideos: VideoFeedItem[] = [];
  const errors: string[] = [];

  await Promise.all(
    filteredChannels.map(async (channel) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);
      try {
        // Pull vertical 30-60s YouTube Shorts playlist (UUSH...) first instead of long horizontal bulletins
        const shortsPl = toYouTubeShortsPlaylistId(channel.channelId);
        let res = await fetch(
          `https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(shortsPl)}`,
          {
            next: { revalidate: 300 },
            headers: {
              "User-Agent": "ATNewsLo-VideoDesk/1.0 (+https://atnewslo.vercel.app)"
            },
            signal: controller.signal
          }
        );
        if (!res.ok) {
          // Fallback to regular channel feed only if Shorts playlist is unavailable
          res = await fetch(
            `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channel.channelId)}`,
            {
              next: { revalidate: 300 },
              headers: {
                "User-Agent": "ATNewsLo-VideoDesk/1.0 (+https://atnewslo.vercel.app)"
              },
              signal: controller.signal
            }
          );
        }
        if (!res.ok) {
          errors.push(`${channel.name}: HTTP ${res.status}`);
          return;
        }
        const xml = await res.text();
        embedVideos.push(...parseYouTubeFeedXml(xml, channel, 6));
      } catch {
        errors.push(`${channel.name}: fetch failed`);
      } finally {
        clearTimeout(timer);
      }
    })
  );

  const ranked = rankTrendingVideos([...ownVideos, ...embedVideos]);
  const sliced = ranked.slice(0, limit);

  return NextResponse.json(
    {
      ok: true,
      region: regionParam,
      source: channelSource,
      ownCount: sliced.filter((v) => v.sourceKind === "own").length,
      embedCount: sliced.filter((v) => v.sourceKind === "external").length,
      count: sliced.length,
      items: sliced,
      errors,
      updatedAt: new Date().toISOString()
    },
    { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=300" } }
  );
}
