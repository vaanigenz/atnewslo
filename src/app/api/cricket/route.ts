import { NextResponse } from "next/server";
import { cricketMatchProgressScore, isLiveCricketMatch, localizeCricketTextTe, parseCricinfoLiveRss } from "@/lib/editorial-guards";

interface CricScore {
  r?: number;
  w?: number;
  o?: number;
  inning?: string;
}

interface CricMatch {
  id?: string;
  name?: string;
  matchType?: string;
  status?: string;
  matchStarted?: boolean;
  matchEnded?: boolean;
  teams?: string[];
  teamInfo?: Array<{ name?: string; shortname?: string }>;
  score?: CricScore[];
}

export interface FormattedCricketMatch {
  id: string;
  name: string;
  matchType: string;
  status: string;
  summary: string;
  summaryTe?: string;
  statusTe?: string;
  isLive: boolean;
}

function formatMatchSummary(m: CricMatch): string {
  if (Array.isArray(m.score) && m.score.length > 0) {
    const parts = m.score.slice(0, 2).map((s) => {
      const label = (s.inning || "")
        .replace(/Inning\s*\d*/i, "")
        .trim()
        .slice(0, 14);
      const runs = typeof s.r === "number" ? s.r : 0;
      const wkts = typeof s.w === "number" ? s.w : 0;
      const ov = typeof s.o === "number" ? ` (${s.o})` : "";
      return `${label ? `${label} ` : ""}${runs}/${wkts}${ov}`;
    });
    return parts.join(" · ");
  }
  return m.status || m.name || "";
}

function pickTopMatch(matches: CricMatch[]): CricMatch | null {
  if (matches.length === 0) return null;
  const score = (m: CricMatch) => {
    const text = `${m.name || ""} ${(m.teams || []).join(" ")}`.toLowerCase();
    let pts = 0;
    if (m.matchStarted && !m.matchEnded) pts += 10;
    if (Array.isArray(m.score) && m.score.length > 0) pts += 4;
    if (text.includes("india") || text.includes("ind ") || text.includes("andhra") || text.includes("ipl")) pts += 6;
    if ((m.matchType || "").toLowerCase() === "t20") pts += 2;
    return pts;
  };
  return [...matches].sort((a, b) => score(b) - score(a))[0] || null;
}

const LIVE_TTL_MS = 60_000; // 60 seconds while a match is LIVE (Cricinfo RSS has no daily quota)
const IDLE_TTL_MS = 180_000; // 3 minutes when idle
const CRICDATA_LIVE_TTL_MS = 120_000; // Fallback CricketData quota protection (100 hits/day)
const CRICDATA_IDLE_TTL_MS = 900_000;
const LIVE_HISTORY_TTL_MS = 6 * 60 * 60 * 1000;
const CRICINFO_RSS_URL = "https://static.cricinfo.com/rss/livescores.xml";

interface CricketPayload {
  ok: true;
  live: boolean;
  liveCount: number;
  tickerEn: string;
  tickerTe: string;
  matches: FormattedCricketMatch[];
  updatedAt: string;
  source?: "cricinfo_rss" | "cricketdata";
  cachedFallback?: boolean;
  quotaExhausted?: boolean;
  meta?: {
    rawCount: number;
    totalRows: number;
    hitsToday: number;
    hitsLimit: number;
  };
}

let serverCache: { expiresAt: number; payload: CricketPayload; ttlSec: number } | null = null;
const bestLiveById = new Map<string, { progress: number; match: CricMatch; seenAt: number }>();

function reconcileLiveMatch(m: CricMatch, now: number): CricMatch {
  const id = m.id;
  if (!id) return m;
  if (m.matchEnded === true) {
    bestLiveById.delete(id);
    return m;
  }
  if (!isLiveCricketMatch(m)) return m;
  const progress = cricketMatchProgressScore(m);
  const prev = bestLiveById.get(id);
  if (prev && now - prev.seenAt < LIVE_HISTORY_TTL_MS && progress < prev.progress) {
    // Upstream CricketData CDN occasionally returns an older shard; keep the further-progressed live score.
    return prev.match;
  }
  bestLiveById.set(id, { progress, match: m, seenAt: now });
  return m;
}

function pruneLiveHistory(now: number) {
  bestLiveById.forEach((entry, id) => {
    if (now - entry.seenAt > LIVE_HISTORY_TTL_MS) bestLiveById.delete(id);
  });
}

/**
 * Real-time Live Cricket endpoint (₹0 forever):
 *  1. Primary: Official ESPNcricinfo live scores RSS (`static.cricinfo.com/rss/livescores.xml`)
 *     - Zero API key, zero 100-hits/day quota, updates continuously (60s live cache)
 *  2. Fallback: CricketData.org API (only when Cricinfo RSS fails), with pagination,
 *     anti-regression guard, and 90% daily quota backoff.
 */
export async function GET() {
  const now = Date.now();
  if (serverCache && now < serverCache.expiresAt) {
    return NextResponse.json(serverCache.payload, {
      headers: { "Cache-Control": `public, s-maxage=${serverCache.ttlSec}, must-revalidate` },
    });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    // 1. Primary: Official ESPNcricinfo RSS (unlimited free live scores)
    try {
      const rssRes = await fetch(CRICINFO_RSS_URL, {
        cache: "no-store",
        signal: controller.signal,
        headers: { Accept: "application/rss+xml, application/xml, text/xml" },
      });
      if (rssRes.ok) {
        const xml = await rssRes.text();
        const parsed = parseCricinfoLiveRss(xml);
        if (parsed.length > 0) {
          const liveMatches = parsed.filter((m) => m.isLive);
          const hasLive = liveMatches.length > 0;
          const topLive = liveMatches[0] || null;
          const ttlMs = hasLive ? LIVE_TTL_MS : IDLE_TTL_MS;
          const ttlSec = Math.round(ttlMs / 1000);
          const payload: CricketPayload = {
            ok: true,
            live: hasLive,
            liveCount: liveMatches.length,
            tickerEn: topLive ? topLive.summary.slice(0, 140) : "",
            tickerTe: topLive ? localizeCricketTextTe(topLive.summary).slice(0, 160) : "",
            matches: parsed.slice(0, 8).map((m) => ({
              ...m,
              summaryTe: localizeCricketTextTe(m.summary),
              statusTe: localizeCricketTextTe(m.status),
            })),
            updatedAt: new Date(now).toISOString(),
            source: "cricinfo_rss",
          };
          serverCache = { expiresAt: now + ttlMs, payload, ttlSec };
          return NextResponse.json(payload, {
            headers: { "Cache-Control": `public, s-maxage=${ttlSec}, must-revalidate` },
          });
        }
      }
    } catch {
      // Fall through to CricketData fallback below
    }

    // 2. Fallback: CricketData.org API (only used if Cricinfo RSS is unreachable or empty)
    const apiKey = process.env.CRICKETDATA_API_KEY?.trim();
    if (!apiKey) {
      throw new Error("No cricket fallback configured");
    }

    const res = await fetch(
      `https://api.cricapi.com/v1/currentMatches?apikey=${encodeURIComponent(apiKey)}&offset=0`,
      { cache: "no-store", signal: controller.signal },
    );
    if (!res.ok) {
      throw new Error(`CricketData HTTP ${res.status}`);
    }
    const json = (await res.json()) as {
      status?: string;
      data?: CricMatch[];
      info?: { hitsToday?: number; hitsLimit?: number; totalRows?: number };
    };
    if (json?.status === "failure") {
      throw new Error("CricketData failure");
    }
    const combined = Array.isArray(json?.data) ? json.data : [];
    const hitsToday = typeof json.info?.hitsToday === "number" ? json.info.hitsToday : 0;
    const hitsLimit = typeof json.info?.hitsLimit === "number" && json.info.hitsLimit > 0 ? json.info.hitsLimit : 0;
    const totalRows = typeof json.info?.totalRows === "number" ? json.info.totalRows : combined.length;
    const quotaLow = hitsLimit > 0 && hitsToday >= hitsLimit * 0.9;

    const page1HasLive = combined.some((m) => isLiveCricketMatch(m));
    let finalHitsToday = hitsToday;
    if (!page1HasLive && totalRows > combined.length && !quotaLow) {
      try {
        const res2 = await fetch(
          `https://api.cricapi.com/v1/currentMatches?apikey=${encodeURIComponent(apiKey)}&offset=${combined.length}`,
          { cache: "no-store", signal: controller.signal },
        );
        if (res2.ok) {
          const json2 = (await res2.json()) as {
            status?: string;
            data?: CricMatch[];
            info?: { hitsToday?: number };
          };
          if (json2?.status !== "failure" && Array.isArray(json2?.data)) {
            const seen = new Set(combined.map((m) => m.id).filter(Boolean));
            for (const m of json2.data) {
              if (!m.id || !seen.has(m.id)) combined.push(m);
            }
            if (typeof json2.info?.hitsToday === "number") finalHitsToday = json2.info.hitsToday;
          }
        }
      } catch {
        // Keep page 1 results if page 2 times out
      }
    }

    pruneLiveHistory(now);
    const raw = combined.map((m) => reconcileLiveMatch(m, now));

    const formatted: FormattedCricketMatch[] = raw
      .map((m, i) => ({
        id: m.id || `m-${i}`,
        name: m.name || "Cricket Match",
        matchType: (m.matchType || "").toUpperCase(),
        status: m.status || "",
        summary: formatMatchSummary(m),
        isLive: isLiveCricketMatch(m),
      }))
      .sort((a, b) => Number(b.isLive) - Number(a.isLive))
      .slice(0, 8);

    const liveMatches = formatted.filter((m) => m.isLive);
    const liveRaw = raw.filter((m) => isLiveCricketMatch(m));
    const topLive = pickTopMatch(liveRaw);
    const hasLive = liveMatches.length > 0;

    const finalQuotaLow = hitsLimit > 0 && finalHitsToday >= hitsLimit * 0.9;

    const summary = topLive ? formatMatchSummary(topLive) : "";
    const statusTail = topLive?.status ? ` — ${topLive.status}` : "";
    const tickerEn = topLive ? `${summary || topLive.name}${statusTail}`.slice(0, 140) : "";
    const tickerTe = topLive ? localizeCricketTextTe(`${summary || topLive.name}${statusTail}`).slice(0, 160) : "";

    const ttlMs = hasLive && !finalQuotaLow ? CRICDATA_LIVE_TTL_MS : CRICDATA_IDLE_TTL_MS;
    const ttlSec = Math.round(ttlMs / 1000);
    const payload: CricketPayload = {
      ok: true,
      live: hasLive,
      liveCount: liveMatches.length,
      tickerEn,
      tickerTe,
      matches: formatted,
      updatedAt: new Date(now).toISOString(),
      source: "cricketdata",
      meta: { rawCount: raw.length, totalRows, hitsToday: finalHitsToday, hitsLimit },
      ...(finalQuotaLow ? { quotaExhausted: true } : {}),
    };
    serverCache = { expiresAt: now + ttlMs, payload, ttlSec };

    return NextResponse.json(payload, {
      headers: { "Cache-Control": `public, s-maxage=${ttlSec}, must-revalidate` },
    });
  } catch {
    if (serverCache) {
      return NextResponse.json(
        { ...serverCache.payload, cachedFallback: true },
        { headers: { "Cache-Control": "public, s-maxage=60, must-revalidate" } },
      );
    }
    return NextResponse.json(
      { ok: true, live: false, liveCount: 0, tickerEn: "", tickerTe: "", matches: [], updatedAt: new Date().toISOString(), cachedFallback: true },
      { headers: { "Cache-Control": "public, s-maxage=60, must-revalidate" } },
    );
  } finally {
    clearTimeout(timer);
  }
}
