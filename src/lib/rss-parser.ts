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
  publishedAt?: string;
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
  {
    url: "https://tv9telugu.com/andhra-pradesh/feed",
    sourceName: "TV9 Telugu (AP)",
    sourceType: "partner_rss",
    scope: "state",
    stateId: "ap",
    category: "Civic",
  },
  {
    url: "https://tv9telugu.com/telangana/feed",
    sourceName: "TV9 Telugu (Telangana)",
    sourceType: "partner_rss",
    scope: "state",
    stateId: "ts",
    category: "Civic",
  },
  {
    url: "https://tv9telugu.com/national/feed",
    sourceName: "TV9 Telugu (India)",
    sourceType: "partner_rss",
    scope: "national",
    category: "Civic",
  },
  // Andhra Pradesh
  {
    url: "https://www.thehindu.com/news/national/andhra-pradesh/feeder/default.rss",
    sourceName: "The Hindu (AP)",
    sourceType: "partner_rss",
    scope: "state",
    stateId: "ap",
    category: "Civic",
  },
  {
    url: "https://www.thehindu.com/news/cities/Vijayawada/feeder/default.rss",
    sourceName: "The Hindu (Vijayawada)",
    sourceType: "partner_rss",
    scope: "state",
    stateId: "ap",
    category: "Civic",
  },
  {
    url: "https://www.thehindu.com/news/cities/Visakhapatnam/feeder/default.rss",
    sourceName: "The Hindu (Visakhapatnam)",
    sourceType: "partner_rss",
    scope: "state",
    stateId: "ap",
    category: "Civic",
  },
  // Telangana
  {
    url: "https://www.thehindu.com/news/national/telangana/feeder/default.rss",
    sourceName: "The Hindu (Telangana)",
    sourceType: "partner_rss",
    scope: "state",
    stateId: "ts",
    category: "Civic",
  },
  {
    url: "https://www.thehindu.com/news/cities/Hyderabad/feeder/default.rss",
    sourceName: "The Hindu (Hyderabad)",
    sourceType: "partner_rss",
    scope: "state",
    stateId: "ts",
    category: "Civic",
  },
  // India & Categories
  {
    url: "https://feeds.feedburner.com/ndtvnews-india-news",
    sourceName: "NDTV India",
    sourceType: "partner_rss",
    scope: "national",
    category: "Civic",
  },
  {
    url: "https://www.thehindu.com/sport/feeder/default.rss",
    sourceName: "The Hindu (Sports)",
    sourceType: "partner_rss",
    scope: "national",
    category: "Sports",
  },
  {
    url: "https://www.thehindu.com/business/feeder/default.rss",
    sourceName: "The Hindu (Business)",
    sourceType: "partner_rss",
    scope: "national",
    category: "Business",
  },
  {
    url: "https://www.thehindu.com/sci-tech/technology/feeder/default.rss",
    sourceName: "The Hindu (Tech)",
    sourceType: "partner_rss",
    scope: "national",
    category: "Tech",
  },
  {
    url: "https://www.thehindu.com/entertainment/feeder/default.rss",
    sourceName: "The Hindu (Entertainment)",
    sourceType: "partner_rss",
    scope: "national",
    category: "Entertainment",
  },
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
  hellip: "...",
};

const HEX_ENTITY_RE = /&#x([0-9a-fA-F]+);/g;
const DEC_ENTITY_RE = /&#(\d+);/g;
const NAMED_ENTITY_RE = /&([a-zA-Z]+);/g;
const RAW_TAG_REGEX_CACHE = new Map<string, RegExp>();
const MEDIA_TAG_RE = /<(?:media:content|media:thumbnail|enclosure)[^>]+>/gi;
const TYPE_ATTR_RE = /type=["']([^"']+)["']/i;
const URL_ATTR_RE = /url=["']([^"']+)["']/i;
const WIDTH_ATTR_RE = /width=["'](\d+)["']/i;
const IMAGE_TYPE_RE = /^image\//i;
const MEDIA_PREFIX_RE = /media:/i;
const IMG_SRC_RE = /<img[^>]+(?:src|data-src)=["']([^"']+)["']/i;
const CDATA_RE = /<!\[CDATA\[([\s\S]*?)\]\]>/g;
const MARKAPUR_MANDALS_LOWER = MARKAPUR_MANDALS.map((m) => ({
  id: m.id,
  nameEnLower: m.nameEn.toLowerCase(),
  nameTe: m.nameTe,
}));

export function decodeHtmlEntities(input: string): string {
  if (!input.includes("&")) return input;
  return input
    .replace(HEX_ENTITY_RE, (_, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code <= 0x10ffff ? String.fromCodePoint(code) : "";
    })
    .replace(DEC_ENTITY_RE, (_, dec) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code <= 0x10ffff ? String.fromCodePoint(code) : "";
    })
    .replace(NAMED_ENTITY_RE, (full, name) => NAMED_ENTITIES[name.toLowerCase()] ?? full);
}

export function cleanRssText(raw: string): string {
  const withoutCdata = raw.replace(CDATA_RE, "$1");
  const decoded = decodeHtmlEntities(withoutCdata);
  return decoded
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function getRawTag(block: string, tag: string): string {
  let re = RAW_TAG_REGEX_CACHE.get(tag);
  if (!re) {
    re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i");
    RAW_TAG_REGEX_CACHE.set(tag, re);
  }
  const m = block.match(re);
  return m ? m[1] : "";
}

/** Upgrades known news CDN thumbnail URLs to higher-resolution variants safely. */
export function upgradeImageResolution(url: string): string {
  const upgraded = url
    // The Hindu: LANDSCAPE_615 / SQUARE_320 -> LANDSCAPE_1200
    .replace(
      /alternates\/(?:LANDSCAPE|SQUARE)_(?:140|240|320|435|460|500|615|660|730|960)\//i,
      "alternates/LANDSCAPE_1200/",
    )
    // NDTV: ?downsize=200:* -> 1200
    .replace(/([?&]downsize=)(?:1\d{2}|2\d{2}|3\d{2}|4\d{2}|5\d{2}|6\d{2}):/i, "$11200:")
    .replace(/([?&]w=)(?:1\d{2}|2\d{2}|3\d{2}|4\d{2}|5\d{2})(?=&|$)/i, "$11200");

  // NDTV bare 625x300 / 240x180 URLs (no query string) -> request 1280x720 HD crop
  if (/c\.ndtvimg\.com/i.test(upgraded) && !upgraded.includes("?")) {
    return `${upgraded}?im=FeatureCrop,algorithm=dnn,width=1280,height=720`;
  }
  return upgraded;
}

export function sanitizeImageCandidate(raw: string, httpsOnly = false): string | null {
  let candidate = decodeHtmlEntities(raw.trim());
  if (httpsOnly) candidate = candidate.replace(/^http:\/\//i, "https://");
  if (!(httpsOnly ? /^https:\/\//i : /^https?:\/\//i).test(candidate)) return null;
  if (/1x1|pixel|gravatar|favicon/i.test(candidate)) return null;
  return upgradeImageResolution(candidate);
}

export function extractImageUrl(block: string, httpsOnly = false): string | null {
  let bestUrl: string | null = null;
  let bestWidth = -1;

  // Inspect ALL <media:content>, <media:thumbnail>, <enclosure> tags and pick the largest image
  const mediaTags = block.match(MEDIA_TAG_RE) || [];
  for (const tag of mediaTags) {
    const typeMatch = tag.match(TYPE_ATTR_RE);
    if (typeMatch && !IMAGE_TYPE_RE.test(typeMatch[1]) && !MEDIA_PREFIX_RE.test(tag)) continue;
    const urlMatch = tag.match(URL_ATTR_RE);
    if (!urlMatch) continue;
    const candidate = sanitizeImageCandidate(urlMatch[1], httpsOnly);
    if (!candidate) continue;
    const wMatch = tag.match(WIDTH_ATTR_RE);
    const width = wMatch ? Number.parseInt(wMatch[1], 10) : 0;
    if (width > bestWidth || bestUrl === null) {
      bestWidth = width;
      bestUrl = candidate;
    }
  }
  if (bestUrl) return bestUrl;

  // Fallback: inspect raw HTML inside <content:encoded> or <description> for <img src|data-src="...">
  const htmlCandidates = [getRawTag(block, "content:encoded"), getRawTag(block, "description")];
  for (const raw of htmlCandidates) {
    if (!raw) continue;
    const decodedHtml = decodeHtmlEntities(raw.replace(CDATA_RE, "$1"));
    const imgMatch = decodedHtml.match(IMG_SRC_RE);
    if (imgMatch) {
      const candidate = sanitizeImageCandidate(imgMatch[1], httpsOnly);
      if (candidate) return candidate;
    }
  }
  return null;
}

export function detectMandalId(text: string): string | null {
  const lower = text.toLowerCase();
  if (/\bmarkapur\b|మార్కాపురం|మార్కాపురంలో/i.test(text)) return "markapuram";
  if (/గిద్దలూర/.test(text)) return "giddalur";
  for (const m of MARKAPUR_MANDALS_LOWER) {
    if (lower.includes(m.nameEnLower) || text.includes(m.nameTe)) {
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

export function parseRssItems(xml: string, feed: FeedDefinition, maxItems = 8): ParsedRssItem[] {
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
    const link = decodeHtmlEntities(
      getRawTag(block, "link").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1"),
    ).trim();
    const mandalId = detectMandalId(`${title} ${description}`);

    const stamp = Date.parse(cleanRssText(getRawTag(block, "pubDate")));
    items.push({
      publishedAt: Number.isFinite(stamp) ? new Date(stamp).toISOString() : undefined,
      title: title.slice(0, 180),
      description: description.slice(0, 800),
      link,
      imageUrl: extractImageUrl(block),
      sourceName: feed.sourceName,
      sourceType: feed.sourceType,
      stateId: mandalId ? "ap" : feed.stateId,
      scope: mandalId ? "local" : feed.scope,
      category: feed.category,
      mandalId,
    });
  }

  return items;
}

// Also applies when the optional text classifier is unavailable.
export function reviewFlag(text: string) {
  if (/pocso|child abuse|minor girl|బాలిక|పోక్సో/i.test(text)) return "pocso_restricted";
  if (
    /murder|rape\b|suicide|arrest|crime|police|fraud|accident|killed|dead\b|deaths?\b|assault|abuse|court\b|terror|violence|clash|communal|హత్య|అత్యాచార|ఆత్మహత్య|పోలీస|మృతి|మరణ|నేరం|అరెస్ట్|కోర్టు|దాడి|ప్రమాదం|గాయాల|మోసం|ఘర్షణ/i.test(
      text,
    )
  )
    return "crime_legal";
  if (
    /election|voter|politic|minister|congress|parliament|\b(?:CM|PM|BJP|MLA|YSRCP|BRS|TDP|MP|Modi)\b|ఎన్నిక|ఓటర్|ఓటర్ల|రాజకీయ|మంత్రి|ఎమ్మెల్యే|పార్టీ|బీజేపీ|కాంగ్రెస్|వైసీపీ|టీడీపీ|సీఎం|చంద్రబాబు|రేవంత్|మోదీ/i.test(
      text,
    )
  )
    return "politics_election";
  if (
    /medical|disease|health|cancer|hospital|vaccine|treatment|doctor|virus|ఆరోగ్య|వైద్య|ఆసుపత్రి|చికిత్స|వైరస్|క్యాన్సర్/i.test(
      text,
    )
  )
    return "health_medical";
  return "normal";
}

export type DistrictLink = {
  imageUrl?: string;
  headline: string;
  outlet: string;
  url: string;
  published: string;
  mandal: string | null;
};

const outlets: Record<string, string> = {
  "www.hmtvlive.com": "HMTV",
  "www.eenadu.net": "Eenadu",
  "www.andhrajyothy.com": "Andhrajyothy",
  "www.newindianexpress.com": "The New Indian Express",
  "www.thehindu.com": "The Hindu",
  "www.thehansindia.com": "The Hans India",
  "tv9telugu.com": "TV9 Telugu",
  "www.sakshi.com": "Sakshi",
  "telugu.news18.com": "News18 Telugu",
};

export function districtLinks(xml: string, now = Date.now()): DistrictLink[] {
  const links = new Map<string, DistrictLink>();
  for (const block of xml.split("<item>").slice(1, 101)) {
    try {
      const domain = block.match(/<source url="https:\/\/([^/"]+)\/?">/)?.[1];
      if (!domain || !Object.hasOwn(outlets, domain)) continue;
      const outlet = outlets[domain];
      const raw = cleanRssText(getRawTag(block, "title"));
      const headline = raw.endsWith(" - " + outlet) ? raw.slice(0, -outlet.length - 3) : raw;
      if (
        !/మార్కాపుర|గిద్దలూర|కనిగిరి|\b(?:Markapur(?:am)?|Giddalur|Kanigiri)\b/i.test(headline) ||
        headline.length > 200 ||
        reviewFlag(headline) !== "normal" ||
        /price in|classifieds|edition -|sponsored|advertorial/i.test(headline)
      )
        continue;
      const time = Date.parse(cleanRssText(getRawTag(block, "pubDate")));
      if (!Number.isFinite(time) || time > now || now - time > 7 * 86400000) continue;
      const link = new URL(cleanRssText(getRawTag(block, "link")));
      if (
        link.origin !== "https://news.google.com" ||
        link.username ||
        link.password ||
        !/^\/rss\/articles\/[a-zA-Z0-9_-]+$/.test(link.pathname)
      )
        continue;
      const mandal = /గిద్దలూర|Giddalur/i.test(headline)
        ? "giddalur"
        : /కనిగిరి|Kanigiri/i.test(headline)
          ? "kanigiri"
          : /జిల్లా|district/i.test(headline)
            ? null
            : "markapuram";
      links.set(normalizeHeadlineKey(headline), {
        headline,
        outlet,
        url: link.href,
        published: new Date(time).toISOString(),
        mandal,
      });
    } catch {
      continue;
    }
  }
  return Array.from(links.values());
}

// The publisher puts its UTC timestamp, headline, photo and permalink in one listing card.
export function publisherPhotos(html: string) {
  const cards = new Map<string, { url: string; imageUrl: string; published: string }>();
  for (const block of html
    .split(/<div class="(?:detail-from-web list-block-grid|tp-list-wrapper)">/)
    .slice(1, 25)) {
    const card = block.slice(0, 3200);
    const link = card.match(
      /<h[23] class="(?:d-web-h3|news-title)">\s*<a href="(\/telugu-news\/[a-z0-9/-]+-\d+)">([^<]{1,500})<\/a>/i,
    );
    const image = card.match(
      /\bdata-src=['"](https:\/\/assets\.hmtvlive\.com\/h-upload\/[a-zA-Z0-9/_-]+\.(?:webp|png|jpe?g))['"]/,
    );
    const stamp = card.match(/data-datestring="(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d)"/)?.[1];
    if (!link || !image || !stamp || !card.includes('href="' + link[1] + '" class=')) continue;
    const headline = cleanRssText(link[2]);
    const key = headline.normalize().trim();
    const published = stamp.replace(" ", "T") + ".000Z";
    if (!Number.isFinite(Date.parse(published)) || !key) continue;
    cards.set(key, { url: "https://www.hmtvlive.com" + link[1], imageUrl: image[1], published });
  }
  return cards;
}

const CONTRADICTORY_CITY_SLUGS =
  /\/telugu-news\/(?:guntur|hyderabad|telangana|visakhapatnam|vijayawada|tirupati|warangal|nellore|anantapur|kadapa|chittoor|rajahmundry|kakinada|nizamabad|karimnagar|khammam|nalgonda|adilabad|srikakulam|vizianagaram|eluru)\//i;
const LOCAL_SLUG_TERMS =
  /markapur|giddalur|kanigiri|cumbum|dornala|podili|yerragondapalem|bestavaripeta|racherla|komarolu|tarlupadu|ardhaveedu|pullalacheruvu|tripuranthakam|konakanamitla|pamuru|veligandla|hanumanthunipadu|pedacherlopalli|cs-?puram/i;

export function hasMismatchedPublisherUrl(url: string, mandal: string | null): boolean {
  if (!mandal && !/\/telugu-news\//i.test(url)) return false;
  return CONTRADICTORY_CITY_SLUGS.test(url) && !LOCAL_SLUG_TERMS.test(url);
}

export function attachPublisherPhotos(items: DistrictLink[], pages: string[]) {
  const photos = new Map(pages.flatMap((page) => Array.from(publisherPhotos(page))));
  return items.map((item) => {
    if (item.outlet !== "HMTV") return item;
    const photo = photos.get(item.headline.normalize().trim());
    if (!photo || Math.abs(Date.parse(item.published) - Date.parse(photo.published)) > 3600000) return item;
    // Guard against upstream publisher CMS reusing an unrelated city/topic URL slug
    // (e.g. Markapuram headline mapped to /telugu-news/guntur/plants-drying-up...228076).
    const safeUrl = hasMismatchedPublisherUrl(photo.url, item.mandal) ? item.url : photo.url;
    const imageMatches =
      !hasMismatchedPublisherUrl(photo.url, item.mandal) || LOCAL_SLUG_TERMS.test(photo.imageUrl);
    return {
      ...item,
      ...(imageMatches ? { imageUrl: photo.imageUrl } : {}),
      url: safeUrl,
    };
  });
}
