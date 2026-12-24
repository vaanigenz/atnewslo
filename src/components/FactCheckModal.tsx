"use client";

import React, { useState } from "react";
import { CheckCircle2, ShieldAlert, ShieldCheck, X } from "lucide-react";
import type { Article, Lang } from "@/lib/types";

/**
 * Fact-Check Screenshot Verifier Modal
 * Readers enter the short code printed on any AT@NewsLo watermark (e.g. mkp01)
 * to verify whether a forwarded WhatsApp screenshot is genuine or edited/fake.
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
  const [result, setResult] = useState<"idle" | "found" | "missing">("idle");
  const [matched, setMatched] = useState<Article | null>(null);

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = code.trim().toLowerCase().replace(/^atn\.co\//, "").replace(/[^a-z0-9]/g, "");
    if (!cleaned) return;
    const hit = articles.find((a) => (a.shortCode || "").toLowerCase() === cleaned);
    if (hit) {
      setMatched(hit);
      setResult("found");
    } else {
      setMatched(null);
      setResult("missing");
    }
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
              <h3 className="font-display font-extrabold text-base leading-tight">
                {lang === "te" ? "ఫాక్ట్-చెక్ వెరిఫైయర్" : "Fact-Check Verifier"}
              </h3>
              <p className="text-[11px] text-slate-500">
                {lang === "te" ? "స్క్రీన్‌షాట్ నిజమా కాదా నిర్ధారించండి" : "Check if a forwarded news card is genuine"}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-full hover-tint pressable" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleVerify} className="space-y-3">
          <label className="block text-[11px] font-bold text-slate-500">
            {lang === "te" ? "న్యూస్ ఆర్టికల్ ID నమోదు చేయండి" : "Enter News Article ID from watermark"}
          </label>
          <div className="flex items-stretch border-2 border-slate-200 dark:border-slate-700 focus-within:border-[#062356] dark:focus-within:border-[#FFD000] rounded-xl overflow-hidden bg-[var(--paper)]">
            <span className="px-3 flex items-center font-mono text-xs font-extrabold bg-[#062356] text-[#FFD000] shrink-0">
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
              className="flex-1 px-3 py-2.5 text-sm font-mono font-bold bg-transparent focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-1.5 text-[10px]">
            <span className="text-slate-400 font-semibold self-center">Try:</span>
            {["mkp01", "kng03", "fake99"].map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => { setCode(sample); setResult("idle"); }}
                className="px-2 py-0.5 rounded-full border border-slate-200 dark:border-slate-700 font-mono font-bold hover-tint pressable"
              >
                {sample}
              </button>
            ))}
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-[#062356] text-[#FFD000] font-extrabold text-sm pressable"
          >
            {lang === "te" ? "వెరిఫై చేయండి" : "Verify Article ID"}
          </button>
        </form>

        {result === "found" && matched && (
          <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 p-3.5 space-y-2">
            <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              Verified by AT@NewsLo
            </div>
            <p className="text-xs font-bold leading-snug">
              {lang === "te" ? matched.titleTe : matched.titleEn}
            </p>
            <div className="text-[10.5px] text-slate-600 dark:text-slate-300 space-y-0.5">
              <div>Author: <strong>{matched.authorName}</strong> ({matched.mandalNameEn})</div>
              <div>Chain: {matched.l1By || "L1"} → {matched.l2By || "L2"} → {matched.l3By || "L3"}</div>
            </div>
            {onOpenArticle && (
              <button
                type="button"
                onClick={() => { onOpenArticle(matched); onClose(); }}
                className="mt-1 px-3 py-1.5 rounded-lg bg-[#15803D] text-white text-[11px] font-bold pressable"
              >
                Open Official Card →
              </button>
            )}
          </div>
        )}

        {result === "missing" && (
          <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 p-3.5 space-y-1.5">
            <div className="flex items-center gap-1.5 text-amber-800 dark:text-amber-300 text-xs font-extrabold">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              Not found · unverified screenshot
            </div>
            <p className="text-[11px] text-amber-900/90 dark:text-amber-100/90 leading-relaxed">
              No verified AT@NewsLo story matches <strong>atn.co/{code}</strong>. Please do not forward edited or unverified screenshots on WhatsApp.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
