import { NextResponse } from "next/server";
import { districtLinks } from "@/lib/rss-parser";

export const dynamic = "force-dynamic";

async function load(query: string, locale: string) {
  const url =
    "https://news.google.com/rss/search?q=" +
    encodeURIComponent("(" + query + ") when:7d") +
    "&hl=" +
    locale +
    "&gl=IN&ceid=IN:" +
    locale.slice(0, 2);
  const response = await fetch(url, { signal: AbortSignal.timeout(5500), next: { revalidate: 900 } });
  if (!response.ok) throw Error("Feed unavailable");
  return districtLinks(await response.text());
}

export async function GET() {
  const sources = await Promise.allSettled([
    load("మార్కాపురం OR గిద్దలూరు OR మార్కాపురం జిల్లా", "te"),
    load("Markapuram OR Markapur OR Giddalur", "en-IN"),
  ]);
  if (sources.every((s) => s.status === "rejected")) return NextResponse.json({ ok: false }, { status: 503 });
  const links = sources.flatMap((s) => (s.status === "fulfilled" ? s.value : []));
  const items = Array.from(new Map(links.map((item) => [item.url, item])).values())
    .sort((a, b) => b.published.localeCompare(a.published))
    .slice(0, 24);
  return NextResponse.json(
    { ok: true, items },
    { headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=300" } },
  );
}
