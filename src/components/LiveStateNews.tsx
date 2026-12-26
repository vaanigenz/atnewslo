"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, RefreshCw } from "lucide-react";
import { hasEnglishHeadline, hasTeluguScript } from "@/lib/editorial-guards";
import { useAutoTranslate, type TranslatableInput } from "./useAutoTranslate";
import type { LiveNewsArticle, LiveNewsResponse, NewsStateFilter } from "@/lib/telugu-news";

const STATE_OPTIONS: Array<{ key: NewsStateFilter; en: string; te: string }> = [
  { key: "all", en: "All", te: "అన్నీ" },
  { key: "telangana", en: "Telangana", te: "తెలంగాణ" },
  { key: "andhra", en: "Andhra Pradesh", te: "ఆంధ్రప్రదేశ్" }
];

function formatRelative(iso: string, te: boolean): string {
  const mins = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 60000));
  if (!Number.isFinite(mins) || mins < 1) return te ? "ఇప్పుడే" : "Just now";
  if (mins < 60) return te ? `${mins} ని. క్రితం` : `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return te ? `${hrs} గం. క్రితం` : `${hrs}h ago`;
  return te ? `${Math.floor(hrs / 24)} రో. క్రితం` : `${Math.floor(hrs / 24)}d ago`;
}

export function LiveStateNews({
  te = true,
  limit = 10
}: {
  te?: boolean;
  lite?: boolean;
  limit?: number;
}) {
  const [state, setState] = useState<NewsStateFilter>("all");
  const [items, setItems] = useState<LiveNewsArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attribution, setAttribution] = useState<LiveNewsResponse["attribution"]>(null);
  const [brokenIds, setBrokenIds] = useState<Record<string, true>>({});
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    fetch(`/api/news?state=${state}&limit=${limit}`, { signal: controller.signal })
      .then((res) => res.json())
      .then((data: LiveNewsResponse) => {
        if (controller.signal.aborted) return;
        if (data?.ok && Array.isArray(data.articles)) {
          setItems(data.articles.filter((a) => Boolean(a.image && /^https:\/\//i.test(a.image))));
          setBrokenIds({});
          setAttribution(data.attribution || null);
        } else {
          setError(te ? "తాజా వార్తలు అందుబాటులో లేవు" : "Live Telugu news unavailable");
          setItems([]);
          setAttribution(null);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError(te ? "నెట్‌వర్క్ లోపం. మళ్లీ ప్రయత్నించండి." : "Network error. Please retry.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [limit, nonce, state, te]);

  const targetLang: "en" | "te" = te ? "te" : "en";
  const pending: TranslatableInput[] = useMemo(
    () =>
      items
        .filter((art) =>
          targetLang === "en"
            ? !hasEnglishHeadline({ titleEn: art.title })
            : !hasTeluguScript(art.title),
        )
        .map((art) => ({
          id: "live-" + art.id,
          title: art.title,
          summary: art.summary && art.summary !== art.title ? art.summary : "",
        })),
    [items, targetLang],
  );
  const { translations } = useAutoTranslate(targetLang, pending);

  return (
    <section className="space-y-3" aria-label={te ? "తాజా తెలుగు రాష్ట్ర వార్తలు" : "Live AP & TS state news"}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold m-0">
          {te ? "లైవ్ తెలుగు వార్తలు" : "Live State News"}
        </h2>
        <button
          type="button"
          onClick={() => setNonce((n) => n + 1)}
          aria-label={te ? "తాజా వార్తలు లోడ్ చేయండి" : "Refresh live news"}
          className="inline-flex items-center gap-1 text-xs font-semibold opacity-80 hover:opacity-100"
        >
          <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
          {te ? "అప్‌డేట్" : "Refresh"}
        </button>
      </div>

      <div className="flex gap-2 overflow-x-auto no-scrollbar" role="tablist">
        {STATE_OPTIONS.map((opt) => {
          const active = state === opt.key;
          return (
            <button
              key={opt.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setState(opt.key)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors ${
                active
                  ? "bg-[#062356] text-[#FFD000] border-[#062356]"
                  : "border-current/15 opacity-80 hover:opacity-100"
              }`}
            >
              {te ? opt.te : opt.en}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="rounded-xl border border-amber-300/60 bg-amber-50/70 dark:bg-amber-950/30 p-3 text-xs">
          {error}
        </div>
      )}

      {loading && items.length === 0 ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-20 rounded-xl bg-current/5 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {items
            .filter((art) => Boolean(art.image) && !brokenIds[art.id])
            .map((art) => {
            const tr = translations[`${targetLang}:live-${art.id}`];
            const displayTitle = tr?.title || art.title;
            const displaySummary = tr?.summary || art.summary;
            return (
            <a
              key={art.id}
              href={art.url}
              target="_blank"
              rel="noopener noreferrer"
              className="block rounded-xl border border-current/10 overflow-hidden hover:bg-current/5 transition-colors"
            >
              <div className="w-full aspect-[16/9] bg-slate-900 overflow-hidden">
                <img
                  src={art.image!}
                  alt={displayTitle}
                  loading="lazy"
                  onError={() => {
                    setBrokenIds((prev) => (prev[art.id] ? prev : { ...prev, [art.id]: true }));
                  }}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-3 space-y-1">
                <div className="flex items-center justify-between gap-2 text-[11px] opacity-70">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-semibold">
                      {art.state === "telangana"
                        ? te ? "తెలంగాణ" : "TS"
                        : art.state === "andhra"
                          ? te ? "ఆంధ్రప్రదేశ్" : "AP"
                          : te ? "తెలుగు రాష్ట్రాలు" : "AP & TS"}
                    </span>
                    <span>·</span>
                    <span className="truncate">{art.source}</span>
                    <span>·</span>
                    <span className="whitespace-nowrap">{formatRelative(art.publishedAt, te)}</span>
                  </div>
                  <ArrowUpRight size={14} className="shrink-0 opacity-60" />
                </div>
                <div className="text-[14.5px] font-bold leading-snug line-clamp-2">
                  {displayTitle}
                </div>
                {displaySummary && displaySummary !== displayTitle && (
                  <p className="text-xs opacity-75 leading-relaxed line-clamp-2 m-0">
                    {displaySummary}
                  </p>
                )}
              </div>
            </a>
            );
          })}
        </div>
      )}

      {/* Attribution backlink rendered ONLY when World News API fallback data is active */}
      {attribution && (
        <p className="text-[11px] opacity-70 m-0">
          Fallback data via{" "}
          <a
            href={attribution.url}
            target="_blank"
            rel="noopener noreferrer"
            className="underline font-medium"
          >
            {attribution.label}
          </a>
        </p>
      )}
    </section>
  );
}
