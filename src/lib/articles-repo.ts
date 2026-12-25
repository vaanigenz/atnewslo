import { MARKAPUR_MANDALS } from "./markapur-data";

import { DEFAULT_DISTRICT_ID } from "./editorial-guards";

import type { Article, ArticleStatus, Scope, SensitivityFlag, SourceType } from "./types";

export function makeShortCode(): string {
  const chars = "abcdefghijkmnpqrstuvwxyz23456789";
  let out = "";
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

interface DbArticleRow {
  id: string;
  slug: string;
  state_id?: string | null;
  short_code?: string | null;
  scope: Scope;
  district_id?: string | null;
  mandal_id?: string | null;
  category: string;
  title_en: string;
  title_te: string;
  summary_en: string;
  summary_te: string;
  source_type?: SourceType;
  source_name: string;
  source_url?: string | null;
  image_url?: string | null;
  video_url?: string | null;
  author_id?: string | null;
  author_name?: string | null;
  author_verified?: boolean | null;
  sensitivity_flag: SensitivityFlag;
  status: ArticleStatus;
  is_breaking?: boolean | null;
  views_count?: number | null;
  likes_count?: number | null;
  dislikes_count?: number | null;
  shares_count?: number | null;
  published_at?: string | null;
  created_at?: string | null;
}

function relativeTime(iso?: string | null): string {
  if (!iso) return "Just now";
  const mins = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export function mapDbRowToArticle(row: DbArticleRow): Article {
  const mandal = row.mandal_id ? MARKAPUR_MANDALS.find((m) => m.id === row.mandal_id) : null;
  const fallbackName =
    row.scope === "state"
      ? row.state_id === "ts"
        ? "Telangana"
        : "Andhra Pradesh"
      : row.scope === "national"
        ? "India"
        : row.scope === "international"
          ? "World"
          : "Markapur";
  return {
    id: row.id,
    stateId: row.state_id,
    publishedISO: row.published_at || row.created_at || undefined,
    shortCode: row.short_code || undefined,
    slug: row.slug,
    scope: row.scope,
    districtId: row.district_id || DEFAULT_DISTRICT_ID,
    mandalId: row.mandal_id || null,
    mandalNameEn: mandal?.nameEn || fallbackName,
    mandalNameTe:
      mandal?.nameTe ||
      {
        India: "జాతీయం",
        Telangana: "తెలంగాణ",
        "Andhra Pradesh": "ఆంధ్రప్రదేశ్",
        Markapur: "మార్కాపురం",
        World: "ప్రపంచం",
      }[fallbackName],
    category: row.category,
    tagLabel: row.is_breaking
      ? "Breaking"
      : row.sensitivity_flag === "politics_election"
        ? "Fact-Check"
        : undefined,
    titleEn: row.title_en,
    titleTe: row.title_te,
    summaryEn: row.summary_en,
    summaryTe: row.summary_te,
    sourceType: row.source_type || "official_govt",
    sourceName: row.source_name,
    sourceUrl: safeUrl(row.source_url),
    // Keep empty string when no photo exists so UI renders a calm branded fallback card instead of repeated stock photos
    imageUrl: safeUrl(row.image_url) || "",
    videoUrl: safeUrl(row.video_url),
    authorId: "desk",
    authorName: row.author_name || "AT@NewsLo Desk",
    authorRole: mandal ? `Reporter · ${mandal.nameEn}` : "AT@NewsLo Bureau",
    authorVerified: Boolean(row.author_verified),
    sensitivityFlag: row.sensitivity_flag,
    status: row.status,
    isBreaking: Boolean(row.is_breaking),
    views: row.views_count || 0,
    likes: row.likes_count || 0,
    dislikes: row.dislikes_count || 0,
    shares: row.shares_count || 0,
    publishedAt: relativeTime(row.published_at || row.created_at),
  };
}

function safeUrl(raw?: string | null) {
  if (!raw) return;
  try {
    const url = new URL(raw);
    if (url.protocol === "https:" && !url.username && !url.password) return url.href;
  } catch {
    /* unusable publisher URL */
  }
}
