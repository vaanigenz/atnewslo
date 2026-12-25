import { createHash } from "node:crypto";
import { cleanRssText, decodeHtmlEntities, normalizeHeadlineKey } from "./rss-parser";
import { headlineSimilarity } from "./editorial-guards";

export type NewsStateFilter = "telangana" | "andhra" | "all";
export type ArticleState = "telangana" | "andhra" | "both";

export interface LiveNewsArticle {
  id: string;
  title: string;
  summary: string;
  image: string | null;
  url: string;
  source: string;
  publishedAt: string;
  state: ArticleState;
}

export interface LiveNewsFeed {
  url: string;
  source: string;
  /** Fixed state tag for state-specific feeds; "general" triggers keyword classification. */
  state: "telangana" | "andhra" | "general";
}

export interface LiveNewsResponse {
  ok: boolean;
  state: NewsStateFilter;
  count: number;
  articles: LiveNewsArticle[];
  sourceType: "rss" | "fallback" | "cache";
  stale: boolean;
  cachedAt: string;
  attribution: { label: string; url: string } | null;
  feedErrors: string[];
}

/**
 * Primary live Telugu RSS feeds (server-side only, zero delay, no daily quota).
 * Includes all requested URLs verbatim plus verified live News18 Telugu state feeds
 * (currently serving HTTP 200 with full Telugu UTF-8 & photos) so TS/AP stay populated
 * even when Samayam returns 404 or AndhraWatch returns 500.
 */
export const TELUGU_STATE_FEEDS: LiveNewsFeed[] = [
  // Requested Telangana primary
  {
    url: "https://telugu.samayam.com/telangana/rssfeeds/38217375.cms",
    source: "Samayam Telugu (Telangana)",
    state: "telangana"
  },
  // Verified live Telangana feed (News18 Telugu — genuinely state-specific)
  {
    url: "https://telugu.news18.com/commonfeeds/v1/tel/rss/telangana.xml",
    source: "News18 Telugu (Telangana)",
    state: "telangana"
  },
  // Requested Andhra Pradesh primary
  {
    url: "https://telugu.samayam.com/andhra-pradesh/rssfeeds/38217376.cms",
    source: "Samayam Telugu (AP)",
    state: "andhra"
  },
  // Verified live Andhra Pradesh feed (News18 Telugu — genuinely state-specific)
  {
    url: "https://telugu.news18.com/commonfeeds/v1/tel/rss/andhra-pradesh.xml",
    source: "News18 Telugu (AP)",
    state: "andhra"
  },
  // Requested general Telugu state feeds (classified per article via keywords)
  {
    url: "https://ntvtelugu.com/feed",
    source: "NTV Telugu",
    state: "general"
  },
  {
    url: "https://andhrawatch.com/feed",
    source: "AndhraWatch",
    state: "general"
  },
  {
    url: "https://telugu.telugubullet.com/feed",
    source: "TeluguBullet",
    state: "general"
  }
];

const TS_KEYWORDS = [
  "తెలంగాణ",
  "హైదరాబాద్",
  "సికింద్రాబాద్",
  "వరంగల్",
  "కరీంనగర్",
  "ఖమ్మం",
  "నిజామాబాద్",
  "నల్గొండ",
  "మహబూబ్‌నగర్",
  "ఆదిలాబాద్",
  "సిద్దిపేట",
  "సంగారెడ్డి",
  "రేవంత్",
  "కేటీఆర్",
  "కేసీఆర్",
  "telangana",
  "hyderabad",
  "secunderabad",
  "warangal",
  "karimnagar",
  "khammam",
  "nizamabad",
  "nalgonda",
  "mahabubnagar",
  "adilabad"
];

const AP_KEYWORDS = [
  "ఆంధ్రప్రదేశ్",
  "ఆంధ్ర",
  "అమరావతి",
  "విజయవాడ",
  "విశాఖపట్నం",
  "విశాఖ",
  "తిరుపతి",
  "గుంటూరు",
  "నెల్లూరు",
  "కర్నూలు",
  "రాజమండ్రి",
  "కాకినాడ",
  "మార్కాపురం",
  "ఒంగోలు",
  "అనంతపురం",
  "చంద్రబాబు",
  "లోకేష్",
  "జగన్",
  "పవన్ కళ్యాణ్",
  "andhra pradesh",
  "andhra",
  "amaravati",
  "vijayawada",
  "visakhapatnam",
  "vizag",
  "tirupati",
  "guntur",
  "nellore",
  "kurnool",
  "rajahmundry",
  "kakinada",
  "markapur",
  "ongole"
];

const PRIMARY_CACHE_TTL_MS = 3 * 60_000; // 3 minutes
const FALLBACK_CACHE_TTL_MS = 30 * 60_000; // 30 minutes (protects 50 pts/day free limit)
const FEED_TIMEOUT_MS = 6_000;

interface CacheEntry {
  expiresAt: number;
  data: LiveNewsResponse;
}

const primaryCache = new Map<NewsStateFilter, CacheEntry>();
const staleCache = new Map<NewsStateFilter, LiveNewsResponse>();
const fallbackCache = new Map<NewsStateFilter, { expiresAt: number; articles: LiveNewsArticle[] }>();

export function clearTeluguNewsCaches(): void {
  primaryCache.clear();
  staleCache.clear();
  fallbackCache.clear();
}

export function classifyTeluguState(text: string): ArticleState {
  const lower = text.toLowerCase();
  const hasTs = TS_KEYWORDS.some((kw) => lower.includes(kw));
  const hasAp = AP_KEYWORDS.some((kw) => lower.includes(kw));
  if (hasTs && hasAp) return "both";
  if (hasTs) return "telangana";
  if (hasAp) return "andhra";
  return "both";
}

function getRawTag(block: string, tag: string): string {
  const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i"));
  return m ? m[1] : "";
}

function sanitizeImageUrl(raw: string): string | null {
  const decoded = decodeHtmlEntities(raw.trim());
  if (!/^https?:\/\//i.test(decoded)) return null;
  // Skip tiny tracking pixels / avatar icons
  if (/1x1|pixel|gravatar|favicon/i.test(decoded)) return null;
  return decoded;
}

export function extractNewsImage(block: string): string | null {
  // 1. Check <enclosure>, <media:content>, <media:thumbnail>
  const mediaTags = block.match(/<(?:enclosure|media:content|media:thumbnail)[^>]+>/gi) || [];
  let bestUrl: string | null = null;
  let bestWidth = -1;
  for (const tag of mediaTags) {
    const typeMatch = tag.match(/type=["']([^"']+)["']/i);
    if (typeMatch && !/^image\//i.test(typeMatch[1]) && !tag.toLowerCase().includes("media:")) continue;
    const urlMatch = tag.match(/url=["']([^"']+)["']/i);
    if (!urlMatch) continue;
    const candidate = sanitizeImageUrl(urlMatch[1]);
    if (!candidate) continue;
    const wMatch = tag.match(/width=["'](\d+)["']/i);
    const width = wMatch ? Number.parseInt(wMatch[1], 10) : 0;
    if (width > bestWidth || bestUrl === null) {
      bestWidth = width;
      bestUrl = candidate;
    }
  }
  if (bestUrl) return bestUrl;

  // 2. First <img> inside <content:encoded> or <description>
  const htmlCandidates = [getRawTag(block, "content:encoded"), getRawTag(block, "description")];
  for (const raw of htmlCandidates) {
    if (!raw) continue;
    const decoded = decodeHtmlEntities(raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1"));
    const imgMatch = decoded.match(/<img[^>]+(?:src|data-src)=["']([^"']+)["']/i);
    if (imgMatch) {
      const candidate = sanitizeImageUrl(imgMatch[1]);
      if (candidate) return candidate;
    }
  }

  return null;
}

export function cleanNewsSummary(raw: string): string {
  const withoutScripts = raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<(?:script|style)[^>]*>[\s\S]*?<\/(?:script|style)>/gi, " ");
  return cleanRssText(withoutScripts)
    .replace(/\[(?:\u2026|\.\.\.|&#8230;)\]/g, "...")
    .replace(/The post .* appeared first on .*$/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 360);
}

function makeStableId(url: string, title: string): string {
  return createHash("sha1")
    .update(url || title)
    .digest("hex")
    .slice(0, 16);
}

function canonicalUrl(raw: string): string {
  try {
    const u = new URL(raw);
    u.hash = "";
    for (const p of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "ref"]) {
      u.searchParams.delete(p);
    }
    return u.toString();
  } catch {
    return raw.trim();
  }
}

export function parseTeluguFeedXml(xml: string, feed: LiveNewsFeed, maxPerFeed = 20): LiveNewsArticle[] {
  const blocks = xml.match(/<item[\s\S]*?<\/item>/gi) || [];
  const items: LiveNewsArticle[] = [];

  for (const block of blocks) {
    if (items.length >= maxPerFeed) break;
    const title = cleanRssText(getRawTag(block, "title")).slice(0, 220);
    if (!title || title.length < 6) continue;

    const rawLink = decodeHtmlEntities(
      getRawTag(block, "link").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    ).trim();
    if (!/^https?:\/\//i.test(rawLink)) continue;

    const url = canonicalUrl(rawLink);
    const rawDesc = getRawTag(block, "description") || getRawTag(block, "content:encoded");
    const summary = cleanNewsSummary(rawDesc) || title;
    const rawDate = cleanRssText(getRawTag(block, "pubDate") || getRawTag(block, "dc:date"));
    const parsedTime = Date.parse(rawDate);
    const publishedAt = Number.isFinite(parsedTime)
      ? new Date(parsedTime).toISOString()
      : new Date().toISOString();

    const state: ArticleState =
      feed.state === "general" ? classifyTeluguState(`${title} ${summary}`) : feed.state;

    items.push({
      id: makeStableId(url, title),
      title,
      summary,
      image: extractNewsImage(block),
      url,
      source: feed.source,
      publishedAt,
      state
    });
  }

  return items;
}

export function dedupeAndSortNews(items: LiveNewsArticle[]): LiveNewsArticle[] {
  const sorted = [...items].sort(
    (a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)
  );
  const seenUrls = new Set<string>();
  const seenKeys = new Set<string>();
  const kept: LiveNewsArticle[] = [];

  for (const item of sorted) {
    if (seenUrls.has(item.url)) continue;
    const normKey = normalizeHeadlineKey(item.title);
    if (normKey && seenKeys.has(normKey)) continue;

    const isNearDup = kept.some((prev) => headlineSimilarity(prev.title, item.title) >= 0.72);
    if (isNearDup) continue;

    seenUrls.add(item.url);
    if (normKey) seenKeys.add(normKey);
    kept.push(item);
  }

  return kept;
}

export function filterByRequestedState(
  articles: LiveNewsArticle[],
  state: NewsStateFilter
): LiveNewsArticle[] {
  if (state === "all") return articles;
  // Exact state-specific matches first, then "both" general Telugu stories — each newest-first
  const exact = articles.filter((a) => a.state === state);
  const shared = articles.filter((a) => a.state === "both");
  return [...exact, ...shared];
}

function selectFeedsForState(state: NewsStateFilter): LiveNewsFeed[] {
  if (state === "all") return TELUGU_STATE_FEEDS;
  return TELUGU_STATE_FEEDS.filter((f) => f.state === state || f.state === "general");
}

async function fetchSingleFeed(
  feed: LiveNewsFeed,
  fetchFn: typeof fetch
): Promise<{ feed: LiveNewsFeed; articles: LiveNewsArticle[] }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FEED_TIMEOUT_MS);
  try {
    const res = await fetchFn(feed.url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; ATNewsLo-Newsroom/1.0)",
        Accept: "application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8"
      },
      signal: controller.signal
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const xml = await res.text();
    return { feed, articles: parseTeluguFeedXml(xml, feed, 20) };
  } finally {
    clearTimeout(timer);
  }
}

interface WorldNewsApiItem {
  id?: number | string;
  title?: string;
  text?: string;
  summary?: string;
  image?: string | null;
  url?: string;
  publish_date?: string;
  source_country?: string;
}

export async function fetchWorldNewsFallback(
  state: NewsStateFilter,
  apiKey: string,
  fetchFn: typeof fetch = fetch,
  now = Date.now()
): Promise<LiveNewsArticle[]> {
  const cached = fallbackCache.get(state);
  if (cached && cached.expiresAt > now) {
    return cached.articles;
  }

  const queries: Array<{ state: ArticleState; text: string }> =
    state === "telangana"
      ? [{ state: "telangana", text: "తెలంగాణ" }]
      : state === "andhra"
        ? [{ state: "andhra", text: "ఆంధ్రప్రదేశ్" }]
        : [
            { state: "telangana", text: "తెలంగాణ" },
            { state: "andhra", text: "ఆంధ్రప్రదేశ్" }
          ];

  const collected: LiveNewsArticle[] = [];
  for (const q of queries) {
    const params = new URLSearchParams({
      language: "te",
      "source-country": "in",
      sort: "publish-time",
      text: q.text,
      number: "15",
      "api-key": apiKey
    });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FEED_TIMEOUT_MS);
    try {
      const res = await fetchFn(
        `https://api.worldnewsapi.com/search-news?${params.toString()}`,
        { signal: controller.signal }
      );
      if (!res.ok) continue;
      const json = (await res.json()) as { news?: WorldNewsApiItem[] };
      for (const n of json.news || []) {
        if (!n.title || !n.url || !/^https?:\/\//i.test(n.url)) continue;
        const url = canonicalUrl(n.url);
        const ts = n.publish_date ? Date.parse(n.publish_date) : NaN;
        collected.push({
          id: n.id ? `wn-${n.id}` : makeStableId(url, n.title),
          title: cleanRssText(n.title).slice(0, 220),
          summary: cleanNewsSummary(n.summary || n.text || n.title),
          image: n.image && /^https?:\/\//i.test(n.image) ? n.image : null,
          url,
          source: "World News API",
          publishedAt: Number.isFinite(ts) ? new Date(ts).toISOString() : new Date(now).toISOString(),
          state: state === "all" ? q.state : state
        });
      }
    } catch {
      // Gracefully skip failed fallback call
    } finally {
      clearTimeout(timer);
    }
  }

  const normalized = dedupeAndSortNews(collected);
  if (normalized.length > 0) {
    fallbackCache.set(state, { expiresAt: now + FALLBACK_CACHE_TTL_MS, articles: normalized });
  }
  return normalized;
}

export async function getLiveTeluguNews(
  state: NewsStateFilter,
  limit = 20,
  opts?: { fetchFn?: typeof fetch; worldNewsApiKey?: string; now?: number }
): Promise<LiveNewsResponse> {
  const fetchFn = opts?.fetchFn || fetch;
  const now = opts?.now ?? Date.now();
  const safeLimit = Math.max(1, Math.min(50, Math.floor(limit) || 20));
  const worldKey = opts?.worldNewsApiKey ?? process.env.WORLD_NEWS_API_KEY ?? "";

  // 1. Fresh 3-minute in-memory cache hit
  const cached = primaryCache.get(state);
  if (cached && cached.expiresAt > now) {
    return {
      ...cached.data,
      articles: cached.data.articles.slice(0, safeLimit),
      count: Math.min(cached.data.articles.length, safeLimit)
    };
  }

  // 2. Concurrent primary RSS fetch (one failing feed never breaks the endpoint)
  const feeds = selectFeedsForState(state);
  const settled = await Promise.allSettled(feeds.map((f) => fetchSingleFeed(f, fetchFn)));
  const feedErrors: string[] = [];
  const rawArticles: LiveNewsArticle[] = [];

  settled.forEach((result, i) => {
    if (result.status === "fulfilled") {
      rawArticles.push(...result.value.articles);
    } else {
      const msg = result.reason instanceof Error ? result.reason.message : "fetch failed";
      feedErrors.push(`${feeds[i].source}: ${msg}`);
    }
  });

  const filteredPrimary = filterByRequestedState(dedupeAndSortNews(rawArticles), state);

  if (filteredPrimary.length > 0) {
    const response: LiveNewsResponse = {
      ok: true,
      state,
      count: filteredPrimary.length,
      articles: filteredPrimary,
      sourceType: "rss",
      stale: false,
      cachedAt: new Date(now).toISOString(),
      attribution: null,
      feedErrors
    };
    primaryCache.set(state, { expiresAt: now + PRIMARY_CACHE_TTL_MS, data: response });
    staleCache.set(state, response);
    return {
      ...response,
      articles: response.articles.slice(0, safeLimit),
      count: Math.min(response.articles.length, safeLimit)
    };
  }

  // 3. Optional World News API fallback (ONLY when primary yields no results or fails)
  if (worldKey.trim()) {
    const fallbackArticles = await fetchWorldNewsFallback(state, worldKey.trim(), fetchFn, now);
    if (fallbackArticles.length > 0) {
      const response: LiveNewsResponse = {
        ok: true,
        state,
        count: fallbackArticles.length,
        articles: fallbackArticles,
        sourceType: "fallback",
        stale: false,
        cachedAt: new Date(now).toISOString(),
        attribution: { label: "World News API", url: "https://worldnewsapi.com" },
        feedErrors
      };
      primaryCache.set(state, { expiresAt: now + PRIMARY_CACHE_TTL_MS, data: response });
      staleCache.set(state, response);
      return {
        ...response,
        articles: response.articles.slice(0, safeLimit),
        count: Math.min(response.articles.length, safeLimit)
      };
    }
  }

  // 4. Last-resort stale cache if all upstream fetches temporarily fail
  const lastGood = staleCache.get(state);
  if (lastGood) {
    return {
      ...lastGood,
      articles: lastGood.articles.slice(0, safeLimit),
      count: Math.min(lastGood.articles.length, safeLimit),
      sourceType: "cache",
      stale: true,
      feedErrors
    };
  }

  return {
    ok: false,
    state,
    count: 0,
    articles: [],
    sourceType: "rss",
    stale: false,
    cachedAt: new Date(now).toISOString(),
    attribution: null,
    feedErrors
  };
}
