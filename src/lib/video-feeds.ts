export interface YouTubeChannelDef {
  channelId: string;
  name: string;
  nameTe: string;
  region: "ap" | "ts" | "india";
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
}

/**
 * Verified official Telugu news YouTube channels (public Atom RSS feeds — ₹0, no API key needed).
 * Every video stays attributed to its original broadcaster via official YouTube embed + watch link.
 */
export const YOUTUBE_NEWS_CHANNELS: YouTubeChannelDef[] = [
  {
    channelId: "UCJi8M0hRKjz8SLPvJKEVTOg",
    name: "ETV Andhra Pradesh",
    nameTe: "ఈటీవీ ఆంధ్రప్రదేశ్",
    region: "ap"
  },
  {
    channelId: "UC6ickpgDIsltU_-8CbZaksQ",
    name: "ETV Telangana",
    nameTe: "ఈటీవీ తెలంగాణ",
    region: "ts"
  },
  {
    channelId: "UCPXTXMecYqnRKNdqdVOGSFg",
    name: "TV9 Telugu",
    nameTe: "టీవీ9 తెలుగు",
    region: "india"
  }
];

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

/** Extracts a 11-character YouTube video ID from standard watch, short, shorts, or embed URLs. */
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
    ...(autoplay ? { autoplay: "1" } : {})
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
    const thumbnail = `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`;

    items.push({
      id: `yt-${ytId}`,
      youtubeId: ytId,
      title,
      channel: channel.name,
      channelTe: channel.nameTe,
      region: channel.region,
      thumbnail,
      embedUrl: toYouTubeEmbedUrl(ytId) || `https://www.youtube-nocookie.com/embed/${ytId}`,
      watchUrl: `https://www.youtube.com/watch?v=${ytId}`,
      publishedAt: published
    });
  }

  return items;
}
