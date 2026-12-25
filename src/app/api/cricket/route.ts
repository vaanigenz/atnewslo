import { NextResponse } from "next/server";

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

/**
 * Server-side 15-minute cached Live Cricket endpoint (max 96 hits/day across ALL users).
 * Fits comfortably inside CricketData.org's 100 hits/day free tier.
 */
export async function GET() {
  const apiKey = process.env.CRICKETDATA_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { ok: true, live: false, tickerEn: "", tickerTe: "", matches: [] },
      { headers: { "Cache-Control": "public, s-maxage=300" } }
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(
      `https://api.cricapi.com/v1/currentMatches?apikey=${encodeURIComponent(apiKey)}&offset=0`,
      { next: { revalidate: 900 }, signal: controller.signal }
    );
    if (!res.ok) {
      throw new Error(`CricketData HTTP ${res.status}`);
    }
    const json = (await res.json()) as { status?: string; data?: CricMatch[] };
    const raw = Array.isArray(json?.data) ? json.data : [];
    const top = pickTopMatch(raw);

    const formatted: FormattedCricketMatch[] = raw.slice(0, 6).map((m, i) => ({
      id: m.id || `m-${i}`,
      name: m.name || "Cricket Match",
      matchType: (m.matchType || "").toUpperCase(),
      status: m.status || "",
      summary: formatMatchSummary(m),
      isLive: Boolean(m.matchStarted && !m.matchEnded)
    }));

    const summary = top ? formatMatchSummary(top) : "";
    const statusTail = top?.status ? ` — ${top.status}` : "";
    const tickerEn = top ? `CRICKET: ${summary || top.name}${statusTail}`.slice(0, 140) : "";
    const tickerTe = top ? `క్రికెట్: ${summary || top.name}${statusTail}`.slice(0, 160) : "";

    return NextResponse.json(
      {
        ok: true,
        live: Boolean(top),
        tickerEn,
        tickerTe,
        matches: formatted,
        updatedAt: new Date().toISOString()
      },
      { headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=300" } }
    );
  } catch {
    return NextResponse.json(
      { ok: true, live: false, tickerEn: "", tickerTe: "", matches: [], cachedFallback: true },
      { headers: { "Cache-Control": "public, s-maxage=300" } }
    );
  } finally {
    clearTimeout(timer);
  }
}
