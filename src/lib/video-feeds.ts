export type VideoTrustTier = "original" | "official_public" | "partner" | "broadcaster";
export type VideoSourceKind = "own" | "external";
export type VideoPlayType = "direct_mp4" | "youtube";

export interface YouTubeChannelDef {
  channelId: string;
  name: string;
  nameTe: string;
  region: "ap" | "ts" | "india";
  trustTier?: Exclude<VideoTrustTier, "original">;
  isEnabled?: boolean;
  sortOrder?: number;
}

export interface VideoFeedItem {
  id: string;
  youtubeId: string;
  title: string;
  channel: string;
  channelTe: string;
  region: "ap" | "ts" | "india";
  thumbnail: string;
  embedUrl: string;
  watchUrl: string;
  publishedAt: string;
  sourceKind: VideoSourceKind;
  playType: VideoPlayType;
  mediaUrl: string;
  trustTier: VideoTrustTier;
  views?: number;
}

/**
 * Channels known to block third-party iframe embedding on YouTube (verified live against /embed/).
 * Excluded server-side even if still enabled in Supabase `video_channels` so Reels never dead-end.
 */
export const BLOCKED_EMBED_CHANNEL_IDS = new Set<string>([
  "UCJi8M0hRKjz8SLPvJKEVTOg", // ETV Andhra Pradesh
  "UC6ickpgDIsltU_-8CbZaksQ", // ETV Telangana
]);

export function isEmbedBlockedChannel(channelId?: string | null, name?: string | null): boolean {
  if (channelId && BLOCKED_EMBED_CHANNEL_IDS.has(channelId.trim())) return true;
  if (name && /\betv\b/i.test(name)) return true;
  return false;
}

/**
 * Default verified embed-friendly official Telugu news YouTube channels.
 * Every video stays attributed to its original broadcaster via official YouTube embed + watch link.
 * All listed channels verified `blocked=false` on youtube-nocookie.com/embed/ with production Referer.
 */
export const YOUTUBE_NEWS_CHANNELS: YouTubeChannelDef[] = [
  {
    channelId: "UCPXTXMecYqnRKNdqdVOGSFg",
    name: "TV9 Telugu",
    nameTe: "టీవీ9 తెలుగు",
    region: "ap",
    trustTier: "broadcaster",
    isEnabled: true,
    sortOrder: 1
  },
  {
    channelId: "UCumtYpCY26F6Jr3satUgMvA",
    name: "NTV Telugu",
    nameTe: "ఎన్‌టీవీ తెలుగు",
    region: "ap",
    trustTier: "broadcaster",
    isEnabled: true,
    sortOrder: 2
  },
  {
    channelId: "UCDCMjD1XIAsCZsYHNMGVcog",
    name: "V6 News Telugu",
    nameTe: "వీ6 న్యూస్ తెలుగు",
    region: "ts",
    trustTier: "broadcaster",
    isEnabled: true,
    sortOrder: 3
  },
  {
    channelId: "UCfymZbh17_3T_UhgjkQ9fRQ",
    name: "10TV News",
    nameTe: "10టీవీ న్యూస్",
    region: "ts",
    trustTier: "broadcaster",
    isEnabled: true,
    sortOrder: 4
  },
  {
    channelId: "UC_2irx_BQR7RsBKmUV9fePQ",
    name: "ABN Telugu",
    nameTe: "ఏబీఎన్ తెలుగు",
    region: "india",
    trustTier: "broadcaster",
    isEnabled: true,
    sortOrder: 5
  },
  {
    channelId: "UCAR3h_9fLV82N2FH4cE4RKw",
    name: "TV5 News",
    nameTe: "టీవీ5 న్యూస్",
    region: "ap",
    trustTier: "broadcaster",
    isEnabled: true,
    sortOrder: 6
  }
];

export function isValidYouTubeChannelId(id?: string | null): boolean {
  return Boolean(id && /^UC[a-zA-Z0-9_-]{22}$/.test(id.trim()));
}

/** Converts a YouTube channel ID (`UC...`) to its official vertical Shorts playlist ID (`UUSH...`). */
export function toYouTubeShortsPlaylistId(channelId: string): string {
  const id = channelId.trim();
  return /^UC[a-zA-Z0-9_-]{22}$/.test(id) ? `UUSH${id.slice(2)}` : id;
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code <= 0x10ffff ? String.fromCodePoint(code) : "";
    })
    .trim();
}

function getTag(block: string, tag: string): string {
  const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i"));
  return m ? m[1] : "";
}

/** Extracts an 11-character YouTube video ID from standard watch, short, shorts, live, or embed URLs. */
export function extractYouTubeId(input?: string | null): string | null {
  if (!input) return null;
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  const m = trimmed.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i
  );
  return m ? m[1] : null;
}

export function toYouTubeEmbedUrl(input?: string | null, autoplay = false): string | null {
  const id = extractYouTubeId(input);
  if (!id) return null;
  const params = new URLSearchParams({
    rel: "0",
    modestbranding: "1",
    playsinline: "1",
    enablejsapi: "1",
    loop: "1",
    playlist: id,
    ...(autoplay ? { autoplay: "1", mute: "1" } : {})
  });
  return `https://www.youtube-nocookie.com/embed/${id}?${params.toString()}`;
}

/** Parses a YouTube public Atom XML feed into clean playable VideoFeedItem rows. */
export function parseYouTubeFeedXml(
  xml: string,
  channel: YouTubeChannelDef,
  maxItems = 8
): VideoFeedItem[] {
  const entries = xml.match(/<entry[\s\S]*?<\/entry>/gi) || [];
  const items: VideoFeedItem[] = [];
  const seen = new Set<string>();

  for (const entry of entries) {
    if (items.length >= maxItems) break;
    const ytId = getTag(entry, "yt:videoId").trim();
    if (!ytId || !/^[a-zA-Z0-9_-]{11}$/.test(ytId) || seen.has(ytId)) continue;
    seen.add(ytId);

    const rawTitle = getTag(entry, "title").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
    const title = decodeXmlEntities(rawTitle);
    if (!title) continue;

    const published = getTag(entry, "published").trim() || new Date().toISOString();
    const isShort = /<link[^>]+href=["']https?:\/\/(?:www\.)?youtube\.com\/shorts\//i.test(entry);
    const thumbnail = `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`;
    const embedUrl = toYouTubeEmbedUrl(ytId) || `https://www.youtube-nocookie.com/embed/${ytId}`;

    items.push({
      id: `yt-${ytId}`,
      youtubeId: ytId,
      title,
      channel: channel.name,
      channelTe: channel.nameTe,
      region: channel.region,
      thumbnail,
      embedUrl,
      watchUrl: isShort
        ? `https://www.youtube.com/shorts/${ytId}`
        : `https://www.youtube.com/watch?v=${ytId}`,
      publishedAt: published,
      sourceKind: "external",
      playType: "youtube",
      mediaUrl: embedUrl,
      trustTier: channel.trustTier || "broadcaster"
    });
  }

  return items;
}

const TRUST_PRIORITY: Record<VideoTrustTier, number> = {
  original: 0,
  official_public: 1,
  partner: 2,
  broadcaster: 3
};

/**
 * Trending order: AT@NewsLo's own R2 MP4 reels ALWAYS lead (ranked by views + recency),
 * followed by official public/partner/broadcaster embeds sorted by recency.
 */
export function rankTrendingVideos(items: VideoFeedItem[]): VideoFeedItem[] {
  return [...items].sort((a, b) => {
    const ownDiff = Number(a.sourceKind !== "own") - Number(b.sourceKind !== "own");
    if (ownDiff !== 0) return ownDiff;

    if (a.sourceKind === "own" && b.sourceKind === "own") {
      const viewsDiff = (b.views || 0) - (a.views || 0);
      if (viewsDiff !== 0) return viewsDiff;
    }

    const timeDiff = new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
    if (timeDiff !== 0) return timeDiff;

    return TRUST_PRIORITY[a.trustTier] - TRUST_PRIORITY[b.trustTier];
  });
}
