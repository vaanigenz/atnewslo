import { NextResponse } from "next/server";
import { isLiveCricketMatch } from "@/lib/editorial-guards";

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

const LIVE_TTL_MS = 180_000; // 3 minutes while a match is actively LIVE
const IDLE_TTL_MS = 900_000; // 15 minutes when no match is live (saves 100 hits/day free quota)

interface CricketPayload {
  ok: true;
  live: boolean;
  liveCount: number;
  tickerEn: string;
  tickerTe: string;
  matches: FormattedCricketMatch[];
  updatedAt: string;
  cachedFallback?: boolean;
}

let serverCache: { expiresAt: number; payload: CricketPayload; ttlSec: number } | null = null;

/**
 * Adaptive server-side cached Live Cricket endpoint:
 *  - Actively LIVE match: 3-minute cache (cuts delay from 15-20 min down to ~3 min)
 *  - No live match: 15-minute cache (fits safely inside CricketData.org's 100 hits/day free tier)
 */
export async function GET() {
  const apiKey = process.env.CRICKETDATA_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { ok: true, live: false, liveCount: 0, tickerEn: "", tickerTe: "", matches: [], updatedAt: new Date().toISOString() },
      { headers: { "Cache-Control": "public, s-maxage=300" } },
    );
  }

  if (serverCache && Date.now() < serverCache.expiresAt) {
    return NextResponse.json(serverCache.payload, {
      headers: { "Cache-Control": `public, s-maxage=${serverCache.ttlSec}, stale-while-revalidate=60` },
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
    const json = (await res.json()) as { status?: string; data?: CricMatch[] };
    if (json?.status === "failure") {
      throw new Error("CricketData failure");
    }
    const raw = Array.isArray(json?.data) ? json.data : [];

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

    const summary = topLive ? formatMatchSummary(topLive) : "";
    const statusTail = topLive?.status ? ` — ${topLive.status}` : "";
    const tickerEn = topLive ? `${summary || topLive.name}${statusTail}`.slice(0, 140) : "";
    const tickerTe = topLive ? `${summary || topLive.name}${statusTail}`.slice(0, 160) : "";

    const ttlMs = hasLive ? LIVE_TTL_MS : IDLE_TTL_MS;
    const ttlSec = Math.round(ttlMs / 1000);
    const payload: CricketPayload = {
      ok: true,
      live: hasLive,
      liveCount: liveMatches.length,
      tickerEn,
      tickerTe,
      matches: formatted,
      updatedAt: new Date().toISOString(),
    };
    serverCache = { expiresAt: Date.now() + ttlMs, payload, ttlSec };

    return NextResponse.json(payload, {
      headers: { "Cache-Control": `public, s-maxage=${ttlSec}, stale-while-revalidate=60` },
    });
  } catch {
    if (serverCache) {
      return NextResponse.json(
        { ...serverCache.payload, cachedFallback: true },
        { headers: { "Cache-Control": "public, s-maxage=120" } },
      );
    }
    return NextResponse.json(
      { ok: true, live: false, liveCount: 0, tickerEn: "", tickerTe: "", matches: [], updatedAt: new Date().toISOString(), cachedFallback: true },
      { headers: { "Cache-Control": "public, s-maxage=180" } },
    );
  } finally {
    clearTimeout(timer);
  }
}
