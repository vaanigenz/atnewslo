"use client";

import React, { useState } from "react";
import { CheckCircle2, ShieldAlert, ShieldCheck, X } from "lucide-react";
import type { Article, Lang } from "@/lib/types";

/**
 * Fact-Check Screenshot Verifier Modal
 * Checks live Supabase `/api/articles?shortCode=<id>` first, falling back to loaded articles.
 */
export function FactCheckModal({
  articles,
  lang,
  onClose,
  onOpenArticle
}: {
  articles: Article[];
  lang: Lang;
  onClose: () => void;
  onOpenArticle?: (article: Article) => void;
}) {
  const [code, setCode] = useState("");
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<"idle" | "found" | "missing">("idle");
  const [matched, setMatched] = useState<Article | null>(null);
  const [sourceLabel, setSourceLabel] = useState<"supabase" | "local">("local");

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = code.trim().toLowerCase().replace(/^atn\.co\//, "").replace(/[^a-z0-9]/g, "");
    if (!cleaned) return;
    setChecking(true);
    try {
      const res = await fetch(`/api/articles?shortCode=${encodeURIComponent(cleaned)}`);
      const data = await res.json();
      if (data?.ok && data?.article) {
        setMatched(data.article as Article);
        setSourceLabel(data.source === "supabase" ? "supabase" : "local");
        setResult("found");
        setChecking(false);
        return;
      }
    } catch {}
    const hit = articles.find((a) => (a.shortCode || "").toLowerCase() === cleaned);
    if (hit) {
      setMatched(hit);
      setSourceLabel("local");
      setResult("found");
    } else {
      setMatched(null);
      setResult("missing");
    }
    setChecking(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/65 flex items-end sm:items-center justify-center p-0 sm:p-4" data-no-flip>
      <div className="w-full max-w-sm bg-[var(--surface)] text-[var(--ink)] rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4 animate-sheet-up pb-safe">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-10 h-10 rounded-2xl bg-[#062356] text-[#FFD000] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <div>
              <h3 className="font-display font-semibold text-base leading-tight">
                {lang === "te" ? "ఫాక్ట్-చెక్ వెరిఫైయర్" : "Fact-Check Verifier"}
              </h3>
              <p className="text-[11px] text-[var(--ink-muted)]">
                {lang === "te" ? "స్క్రీన్‌షాట్ నిజమా కాదా నిర్ధారించండి" : "Check if a forwarded news card is genuine"}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-full hover-surface pressable" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleVerify} className="space-y-3">
          <label className="block text-[11px] font-medium text-[var(--ink-muted)]">
            {lang === "te" ? "న్యూస్ ఆర్టికల్ ID నమోదు చేయండి" : "Enter News Article ID from watermark"}
          </label>
          <div className="flex items-stretch border-2 border-[var(--hairline-strong)] focus-within:border-[#062356] dark:focus-within:border-[#FFD000] rounded-xl overflow-hidden bg-[var(--paper)]">
            <span className="px-3 flex items-center font-mono text-xs font-semibold bg-[#062356] text-[#FFD000] shrink-0">
              atn.co/
            </span>
            <input
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                if (result !== "idle") setResult("idle");
              }}
              placeholder="mkp01"
              autoFocus
              className="flex-1 px-3 py-2.5 text-sm font-mono font-semibold bg-transparent focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-1.5 text-[10px]">
            <span className="text-[var(--ink-muted)] font-medium self-center">Try:</span>
            {["mkp01", "kng03", "fake99"].map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => { setCode(sample); setResult("idle"); }}
                className="px-2 py-0.5 rounded-full border border-[var(--hairline-strong)] font-mono font-semibold hover-surface pressable"
              >
                {sample}
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={checking}
            className="w-full py-3 rounded-xl bg-[#062356] text-[#FFD000] font-semibold text-sm pressable disabled:opacity-60"
          >
            {checking ? "Checking database..." : lang === "te" ? "వెరిఫై చేయండి" : "Verify Article ID"}
          </button>
        </form>

        {result === "found" && matched && (
          <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 p-3.5 space-y-2">
            <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                Verified by AT@NewsLo
              </span>
              <span className="text-[10px] opacity-80">{sourceLabel === "supabase" ? "Live DB" : "Sample"}</span>
            </div>
            <p className="text-xs font-semibold leading-snug">
              {lang === "te" ? matched.titleTe : matched.titleEn}
            </p>
            <div className="text-[11px] text-[var(--ink-secondary)] space-y-0.5">
              <div>Author: <strong>{matched.authorName}</strong> ({matched.mandalNameEn})</div>
              <div>Chain: {matched.l1By || "L1"} → {matched.l2By || "L2"} → {matched.l3By || "L3"}</div>
            </div>
            {onOpenArticle && (
              <button
                type="button"
                onClick={() => { onOpenArticle(matched); onClose(); }}
                className="mt-1 px-3 py-1.5 rounded-lg bg-[#15803D] text-white text-[11px] font-semibold pressable"
              >
                Open official card
              </button>
            )}
          </div>
        )}

        {result === "missing" && (
          <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 p-3.5 space-y-1.5">
            <div className="flex items-center gap-1.5 text-amber-800 dark:text-amber-300 text-xs font-semibold">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              Not found · unverified screenshot
            </div>
            <p className="text-[11px] text-amber-900/90 dark:text-amber-100/90 leading-relaxed">
              No verified AT@NewsLo story matches <strong>atn.co/{code}</strong>. Do not forward edited or unverified screenshots.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
