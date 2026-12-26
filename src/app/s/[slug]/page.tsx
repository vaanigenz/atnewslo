import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSupabaseAdmin } from "@/lib/supabase";
import { mapDbRowToArticle } from "@/lib/articles-repo";
import { BrandLogo } from "@/components/Brand";

export const dynamic = "force-dynamic";

const SITE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://atnewslo.vercel.app";

async function loadArticleBySlug(rawSlug: string) {
  const db = getSupabaseAdmin();
  if (!db) return null;
  const slug = decodeURIComponent(rawSlug).trim();
  if (!slug || slug.startsWith("press:")) return null;

  const { data, error } = await db
    .from("articles")
    .select("*")
    .eq("status", "published")
    .eq("slug", slug)
    .maybeSingle();
  if (error || !data) return null;
  return mapDbRowToArticle(data);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = await loadArticleBySlug(slug);
  if (!article) {
    return {
      title: "AT@NewsLo — Voice of the Local",
      description: "మార్కాపురం, ఆంధ్రప్రదేశ్, తెలంగాణ మరియు జాతీయ తాజా వార్తలు.",
    };
  }
  const title = article.titleTe || article.titleEn;
  const description = (article.summaryTe || article.summaryEn || "").slice(0, 200);
  const url = `${SITE_URL}/s/${encodeURIComponent(article.slug)}`;
  const allowImg = article.imageUrl && article.sensitivityFlag === "normal";

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      url,
      siteName: "AT@NewsLo",
      title,
      description,
      locale: "te_IN",
      publishedTime: article.publishedISO || undefined,
      images: allowImg ? [{ url: article.imageUrl!, alt: title }] : undefined,
    },
    twitter: {
      card: allowImg ? "summary_large_image" : "summary",
      title,
      description,
      images: allowImg ? [article.imageUrl!] : undefined,
    },
  };
}

export default async function SharePreviewPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = await loadArticleBySlug(slug);
  if (!article) notFound();

  const headline = article.titleTe || article.titleEn;
  const body = article.summaryTe || article.summaryEn;
  const showPhoto = Boolean(article.imageUrl && article.sensitivityFlag === "normal");
  const readerUrl = `/?story=${encodeURIComponent(article.slug)}`;

  return (
    <div className="min-h-dvh bg-[#EDF2F9] text-[#10203A] flex flex-col pb-[calc(env(safe-area-inset-bottom)+24px)]">
      <header className="bg-[#062356] text-white border-b-2 border-[#FFD000] px-4 pt-[calc(env(safe-area-inset-top)+10px)] pb-3 min-h-[calc(56px+env(safe-area-inset-top))] flex items-center justify-between">
        <Link href="/">
          <BrandLogo inverted />
        </Link>
        <Link href={readerUrl} className="text-xs font-extrabold text-[#FFD000] whitespace-nowrap">
          Open App →
        </Link>
      </header>

      <main className="flex-1 w-full max-w-xl mx-auto p-4">
        <article className="bg-white rounded-2xl overflow-hidden border border-slate-200 shadow-sm">
          {showPhoto && (
            <img
              src={article.imageUrl!}
              alt={headline}
              className="w-full max-h-80 object-cover bg-[#062356]"
            />
          )}
          <div className="p-5 space-y-3">
            <span className="inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#EDF2F9] text-[#062356]">
              {article.mandalNameTe || article.category}
            </span>
            <h1 className="text-xl font-bold leading-snug text-[#062356]">{headline}</h1>
            {body && <p className="text-[15px] leading-relaxed text-slate-700">{body}</p>}
            <p className="text-xs text-slate-500">
              {article.authorName || article.sourceName} · AT@NewsLo
            </p>
            <div className="pt-2 flex flex-wrap gap-2">
              <Link
                href={readerUrl}
                className="flex-1 min-w-[180px] text-center px-5 py-3 rounded-xl bg-[#062356] text-[#FFD000] text-sm font-extrabold"
              >
                AT@NewsLo లో పూర్తిగా చదవండి →
              </Link>
              <Link
                href="/"
                className="px-4 py-3 rounded-xl border border-slate-300 text-slate-700 text-sm font-bold"
              >
                Home
              </Link>
            </div>
          </div>
        </article>
      </main>
    </div>
  );
}
