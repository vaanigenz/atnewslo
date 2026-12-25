import { NextRequest, NextResponse } from "next/server";
import { GET as articles } from "../articles/route";

// Build previews from the published-only handler. Never forward cookies, credentials or user filters.
const editions = ["all", "local", "ap", "ts", "india", "breaking", "video"];

export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const lang = params.get("lang");
  if ((lang !== "te" && lang !== "en") || params.size !== 1)
    return NextResponse.json({ ok: false }, { status: 400 });

  const results = await Promise.all(
    editions.map(async (edition) => {
      const limit = edition === "breaking" ? 2 : 8;
      const url = new URL("/api/articles", req.url);
      url.search = new URLSearchParams({ edition, lang, limit: String(limit) }).toString();
      const response = await articles(new NextRequest(url));
      return [edition, response.ok ? (await response.json()).items : null] as const;
    }),
  );
  const complete = results.every(([, items]) => Array.isArray(items));
  return NextResponse.json(
    { ok: true, editions: Object.fromEntries(results) },
    {
      headers: complete
        ? {
            "Cache-Control": "public, max-age=30, must-revalidate",
            "Vercel-CDN-Cache-Control": "public, s-maxage=120",
          }
        : { "Cache-Control": "private, no-store" },
    },
  );
}
