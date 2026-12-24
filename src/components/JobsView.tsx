"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ChevronLeft, ChevronRight, Phone, Search, Share2 } from "lucide-react";
import { SAMPLE_JOBS } from "@/lib/demo-data";
import type { Lang } from "@/lib/types";

const CATEGORIES = ["All", "Govt", "Sales", "Automobile", "Medical", "Pharmacy"] as const;

export function JobsView({
  lang,
  onBack,
  onOpenLocation,
  mandalLabel,
  onToast
}: {
  lang: Lang;
  onBack: () => void;
  onOpenLocation: () => void;
  mandalLabel: string;
  onToast: (msg: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState<(typeof CATEGORIES)[number]>("All");
  const [loading, setLoading] = useState(true);

  // Brief shimmer skeleton loader mimicking instant native fetch feel
  useEffect(() => {
    const t = window.setTimeout(() => setLoading(false), 380);
    return () => window.clearTimeout(t);
  }, []);

  const jobs = useMemo(() => {
    return SAMPLE_JOBS.filter((j) => {
      if (cat !== "All" && j.category !== cat) return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        return (
          j.titleEn.toLowerCase().includes(q) ||
          j.titleTe.toLowerCase().includes(q) ||
          j.org.toLowerCase().includes(q) ||
          j.location.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [cat, query]);

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-[var(--paper)]">
      {/* Dark top bar */}
      <div className="bg-[#062356] text-white px-3 py-2.5 flex items-center justify-between gap-2 shrink-0">
        <button onClick={onBack} className="inline-flex items-center gap-1 text-xs font-bold pressable">
          <ChevronLeft className="w-4 h-4" /> Home
        </button>
        <div className="text-center">
          <div className="text-xs font-display font-extrabold">
            {lang === "te" ? "స్థానిక ఉద్యోగాలు" : "Jobs in your area"}
          </div>
        </div>
        <button
          onClick={onOpenLocation}
          className="px-2.5 py-1 rounded-full bg-[#FFD000] text-[#062356] text-[10px] font-extrabold pressable truncate max-w-[110px]"
        >
          {mandalLabel}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto scroll-contain p-3.5 space-y-3">
        {/* Search */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={lang === "te" ? "ఉద్యోగం, సంస్థ లేదా ప్రాంతం వెతకండి" : "Search job role, company, mandal..."}
            className="w-full pl-9 pr-3 py-2 rounded-xl text-sm bg-[var(--surface)] border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-[#062356]"
          />
        </div>

        {/* Category Filter Chips */}
        <div className="flex gap-1.5 overflow-x-auto pb-0.5 h-snap">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              onClick={() => setCat(c)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 border pressable ${
                cat === c
                  ? "bg-[#062356] text-[#FFD000] border-[#062356]"
                  : "bg-[var(--surface)] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        {/* Anti-Scam Safety Banner */}
        <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 px-3 py-2 flex items-start gap-2 text-[11px] text-amber-900 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            <strong>Never pay money for jobs!</strong> AT@NewsLo verifies listings where possible; always check directly before visiting.
          </span>
        </div>

        {/* Shimmer Skeletons */}
        {loading ? (
          <div className="space-y-2.5">
            {[1, 2, 3].map((k) => (
              <div key={k} className="bg-[var(--surface)] rounded-2xl p-4 border border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="flex gap-3 items-center">
                  <div className="w-10 h-10 rounded-xl skeleton shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3.5 w-3/4 rounded skeleton" />
                    <div className="h-2.5 w-1/2 rounded skeleton" />
                  </div>
                </div>
                <div className="h-7 w-full rounded-lg skeleton" />
              </div>
            ))}
          </div>
        ) : jobs.length === 0 ? (
          <div className="text-center py-10 text-xs text-slate-500 font-semibold">
            No sample jobs match this filter.
          </div>
        ) : (
          <div className="space-y-2.5">
            {jobs.map((j) => (
              <div key={j.id} className="bg-[var(--surface)] border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 space-y-2.5 shadow-2xs">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#062356] text-[#FFD000] font-display font-extrabold text-sm flex items-center justify-center shrink-0">
                    {j.org.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-extrabold uppercase text-[#FF5A1F]">{j.category} · {j.postedAgo}</span>
                      <span className="text-[10px] text-slate-400">Due {j.lastDate}</span>
                    </div>
                    <h4 className="font-display font-extrabold text-sm leading-snug mt-0.5">
                      {lang === "te" ? j.titleTe : j.titleEn}
                    </h4>
                    <div className="text-[11px] text-slate-500 truncate">{j.org} · {j.location}</div>
                    <div className="text-xs font-extrabold text-[#15803D] mt-1">{j.salary}</div>
                    <div className="text-[10.5px] text-slate-400">Qualification: {j.qualification}</div>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <a
                    href={`tel:${j.phone}`}
                    className="flex-1 py-2 rounded-xl bg-[#062356] text-[#FFD000] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 pressable"
                  >
                    <Phone className="w-3.5 h-3.5" /> Call Now
                  </a>
                  <button
                    onClick={() => onToast("Reported for review by local Jobs Desk")}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-500 pressable"
                    aria-label="Report job"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() =>
                      window.open(
                        `https://wa.me/?text=${encodeURIComponent(`${j.titleEn} (${j.salary}) — ${j.location} via AT@NewsLo Jobs`)}`,
                        "_blank",
                        "noopener,noreferrer"
                      )
                    }
                    className="px-3 py-2 rounded-xl bg-[#25D366] text-white text-xs font-bold pressable"
                    aria-label="Share job"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Bottom Employers Sticky Bar */}
      <button
        onClick={() => onToast("Employers can post free sample jobs via Editorial CMS (/admin)")}
        className="shrink-0 bg-[#111827] text-white px-4 py-2.5 flex items-center justify-between text-xs font-bold pressable"
      >
        <span>Hiring locally in Markapur? Post a job</span>
        <span className="inline-flex items-center text-[#FFD000]">Employers <ChevronRight className="w-4 h-4" /></span>
      </button>
    </div>
  );
}
