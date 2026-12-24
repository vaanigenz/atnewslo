import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { generateBilingualNewsDraft } from "@/lib/gemini";
import { checkRateLimit, getClientIp, rateLimitResponse, requireEditorOrAdmin } from "@/lib/security";

interface ParsedItem {
  title: string;
  description: string;
  link: string;
  imageUrl: string | null;
  sourceName: string;
  scope: "local" | "state" | "national" | "international";
  category: "Civic" | "Politics" | "Weather" | "Business" | "Tech" | "Sports";
}

// Public official & open RSS feeds (NEVER scrapes paywalled or copyrighted papers)
const PUBLIC_FEEDS: Array<{
  url: string;
  sourceName: string;
  scope: ParsedItem["scope"];
  category: ParsedItem["category"];
}> = [
  {
    url: "https://pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3",
    sourceName: "PIB India (Official)",
    scope: "national",
    category: "Civic"
  },
  {
    url: "https://news.google.com/rss/search?q=Markapur+OR+Prakasam+Andhra+Pradesh&hl=en-IN&gl=IN&ceid=IN:en",
    sourceName: "Google News AP",
    scope: "state",
    category: "Civic"
  },
  {
    url: "https://news.google.com/rss/headlines/section/topic/TECHNOLOGY?hl=en-IN&gl=IN&ceid=IN:en",
    sourceName: "Google News Tech",
    scope: "international",
    category: "Tech"
  }
];

function stripCdata(raw: string): string {
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function getTag(block: string, tag: string): string {
  const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i"));
  return m ? stripCdata(m[1]) : "";
}

function extractImageUrl(block: string): string | null {
  const mediaMatch = block.match(/<(?:media:content|media:thumbnail|enclosure)[^>]+url=["']([^"']+)["']/i);
  if (mediaMatch && /^https?:\/\//i.test(mediaMatch[1])) return mediaMatch[1];
  const imgMatch = block.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (imgMatch && /^https?:\/\//i.test(imgMatch[1])) return imgMatch[1];
  return null;
}

function parseRssItems(xml: string, feed: (typeof PUBLIC_FEEDS)[number], maxItems = 4): ParsedItem[] {
  const items: ParsedItem[] = [];
  const matches = xml.match(/<item[\s\S]*?<\/item>/gi) || [];
  for (const block of matches.slice(0, maxItems)) {
    const title = getTag(block, "title");
    const description = getTag(block, "description") || title;
    const link = getTag(block, "link");
    if (!title || title.length < 8) continue;
    items.push({
      title: title.slice(0, 180),
      description: description.slice(0, 800),
      link,
      imageUrl: extractImageUrl(block),
      sourceName: feed.sourceName,
      scope: feed.scope,
      category: feed.category
    });
  }
  return items;
}

function makeShortCode(): string {
  const chars = "abcdefghijkmnpqrstuvwxyz23456789";
  let out = "";
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

function makeSlug(title: string): string {
  return `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 52)}-${Date.now().toString(36).slice(-4)}`;
}

// Daily/6h cron & manual CMS ingest endpoint (zero cost, saves drafts as 'submitted' for human L1-L3 review!)
export async function GET(req: NextRequest) {
  const auth = req.headers.get("authorization");
  const isManual = req.nextUrl.searchParams.get("manual") === "1";
  const secretOk = Boolean(process.env.CRON_SECRET && auth === `Bearer ${process.env.CRON_SECRET}`);

  if (!secretOk && !isManual) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!secretOk && isManual) {
    const denied = await requireEditorOrAdmin(req);
    if (denied) return denied;
    const rl = checkRateLimit(`cron-manual:${getClientIp(req)}`, 3, 10 * 60_000);
    if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json({ ok: false, error: "Supabase service key not configured." }, { status: 503 });
  }

  const sourceErrors: string[] = [];
  const fetched: ParsedItem[] = [];

  for (const feed of PUBLIC_FEEDS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const res = await fetch(feed.url, {
        headers: { "User-Agent": "ATNewsLo-Newsroom/1.0" },
        signal: controller.signal
      });
      if (!res.ok) {
        sourceErrors.push(`${feed.sourceName}: HTTP ${res.status}`);
        continue;
      }
      const xml = await res.text();
      fetched.push(...parseRssItems(xml, feed, 3));
    } catch {
      sourceErrors.push(`${feed.sourceName}: fetch failed`);
    } finally {
      clearTimeout(timer);
    }
  }

  let inserted = 0;
  let skipped = 0;

  for (const item of fetched.slice(0, 6)) {
    if (item.link) {
      const { data: exists } = await admin
        .from("articles")
        .select("id")
        .eq("source_url", item.link)
        .limit(1);
      if (exists && exists.length > 0) {
        skipped++;
        continue;
      }
    }

    let titleEn = item.title;
    let titleTe = item.title;
    let summaryEn = item.description.slice(0, 480);
    let summaryTe = item.description.slice(0, 480);
    let category = item.category;
    let scope = item.scope;
    let mandalId: string | null = null;
    let sensitivityFlag = "normal";

    // Optional Gemini 60-word bilingual draft (gracefully falls back to raw feed text)
    if (process.env.GEMINI_API_KEY && item.description.length >= 25) {
      try {
        const draft = await generateBilingualNewsDraft(
          `${item.title}\n${item.description}`,
          item.sourceName
        );
        titleEn = draft.title_en;
        titleTe = draft.title_te;
        summaryEn = draft.summary_en;
        summaryTe = draft.summary_te;
        category = draft.category as ParsedItem["category"];
        scope = draft.scope;
        mandalId = draft.mandal_id;
        sensitivityFlag = draft.sensitivity_flag;
      } catch {
        // Keep raw feed text if Gemini rate-limits or errors
      }
    }

    const { error } = await admin.from("articles").insert({
      slug: makeSlug(titleEn),
      short_code: makeShortCode(),
      scope,
      state_id: scope === "local" || scope === "state" ? "ap" : null,
      district_id: scope === "local" ? "markapur" : null,
      mandal_id: scope === "local" ? mandalId : null,
      category,
      title_en: titleEn,
      title_te: titleTe,
      summary_en: summaryEn,
      summary_te: summaryTe,
      source_type: "official_govt",
      source_name: item.sourceName,
      source_url: item.link || null,
      image_url: item.imageUrl,
      author_name: "AT@NewsLo Wire",
      author_verified: true,
      sensitivity_flag: sensitivityFlag,
      status: "submitted"
    });

    if (error) {
      skipped++;
    } else {
      inserted++;
    }
  }

  return NextResponse.json({
    ok: true,
    timestamp: new Date().toISOString(),
    fetched: fetched.length,
    inserted,
    skipped,
    sourceErrors,
    note: "New items enter status='submitted' for human L1-L3 approval in /admin."
  });
}
