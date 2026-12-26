import { NextResponse } from "next/server";
import { cricketMatchProgressScore, isLiveCricketMatch } from "@/lib/editorial-guards";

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

const LIVE_TTL_MS = 120_000; // 2 minutes while a match is actively LIVE
const IDLE_TTL_MS = 900_000; // 15 minutes when no match is live (saves 100 hits/day free quota)
const LIVE_HISTORY_TTL_MS = 6 * 60 * 60 * 1000;

interface CricketPayload {
  ok: true;
  live: boolean;
  liveCount: number;
  tickerEn: string;
  tickerTe: string;
  matches: FormattedCricketMatch[];
  updatedAt: string;
  cachedFallback?: boolean;
  quotaExhausted?: boolean;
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
 * Adaptive server-side cached Live Cricket endpoint:
 *  - Actively LIVE match: 2-minute cache with no extra stale-while-revalidate window
 *  - No live match (or >=90% daily quota used): 15-minute cache (fits safely inside 100 hits/day free tier)
 *  - Anti-regression guard prevents stale CricketData shards from rolling scores backwards
 */
export async function GET() {
  const apiKey = process.env.CRICKETDATA_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { ok: true, live: false, liveCount: 0, tickerEn: "", tickerTe: "", matches: [], updatedAt: new Date().toISOString() },
      { headers: { "Cache-Control": "public, s-maxage=300" } },
    );
  }

  const now = Date.now();
  if (serverCache && now < serverCache.expiresAt) {
    return NextResponse.json(serverCache.payload, {
      headers: { "Cache-Control": `public, s-maxage=${serverCache.ttlSec}, must-revalidate` },
    });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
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
      info?: { hitsToday?: number; hitsLimit?: number };
    };
    if (json?.status === "failure") {
      throw new Error("CricketData failure");
    }
    pruneLiveHistory(now);
    const raw = (Array.isArray(json?.data) ? json.data : []).map((m) => reconcileLiveMatch(m, now));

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

    const hitsToday = typeof json.info?.hitsToday === "number" ? json.info.hitsToday : 0;
    const hitsLimit = typeof json.info?.hitsLimit === "number" && json.info.hitsLimit > 0 ? json.info.hitsLimit : 0;
    const quotaLow = hitsLimit > 0 && hitsToday >= hitsLimit * 0.9;

    const summary = topLive ? formatMatchSummary(topLive) : "";
    const statusTail = topLive?.status ? ` — ${topLive.status}` : "";
    const tickerEn = topLive ? `${summary || topLive.name}${statusTail}`.slice(0, 140) : "";
    const tickerTe = topLive ? `${summary || topLive.name}${statusTail}`.slice(0, 160) : "";

    const ttlMs = hasLive && !quotaLow ? LIVE_TTL_MS : IDLE_TTL_MS;
    const ttlSec = Math.round(ttlMs / 1000);
    const payload: CricketPayload = {
      ok: true,
      live: hasLive,
      liveCount: liveMatches.length,
      tickerEn,
      tickerTe,
      matches: formatted,
      updatedAt: new Date(now).toISOString(),
      ...(quotaLow ? { quotaExhausted: true } : {}),
    };
    serverCache = { expiresAt: now + ttlMs, payload, ttlSec };

    return NextResponse.json(payload, {
      headers: { "Cache-Control": `public, s-maxage=${ttlSec}, must-revalidate` },
    });
  } catch {
    if (serverCache) {
      return NextResponse.json(
        { ...serverCache.payload, cachedFallback: true },
        { headers: { "Cache-Control": "public, s-maxage=120, must-revalidate" } },
      );
    }
    return NextResponse.json(
      { ok: true, live: false, liveCount: 0, tickerEn: "", tickerTe: "", matches: [], updatedAt: new Date().toISOString(), cachedFallback: true },
      { headers: { "Cache-Control": "public, s-maxage=180, must-revalidate" } },
    );
  } finally {
    clearTimeout(timer);
  }
}
