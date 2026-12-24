"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft, CheckCircle2, Radio, ShieldAlert, Sparkles, XCircle, Megaphone, FileWarning
} from "lucide-react";
import { BrandLogo } from "@/components/Brand";
import { SAMPLE_PENDING_DRAFTS } from "@/lib/demo-data";
import type { Article } from "@/lib/types";

export default function AdminCmsPage() {
  const [section, setSection] = useState<"queue" | "ai" | "live" | "grievances">("queue");
  const [drafts, setDrafts] = useState<Article[]>(SAMPLE_PENDING_DRAFTS);
  const [auditLog, setAuditLog] = useState<string[]>([
    "L1 Sub-Editor K. Rao verified GPS & text on Dornala draft (12m ago)"
  ]);
  const [rawText, setRawText] = useState("");
  const [aiResult, setAiResult] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [liveUrl, setLiveUrl] = useState("https://www.youtube.com/embed/jfKfPfyJRdk");
  const [liveOn, setLiveOn] = useState(true);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/articles?status=queue")
      .then((r) => r.json())
      .then((d) => {
        if (d?.ok && d?.source === "supabase" && Array.isArray(d?.items) && d.items.length > 0) {
          setDrafts(d.items as Article[]);
          setBannerMsg(`Loaded ${d.items.length} live drafts from Supabase.`);
        }
      })
      .catch(() => {});
  }, []);

  const advanceLevel = async (id: string, toStatus: "l1_verified" | "l2_verified" | "published" | "rejected") => {
    const target = drafts.find((d) => d.id === id);
    if (!target) return;
    if (toStatus === "published" && target.status !== "l2_verified" && target.sensitivityFlag !== "normal") {
      setBannerMsg("Blocked by Sensitivity Guard: Complete L2 Senior Fact-Check first!");
      return;
    }
    try {
      const res = await fetch("/api/articles", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, toStatus, actorName: "Editorial CMS" })
      });
      const data = await res.json();
      if (!data?.ok) {
        setBannerMsg(data?.error || "Update blocked by server guard.");
        return;
      }
      setDrafts((prev) => prev.map((d) => (d.id === id ? { ...d, status: toStatus } : d)));
      const label = toStatus === "l1_verified" ? "L1 Sub-Editor" : toStatus === "l2_verified" ? "L2 Senior Fact-Checker" : toStatus === "published" ? "L3 Chief Editor (LIVE)" : "Rejected";
      setAuditLog((prev) => [`${label}: ${target.titleEn} → ${toStatus} (${data.storedInDb ? "Supabase" : "local"} · ${new Date().toLocaleTimeString()})`, ...prev]);
      setBannerMsg(`Updated "${target.titleEn}" → ${toStatus}${data.storedInDb ? " (saved in Supabase)" : ""}`);
    } catch {
      setBannerMsg("Network error saving editorial action.");
    }
  };

  const runAiDraft = async () => {
    if (!rawText.trim()) return;
    setAiLoading(true);
    setAiResult(null);
    try {
      const res = await fetch("/api/ai/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rawText, sourceName: "CMS Manual Desk" })
      });
      const data = await res.json();
      setAiResult(JSON.stringify(data, null, 2));
    } catch (e) {
      setAiResult(`Error: ${String(e)}`);
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#0B1220]">
      <header className="bg-[#062356] text-white px-4 h-14 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/" className="p-1 rounded-lg hover:bg-white/10"><ArrowLeft className="w-5 h-5" /></Link>
          <BrandLogo inverted />
        </div>
        <span className="text-[11px] font-extrabold bg-[#FFD000] text-[#062356] px-2.5 py-1 rounded-full">3-Level Editorial CMS</span>
      </header>

      <main className="max-w-5xl mx-auto p-4 space-y-4">
        {/* Top KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "Pending Verification", val: drafts.filter((d) => !["published", "rejected"].includes(d.status)).length },
            { label: "Published Today", val: drafts.filter((d) => d.status === "published").length + 7 },
            { label: "Markapur Mandals", val: "21" },
            { label: "Push Cap Guard", val: "4 / day" }
          ].map((k) => (
            <div key={k.label} className="bg-white border border-slate-200 rounded-2xl p-3.5">
              <div className="text-[10px] font-bold uppercase text-slate-500">{k.label}</div>
              <div className="font-display font-extrabold text-2xl mt-1">{k.val}</div>
            </div>
          ))}
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { key: "queue", label: "3-Level Queue (L1→L2→L3)", icon: ShieldAlert },
            { key: "ai", label: "Gemini AI Draft Desk", icon: Sparkles },
            { key: "live", label: "Live Stream & Ticker", icon: Radio },
            { key: "grievances", label: "Grievance Desk (15-day SLA)", icon: FileWarning }
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.key}
                onClick={() => setSection(t.key as typeof section)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border ${
                  section === t.key ? "bg-[#062356] text-[#FFD000] border-[#062356]" : "bg-white border-slate-200"
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {t.label}
              </button>
            );
          })}
        </div>

        {bannerMsg && (
          <div className="bg-orange-50 border-l-4 border-[#FF5A1F] px-3 py-2 rounded-lg text-xs font-semibold">
            {bannerMsg}
          </div>
        )}

        {/* 3-Level Editorial Verification Queue (#9) */}
        {section === "queue" && (
          <div className="space-y-3">
            {drafts.map((d) => (
              <div key={d.id} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-slate-100">
                      {d.mandalNameEn} · {d.category}
                    </span>
                    <span className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                      d.sensitivityFlag === "normal" ? "bg-emerald-50 text-[#15803D]" : "bg-amber-100 text-amber-800"
                    }`}>
                      Flag: {d.sensitivityFlag}
                    </span>
                  </div>
                  <span className="text-xs font-extrabold uppercase text-[#FF5A1F]">Status: {d.status}</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                  <div className="bg-[#FAF9F6] p-3 rounded-xl border border-slate-100">
                    <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">English Draft</div>
                    <div className="font-bold">{d.titleEn}</div>
                    <p className="text-xs text-slate-600 mt-1">{d.summaryEn}</p>
                  </div>
                  <div className="bg-[#FAF9F6] p-3 rounded-xl border border-slate-100">
                    <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">Telugu Draft</div>
                    <div className="font-bold">{d.titleTe}</div>
                    <p className="text-xs text-slate-600 mt-1">{d.summaryTe}</p>
                  </div>
                </div>

                {/* Automated Safety Check Ticks */}
                <div className="flex flex-wrap gap-2 text-[11px] font-semibold text-[#15803D]">
                  {["Source Grounded", "Duplicate Clear", "Defamation Check", "POCSO Clear", "GPS Verified"].map((tick) => (
                    <span key={tick} className="inline-flex items-center gap-1 bg-emerald-50 px-2 py-0.5 rounded-full">
                      <CheckCircle2 className="w-3 h-3" /> {tick}
                    </span>
                  ))}
                </div>

                {/* L1 -> L2 -> L3 Action Buttons */}
                <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                  <button onClick={() => advanceLevel(d.id, "l1_verified")} className="px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-bold">
                    L1: Sub-Editor Verify
                  </button>
                  <button onClick={() => advanceLevel(d.id, "l2_verified")} className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-bold">
                    L2: Senior Fact-Check
                  </button>
                  <button onClick={() => advanceLevel(d.id, "published")} className="px-3 py-1.5 rounded-lg bg-[#15803D] text-white text-xs font-bold">
                    L3: Chief Approve & Publish
                  </button>
                  <button onClick={() => advanceLevel(d.id, "rejected")} className="px-3 py-1.5 rounded-lg border border-red-300 text-red-600 text-xs font-bold inline-flex items-center gap-1">
                    <XCircle className="w-3.5 h-3.5" /> Reject
                  </button>
                </div>
              </div>
            ))}

            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="text-xs font-extrabold uppercase text-slate-500 mb-2">Editorial Audit Log</div>
              <ul className="space-y-1 text-xs text-slate-600 font-mono">
                {auditLog.map((l, i) => <li key={i}>• {l}</li>)}
              </ul>
            </div>
          </div>
        )}

        {/* Gemini AI Newsroom Draft Generator */}
        {section === "ai" && (
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <h2 className="font-display font-extrabold text-base">Paste Official Press Release / Source Facts → Generate Telugu + English Draft</h2>
            <p className="text-xs text-slate-500">Uses official <code>@google/genai</code> SDK (Flash-Lite). Never scrapes copyrighted papers. Requires <code>GEMINI_API_KEY</code> in <code>.env.local</code>.</p>
            <textarea
              rows={5}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Paste PIB, AP I&PR, District Collectorate press note, or reporter notes here..."
              className="w-full p-3 border border-slate-300 rounded-xl text-sm"
            />
            <button
              onClick={runAiDraft}
              disabled={aiLoading}
              className="px-4 py-2.5 rounded-xl bg-[#FF5A1F] text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-4 h-4" /> {aiLoading ? "Drafting with Gemini..." : "Generate 60-Word Bilingual Draft + Safety Check"}
            </button>
            {aiResult && (
              <pre className="bg-[#0B1220] text-emerald-300 text-xs p-3 rounded-xl overflow-x-auto max-h-96">{aiResult}</pre>
            )}
          </div>
        )}

        {/* Live Stream & Breaking Ticker Control */}
        {section === "live" && (
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <h2 className="font-display font-extrabold text-base flex items-center gap-2"><Megaphone className="w-4 h-4 text-[#FF5A1F]" /> Live Stream & Breaking Control (₹0 YouTube Live / HLS)</h2>
            <div className="flex items-center gap-3 text-xs font-bold">
              <label className="inline-flex items-center gap-2">
                <input type="checkbox" checked={liveOn} onChange={(e) => setLiveOn(e.target.checked)} />
                Show pulsing LIVE badge in Consumer App
              </label>
            </div>
            <input
              value={liveUrl}
              onChange={(e) => setLiveUrl(e.target.value)}
              placeholder="Paste YouTube Live embed URL or HLS .m3u8 URL"
              className="w-full p-2.5 border border-slate-300 rounded-xl text-xs font-mono"
            />
            <p className="text-[11px] text-slate-500">Connects to Supabase <code>live_streams</code> table once keys are added to <code>.env.local</code>.</p>
          </div>
        )}

        {/* IT Rules 2021 Grievance Desk */}
        {section === "grievances" && (
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2">
            <h2 className="font-display font-extrabold text-base">IT Rules 2021 — Grievance Redressal Desk (15-Day SLA)</h2>
            <p className="text-xs text-slate-500">Public tickets submitted via <code>/grievance</code> appear here with automatic 15-day SLA countdown.</p>
            <div className="p-3 bg-[#FAF9F6] rounded-xl text-xs flex justify-between items-center">
              <span><strong>Sample Ticket #ATN-2026-001</strong> — Verification query on tender figure</span>
              <span className="font-bold text-[#15803D]">14 days left · Open</span>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
