import { useEffect, useState, useRef } from "react";
import { isTelugu, teluguReady } from "@/lib/telugu";
import type { Article, Lang } from "@/lib/types";

export const regions = ["local", "ap", "ts", "india"] as const;
export type Region = (typeof regions)[number];
export type Edition =
  | Region
  | "all"
  | "breaking"
  | "video"
  | "saved"
  | "search"
  | "story"
  | "desk"
  | "settings";
export const labels: Record<Edition, [string, string]> = {
  desk: ["Local", "స్థానికం"],
  settings: ["Me", "మీరు"],
  local: ["Markapur", "మార్కాపురం"],
  ap: ["Andhra Pradesh", "ఆంధ్రప్రదేశ్"],
  ts: ["Telangana", "తెలంగాణ"],
  india: ["India", "జాతీయం"],
  all: ["Latest", "తాజా వార్తలు"],
  breaking: ["Breaking", "బ్రేకింగ్"],
  video: ["Videos", "వీడియోలు"],
  saved: ["Saved", "సేవ్ చేసినవి"],
  search: ["Search", "శోధన"],
  story: ["Story", "వార్త"],
};
const HAS_TELUGU = /[\u0c05-\u0c39\u0c58-\u0c61]/;
export function title(a: Article, l: Lang) {
  if (l !== "te") return a.titleEn;
  if (isTelugu(a.titleTe)) return a.titleTe;
  // Live Telugu RSS headlines often contain acronyms (CM, AP, TS, IPL, DGP) — never hide real Telugu news!
  if (a.slug.startsWith("press:") && HAS_TELUGU.test(a.titleTe)) return a.titleTe;
  return "తెలుగు అనువాదం సిద్ధమవుతోంది";
}
export function summary(a: Article, l: Lang) {
  if (l !== "te") return a.summaryEn;
  if (isTelugu(a.summaryTe)) return a.summaryTe;
  if (a.slug.startsWith("press:") && HAS_TELUGU.test(a.summaryTe)) return a.summaryTe;
  return "";
}
export function time(a: Article, l: Lang) {
  if (!a.publishedISO) return l === "te" ? "" : a.publishedAt;
  const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(a.publishedISO)) / 60000));
  if (minutes < 1) return l === "te" ? "ఇప్పుడే" : "Just now";
  if (minutes < 60) return minutes + (l === "te" ? " ని. క్రితం" : "m ago");
  if (minutes < 1440) return Math.floor(minutes / 60) + (l === "te" ? " గం. క్రితం" : "h ago");
  return new Date(a.publishedISO).toLocaleDateString(l === "te" ? "te-IN" : "en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
export function stored<T>(key: string, initial: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? initial;
  } catch {
    return initial;
  }
}
export function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
export async function request(url: string, body?: unknown, signal?: AbortSignal) {
  const response = await fetch(url, {
    cache: url === "/api/district-links" || url.startsWith("/api/front?") ? "default" : "no-store",
    signal,
    ...(body
      ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
      : {}),
  });
  if (!response.ok) throw Error("Service unavailable");
  const data = await response.json();
  if (data.ok === false || data.storedInDb === false) throw Error("Request failed");
  return data;
}

type Feed = {
  key: string;
  items: Article[];
  error: boolean;
  loading: boolean;
  more: boolean;
  offset: number;
  updated: number;
};
const blank: Feed = { key: "", items: [], error: false, loading: true, more: false, offset: 0, updated: 0 };
const idle: Feed = { key: "", items: [], error: false, loading: false, more: false, offset: 0, updated: 0 };

// Share fixed public previews + full feed results in memory for 5 min so Back navigation is INSTANT (0ms, zero reloads).
const FEED_CACHE_TTL_MS = 300_000;
const previews = new Map<Lang, { at: number; result: Promise<Record<string, Article[] | null>> }>();
const feedMemoryCache = new Map<string, { at: number; feed: Feed }>();
export function clearFrontCache() {
  previews.clear();
  feedMemoryCache.clear();
}
function front(lang: Lang) {
  const cached = previews.get(lang);
  if (cached && Date.now() - cached.at < FEED_CACHE_TTL_MS) return cached.result;
  const result = request("/api/front?lang=" + lang).then((data) => data.editions);
  previews.set(lang, { at: Date.now(), result });
  result.catch(() => {
    if (previews.get(lang)?.result === result) previews.delete(lang);
  });
  return result;
}

export function useFeed(rawKey: string, refresh: number, poll: boolean, lang: Lang, group = poll) {
  const key = rawKey ? rawKey + "&lang=" + lang : "";
  const forReader = (items: Article[]) =>
    lang === "te" ? items.filter((a) => teluguReady(a.titleTe, a.summaryTe)) : items;
  const batch = poll ? (rawKey === "edition=breaking" ? 2 : 8) : 24;
  const memKey = `${key}|b=${batch}|g=${group ? 1 : 0}`;
  const [feed, set] = useState<Feed>(() => {
    const hit = key ? feedMemoryCache.get(memKey) : undefined;
    return hit ? hit.feed : blank;
  });
  const [next, more] = useState(0);
  const latest = useRef(feed);
  latest.current = feed;
  const last = useRef({ key, refresh, next });
  useEffect(() => {
    if (!key) {
      set(idle);
      latest.current = idle;
      return;
    }
    const isManualRefresh = last.current.refresh !== refresh;
    const append = last.current.key === key && last.current.refresh === refresh && last.current.next !== next;
    last.current = { key, refresh, next };

    const hit = feedMemoryCache.get(memKey);
    const cacheFresh = Boolean(hit && Date.now() - hit.at < FEED_CACHE_TTL_MS);

    // On Back/tab return with warm cache (<5 min), restore INSTANTLY with zero loading spinner or network hit!
    if (hit && !append && !isManualRefresh) {
      set(hit.feed);
      latest.current = hit.feed;
      if (cacheFresh) return;
    }

    const controller = new AbortController();
    let busy = false;
    async function run(add: boolean, background = false) {
      if (busy || controller.signal.aborted) return;
      busy = true;
      const old = latest.current.key === key ? latest.current : hit?.feed ?? blank;
      const offset = add ? old.offset : 0;
      if (!background && !old.items.length) set({ ...old, key, loading: true, error: false });
      const cacheKey = "reader.v4." + key;
      const cacheable = key.startsWith("edition=") && !key.includes("q=");
      try {
        const saved = rawKey.startsWith("ids=") ? rawKey.slice(4).split(",") : null;
        // Refresh the full loaded window, including stories beyond the first page.
        const rows: Article[] = [];
        let cursor = offset;
        let hasMore = true;
        const end = background ? Math.max(batch, old.offset) : offset + batch;
        do {
          const part = saved ? saved.slice(cursor, cursor + batch) : null;
          const params = part
            ? "ids=" + part.join(",") + "&limit=" + batch + "&lang=" + lang
            : key + "&limit=" + batch + "&offset=" + cursor;
          const edition =
            group && cursor === 0
              ? /^edition=(all|ap|ts|india|video|breaking|local(?:&mandal=all)?)$/
                  .exec(rawKey)?.[1]
                  .split("&")[0]
              : undefined;
          const data = edition
            ? { items: (await front(lang))[edition] }
            : await request("/api/articles?" + params, undefined, controller.signal);
          if (!Array.isArray(data.items)) throw Error("Edition unavailable");
          if (controller.signal.aborted) return;
          const chunk = forReader(data.items);
          if (part) chunk.sort((a, b) => part.indexOf(a.id) - part.indexOf(b.id));
          rows.push(...chunk);
          cursor += part ? part.length : data.items.length;
          hasMore = saved ? cursor < saved.length : data.items.length === batch;
        } while (cursor < end && hasMore);
        const items = Array.from(
          new Map([...(add ? old.items : []), ...rows].map((a) => [a.id, a])).values(),
        );
        const updated = Date.now();
        if (!add && cacheable)
          save(cacheKey, {
            items: rows.slice(0, batch).filter((a) => a.sensitivityFlag === "normal"),
            updated,
          });
        const nextFeed: Feed = {
          key,
          items,
          loading: false,
          more: hasMore,
          offset: cursor,
          error: false,
          updated,
        };
        feedMemoryCache.set(memKey, { at: updated, feed: nextFeed });
        set(nextFeed);
      } catch {
        if (controller.signal.aborted) return;
        const cached = cacheable ? stored(cacheKey, { items: [] as Article[], updated: 0 }) : null;
        const fallback = cached && Date.now() - cached.updated < 86400000 ? cached : null;
        set({
          ...old,
          key,
          items: old.items.length ? old.items : forReader(fallback?.items || []),
          updated: old.updated || fallback?.updated || 0,
          loading: false,
          error: true,
        });
      } finally {
        busy = false;
      }
    }
    void run(append, Boolean(hit && !isManualRefresh));
    const check = () => {
      if (!document.hidden) void run(false, true);
    };
    const timer = setInterval(check, FEED_CACHE_TTL_MS);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("online", check);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("online", check);
    };
  }, [key, memKey, rawKey, lang, refresh, next, poll, batch, group]);
  const cachedFallback = key ? feedMemoryCache.get(memKey)?.feed : undefined;
  return { ...(!key ? idle : key === feed.key ? feed : cachedFallback ?? blank), loadMore: () => more((v) => v + 1) };
}
