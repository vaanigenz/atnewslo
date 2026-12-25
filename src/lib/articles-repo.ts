import { MARKAPUR_MANDALS } from "./markapur-data";
import { SAMPLE_ARTICLES } from "./demo-data";
import { DEFAULT_DISTRICT_ID } from "./editorial-guards";
import { getSupabaseAdmin, isSupabaseConfigured } from "./supabase";
import type { Article, ArticleStatus, Scope, SensitivityFlag, SourceType } from "./types";

interface DbArticleRow {
  id: string;
  slug: string;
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
      ? "Andhra Pradesh"
      : row.scope === "national"
        ? "India"
        : row.scope === "international"
          ? "World"
          : "Markapur";
  return {
    id: row.id,
    shortCode: row.short_code || row.id.slice(0, 6),
    slug: row.slug,
    scope: row.scope,
    districtId: row.district_id || DEFAULT_DISTRICT_ID,
    mandalId: row.mandal_id || null,
    mandalNameEn: mandal?.nameEn || fallbackName,
    mandalNameTe: mandal?.nameTe || fallbackName,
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
    sourceUrl: row.source_url || undefined,
    // Keep empty string when no photo exists so UI renders a calm branded fallback card instead of repeated stock photos
    imageUrl: row.image_url || "",
    videoUrl: row.video_url || undefined,
    authorId: row.author_id || "desk",
    authorName: row.author_name || "AT@NewsLo Desk",
    authorRole: mandal ? `Verified Reporter · ${mandal.nameEn}` : "AT@NewsLo Bureau",
    authorVerified: Boolean(row.author_verified),
    sensitivityFlag: row.sensitivity_flag,
    status: row.status,
    isBreaking: Boolean(row.is_breaking),
    views: row.views_count || 0,
    likes: row.likes_count || 0,
    dislikes: row.dislikes_count || 0,
    shares: row.shares_count || 0,
    publishedAt: relativeTime(row.published_at || row.created_at)
  };
}

/** Loads published stories from Supabase; falls back cleanly to SAMPLE_ARTICLES when empty/unconfigured. */
export async function loadPublishedArticles(): Promise<Article[]> {
  if (!isSupabaseConfigured()) return SAMPLE_ARTICLES;
  const admin = getSupabaseAdmin();
  if (!admin) return SAMPLE_ARTICLES;

  try {
    const { data, error } = await admin
      .from("articles")
      .select("*")
      .eq("status", "published")
      .order("published_at", { ascending: false })
      .limit(80);

    if (error || !data || data.length === 0) return SAMPLE_ARTICLES;
    return (data as DbArticleRow[]).map(mapDbRowToArticle);
  } catch {
    return SAMPLE_ARTICLES;
  }
}
