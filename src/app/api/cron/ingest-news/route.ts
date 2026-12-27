import { NextRequest, NextResponse } from "next/server";
import { makeShortCode } from "@/lib/articles-repo";
import { isTelugu } from "@/lib/telugu";
import { getSupabaseAdmin } from "@/lib/supabase";
import { generateBilingualNewsDraft } from "@/lib/gemini";
import { checkRateLimit, getClientIp, rateLimitResponse, requireEditorOrAdmin } from "@/lib/security";
import { DEFAULT_DISTRICT_ID, DEFAULT_STATE_ID } from "@/lib/editorial-guards";
import {
  normalizeHeadlineKey,
  reviewFlag,
  parseRssItems,
  PUBLIC_FEEDS,
  type ParsedRssItem,
} from "@/lib/rss-parser";

function makeSlug(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 52);
  return `${base || "news"}-${Date.now().toString(36).slice(-4)}-${Math.random().toString(36).slice(-2)}`;
}

export const maxDuration = 60;

/**
 * Scheduled cron & manual CMS ingest endpoint.
 *
 * Editorial Policy on auto-publish vs manual review:
 *  - Trusted `official_govt` / `partner_rss` items that are NON-local (`state`, `national`, `international`)
 *    AND `sensitivity_flag === "normal"` auto-publish (`status = "published"`) with source credit & link-out.
 *  - ALL Markapur hyperlocal items (`scope === "local"`), ALL citizen reporter submissions, and ANY
 *    sensitive flag (`politics_election`, `crime_legal`, `health_medical`, `pocso_restricted`, `sensitive_blur`)
 *    ALWAYS enter `status = "submitted"` for human L1/L2/L3 review in `/admin`.
 */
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

  const batches = await Promise.all(
    PUBLIC_FEEDS.map(async (feed) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      try {
        const res = await fetch(feed.url, {
          headers: {
            "User-Agent": "ATNewsLo-Newsroom/1.0 (+https://atnewslo.vercel.app)",
            Accept: "application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8",
          },
          signal: controller.signal,
        });
        if (!res.ok) {
          sourceErrors.push(`${feed.sourceName}: HTTP ${res.status}`);
          return [];
        }
        const xml = await res.text();
        return parseRssItems(xml, feed, 10);
      } catch {
        sourceErrors.push(`${feed.sourceName}: fetch failed`);
        return [];
      } finally {
        clearTimeout(timer);
      }
    }),
  );
  // Interleave sources so the insert budget cannot be consumed by one state.
  const fetched: ParsedRssItem[] = [];
  for (let i = 0; i < 10; i++) for (const batch of batches) if (batch?.[i]) fetched.push(batch[i]);
  if (!fetched.length)
    return NextResponse.json(
      { ok: false, error: "No source stories available", sourceErrors },
      { status: 503 },
    );

  // Load all articles from the full 72-hour RSS lookback window for reliable idempotent deduplication
  const since72h = new Date(Date.now() - 72 * 3600000).toISOString();
  const { data: recentRows, error: readError } = await admin
    .from("articles")
    .select("source_url,title_en,title_te")
    .gte("created_at", since72h)
    .order("created_at", { ascending: false });

  if (readError) return NextResponse.json({ ok: false, error: "Cannot check duplicates." }, { status: 503 });
  const existingUrls = new Set<string>();
  const existingTitles = new Set<string>();
  for (const row of recentRows || []) {
    if (row.source_url) existingUrls.add(row.source_url);
    if (row.title_en) existingTitles.add(normalizeHeadlineKey(row.title_en));
    if (row.title_te) existingTitles.add(normalizeHeadlineKey(row.title_te));
  }

  let inserted = 0;
  let autoPublished = 0;
  let queuedForReview = 0;
  let skipped = 0;
  let failed = 0;
  let withPhoto = 0;
  let aiDrafted = 0;
  let attempts = 0;
  const MAX_PER_RUN = 60;
  const MAX_GEMINI_PER_RUN = 12;
  const GEMINI_BUDGET_MS = 25_000;
  const startedAt = Date.now();

  for (const item of fetched) {
    if (inserted >= MAX_PER_RUN || Date.now() - startedAt > 45000) break;
    if (
      !item.imageUrl ||
      !/^https:\/\//i.test(item.imageUrl) ||
      !/^https:\/\/[^/]+\//i.test(item.link) ||
      !item.publishedAt ||
      Date.parse(item.publishedAt) > Date.now() ||
      Date.parse(item.publishedAt) < Date.now() - 72 * 3600000
    ) {
      skipped++;
      continue;
    }
    const titleKey = normalizeHeadlineKey(item.title);
    if ((item.link && existingUrls.has(item.link)) || (titleKey && existingTitles.has(titleKey))) {
      skipped++;
      continue;
    }

    let titleEn = item.title;
    let titleTe = item.title;
    const headlineOnly = item.sourceName.startsWith("TV9 Telugu");
    let summaryEn = headlineOnly
      ? "Read the original report in Telugu at TV9 Telugu."
      : item.description.slice(0, 240);
    let summaryTe = headlineOnly ? "పూర్తి కథనాన్ని టీవీ9 తెలుగులో చదవండి." : summaryEn;
    let category = item.category;
    const scope = item.scope;
    let mandalId: string | null = item.mandalId;
    let sensitivityFlag: string = reviewFlag(item.title + " " + item.description);
    let review = false;

    // Optional Gemini 60-word bilingual draft (capped + time-budgeted to avoid serverless timeouts)
    if (
      process.env.GEMINI_API_KEY &&
      item.description.length >= 25 &&
      attempts < MAX_GEMINI_PER_RUN &&
      Date.now() - startedAt < GEMINI_BUDGET_MS
    ) {
      try {
        attempts++;
        const draft = await generateBilingualNewsDraft(`${item.title}\n${item.description}`, item.sourceName);
        aiDrafted++;
        titleEn = draft.title_en;
        titleTe = draft.title_te;
        summaryEn = draft.summary_en;
        summaryTe = draft.summary_te;
        category = draft.category as ParsedRssItem["category"];
        // Keep source geography authoritative. AI cannot move an article into another edition.
        if (scope === "local") mandalId = item.mandalId || draft.mandal_id;
        if (sensitivityFlag === "normal") sensitivityFlag = draft.sensitivity_flag;
        const checks = draft.safety_ticks;
        review =
          !checks.source_grounded ||
          !checks.defamation_clear ||
          !checks.pocso_clear ||
          checks.requires_human_l2_l3 ||
          ["Crime", "Politics", "Health"].includes(category) ||
          draft.scope === "local";
      } catch {
        // Keep the publisher attribution and rule-based review flag on model failure.
      }
    }

    const shouldAutoPublish =
      process.env.REVIEW_ALL_IMPORTS !== "true" &&
      scope !== "local" &&
      !review &&
      sensitivityFlag === "normal" &&
      (item.sourceType === "official_govt" || item.sourceType === "partner_rss");
    const nowIso = new Date().toISOString();

    const { error } = await admin.from("articles").insert({
      slug: makeSlug(titleEn),
      short_code: makeShortCode(),
      scope,
      state_id: scope === "local" ? DEFAULT_STATE_ID : scope === "state" ? item.stateId : null,
      district_id: scope === "local" ? DEFAULT_DISTRICT_ID : null,
      mandal_id: scope === "local" ? mandalId : null,
      category,
      title_en: titleEn,
      // A missing translation is retried separately. Never label the English original as Telugu.
      title_te: isTelugu(titleTe) ? titleTe : "",
      summary_en: summaryEn,
      summary_te: isTelugu(summaryTe) ? summaryTe : "",
      source_type: item.sourceType,
      source_name: item.sourceName,
      source_url: item.link || null,
      image_url: item.imageUrl,
      author_name: "AT@NewsLo Wire",
      author_verified: true,
      sensitivity_flag: sensitivityFlag,
      status: shouldAutoPublish ? "published" : "submitted",
      published_at: shouldAutoPublish ? item.publishedAt : null,
      l3_published_at: shouldAutoPublish ? nowIso : null,
    });

    if (error) {
      failed++;
    } else {
      inserted++;
      if (shouldAutoPublish) autoPublished++;
      else queuedForReview++;
      if (item.imageUrl) withPhoto++;
      if (item.link) existingUrls.add(item.link);
      if (titleKey) existingTitles.add(titleKey);
    }
  }

  const hardFail = inserted === 0 && failed > 0;
  return NextResponse.json(
    {
      ok: failed === 0,
      partial: inserted > 0 && failed > 0,
      failed,
      timestamp: new Date().toISOString(),
      fetched: fetched.length,
      inserted,
      autoPublished,
      queuedForReview,
      aiDrafted,
      withPhoto,
      skipped,
      sourceErrors,
      note: "Local and sensitive items await review.",
    },
    { status: hardFail ? 503 : 200 },
  );
}
