import { MARKAPUR_MANDALS } from "./markapur-data";

export interface FeedDefinition {
  url: string;
  sourceName: string;
  sourceType: "official_govt" | "partner_rss";
  stateId?: "ap" | "ts";
  scope: "local" | "state" | "national" | "international";
  category: "Civic" | "Politics" | "Weather" | "Business" | "Tech" | "Sports" | "Entertainment";
}

export interface ParsedRssItem {
  title: string;
  description: string;
  link: string;
  imageUrl: string | null;
  sourceName: string;
  sourceType: "official_govt" | "partner_rss";
  stateId?: "ap" | "ts";
  scope: "local" | "state" | "national" | "international";
  category: "Civic" | "Politics" | "Weather" | "Business" | "Tech" | "Sports" | "Entertainment";
  mandalId: string | null;
}

/**
 * Public official & photo-rich open RSS feeds covering Andhra Pradesh, Telangana,
 * India, Sports, Business, Tech, and Entertainment.
 * Always preserves publisher `sourceName` and `source_url` link-out.
 */
export const PUBLIC_FEEDS: FeedDefinition[] = [
  // Andhra Pradesh
  {
    url: "https://www.thehindu.com/news/national/andhra-pradesh/feeder/default.rss",
    sourceName: "The Hindu (AP)",
    sourceType: "partner_rss",
    scope: "state", stateId: "ap",
    category: "Civic"
  },
  {
    url: "https://www.thehindu.com/news/cities/Vijayawada/feeder/default.rss",
    sourceName: "The Hindu (Vijayawada)",
    sourceType: "partner_rss",
    scope: "state", stateId: "ap",
    category: "Civic"
  },
  {
    url: "https://www.thehindu.com/news/cities/Visakhapatnam/feeder/default.rss",
    sourceName: "The Hindu (Visakhapatnam)",
    sourceType: "partner_rss",
    scope: "state", stateId: "ap",
    category: "Civic"
  },
  {
    url: "https://telugu.news18.com/commonfeeds/v1/tel/rss/andhra-pradesh.xml",
    sourceName: "News18 Telugu (AP)",
    sourceType: "partner_rss",
    scope: "state", stateId: "ap",
    category: "Civic"
  },
  // Telangana
  {
    url: "https://www.thehindu.com/news/national/telangana/feeder/default.rss",
    sourceName: "The Hindu (Telangana)",
    sourceType: "partner_rss",
    scope: "state", stateId: "ts",
    category: "Civic"
  },
  {
    url: "https://www.thehindu.com/news/cities/Hyderabad/feeder/default.rss",
    sourceName: "The Hindu (Hyderabad)",
    sourceType: "partner_rss",
    scope: "state", stateId: "ts",
    category: "Civic"
  },
  // India & Categories
  {
    url: "https://feeds.feedburner.com/ndtvnews-india-news",
    sourceName: "NDTV India",
    sourceType: "partner_rss",
    scope: "national",
    category: "Civic"
  },
  {
    url: "https://pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3",
    sourceName: "PIB India (Official)",
    sourceType: "official_govt",
    scope: "national",
    category: "Civic"
  },
  {
    url: "https://www.thehindu.com/sport/feeder/default.rss",
    sourceName: "The Hindu (Sports)",
    sourceType: "partner_rss",
    scope: "national",
    category: "Sports"
  },
  {
    url: "https://www.thehindu.com/business/feeder/default.rss",
    sourceName: "The Hindu (Business)",
    sourceType: "partner_rss",
    scope: "national",
    category: "Business"
  },
  {
    url: "https://www.thehindu.com/sci-tech/technology/feeder/default.rss",
    sourceName: "The Hindu (Tech)",
    sourceType: "partner_rss",
    scope: "national",
    category: "Tech"
  },
  {
    url: "https://www.thehindu.com/entertainment/feeder/default.rss",
    sourceName: "The Hindu (Entertainment)",
    sourceType: "partner_rss",
    scope: "national",
    category: "Entertainment"
  }
];

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  rsquo: "'",
  lsquo: "'",
  rdquo: '"',
  ldquo: '"',
  mdash: "-",
  ndash: "-",
  hellip: "..."
};

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    })
    .replace(/&([a-zA-Z]+);/g, (full, name) => NAMED_ENTITIES[name.toLowerCase()] ?? full);
}

export function cleanRssText(raw: string): string {
  const withoutCdata = raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
  const decoded = decodeHtmlEntities(withoutCdata);
  return decoded
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function getRawTag(block: string, tag: string): string {
  const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i"));
  return m ? m[1] : "";
}

/** Upgrades known news CDN thumbnail URLs to higher-resolution variants safely. */
export function upgradeImageResolution(url: string): string {
  const upgraded = url
    // The Hindu: LANDSCAPE_615 / SQUARE_320 -> LANDSCAPE_1200
    .replace(/alternates\/(?:LANDSCAPE|SQUARE)_(?:140|240|320|435|460|500|615|660|730|960)\//i, "alternates/LANDSCAPE_1200/")
    // NDTV: ?downsize=200:* -> 1200
    .replace(/([?&]downsize=)(?:1\d{2}|2\d{2}|3\d{2}|4\d{2}|5\d{2}|6\d{2}):/i, "$11200:")
    .replace(/([?&]w=)(?:1\d{2}|2\d{2}|3\d{2}|4\d{2}|5\d{2})(?=&|$)/i, "$11200");

  // NDTV bare 625x300 / 240x180 URLs (no query string) -> request 1280x720 HD crop
  if (/c\.ndtvimg\.com/i.test(upgraded) && !upgraded.includes("?")) {
    return `${upgraded}?im=FeatureCrop,algorithm=dnn,width=1280,height=720`;
  }
  return upgraded;
}

export function extractImageUrl(block: string): string | null {
  let bestUrl: string | null = null;
  let bestWidth = -1;

  // Inspect ALL <media:content>, <media:thumbnail>, <enclosure> tags and pick the largest image
  const mediaTags = block.match(/<(?:media:content|media:thumbnail|enclosure)[^>]+>/gi) || [];
  for (const tag of mediaTags) {
    const urlMatch = tag.match(/url=["']([^"']+)["']/i);
    if (!urlMatch) continue;
    const candidate = decodeHtmlEntities(urlMatch[1].trim());
    if (!/^https?:\/\//i.test(candidate)) continue;
    const wMatch = tag.match(/width=["'](\d+)["']/i);
    const width = wMatch ? Number.parseInt(wMatch[1], 10) : 0;
    if (width > bestWidth || bestUrl === null) {
      bestWidth = width;
      bestUrl = candidate;
    }
  }
  if (bestUrl) return upgradeImageResolution(bestUrl);

  // Fallback: inspect raw HTML inside <content:encoded> or <description> for <img src="...">
  const contentRaw = getRawTag(block, "content:encoded") || getRawTag(block, "description");
  const decodedHtml = decodeHtmlEntities(contentRaw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1"));
  const imgMatch = decodedHtml.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (imgMatch) {
    const candidate = decodeHtmlEntities(imgMatch[1].trim());
    if (/^https?:\/\//i.test(candidate)) return upgradeImageResolution(candidate);
  }
  return null;
}

export function detectMandalId(text: string): string | null {
  const lower = text.toLowerCase();
  for (const m of MARKAPUR_MANDALS) {
    if (lower.includes(m.nameEn.toLowerCase()) || text.includes(m.nameTe)) {
      return m.id;
    }
  }
  return null;
}

export function normalizeHeadlineKey(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim()
    .slice(0, 90);
}

export function parseRssItems(
  xml: string,
  feed: FeedDefinition,
  maxItems = 8
): ParsedRssItem[] {
  const items: ParsedRssItem[] = [];
  const seenKeys = new Set<string>();
  const matches = xml.match(/<item[\s\S]*?<\/item>/gi) || [];

  for (const block of matches) {
    if (items.length >= maxItems) break;
    const title = cleanRssText(getRawTag(block, "title"));
    if (!title || title.length < 8) continue;

    const key = normalizeHeadlineKey(title);
    if (!key || seenKeys.has(key)) continue;
    seenKeys.add(key);

    const descriptionRaw = getRawTag(block, "description") || getRawTag(block, "content:encoded");
    const description = cleanRssText(descriptionRaw) || title;
    const link = decodeHtmlEntities(getRawTag(block, "link").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")).trim();
    const mandalId = detectMandalId(`${title} ${description}`);

    items.push({
      title: title.slice(0, 180),
      description: description.slice(0, 800),
      link,
      imageUrl: extractImageUrl(block),
      sourceName: feed.sourceName,
      sourceType: feed.sourceType,
      stateId: mandalId ? "ap" : feed.stateId,
      scope: mandalId ? "local" : feed.scope,
      category: feed.category,
      mandalId
    });
  }

  return items;
}
