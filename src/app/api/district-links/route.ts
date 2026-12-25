import { NextResponse } from "next/server";
import { attachPublisherPhotos, districtLinks } from "@/lib/rss-parser";

export const dynamic = "force-dynamic";

async function load(query: string, locale: string) {
  const url =
    "https://news.google.com/rss/search?q=" +
    encodeURIComponent("(" + query + ") when:7d") +
    "&hl=" +
    locale +
    "&gl=IN&ceid=IN:" +
    locale.slice(0, 2);
  const response = await fetch(url, { signal: AbortSignal.timeout(5500), next: { revalidate: 300 } });
  if (!response.ok) throw Error("Feed unavailable");
  return districtLinks(await response.text());
}

async function tagPage(tag: string, page: number) {
  const url = "https://www.hmtvlive.com/tags/" + tag + (page === 1 ? "" : "/page-" + page);
  const res = await fetch(url, {
    signal: AbortSignal.timeout(4000),
    redirect: "error",
    next: { revalidate: page === 1 ? 300 : 3600 },
  });
  if (!res.ok) throw Error("Publisher unavailable");
  return res.text();
}
export async function GET() {
  const sources = await Promise.allSettled([
    load("మార్కాపురం OR గిద్దలూరు OR మార్కాపురం జిల్లా", "te"),
    load("Markapuram OR Markapur OR Giddalur", "en-IN"),
  ]);
  if (sources.every((s) => s.status === "rejected")) return NextResponse.json({ ok: false }, { status: 503 });
  const links = sources.flatMap((s) => (s.status === "fulfilled" ? s.value : []));
  const headlines = Array.from(new Map(links.map((item) => [item.url, item])).values())
    .sort((a, b) => b.published.localeCompare(a.published))
    .slice(0, 80);
  const tags = new Set(
    headlines
      .filter((h) => h.outlet === "HMTV")
      .map((h) =>
        h.mandal === "giddalur" ? "giddalur" : h.mandal === "kanigiri" ? "kanigiri" : "markapuram",
      ),
  );
  const pages = await Promise.allSettled(
    [...tags].flatMap((tag) =>
      Array.from({ length: tag === "markapuram" ? 5 : tag === "giddalur" ? 2 : 1 }, (_, i) =>
        tagPage(tag, i + 1),
      ),
    ),
  );
  const items = attachPublisherPhotos(
    headlines,
    pages.flatMap((p) => (p.status === "fulfilled" ? [p.value] : [])),
  );
  return NextResponse.json(
    { ok: true, items, checkedAt: Date.now(), partial: sources.some((s) => s.status === "rejected") },
    { headers: { "Cache-Control": "public, max-age=30, s-maxage=180, stale-while-revalidate=30" } },
  );
}
