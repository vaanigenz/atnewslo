"use client";

import React, { useEffect, useState } from "react";
import { Revision } from "@/components/Revision";
import Link from "next/link";
import {
  ArrowLeft,
  Bell,
  Briefcase,
  CheckCircle2,
  FileWarning,
  Megaphone,
  Radio,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
  Video,
  XCircle,
} from "lucide-react";
import { canTransitionStatus } from "@/lib/editorial-guards";
import { MARKAPUR_MANDALS } from "@/lib/markapur-data";
import { BrandLogo } from "@/components/Brand";
import { VideoChannelsPanel } from "@/components/VideoChannelsPanel";

import { getSupabaseBrowser } from "@/lib/supabase";
import type { Article } from "@/lib/types";

type AdminSection = "queue" | "ai" | "live" | "videos" | "modules" | "push" | "grievances";

interface JobRow {
  id: string;
  category: string;
  title_en: string;
  org_name: string;
  salary: string;
  location: string;
}
interface EventRow {
  id: string;
  category: string;
  title_en: string;
  mandal_id: string;
  venue: string;
  event_date: string;
}
interface BannerRow {
  id: string;
  kind: string;
  sponsor_name: string;
  title_en: string;
  impressions?: number;
  clicks?: number;
}
interface GrievanceRow {
  id: string;
  ticket_no: string;
  complainant_name: string;
  contact_email: string;
  article_url?: string | null;
  complaint: string;
  sla_due_at: string;
  status: "open" | "in_progress" | "resolved";
  resolution_note?: string | null;
  created_at: string;
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const sb = getSupabaseBrowser();
  if (!sb) return {};
  try {
    const { data } = await sb.auth.getSession();
    const token = data.session?.access_token;
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

export default function AdminCmsPage() {
  const [section, setSection] = useState<AdminSection>("queue");
  const [drafts, setDrafts] = useState<Article[]>([]);
  const [auditLog, setAuditLog] = useState<string[]>([]);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // AI Draft state
  const [rawText, setRawText] = useState("");
  const [aiResult, setAiResult] = useState<string | null>(null);

  // Live config state (Supabase app_config)
  const [cricketEn, setCricketEn] = useState("");
  const [cricketTe, setCricketTe] = useState("");
  const [streamOn, setStreamOn] = useState(false);
  const [streamTitle, setStreamTitle] = useState("Markapuram Town Live Desk");
  const [streamUrl, setStreamUrl] = useState("");

  // Live Modules state (Jobs, Events, Banners)
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [banners, setBanners] = useState<BannerRow[]>([]);
  const [pushCount, setPushCount] = useState(0);
  const [pushToday, setPushToday] = useState(0);
  const [grievances, setGrievances] = useState<GrievanceRow[]>([]);
  const [authRequired, setAuthRequired] = useState(false);

  // Quick Add Forms
  const [jobForm, setJobForm] = useState({
    lastDate: "",
    category: "Govt",
    titleEn: "",
    titleTe: "",
    orgName: "",
    salary: "",
    location: "Markapuram",
    phone: "",
  });
  const [evForm, setEvForm] = useState({
    category: "Festival",
    mandalId: "markapuram",
    titleEn: "",
    titleTe: "",
    venue: "",
    eventDate: "",
  });
  const [adForm, setAdForm] = useState({
    mandalId: "all",
    until: "",
    ctaUrl: "",
    bannerKind: "ad",
    sponsorName: "",
    titleEn: "",
    titleTe: "",
    subtitleEn: "",
  });

  // Push broadcast state
  const [pushCode, setPushCode] = useState("");
  const [pushTitle, setPushTitle] = useState("");
  const [pushBody, setPushBody] = useState("");
  const [pushMandal, setPushMandal] = useState("all");
  const [pushOverride, setPushOverride] = useState(false);

  const [breaking, markBreaking] = useState<Record<string, boolean>>({});
  const [flags, setFlags] = useState<
    {
      id: string;
      article_id: string;
      reason: string;
      status: string;
      articles?: { slug: string; title_en: string };
    }[]
  >([]);
  async function cases(id?: string, status?: string) {
    try {
      const headers = await getAuthHeaders();
      const r = await fetch("/api/reports", {
        headers: { ...headers, "Content-Type": "application/json" },
        ...(id ? { method: "PATCH", body: JSON.stringify({ id, status }) } : {}),
      });
      if (!r.ok) throw Error();
      if (id) await cases();
      else setFlags((await r.json()).items);
    } catch {
      setBannerMsg("Reports unavailable. Sign in and retry.");
    }
  }
  const [queuePage, selectQueuePage] = useState(0);
  const loadQueue = async (offset = 0) => {
    try {
      const auth = await getAuthHeaders();
      const r = await fetch("/api/articles?status=queue&offset=" + offset, { headers: auth });
      if (r.status === 401 || r.status === 403) {
        setAuthRequired(true);
        setBannerMsg("Editor/Admin sign-in required to view the review queue.");
        return;
      }
      const d = await r.json();
      if (d?.ok && d?.source === "supabase" && Array.isArray(d?.items)) {
        setAuthRequired(false);
        void cases();
        selectQueuePage(offset);
        setDrafts(d.items as Article[]);
      }
    } catch {}
  };

  const loadGrievances = async () => {
    try {
      const auth = await getAuthHeaders();
      const r = await fetch("/api/grievances", { headers: auth });
      if (r.status === 401 || r.status === 403) {
        setAuthRequired(true);
        return;
      }
      const d = await r.json();
      if (d?.ok && Array.isArray(d?.items)) {
        setGrievances(d.items as GrievanceRow[]);
      }
    } catch {}
  };

  const updateGrievanceStatus = async (id: string, status: GrievanceRow["status"]) => {
    setBusy(true);
    try {
      const auth = await getAuthHeaders();
      const r = await fetch("/api/grievances", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...auth },
        body: JSON.stringify({ id, status }),
      });
      const d = await r.json();
      if (d?.ok) {
        setGrievances((prev) => prev.map((g) => (g.id === id ? { ...g, status } : g)));
        setBannerMsg(`Grievance updated to ${status}.`);
      } else {
        setBannerMsg(d?.error || "Could not update grievance.");
      }
    } finally {
      setBusy(false);
    }
  };

  const loadModules = async () => {
    try {
      const auth = await getAuthHeaders();
      const r = await fetch("/api/modules", { headers: auth });
      const d = await r.json();
      if (!d?.ok) return;
      if (d.config) {
        setCricketEn(d.config.live_cricket_en || "");
        setCricketTe(d.config.live_cricket_te || "");
        setStreamOn(Boolean(d.config.is_stream_live));
        setStreamTitle(d.config.live_stream_title || "Markapuram Town Live Desk");
        setStreamUrl(d.config.live_stream_url || "");
      }
      setJobs(d.jobs || []);
      setEvents(d.events || []);
      setBanners(d.banners || []);
      if (typeof d.pushTokenCount === "number") setPushCount(d.pushTokenCount);
      if (typeof d.pushSentToday === "number") setPushToday(d.pushSentToday);
    } catch {}
  };

  useEffect(() => {
    void loadQueue();
    void loadModules();
    void loadGrievances();
  }, []);

  const advanceLevel = async (
    id: string,
    toStatus: "l1_verified" | "l2_verified" | "published" | "rejected",
  ) => {
    const note = toStatus === "rejected" ? window.prompt("What should the reporter correct?") : "";
    if (toStatus === "rejected" && !note?.trim()) return;
    const target = drafts.find((d) => d.id === id);
    if (!target || !canTransitionStatus(target.status, toStatus)) return;
    try {
      const auth = await getAuthHeaders();
      const res = await fetch("/api/articles", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...auth },
        body: JSON.stringify({ id, toStatus, note, revision: target.revision, breaking: breaking[id] }),
      });
      const data = await res.json();
      if (!data?.ok) {
        setBannerMsg(data?.error || "Update blocked by server guard.");
        return;
      }
      setDrafts((prev) =>
        prev.map((d) => (d.id === id ? { ...d, status: toStatus, revision: data.revision } : d)),
      );
      setAuditLog((prev) => [
        `${toStatus.toUpperCase()}: ${target.titleEn} (${new Date().toLocaleTimeString()})`,
        ...prev,
      ]);
      setBannerMsg(`Updated "${target.titleEn}" to ${toStatus}.`);
    } catch {
      setBannerMsg("Network error saving editorial action.");
    }
  };

  const runLiveIngest = async () => {
    setBusy(true);
    setBannerMsg("Pulling The Hindu AP, News18 Telugu AP, NDTV & PIB feeds into draft queue...");
    try {
      const auth = await getAuthHeaders();
      const res = await fetch("/api/cron/ingest-news?manual=1", { headers: auth });
      const data = await res.json();
      if (data?.ok) {
        setBannerMsg(
          `Ingest done: fetched ${data.fetched}, inserted ${data.inserted} (${data.autoPublished || 0} auto-published, ${data.queuedForReview || 0} for review, ${data.withPhoto || 0} with photo), skipped ${data.skipped}.`,
        );
        void loadQueue();
      } else {
        setBannerMsg(data?.error || "Ingest failed.");
      }
    } catch {
      setBannerMsg("Network error running RSS ingest.");
    } finally {
      setBusy(false);
    }
  };

  const runTeluguBackfill = async () => {
    setBusy(true);
    setBannerMsg("Translating English-only stories into natural Telugu with Gemini AI...");
    try {
      const auth = await getAuthHeaders();
      const res = await fetch("/api/cron/backfill-telugu", { headers: auth });
      const data = await res.json();
      if (data?.ok) {
        setBannerMsg(
          `Telugu AI done: updated ${data.updated}, failed ${data.failed}, remaining ${data.remainingEstimate} (tap again if remaining > 0).`,
        );
        void loadQueue();
      } else {
        setBannerMsg(data?.error || "Telugu translation failed.");
      }
    } catch {
      setBannerMsg("Network error running Telugu backfill.");
    } finally {
      setBusy(false);
    }
  };

  const saveLiveConfig = async () => {
    setBusy(true);
    try {
      const auth = await getAuthHeaders();
      const res = await fetch("/api/modules", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...auth },
        body: JSON.stringify({
          kind: "config",
          liveCricketEn: cricketEn,
          liveCricketTe: cricketTe,
          isStreamLive: streamOn,
          liveStreamTitle: streamTitle,
          liveStreamUrl: streamUrl,
        }),
      });
      const d = await res.json();
      setBannerMsg(d?.ok ? "Saved Live Cricket & Stream settings to Supabase." : d?.error || "Save failed.");
    } finally {
      setBusy(false);
    }
  };

  const addJob = async () => {
    if (!jobForm.titleEn || !jobForm.orgName || !jobForm.phone)
      return setBannerMsg("Fill job title, org, and phone.");
    const auth = await getAuthHeaders();
    const res = await fetch("/api/modules", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...auth },
      body: JSON.stringify({ kind: "job", ...jobForm, titleTe: jobForm.titleTe || jobForm.titleEn }),
    });
    const d = await res.json();
    if (d?.ok) {
      setJobForm({
        lastDate: "",
        category: "Govt",
        titleEn: "",
        titleTe: "",
        orgName: "",
        salary: "",
        location: "Markapuram",
        phone: "",
      });
      setBannerMsg("Job added live to Supabase.");
      loadModules();
    } else setBannerMsg(d?.error || "Failed adding job.");
  };

  const addEvent = async () => {
    if (!evForm.titleEn || !evForm.venue || !evForm.eventDate)
      return setBannerMsg("Fill event title, venue, and date.");
    const auth = await getAuthHeaders();
    const res = await fetch("/api/modules", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...auth },
      body: JSON.stringify({ kind: "event", ...evForm, titleTe: evForm.titleTe || evForm.titleEn }),
    });
    const d = await res.json();
    if (d?.ok) {
      setEvForm({
        category: "Festival",
        mandalId: "markapuram",
        titleEn: "",
        titleTe: "",
        venue: "",
        eventDate: "",
      });
      setBannerMsg("Event added live to Supabase.");
      loadModules();
    } else setBannerMsg(d?.error || "Failed adding event.");
  };

  const addBanner = async () => {
    if (!adForm.sponsorName || !adForm.titleEn) return setBannerMsg("Fill sponsor name and headline.");
    const auth = await getAuthHeaders();
    const res = await fetch("/api/modules", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...auth },
      body: JSON.stringify({
        kind: "banner",
        ...adForm,
        titleTe: adForm.titleTe || adForm.titleEn,
        subtitleTe: adForm.subtitleEn,
      }),
    });
    const d = await res.json();
    if (d?.ok) {
      setAdForm({
        mandalId: "all",
        until: "",
        ctaUrl: "",
        bannerKind: "ad",
        sponsorName: "",
        titleEn: "",
        titleTe: "",
        subtitleEn: "",
      });
      setBannerMsg("Banner / Wish card published live.");
      loadModules();
    } else setBannerMsg(d?.error || "Failed adding banner.");
  };

  const deleteItem = async (table: "jobs" | "events" | "banners", id: string) => {
    const auth = await getAuthHeaders();
    const res = await fetch(`/api/modules?table=${table}&id=${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: auth,
    });
    if ((await res.json())?.ok) {
      setBannerMsg(`Removed item from ${table}.`);
      loadModules();
    }
  };

  const sendPush = async () => {
    if (!pushTitle.trim() || !pushBody.trim()) return setBannerMsg("Enter push title and body.");
    setBusy(true);
    try {
      const auth = await getAuthHeaders();
      const res = await fetch("/api/push/send", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...auth },
        body: JSON.stringify({
          storyCode: pushCode.trim() || undefined,
          title: pushTitle,
          body: pushBody,
          mandalId: pushMandal,
          isBreakingOverride: pushOverride,
        }),
      });
      const d = await res.json();
      if (d?.ok) {
        setBannerMsg(
          `Accepted by providers: ${d.accepted}/${d.registeredTokens} devices (${d.sentToday}/4 today).`,
        );
        setPushTitle("");
        setPushCode("");
        setPushBody("");
        loadModules();
      } else setBannerMsg(d?.error || "Push blocked.");
    } finally {
      setBusy(false);
    }
  };

  const runAiDraft = async () => {
    if (!rawText.trim()) return;
    setBusy(true);
    setAiResult(null);
    try {
      const auth = await getAuthHeaders();
      const res = await fetch("/api/ai/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...auth },
        body: JSON.stringify({ rawText, sourceName: "CMS Manual Desk" }),
      });
      setAiResult(JSON.stringify(await res.json(), null, 2));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#111827]">
      <header className="bg-white border-b border-slate-200 px-4 h-14 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/" className="p-1.5 rounded-lg hover:bg-slate-100">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <BrandLogo />
        </div>
        <span className="text-[11px] font-bold bg-[#062356] text-[#FFD000] px-2.5 py-1 rounded-full">
          Editorial CMS
        </span>
      </header>

      <main className="max-w-5xl mx-auto p-4 space-y-4">
        {/* Top KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            {
              label: "Pending Drafts",
              val: drafts.filter((d) => !["published", "rejected"].includes(d.status)).length,
            },
            { label: "Live Jobs / Events", val: `${jobs.length} / ${events.length}` },
            { label: "Push Devices", val: pushCount },
            { label: "Push Cap Today", val: `${pushToday} / 4` },
          ].map((k) => (
            <div key={k.label} className="bg-white border border-slate-200 rounded-xl p-3.5">
              <div className="text-[11px] font-medium text-slate-500">{k.label}</div>
              <div className="font-display font-bold text-2xl mt-0.5 tabular-nums">{k.val}</div>
            </div>
          ))}
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              { key: "queue", label: "3-Level Queue", icon: ShieldAlert },
              { key: "ai", label: "AI Draft Desk", icon: Sparkles },
              { key: "live", label: "Cricket & Live", icon: Radio },
              { key: "videos", label: "Videos & Channels", icon: Video },
              { key: "modules", label: "Jobs, Events & Ads", icon: Briefcase },
              { key: "push", label: "Push Alerts", icon: Bell },
              { key: "grievances", label: "Grievances", icon: FileWarning },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.key}
                onClick={() => setSection(t.key)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border ${
                  section === t.key
                    ? "bg-[#062356] text-[#FFD000] border-[#062356]"
                    : "bg-white border-slate-200 hover:bg-slate-50"
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {t.label}
              </button>
            );
          })}
        </div>

        {authRequired && (
          <div className="bg-red-50 border border-red-300 text-red-900 px-3 py-2.5 rounded-lg text-xs flex items-center justify-between gap-3">
            <span className="font-medium">Editor or admin session required to access protected queues.</span>
            <Link
              href="/login"
              className="px-3 py-1.5 rounded-md bg-[#062356] text-[#FFD000] font-semibold shrink-0"
            >
              Sign in
            </Link>
          </div>
        )}

        {bannerMsg && (
          <div className="bg-amber-50 border border-amber-300 text-amber-900 px-3 py-2 rounded-lg text-xs font-medium">
            {bannerMsg}
          </div>
        )}

        {/* 1. 3-LEVEL QUEUE + MANUAL RSS INGEST */}
        {section === "queue" && (
          <div className="space-y-3">
            <div className="flex flex-wrap justify-between items-center gap-2 bg-white border border-slate-200 rounded-xl p-3">
              <div className="text-xs text-slate-600">
                Pull fresh photo-rich The Hindu AP/TS, News18 Telugu AP, NDTV &amp; PIB items. Non-local
                normal items auto-publish.
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  onClick={() => void runTeluguBackfill()}
                  disabled={busy}
                  className="px-3 py-2 rounded-lg border border-[#062356] text-[#062356] text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Translate Telugu (AI)
                </button>
                <button
                  onClick={runLiveIngest}
                  disabled={busy}
                  className="px-3 py-2 rounded-lg bg-[#062356] text-[#FFD000] text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${busy ? "animate-spin" : ""}`} /> Run Live Ingest
                </button>
              </div>
            </div>

            <div className="flex gap-4 text-sm">
              <button onClick={() => void loadQueue(0)}>Refresh queue</button>
              {queuePage > 0 && (
                <button onClick={() => void loadQueue(Math.max(0, queuePage - 30))}>Newer</button>
              )}
              {drafts.length === 30 && <button onClick={() => void loadQueue(queuePage + 30)}>Older</button>}
            </div>
            {drafts
              .filter((d) => !["published", "rejected"].includes(d.status))
              .map((d) => (
                <div key={d.id} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-600">
                      {d.mandalNameEn} · {d.category} · Flag: {d.sensitivityFlag}
                    </span>
                    <span className="text-xs font-bold uppercase text-[#062356]">{d.status}</span>
                  </div>
                  <Revision
                    story={d}
                    done={() => {
                      setBannerMsg("Revised story submitted for review.");
                      void loadQueue(queuePage);
                    }}
                  />
                  {d.videoUrl ? (
                    <video controls playsInline preload="none" className="max-h-64 w-full" src={d.videoUrl} />
                  ) : (
                    d.imageUrl && (
                      <img
                        className="w-full max-h-64 object-contain"
                        loading="lazy"
                        alt=""
                        src={d.imageUrl}
                      />
                    )
                  )}
                  <p className="text-xs">
                    {d.authorName} · {d.sourceName}
                  </p>
                  <label className="text-xs">
                    <input
                      type="checkbox"
                      checked={breaking[d.id] ?? !!d.isBreaking}
                      onChange={(e) => markBreaking({ ...breaking, [d.id]: e.target.checked })}
                    />{" "}
                    Breaking news
                  </label>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                    <div className="bg-[#FAF9F6] p-3 rounded-lg">
                      <div className="text-[11px] font-semibold text-slate-500 mb-1">English</div>
                      <div className="font-semibold">{d.titleEn}</div>
                      <p className="text-xs text-slate-600 mt-1">{d.summaryEn}</p>
                    </div>
                    <div className="bg-[#FAF9F6] p-3 rounded-lg">
                      <div className="text-[11px] font-semibold text-slate-500 mb-1">Telugu</div>
                      <div className="font-semibold">{d.titleTe}</div>
                      <p className="text-xs text-slate-600 mt-1">{d.summaryTe}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                    <button
                      disabled={!canTransitionStatus(d.status, "l1_verified")}
                      onClick={() => advanceLevel(d.id, "l1_verified")}
                      className="disabled:opacity-35 px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-semibold"
                    >
                      L1 Verify
                    </button>
                    <button
                      disabled={!canTransitionStatus(d.status, "l2_verified")}
                      onClick={() => advanceLevel(d.id, "l2_verified")}
                      className="disabled:opacity-35 px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold"
                    >
                      L2 Fact-Check
                    </button>
                    <button
                      disabled={!canTransitionStatus(d.status, "published")}
                      onClick={() => advanceLevel(d.id, "published")}
                      className="disabled:opacity-35 px-3 py-1.5 rounded-lg bg-[#15803D] text-white text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> L3 Publish
                    </button>
                    <button
                      onClick={() => advanceLevel(d.id, "rejected")}
                      className="px-3 py-1.5 rounded-lg border border-red-300 text-red-600 text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject
                    </button>
                  </div>
                </div>
              ))}

            {auditLog.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <div className="text-xs font-semibold text-slate-500 mb-2">Session Audit Log</div>
                <ul className="space-y-1 text-xs text-slate-600 font-mono">
                  {auditLog.map((l, i) => (
                    <li key={i}>• {l}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* 2. AI DRAFT DESK */}
        {section === "ai" && (
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <h2 className="font-display font-bold text-base">Gemini Bilingual Draft Desk</h2>
            <textarea
              rows={5}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Paste official press release or reporter notes..."
              className="w-full p-3 border border-slate-300 rounded-lg text-sm"
            />
            <button
              onClick={runAiDraft}
              disabled={busy}
              className="px-4 py-2.5 rounded-lg bg-[#062356] text-[#FFD000] text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-4 h-4" /> {busy ? "Drafting..." : "Generate Telugu + English Draft"}
            </button>
            {aiResult && (
              <pre className="bg-slate-900 text-emerald-300 text-xs p-3 rounded-lg overflow-x-auto max-h-96">
                {aiResult}
              </pre>
            )}
          </div>
        )}

        {/* 3. LIVE CRICKET & STREAM CONTROL */}
        {section === "live" && (
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <h2 className="font-display font-bold text-base flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#062356]" /> Live Cricket Ticker &amp; Stream (Saved in
              Supabase)
            </h2>
            <input
              value={cricketEn}
              onChange={(e) => setCricketEn(e.target.value)}
              placeholder="Cricket / Breaking Ticker (English)"
              className="w-full p-2.5 border border-slate-300 rounded-lg text-sm"
            />
            <input
              value={cricketTe}
              onChange={(e) => setCricketTe(e.target.value)}
              placeholder="Cricket / Breaking Ticker (Telugu)"
              className="w-full p-2.5 border border-slate-300 rounded-lg text-sm"
            />
            <label className="inline-flex items-center gap-2 text-xs font-semibold">
              <input type="checkbox" checked={streamOn} onChange={(e) => setStreamOn(e.target.checked)} />
              Stream is LIVE right now (shows Watch Live button in mobile app)
            </label>
            <input
              value={streamTitle}
              onChange={(e) => setStreamTitle(e.target.value)}
              placeholder="Live Stream Title"
              className="w-full p-2.5 border border-slate-300 rounded-lg text-sm"
            />
            <input
              value={streamUrl}
              onChange={(e) => setStreamUrl(e.target.value)}
              placeholder="YouTube Live URL or HLS .m3u8 URL"
              className="w-full p-2.5 border border-slate-300 rounded-lg text-xs font-mono"
            />
            <button
              onClick={saveLiveConfig}
              disabled={busy}
              className="px-4 py-2 rounded-lg bg-[#062356] text-[#FFD000] text-xs font-semibold"
            >
              Save Live Config
            </button>
          </div>
        )}

        {/* 4. JOBS, EVENTS & ADS MANAGER */}
        {section === "modules" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <form
              className="bg-white rounded-xl border p-4 lg:col-span-3 space-y-3"
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const data = Object.fromEntries(new FormData(form));
                try {
                  const r = await fetch("/api/places", {
                    method: "POST",
                    headers: { "Content-Type": "application/json", ...(await getAuthHeaders()) },
                    body: JSON.stringify(data),
                  });
                  if (!r.ok) throw Error();
                  setBannerMsg("Location saved.");
                  form.reset();
                } catch {
                  setBannerMsg("Location could not be saved. Check the fields and newsroom access.");
                }
              }}
            >
              <h3 className="font-bold">Verified village or ward</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                <select name="mandal_id" aria-label="Mandal">
                  {MARKAPUR_MANDALS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nameEn}
                    </option>
                  ))}
                </select>
                <input
                  name="name_en"
                  className="min-w-0 p-2 border rounded"
                  required
                  placeholder="English name"
                />
                <input
                  name="name_te"
                  className="min-w-0 p-2 border rounded"
                  required
                  placeholder="తెలుగు పేరు"
                />
                <input
                  name="pin"
                  className="min-w-0 p-2 border rounded"
                  required
                  pattern="[1-9][0-9]{5}"
                  placeholder="PIN"
                />
              </div>
              <button className="bg-[#062356] text-white rounded-xl p-2">Save location</button>
            </form>
            {/* Jobs */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5">
              <h3 className="font-bold text-sm">Add Local Job</h3>
              <select
                value={jobForm.category}
                onChange={(e) => setJobForm({ ...jobForm, category: e.target.value })}
                className="w-full p-2 border border-slate-300 rounded-lg text-xs"
              >
                {["Govt", "Sales", "Automobile", "Medical", "Pharmacy"].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <input
                value={jobForm.titleTe}
                onChange={(e) => setJobForm({ ...jobForm, titleTe: e.target.value })}
                placeholder="తెలుగు శీర్షిక"
                className="w-full p-2 border rounded-lg text-xs"
              />
              <input
                value={jobForm.titleEn}
                onChange={(e) => setJobForm({ ...jobForm, titleEn: e.target.value })}
                placeholder="Job Title (EN)"
                className="w-full p-2 border border-slate-300 rounded-lg text-xs"
              />
              <input
                value={jobForm.orgName}
                onChange={(e) => setJobForm({ ...jobForm, orgName: e.target.value })}
                placeholder="Company / Org"
                className="w-full p-2 border border-slate-300 rounded-lg text-xs"
              />
              <input
                value={jobForm.salary}
                onChange={(e) => setJobForm({ ...jobForm, salary: e.target.value })}
                placeholder="Salary (e.g. ₹15,000/mo)"
                className="w-full p-2 border border-slate-300 rounded-lg text-xs"
              />
              <input
                value={jobForm.location}
                onChange={(e) => setJobForm({ ...jobForm, location: e.target.value })}
                placeholder="Mandal / Town"
                className="w-full p-2 border border-slate-300 rounded-lg text-xs"
              />
              <label className="text-xs">
                Apply by
                <input
                  className="block border p-2"
                  type="date"
                  value={jobForm.lastDate}
                  onChange={(e) => setJobForm({ ...jobForm, lastDate: e.target.value })}
                />
              </label>
              <input
                value={jobForm.phone}
                onChange={(e) => setJobForm({ ...jobForm, phone: e.target.value })}
                placeholder="Contact Phone"
                className="w-full p-2 border border-slate-300 rounded-lg text-xs"
              />
              <button
                onClick={addJob}
                className="w-full py-2 rounded-lg bg-[#062356] text-[#FFD000] text-xs font-semibold"
              >
                Publish Job
              </button>
              <div className="pt-2 border-t border-slate-100 space-y-1.5">
                {jobs.map((j) => (
                  <div
                    key={j.id}
                    className="flex justify-between items-center text-xs bg-slate-50 p-2 rounded-lg"
                  >
                    <span className="truncate pr-2">{j.title_en}</span>
                    <button onClick={() => deleteItem("jobs", j.id)} className="text-red-600">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Events */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5">
              <h3 className="font-bold text-sm">Add Festival / Event</h3>
              <input
                value={evForm.category}
                onChange={(e) => setEvForm({ ...evForm, category: e.target.value })}
                placeholder="Category (Festival / Health)"
                className="w-full p-2 border border-slate-300 rounded-lg text-xs"
              />
              <select
                className="w-full p-2 border rounded-lg text-xs"
                aria-label="Mandal"
                value={evForm.mandalId}
                onChange={(e) => setEvForm({ ...evForm, mandalId: e.target.value })}
              >
                {MARKAPUR_MANDALS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nameEn}
                  </option>
                ))}
              </select>
              <input
                value={evForm.titleTe}
                onChange={(e) => setEvForm({ ...evForm, titleTe: e.target.value })}
                placeholder="తెలుగు శీర్షిక"
                className="w-full p-2 border rounded-lg text-xs"
              />
              <input
                value={evForm.titleEn}
                onChange={(e) => setEvForm({ ...evForm, titleEn: e.target.value })}
                placeholder="Event Title (EN)"
                className="w-full p-2 border border-slate-300 rounded-lg text-xs"
              />
              <input
                value={evForm.venue}
                onChange={(e) => setEvForm({ ...evForm, venue: e.target.value })}
                placeholder="Venue"
                className="w-full p-2 border border-slate-300 rounded-lg text-xs"
              />
              <input
                type="datetime-local"
                value={evForm.eventDate}
                onChange={(e) => setEvForm({ ...evForm, eventDate: e.target.value })}
                className="w-full p-2 border border-slate-300 rounded-lg text-xs"
              />
              <button
                onClick={addEvent}
                className="w-full py-2 rounded-lg bg-[#062356] text-[#FFD000] text-xs font-semibold"
              >
                Publish Event
              </button>
              <div className="pt-2 border-t border-slate-100 space-y-1.5">
                {events.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex justify-between items-center text-xs bg-slate-50 p-2 rounded-lg"
                  >
                    <span className="truncate pr-2">{ev.title_en}</span>
                    <button onClick={() => deleteItem("events", ev.id)} className="text-red-600">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Ads & Wishes */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5">
              <h3 className="font-bold text-sm">Add Ad / Wish Card</h3>
              <select
                value={adForm.bannerKind}
                onChange={(e) => setAdForm({ ...adForm, bannerKind: e.target.value })}
                className="w-full p-2 border border-slate-300 rounded-lg text-xs"
              >
                <option value="ad">Sponsored Ad</option>
                <option value="wish">Community Wish</option>
                <option value="festival">Festival Banner</option>
              </select>
              <input
                type="url"
                className="w-full p-2 border rounded-lg text-xs"
                placeholder="https:// sponsor link"
                value={adForm.ctaUrl}
                onChange={(e) => setAdForm({ ...adForm, ctaUrl: e.target.value })}
              />
              <label className="text-xs">
                Campaign end (IST)
                <input
                  className="block border p-2"
                  type="date"
                  value={adForm.until}
                  onChange={(e) => setAdForm({ ...adForm, until: e.target.value })}
                />
              </label>
              <input
                value={adForm.sponsorName}
                onChange={(e) => setAdForm({ ...adForm, sponsorName: e.target.value })}
                placeholder="Sponsor Name"
                className="w-full p-2 border border-slate-300 rounded-lg text-xs"
              />
              <select
                className="w-full p-2 border rounded-lg text-xs"
                aria-label="Mandal"
                value={adForm.mandalId}
                onChange={(e) => setAdForm({ ...adForm, mandalId: e.target.value })}
              >
                <option value="all">All mandals</option>
                {MARKAPUR_MANDALS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nameEn}
                  </option>
                ))}
              </select>
              <input
                value={adForm.titleTe}
                onChange={(e) => setAdForm({ ...adForm, titleTe: e.target.value })}
                placeholder="తెలుగు శీర్షిక"
                className="w-full p-2 border rounded-lg text-xs"
              />
              <input
                value={adForm.titleEn}
                onChange={(e) => setAdForm({ ...adForm, titleEn: e.target.value })}
                placeholder="Banner Headline (EN)"
                className="w-full p-2 border border-slate-300 rounded-lg text-xs"
              />
              <input
                value={adForm.subtitleEn}
                onChange={(e) => setAdForm({ ...adForm, subtitleEn: e.target.value })}
                placeholder="Details / Offer / Phone"
                className="w-full p-2 border border-slate-300 rounded-lg text-xs"
              />
              {(adForm.sponsorName || adForm.titleEn) && (
                <div className="bg-[#062356] text-white rounded-xl p-3.5 text-center space-y-1">
                  <div className="text-[10px] text-[#FFD000] font-semibold uppercase tracking-wide">
                    Live preview ·{" "}
                    {adForm.bannerKind === "wish"
                      ? "Wish"
                      : adForm.bannerKind === "festival"
                        ? "Festival"
                        : "Sponsored"}
                  </div>
                  <div className="font-display font-bold text-sm leading-snug">
                    {adForm.titleEn || "Banner headline"}
                  </div>
                  {adForm.subtitleEn && <div className="text-[11px] text-slate-200">{adForm.subtitleEn}</div>}
                  <div className="text-[10px] text-slate-300 pt-1">
                    By {adForm.sponsorName || "Local Sponsor"}
                  </div>
                </div>
              )}
              <button
                onClick={addBanner}
                className="w-full py-2 rounded-lg bg-[#062356] text-[#FFD000] text-xs font-semibold"
              >
                Publish Banner
              </button>
              <div className="pt-2 border-t border-slate-100 space-y-1.5">
                {banners.map((b) => (
                  <div
                    key={b.id}
                    className="flex justify-between items-center text-xs bg-slate-50 p-2 rounded-lg"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="truncate font-medium">{b.title_en}</div>
                      <div className="text-[10px] text-slate-500 tabular-nums">
                        {b.impressions || 0} views · {b.clicks || 0} clicks
                      </div>
                    </div>
                    <button onClick={() => deleteItem("banners", b.id)} className="text-red-600">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 5. PUSH NOTIFICATIONS BROADCASTER */}
        {section === "push" && (
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <h2 className="font-display font-bold text-base">Send Breaking Push Alert</h2>
            <p className="text-xs text-slate-600">
              Registered devices: <strong>{pushCount}</strong> · Sent today: <strong>{pushToday} / 4</strong>{" "}
              · Quiet hours: 10 PM to 7 AM IST.
            </p>
            <input
              value={pushCode}
              onChange={(e) => setPushCode(e.target.value)}
              placeholder="Published story code (optional)"
              className="w-full p-2 border rounded-lg"
            />
            <input
              value={pushTitle}
              onChange={(e) => setPushTitle(e.target.value)}
              placeholder="Short headline (max 90 chars)"
              className="w-full p-2.5 border border-slate-300 rounded-lg text-sm"
            />
            <textarea
              rows={3}
              value={pushBody}
              onChange={(e) => setPushBody(e.target.value)}
              placeholder="Alert message (max 180 chars)"
              className="w-full p-2.5 border border-slate-300 rounded-lg text-sm"
            />
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <input
                value={pushMandal}
                onChange={(e) => setPushMandal(e.target.value)}
                placeholder="Mandal ID or 'all'"
                className="p-2 border border-slate-300 rounded-lg w-44"
              />
              <label className="inline-flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={pushOverride}
                  onChange={(e) => setPushOverride(e.target.checked)}
                />
                Emergency override (bypass cap / quiet hours)
              </label>
            </div>
            <button
              onClick={sendPush}
              disabled={busy}
              className="px-4 py-2 rounded-lg bg-[#062356] text-[#FFD000] text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Bell className="w-4 h-4" /> Send Push Broadcast
            </button>
          </div>
        )}

        {/* 6. GRIEVANCES */}
        {section === "grievances" && (
          <div className="space-y-3">
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-base">
                  IT Rules 2021 Grievance Desk (15-Day SLA)
                </h2>
                <p className="text-xs text-slate-600">
                  Public tickets submitted via <code>/grievance</code> appear here with SLA tracking.
                </p>
              </div>
              <button
                onClick={() => void loadGrievances()}
                className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold hover:bg-slate-50 shrink-0"
              >
                Refresh
              </button>
            </div>
            <section className="space-y-2">
              <h2 className="font-bold">Story reports ({flags.length})</h2>
              <button className="underline text-sm" onClick={() => void cases()}>
                Refresh reports
              </button>
              {flags.map((f) => (
                <article className="bg-white border p-3 rounded-xl text-sm" key={f.id}>
                  <small>
                    {f.id} · {f.status}
                  </small>
                  {f.articles && (
                    <a
                      href={"/?story=" + encodeURIComponent(f.articles.slug)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block underline"
                    >
                      {f.articles.title_en}
                    </a>
                  )}
                  <p>{f.reason}</p>
                  <button className="p-2 underline" onClick={() => void cases(f.id, "reviewed")}>
                    Reviewed
                  </button>
                  <button className="p-2 underline" onClick={() => void cases(f.id, "resolved")}>
                    Resolve
                  </button>
                  {f.articles && (
                    <button
                      className="p-2 text-red-700"
                      onClick={async () => {
                        if (!confirm("Withdraw this article from publication?")) return;
                        const r = await fetch("/api/articles", {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json", ...(await getAuthHeaders()) },
                          body: JSON.stringify({
                            id: f.article_id,
                            toStatus: "taken_down",
                            note: "Report " + f.id,
                          }),
                        });
                        setBannerMsg(r.ok ? "Article withdrawn." : "Could not withdraw article.");
                      }}
                    >
                      Withdraw story
                    </button>
                  )}
                </article>
              ))}
            </section>
            {grievances.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-6 text-center text-xs text-slate-500">
                No grievance tickets found.
              </div>
            ) : (
              grievances.map((g) => (
                <div key={g.id} className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-bold text-[#062356]">{g.ticket_no}</span>
                    <span className="uppercase font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                      {g.status}
                    </span>
                  </div>
                  <div className="text-xs text-slate-700 font-medium">
                    {g.complainant_name} · {g.contact_email}
                  </div>
                  <p className="text-xs text-slate-600 bg-[#FAF9F6] p-2.5 rounded-lg">{g.complaint}</p>
                  {g.article_url && (
                    <div className="text-[11px] text-slate-500 truncate">URL: {g.article_url}</div>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <span className="text-[11px] text-slate-500">
                      SLA due: {new Date(g.sla_due_at).toLocaleDateString("en-IN")}
                    </span>
                    <div className="flex gap-2">
                      {(["open", "in_progress", "resolved"] as const).map((st) => (
                        <button
                          key={st}
                          disabled={busy || g.status === st}
                          onClick={() => void updateGrievanceStatus(g.id, st)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border ${
                            g.status === st
                              ? "bg-[#062356] text-[#FFD000] border-[#062356]"
                              : "bg-white border-slate-300 text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          {st.replace("_", " ")}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {section === "videos" && (
          <VideoChannelsPanel
            getAuthHeaders={getAuthHeaders}
            onStatus={(m) => setBannerMsg(m)}
          />
        )}
      </main>
    </div>
  );
}
