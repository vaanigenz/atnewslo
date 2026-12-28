import { createHash } from "node:crypto";
import {
  cleanRssText,
  decodeHtmlEntities,
  extractImageUrl,
  getRawTag,
  normalizeHeadlineKey,
  sanitizeImageCandidate,
} from "./rss-parser";
import { tokenizeHeadline, tokenSimilarity } from "./editorial-guards";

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
  /** Number of distinct outlets covering this same story (auto-computed). */
  sourceCount?: number;
  /** True when 2+ outlets report the same event. */
  trending?: boolean;
  /** Attributed outlet list when clustered. */
  sources?: string[];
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
 * Primary live Telugu RSS feeds (server-side only, near-zero delay, no daily quota).
 * Live-verified fast (<1.5s), photo-rich (~95-100% HTTPS images), Vercel-friendly Telugu publishers.
 * Always keeps source attribution and direct `url` link-out.
 */
export const TELUGU_STATE_FEEDS: LiveNewsFeed[] = [
  {
    url: "https://tv9telugu.com/telangana/feed",
    source: "TV9 Telugu (Telangana)",
    state: "telangana"
  },
  {
    url: "https://tv9telugu.com/andhra-pradesh/feed",
    source: "TV9 Telugu (AP)",
    state: "andhra"
  },
  {
    url: "https://ntvtelugu.com/category/telangana/feed",
    source: "NTV Telugu (Telangana)",
    state: "telangana"
  },
  {
    url: "https://ntvtelugu.com/category/andhra-pradesh/feed",
    source: "NTV Telugu (AP)",
    state: "andhra"
  },
  {
    url: "https://www.ntnews.com/feed",
    source: "Namasthe Telangana",
    state: "telangana"
  },
  {
    url: "https://www.hmtvlive.com/google_feeds.xml",
    source: "HMTV Live",
    state: "general"
  },
  {
    url: "https://www.v6velugu.com/feed",
    source: "V6 Velugu",
    state: "general"
  },
  {
    url: "https://10tv.in/feed",
    source: "10TV Telugu",
    state: "general"
  },
  {
    url: "https://tv9telugu.com/national/feed",
    source: "TV9 Telugu (India)",
    state: "general"
  },
  {
    url: "https://tv9telugu.com/sports/feed",
    source: "TV9 Telugu (Sports)",
    state: "general"
  },
  {
    url: "https://tv9telugu.com/entertainment/feed",
    source: "TV9 Telugu (Cinema)",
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
  "ఎల్బీనగర్",
  "ఎల్బీ నగర్",
  "కొత్తపేట",
  "ఉప్పల్",
  "కూకట్‌పల్లి",
  "దిల్‌సుఖ్‌నగర్",
  "గచ్చిబౌలి",
  "మాదాపూర్",
  "మియాపూర్",
  "బంజారాహిల్స్",
  "జూబ్లీహిల్స్",
  "చార్మినార్",
  "మెహదీపట్నం",
  "బేగంపేట్",
  "హైటెక్ సిటీ",
  "జీహెచ్‌ఎంసీ",
  "హైడ్రా",
  "రంగారెడ్డి",
  "మేడ్చల్",
  "యాదాద్రి",
  "సూర్యాపేట",
  "మంచిర్యాల",
  "నిర్మల్",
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
  "adilabad",
  "lb nagar",
  "lb-nagar",
  "kothapet",
  "uppal",
  "kukatpally",
  "dilsukhnagar",
  "gachibowli",
  "madhapur",
  "miyapur",
  "banjara hills",
  "jubilee hills",
  "charminar",
  "mehdipatnam",
  "begumpet",
  "hitech city",
  "ghmc",
  "hydraa",
  "ranga reddy",
  "medchal",
  "yadadri",
  "suryapet",
  "mancherial",
  "nirmal",
  "/hyderabad/",
  "/telangana/",
  "/warangal/",
  "/secunderabad/",
  "/khammam/",
  "/karimnagar/",
  "/nizamabad/",
  "/nalgonda/",
  "/mahabubnagar/",
  "/adilabad/",
  "/siddipet/",
  "/sangareddy/"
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
  "ongole",
  "/andhra-pradesh/",
  "/amaravati/",
  "/vijayawada/",
  "/visakhapatnam/",
  "/vizag/",
  "/tirupati/",
  "/guntur/",
  "/nellore/",
  "/kurnool/",
  "/rajahmundry/",
  "/kakinada/",
  "/ongole/",
  "/markapur/",
  "/prakasam/",
  "/kadapa/",
  "/chittoor/",
  "/anantapur/",
  "/srikakulam/",
  "/vizianagaram/"
];

const PRIMARY_CACHE_TTL_MS = 60_000; // 60 seconds (near-zero delay)
const FALLBACK_CACHE_TTL_MS = 30 * 60_000; // 30 minutes (protects 50 pts/day free limit)
const FEED_TIMEOUT_MS = 4_500;

function hasHttpsImage(article: LiveNewsArticle): boolean {
  return Boolean(article.image && /^https:\/\//i.test(article.image));
}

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

export function extractNewsImage(block: string): string | null {
  return extractImageUrl(block, true);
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
      feed.state === "general" ? classifyTeluguState(`${title} ${summary} ${url}`) : feed.state;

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
  const sorted = items
    .map((item) => ({ item, ts: Date.parse(item.publishedAt) }))
    .sort((a, b) => b.ts - a.ts);
  const seenUrls = new Set<string>();
  const seenKeys = new Map<string, LiveNewsArticle>();
  const kept: LiveNewsArticle[] = [];
  const keptTokens: Set<string>[] = [];

  for (const { item } of sorted) {
    if (seenUrls.has(item.url)) continue;
    seenUrls.add(item.url);

    const normKey = normalizeHeadlineKey(item.title);
    let match = normKey ? seenKeys.get(normKey) : undefined;
    let tokens: Set<string> | undefined;
    if (!match) {
      tokens = tokenizeHeadline(item.title);
      if (tokens.size >= 2) {
        for (let i = 0; i < kept.length; i++) {
          if (tokenSimilarity(keptTokens[i], tokens) >= 0.58) {
            match = kept[i];
            break;
          }
        }
      }
    }

    if (match) {
      // Cluster multi-outlet coverage of the same breaking event -> automatic TRENDING detection!
      const list = match.sources || [match.source];
      if (!list.includes(item.source)) {
        list.push(item.source);
        match.sources = list;
        match.sourceCount = list.length;
        match.trending = list.length >= 2;
      }
      if (!match.image && item.image) match.image = item.image;
      continue;
    }

    const entry: LiveNewsArticle = {
      ...item,
      sourceCount: 1,
      trending: false,
      sources: [item.source],
    };
    if (normKey) seenKeys.set(normKey, entry);
    kept.push(entry);
    keptTokens.push(tokens ?? tokenizeHeadline(item.title));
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
      cache: "no-store",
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
          image: sanitizeImageCandidate(n.image || "", true),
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

  const normalized = dedupeAndSortNews(collected.filter(hasHttpsImage));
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

  // 1. Fresh 60-second in-memory cache hit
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

  const filteredPrimary = filterByRequestedState(
    dedupeAndSortNews(rawArticles.filter(hasHttpsImage)),
    state
  );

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
