"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  BadgeCheck,
  Bell,
  Briefcase,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  FileWarning,
  KeyRound,
  LayoutDashboard,
  Lock,
  Megaphone,
  Radio,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
  Video,
  XCircle,
} from "lucide-react";
import { Revision } from "@/components/Revision";
import { BrandLogo } from "@/components/Brand";
import { VideoChannelsPanel } from "@/components/VideoChannelsPanel";
import { FeedHealthPanel, type FeedHealthPayload } from "@/components/FeedHealthPanel";
import { canTransitionStatus } from "@/lib/editorial-guards";
import { MARKAPUR_MANDALS } from "@/lib/markapur-data";
import { getSupabaseBrowser } from "@/lib/supabase";
import type { Article } from "@/lib/types";

type AdminSection =
  | "overview"
  | "queue"
  | "reporters"
  | "health"
  | "ai"
  | "live"
  | "videos"
  | "modules"
  | "push"
  | "grievances";

interface ReporterAppRow {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  reporter_id_code: string;
  organization?: string | null;
  mandal_id: string;
  phone: string;
  details?: string | null;
  status: "pending" | "approved" | "rejected";
  review_note?: string | null;
  created_at: string;
}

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

const INPUT =
  "w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-[#F8F7F3] focus:bg-white focus:border-[#062356] focus:outline-none";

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
  const [section, setSection] = useState<AdminSection>("overview");
  const [drafts, setDrafts] = useState<Article[]>([]);
  const [auditLog, setAuditLog] = useState<string[]>([]);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [healthSummary, setHealthSummary] = useState<FeedHealthPayload["summary"] | null>(null);

  // Queue filters
  const [queueFilter, setQueueFilter] = useState<"all" | "submitted" | "l1_verified" | "l2_verified" | "sensitive">("all");
  const [queueSearch, setQueueSearch] = useState("");
  const [queuePage, selectQueuePage] = useState(0);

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
  const [reporterApps, setReporterApps] = useState<ReporterAppRow[]>([]);
  const [authRequired, setAuthRequired] = useState(true);
  const [adminKeyInput, setAdminKeyInput] = useState("");
  const [showAdminKey, setShowAdminKey] = useState(false);
  const [keyBusy, setKeyBusy] = useState(false);
  const [keyError, setKeyError] = useState<string | null>(null);
  const [keyUnlocked, setKeyUnlocked] = useState(false);

  const unlockWithSecretKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setKeyError(null);
    const trimmed = adminKeyInput.trim();
    if (!trimmed) {
      setKeyError("Enter the admin secret key.");
      return;
    }
    setKeyBusy(true);
    try {
      const r = await fetch("/api/admin-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: trimmed }),
      });
      const d = await r.json();
      if (!r.ok || !d?.ok) {
        setKeyError(d?.error || "Invalid admin secret key.");
        return;
      }
      setAdminKeyInput("");
      setKeyUnlocked(true);
      setAuthRequired(false);
      setBannerMsg("CMS unlocked with Admin Secret Key.");
      void loadQueue(0);
      void loadGrievances();
      void loadReporterApps();
      void loadModules();
    } catch {
      setKeyError("Network error. Try again.");
    } finally {
      setKeyBusy(false);
    }
  };

  // Bootstrap effect sits below loaders to keep all callbacks initialized.

  const lockAdminSession = async () => {
    try {
      await fetch("/api/admin-key", { method: "DELETE" });
    } catch {
      // Ignore network errors
    }
    setKeyUnlocked(false);
    setAuthRequired(true);
    setDrafts([]);
    setGrievances([]);
    setReporterApps([]);
  };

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

  const cases = useCallback(async (id?: string, status?: string) => {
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
  }, []);

  const loadQueue = useCallback(
    async (offset = 0) => {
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
      } catch {
        // Keep current list on transient error
      }
    },
    [cases],
  );

  const loadGrievances = useCallback(async () => {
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
    } catch {
      // Keep current list on transient error
    }
  }, []);

  const loadModules = useCallback(async () => {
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
    } catch {
      // Keep current state on transient error
    }
  }, []);

  const loadReporterApps = useCallback(async () => {
    try {
      const auth = await getAuthHeaders();
      const r = await fetch("/api/reporter-applications", { headers: auth });
      if (r.status === 401 || r.status === 403) return;
      const d = await r.json();
      if (d?.ok && Array.isArray(d.items)) setReporterApps(d.items as ReporterAppRow[]);
    } catch {
      // Ignore transient error
    }
  }, []);

  const loadHealthSummary = useCallback(async () => {
    try {
      const r = await fetch("/api/health/feeds");
      if (!r.ok) return;
      const json = (await r.json()) as FeedHealthPayload;
      if (json?.summary) setHealthSummary(json.summary);
    } catch {
      // Optional overview metric
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      let authorized = false;
      try {
        const res = await fetch("/api/admin-key");
        const data = res.ok ? await res.json() : null;
        if (data?.unlocked) {
          authorized = true;
          if (active) {
            setKeyUnlocked(true);
            setAuthRequired(false);
          }
        }
      } catch {
        // Check Supabase session below
      }
      if (!authorized) {
        const sb = getSupabaseBrowser();
        if (sb) {
          try {
            const { data } = await sb.auth.getSession();
            if (data.session?.access_token) authorized = true;
          } catch {
            // Stay gated
          }
        }
      }
      if (!active || !authorized) return;
      void loadQueue();
      void loadModules();
      void loadGrievances();
      void loadReporterApps();
      void loadHealthSummary();
    }
    void bootstrap();
    return () => {
      active = false;
    };
  }, [loadQueue, loadModules, loadGrievances, loadReporterApps, loadHealthSummary]);

  const pendingReporterApps = useMemo(
    () => reporterApps.filter((a) => a.status === "pending").length,
    [reporterApps],
  );

  const reviewReporterApp = async (id: string, decision: "approved" | "rejected") => {
    let reviewNote = "";
    if (decision === "rejected") {
      reviewNote = window.prompt("Optional rejection reason shown to applicant:") || "";
    }
    setBusy(true);
    try {
      const auth = await getAuthHeaders();
      const r = await fetch("/api/reporter-applications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...auth },
        body: JSON.stringify({ id, decision, reviewNote }),
      });
      const d = await r.json();
      if (d?.ok) {
        setReporterApps((prev) =>
          prev.map((row) =>
            row.id === id ? { ...row, status: decision, review_note: reviewNote || null } : row,
          ),
        );
        setBannerMsg(
          decision === "approved"
            ? "Reporter approved and granted verified reporter role."
            : "Reporter application declined.",
        );
      } else {
        setBannerMsg(d?.error || "Could not update reporter request.");
      }
    } finally {
      setBusy(false);
    }
  };

  const pendingDrafts = useMemo(
    () => drafts.filter((d) => !["published", "rejected"].includes(d.status)),
    [drafts],
  );
  const sensitiveCount = useMemo(
    () => pendingDrafts.filter((d) => d.sensitivityFlag !== "normal").length,
    [pendingDrafts],
  );
  const openGrievances = useMemo(
    () => grievances.filter((g) => g.status !== "resolved").length,
    [grievances],
  );

  const filteredDrafts = useMemo(() => {
    const q = queueSearch.trim().toLowerCase();
    return pendingDrafts.filter((d) => {
      if (queueFilter === "sensitive" && d.sensitivityFlag === "normal") return false;
      if (queueFilter !== "all" && queueFilter !== "sensitive" && d.status !== queueFilter) return false;
      if (!q) return true;
      return [d.titleEn, d.titleTe, d.mandalNameEn, d.category, d.sourceName, d.authorName]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [pendingDrafts, queueFilter, queueSearch]);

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
    setBannerMsg("Pulling TV9 AP/TS/India, The Hindu AP/TS, NDTV & PIB feeds...");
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
          `Telugu AI done: updated ${data.updated}, failed ${data.failed}, remaining ${data.remainingEstimate}.`,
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
      setBannerMsg(d?.ok ? "Saved Live Cricket & Stream settings." : d?.error || "Save failed.");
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
      setBannerMsg("Job published live to Supabase.");
      void loadModules();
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
      setBannerMsg("Event published live to Supabase.");
      void loadModules();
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
      void loadModules();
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
      void loadModules();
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
        void loadModules();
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

  const navItems: Array<{
    key: AdminSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    badgeTone?: "gold" | "red";
  }> = [
    { key: "overview", label: "Overview", icon: LayoutDashboard },
    {
      key: "queue",
      label: "Review Queue",
      icon: ShieldAlert,
      badge: pendingDrafts.length || undefined,
      badgeTone: sensitiveCount > 0 ? "red" : "gold",
    },
    {
      key: "reporters",
      label: "Reporter Requests",
      icon: BadgeCheck,
      badge: pendingReporterApps || undefined,
      badgeTone: "gold",
    },
    { key: "health", label: "Feed Health", icon: Activity },
    { key: "ai", label: "AI Draft Desk", icon: Sparkles },
    { key: "videos", label: "Videos & Shorts", icon: Video },
    { key: "live", label: "Cricket & Live", icon: Radio },
    { key: "modules", label: "Local Modules", icon: Briefcase },
    { key: "push", label: "Push Alerts", icon: Bell },
    {
      key: "grievances",
      label: "Grievances",
      icon: FileWarning,
      badge: openGrievances + flags.length || undefined,
      badgeTone: "red",
    },
  ];

  const activeTitle = navItems.find((n) => n.key === section)?.label || "Newsroom";

  return (
    <div className="min-h-screen bg-[#F8F7F3] text-[#10203A] flex flex-col lg:flex-row">
      {/* Persistent Deep Navy Sidebar (Desktop) */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#062356] text-white border-r border-[#FFD000]/20">
        <div className="p-5 border-b border-white/10">
          <Link href="/" className="inline-block">
            <BrandLogo inverted showTagline compact />
          </Link>
          <span className="mt-2.5 inline-block text-[10px] font-extrabold tracking-[0.16em] uppercase px-2 py-0.5 rounded-full bg-[#FFD000]/15 text-[#FFD000] border border-[#FFD000]/35">
            Newsroom Command
          </span>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setSection(item.key)}
                className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${
                  active
                    ? "bg-[#FFD000] text-[#062356] font-bold shadow-sm"
                    : "text-slate-200 hover:bg-white/10"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-full tabular-nums ${
                      active
                        ? "bg-[#062356] text-[#FFD000]"
                        : item.badgeTone === "red"
                          ? "bg-[#FF3939] text-white"
                          : "bg-[#FFD000]/20 text-[#FFD000]"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-1.5 text-xs">
          <Link
            href="/"
            className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 font-semibold"
          >
            Live Reader <ExternalLink className="w-3.5 h-3.5 text-[#06A8E4]" />
          </Link>
          <Link
            href="/reporter"
            className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 font-semibold"
          >
            Reporter Studio <ArrowUpRight className="w-3.5 h-3.5 text-[#FFD000]" />
          </Link>
          <Link
            href="/login?next=/admin"
            className="flex items-center justify-center px-3 py-2 rounded-xl bg-[#06A8E4]/20 hover:bg-[#06A8E4]/30 text-[#7dd3fc] font-bold"
          >
            Sign In / Switch Account
          </Link>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 bg-[#062356] lg:bg-white border-b border-[#FFD000]/25 lg:border-slate-200 px-4 pt-[calc(env(safe-area-inset-top)+10px)] pb-3 lg:pt-0 lg:pb-0 min-h-[calc(56px+env(safe-area-inset-top))] lg:min-h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/" className="lg:hidden">
              <BrandLogo inverted compact />
            </Link>
            <div className="hidden lg:block min-w-0">
              <h1 className="font-display font-extrabold text-lg text-[#062356] leading-none">
                {activeTitle}
              </h1>
              <p className="text-[11px] text-slate-500 mt-0.5">
                AT@NewsLo Editorial CMS · AP, Telangana &amp; Markapuram
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!authRequired && (
              <>
                <button
                  type="button"
                  onClick={runLiveIngest}
                  disabled={busy}
                  className="px-3 py-1.5 rounded-xl bg-[#FFD000] text-[#062356] text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${busy ? "animate-spin" : ""}`} />
                  <span className="hidden sm:inline">Run Ingest</span>
                </button>
                {keyUnlocked && (
                  <button
                    type="button"
                    onClick={lockAdminSession}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-slate-50"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Lock</span>
                  </button>
                )}
              </>
            )}
            <Link
              href="/"
              className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-[#062356] text-xs font-bold hover:bg-slate-50"
            >
              Live App <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>
        </header>

        {/* Mobile Horizontal Pill Navigation */}
        <div className="lg:hidden bg-white border-b border-slate-200 px-3 py-2 overflow-x-auto flex gap-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setSection(item.key)}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border ${
                  active
                    ? "bg-[#062356] text-[#FFD000] border-[#062356]"
                    : "bg-[#F8F7F3] text-slate-700 border-slate-200"
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {item.label}
                {item.badge !== undefined && (
                  <span
                    className={`text-[10px] px-1.5 rounded-full ${
                      active ? "bg-[#FFD000] text-[#062356]" : "bg-[#FF3939] text-white"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <main className="flex-1 max-w-6xl w-full mx-auto p-4 lg:p-6 space-y-5">
          {authRequired ? (
            <div className="max-w-lg mx-auto my-10 bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4 shadow-sm">
              <div className="w-12 h-12 rounded-2xl bg-[#062356] text-[#FFD000] mx-auto flex items-center justify-center">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <h2 className="font-display font-extrabold text-xl text-[#062356]">
                Editor / Admin Sign-In Required
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Protected CMS actions (moderation queue, live ingest, push broadcasts, local modules, and grievances) are hidden from guests and enforced server-side.
              </p>

              <form onSubmit={unlockWithSecretKey} className="text-left space-y-2.5 pt-2 border-t border-slate-100">
                <label htmlFor="admin-secret-key" className="block text-[11px] font-bold text-[#062356]">
                  Admin Secret Key
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="admin-secret-key"
                    type={showAdminKey ? "text" : "password"}
                    value={adminKeyInput}
                    onChange={(e) => setAdminKeyInput(e.target.value)}
                    autoComplete="off"
                    placeholder="Enter server ADMIN_ACCESS_KEY"
                    className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-slate-300 bg-[#F8F7F3] text-sm focus:bg-white focus:border-[#062356] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdminKey((s) => !s)}
                    aria-label={showAdminKey ? "Hide secret key" : "Show secret key"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-[#062356]"
                  >
                    {showAdminKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {keyError && (
                  <p className="text-[11px] font-semibold text-red-600">{keyError}</p>
                )}
                <button
                  type="submit"
                  disabled={keyBusy}
                  className="w-full py-2.5 rounded-xl bg-[#062356] text-[#FFD000] text-xs font-extrabold disabled:opacity-60"
                >
                  {keyBusy ? "Verifying..." : "Unlock Admin CMS"}
                </button>
              </form>

              <div className="flex items-center gap-3 text-[11px] text-slate-400">
                <span className="flex-1 h-px bg-slate-200" />
                <span>or</span>
                <span className="flex-1 h-px bg-slate-200" />
              </div>

              <div className="flex flex-wrap justify-center gap-2">
                <Link
                  href="/login?next=/admin"
                  className="px-5 py-2.5 rounded-xl bg-[#06A8E4] text-white text-xs font-extrabold"
                >
                  Sign in with Account →
                </Link>
                <Link
                  href="/"
                  className="px-5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-bold"
                >
                  Back to Live Reader
                </Link>
              </div>
            </div>
          ) : (
            <>
          {bannerMsg && (
            <div className="bg-amber-50 border border-amber-200 text-amber-950 px-4 py-2.5 rounded-2xl text-xs font-semibold flex items-center justify-between gap-3">
              <span>{bannerMsg}</span>
              <button
                type="button"
                onClick={() => setBannerMsg(null)}
                className="text-amber-700 font-bold text-[11px] hover:underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* ============ OVERVIEW DASHBOARD ============ */}
          {section === "overview" && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
                {[
                  {
                    label: "Pending Review",
                    val: pendingDrafts.length,
                    accent: "text-[#062356]",
                    sub: `${drafts.filter((d) => d.status === "l2_verified").length} ready to publish`,
                  },
                  {
                    label: "Sensitive Flags",
                    val: sensitiveCount,
                    accent: sensitiveCount > 0 ? "text-[#FF3939]" : "text-emerald-700",
                    sub: "L2/L3 required",
                  },
                  {
                    label: "Live RSS Feeds",
                    val: healthSummary ? `${healthSummary.rssOk}/${healthSummary.rssTotal}` : "—",
                    accent: "text-[#06A8E4]",
                    sub: healthSummary?.rssError ? `${healthSummary.rssError} errors` : "Healthy",
                  },
                  {
                    label: "Shorts Channels",
                    val: healthSummary ? `${healthSummary.videoOk}/${healthSummary.videoTotal}` : "—",
                    accent: "text-emerald-700",
                    sub: "Embed-verified",
                  },
                  {
                    label: "Jobs / Events",
                    val: `${jobs.length}/${events.length}`,
                    accent: "text-[#062356]",
                    sub: `${banners.length} banners live`,
                  },
                  {
                    label: "Open Grievances",
                    val: openGrievances + flags.length,
                    accent: openGrievances > 0 ? "text-amber-700" : "text-emerald-700",
                    sub: `${pushToday}/4 push today`,
                  },
                ].map((k) => (
                  <div key={k.label} className="bg-white border border-slate-200 rounded-2xl p-4">
                    <div className="text-[11px] font-semibold text-slate-500">{k.label}</div>
                    <div className={`font-display font-extrabold text-2xl mt-1 tabular-nums ${k.accent}`}>
                      {k.val}
                    </div>
                    <div className="text-[10.5px] text-slate-400 mt-0.5">{k.sub}</div>
                  </div>
                ))}
              </div>

              {/* 1-Click Command Bar */}
              <div className="bg-[#062356] text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 border border-[#FFD000]/25">
                <div>
                  <h2 className="font-display font-extrabold text-base text-[#FFD000]">
                    Real-Time Newsroom Actions
                  </h2>
                  <p className="text-xs text-slate-200 mt-0.5">
                    Live AP/TS Telugu RSS updates every 60s automatically. Trigger manual import, AI translation, or health check anytime.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={runLiveIngest}
                    disabled={busy}
                    className="px-4 py-2 rounded-xl bg-[#FFD000] text-[#062356] text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${busy ? "animate-spin" : ""}`} /> Run Live Ingest
                  </button>
                  <button
                    type="button"
                    onClick={() => void runTeluguBackfill()}
                    disabled={busy}
                    className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 border border-white/20"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#FFD000]" /> Translate Telugu (AI)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection("health")}
                    className="px-4 py-2 rounded-xl bg-[#06A8E4]/20 hover:bg-[#06A8E4]/30 text-[#7dd3fc] text-xs font-bold inline-flex items-center gap-1.5 border border-[#06A8E4]/40"
                  >
                    <Activity className="w-3.5 h-3.5" /> Feed Health
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display font-bold text-sm text-[#062356]">
                      Latest Pending Review
                    </h3>
                    <button
                      type="button"
                      onClick={() => setSection("queue")}
                      className="text-xs font-bold text-[#06A8E4] hover:underline"
                    >
                      Open full queue →
                    </button>
                  </div>
                  {pendingDrafts.length === 0 ? (
                    <p className="text-xs text-slate-400 py-6 text-center">
                      No pending items awaiting editorial review.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {pendingDrafts.slice(0, 5).map((d) => (
                        <div key={d.id} className="py-2.5 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#10203A] truncate">
                              {d.titleEn || d.titleTe}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {d.mandalNameEn} · {d.category} · Flag: {d.sensitivityFlag}
                            </div>
                          </div>
                          <span className="shrink-0 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-100 text-[#062356]">
                            {d.status.replace("_", " ")}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                  <h3 className="font-display font-bold text-sm text-[#062356]">
                    Session Activity Log
                  </h3>
                  {auditLog.length === 0 ? (
                    <p className="text-xs text-slate-400 py-6 text-center">
                      Editorial actions taken during this session appear here.
                    </p>
                  ) : (
                    <ul className="space-y-1.5 text-xs text-slate-700 font-mono">
                      {auditLog.slice(0, 8).map((l, i) => (
                        <li key={i} className="bg-[#F8F7F3] px-2.5 py-1.5 rounded-lg">
                          • {l}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ============ 3-LEVEL EDITORIAL REVIEW QUEUE ============ */}
          {section === "queue" && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center gap-2 justify-between">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      value={queueSearch}
                      onChange={(e) => setQueueSearch(e.target.value)}
                      placeholder="Search headline, mandal, category, or source..."
                      className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-xl text-xs bg-[#F8F7F3]"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void loadQueue(0)}
                      className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold hover:bg-slate-50"
                    >
                      Refresh
                    </button>
                    {queuePage > 0 && (
                      <button
                        type="button"
                        onClick={() => void loadQueue(Math.max(0, queuePage - 30))}
                        className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                      >
                        Newer
                      </button>
                    )}
                    {drafts.length === 30 && (
                      <button
                        type="button"
                        onClick={() => void loadQueue(queuePage + 30)}
                        className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                      >
                        Older
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ["all", "All Pending"],
                      ["submitted", "Submitted"],
                      ["l1_verified", "L1 Verified"],
                      ["l2_verified", "L2 Ready"],
                      ["sensitive", `Sensitive (${sensitiveCount})`],
                    ] as const
                  ).map(([id, text]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setQueueFilter(id)}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold border ${
                        queueFilter === id
                          ? "bg-[#062356] text-[#FFD000] border-[#062356]"
                          : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      {text}
                    </button>
                  ))}
                </div>
              </div>

              {filteredDrafts.length === 0 && (
                <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">
                  No matching stories in this queue filter.
                </div>
              )}

              {filteredDrafts.map((d) => (
                <div key={d.id} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-bold text-[#062356]">{d.mandalNameEn}</span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold text-[10px]">
                        {d.category}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                          d.sensitivityFlag === "normal"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {d.sensitivityFlag}
                      </span>
                    </div>
                    <span className="text-[11px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-[#062356]/10 text-[#062356]">
                      {d.status.replace("_", " ")}
                    </span>
                  </div>

                  <Revision
                    story={d}
                    done={() => {
                      setBannerMsg("Revised story submitted for review.");
                      void loadQueue(queuePage);
                    }}
                  />

                  {d.videoUrl ? (
                    <video
                      controls
                      playsInline
                      preload="none"
                      className="max-h-64 w-full rounded-xl bg-[#04142e]"
                      src={d.videoUrl}
                    />
                  ) : (
                    d.imageUrl && (
                      <img
                        className="w-full max-h-64 object-contain rounded-xl bg-slate-100"
                        loading="lazy"
                        alt=""
                        src={d.imageUrl}
                      />
                    )
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span>
                      {d.authorName} · {d.sourceName}
                    </span>
                    <label className="inline-flex items-center gap-1.5 font-semibold text-[#062356]">
                      <input
                        type="checkbox"
                        checked={breaking[d.id] ?? !!d.isBreaking}
                        onChange={(e) => markBreaking({ ...breaking, [d.id]: e.target.checked })}
                      />
                      Breaking news
                    </label>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                    <div className="bg-[#F8F7F3] p-3 rounded-xl border border-slate-100">
                      <div className="text-[10.5px] font-bold uppercase text-slate-400 mb-1">English</div>
                      <div className="font-bold text-[#10203A]">{d.titleEn}</div>
                      <p className="text-xs text-slate-600 mt-1">{d.summaryEn}</p>
                    </div>
                    <div className="bg-[#F8F7F3] p-3 rounded-xl border border-slate-100">
                      <div className="text-[10.5px] font-bold uppercase text-slate-400 mb-1">Telugu</div>
                      <div className="font-bold text-[#10203A]">{d.titleTe}</div>
                      <p className="text-xs text-slate-600 mt-1">{d.summaryTe}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-100">
                    <button
                      disabled={!canTransitionStatus(d.status, "l1_verified")}
                      onClick={() => advanceLevel(d.id, "l1_verified")}
                      className="disabled:opacity-35 px-3.5 py-2 rounded-xl bg-slate-800 text-white text-xs font-bold"
                    >
                      L1 Verify
                    </button>
                    <button
                      disabled={!canTransitionStatus(d.status, "l2_verified")}
                      onClick={() => advanceLevel(d.id, "l2_verified")}
                      className="disabled:opacity-35 px-3.5 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold"
                    >
                      L2 Fact-Check
                    </button>
                    <button
                      disabled={!canTransitionStatus(d.status, "published")}
                      onClick={() => advanceLevel(d.id, "published")}
                      className="disabled:opacity-35 px-3.5 py-2 rounded-xl bg-[#15803D] text-white text-xs font-bold inline-flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> L3 Publish
                    </button>
                    <button
                      onClick={() => advanceLevel(d.id, "rejected")}
                      className="px-3.5 py-2 rounded-xl border border-red-300 text-red-600 text-xs font-bold inline-flex items-center gap-1 hover:bg-red-50"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ============ LIVE FEED & SHORTS HEALTH MONITOR ============ */}
          {section === "health" && (
            <FeedHealthPanel onLoaded={(payload) => setHealthSummary(payload.summary)} />
          )}

          {/* ============ AI DRAFT DESK ============ */}
          {section === "ai" && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <h2 className="font-display font-bold text-base text-[#062356]">
                Gemini Bilingual Draft Desk
              </h2>
              <textarea
                rows={6}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="Paste official press release or verified reporter notes..."
                className={INPUT}
              />
              <button
                onClick={runAiDraft}
                disabled={busy}
                className="px-4 py-2.5 rounded-xl bg-[#062356] text-[#FFD000] text-xs font-extrabold inline-flex items-center gap-1.5"
              >
                <Sparkles className="w-4 h-4" />{" "}
                {busy ? "Drafting..." : "Generate Telugu + English Draft"}
              </button>
              {aiResult && (
                <pre className="bg-[#062356] text-emerald-300 text-xs p-4 rounded-xl overflow-x-auto max-h-96">
                  {aiResult}
                </pre>
              )}
            </div>
          )}

          {/* ============ LIVE CRICKET & STREAM ============ */}
          {section === "live" && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <h2 className="font-display font-bold text-base text-[#062356] flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-[#06A8E4]" /> Live Cricket Ticker &amp; Stream
              </h2>
              <input
                value={cricketEn}
                onChange={(e) => setCricketEn(e.target.value)}
                placeholder="Cricket / Breaking Ticker (English)"
                className={INPUT}
              />
              <input
                value={cricketTe}
                onChange={(e) => setCricketTe(e.target.value)}
                placeholder="Cricket / Breaking Ticker (Telugu)"
                className={INPUT}
              />
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#062356]">
                <input type="checkbox" checked={streamOn} onChange={(e) => setStreamOn(e.target.checked)} />
                Stream is LIVE right now (shows Watch Live link)
              </label>
              <input
                value={streamTitle}
                onChange={(e) => setStreamTitle(e.target.value)}
                placeholder="Live Stream Title"
                className={INPUT}
              />
              <input
                value={streamUrl}
                onChange={(e) => setStreamUrl(e.target.value)}
                placeholder="YouTube Live URL or HLS .m3u8 URL"
                className={`${INPUT} font-mono`}
              />
              <button
                onClick={saveLiveConfig}
                disabled={busy}
                className="px-4 py-2.5 rounded-xl bg-[#062356] text-[#FFD000] text-xs font-extrabold"
              >
                Save Live Config
              </button>
            </div>
          )}

          {/* ============ VIDEOS & SHORTS CHANNELS ============ */}
          {section === "videos" && (
            <VideoChannelsPanel getAuthHeaders={getAuthHeaders} onStatus={(m) => setBannerMsg(m)} />
          )}

          {/* ============ LOCAL MODULES (PLACES, JOBS, EVENTS, ADS) ============ */}
          {section === "modules" && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <form
                className="bg-white rounded-2xl border border-slate-200 p-4 lg:col-span-3 space-y-3"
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
                    setBannerMsg("Verified village/ward saved.");
                    form.reset();
                  } catch {
                    setBannerMsg("Location could not be saved. Check fields & access.");
                  }
                }}
              >
                <h3 className="font-display font-bold text-sm text-[#062356]">
                  Add Verified Village or Ward
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                  <select name="mandal_id" aria-label="Mandal" className={INPUT}>
                    {MARKAPUR_MANDALS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nameEn}
                      </option>
                    ))}
                  </select>
                  <input name="name_en" className={INPUT} required placeholder="English name" />
                  <input name="name_te" className={INPUT} required placeholder="తెలుగు పేరు" />
                  <input
                    name="pin"
                    className={INPUT}
                    required
                    pattern="[1-9][0-9]{5}"
                    placeholder="6-digit PIN"
                  />
                </div>
                <button className="px-4 py-2 rounded-xl bg-[#062356] text-[#FFD000] text-xs font-extrabold">
                  Save Location
                </button>
              </form>

              {/* Jobs */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5">
                <h3 className="font-display font-bold text-sm text-[#062356]">Add Local Job</h3>
                <select
                  value={jobForm.category}
                  onChange={(e) => setJobForm({ ...jobForm, category: e.target.value })}
                  className={INPUT}
                >
                  {["Govt", "Sales", "Automobile", "Medical", "Pharmacy"].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
                <input
                  value={jobForm.titleTe}
                  onChange={(e) => setJobForm({ ...jobForm, titleTe: e.target.value })}
                  placeholder="తెలుగు శీర్షిక"
                  className={INPUT}
                />
                <input
                  value={jobForm.titleEn}
                  onChange={(e) => setJobForm({ ...jobForm, titleEn: e.target.value })}
                  placeholder="Job Title (EN)"
                  className={INPUT}
                />
                <input
                  value={jobForm.orgName}
                  onChange={(e) => setJobForm({ ...jobForm, orgName: e.target.value })}
                  placeholder="Company / Org"
                  className={INPUT}
                />
                <input
                  value={jobForm.salary}
                  onChange={(e) => setJobForm({ ...jobForm, salary: e.target.value })}
                  placeholder="Salary (e.g. ₹15,000/mo)"
                  className={INPUT}
                />
                <input
                  value={jobForm.location}
                  onChange={(e) => setJobForm({ ...jobForm, location: e.target.value })}
                  placeholder="Mandal / Town"
                  className={INPUT}
                />
                <label className="block text-[11px] font-semibold text-slate-500">
                  Apply by
                  <input
                    className={`${INPUT} mt-1`}
                    type="date"
                    value={jobForm.lastDate}
                    onChange={(e) => setJobForm({ ...jobForm, lastDate: e.target.value })}
                  />
                </label>
                <input
                  value={jobForm.phone}
                  onChange={(e) => setJobForm({ ...jobForm, phone: e.target.value })}
                  placeholder="Contact Phone"
                  className={INPUT}
                />
                <button
                  onClick={addJob}
                  className="w-full py-2.5 rounded-xl bg-[#062356] text-[#FFD000] text-xs font-extrabold"
                >
                  Publish Job
                </button>
                <div className="pt-2 border-t border-slate-100 space-y-1.5">
                  {jobs.map((j) => (
                    <div
                      key={j.id}
                      className="flex justify-between items-center text-xs bg-[#F8F7F3] p-2 rounded-xl"
                    >
                      <span className="truncate pr-2 font-medium">{j.title_en}</span>
                      <button onClick={() => deleteItem("jobs", j.id)} className="text-red-600">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Events */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5">
                <h3 className="font-display font-bold text-sm text-[#062356]">Add Festival / Event</h3>
                <input
                  value={evForm.category}
                  onChange={(e) => setEvForm({ ...evForm, category: e.target.value })}
                  placeholder="Category (Festival / Health)"
                  className={INPUT}
                />
                <select
                  className={INPUT}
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
                  className={INPUT}
                />
                <input
                  value={evForm.titleEn}
                  onChange={(e) => setEvForm({ ...evForm, titleEn: e.target.value })}
                  placeholder="Event Title (EN)"
                  className={INPUT}
                />
                <input
                  value={evForm.venue}
                  onChange={(e) => setEvForm({ ...evForm, venue: e.target.value })}
                  placeholder="Venue"
                  className={INPUT}
                />
                <input
                  type="datetime-local"
                  value={evForm.eventDate}
                  onChange={(e) => setEvForm({ ...evForm, eventDate: e.target.value })}
                  className={INPUT}
                />
                <button
                  onClick={addEvent}
                  className="w-full py-2.5 rounded-xl bg-[#062356] text-[#FFD000] text-xs font-extrabold"
                >
                  Publish Event
                </button>
                <div className="pt-2 border-t border-slate-100 space-y-1.5">
                  {events.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex justify-between items-center text-xs bg-[#F8F7F3] p-2 rounded-xl"
                    >
                      <span className="truncate pr-2 font-medium">{ev.title_en}</span>
                      <button onClick={() => deleteItem("events", ev.id)} className="text-red-600">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Ads & Wishes */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5">
                <h3 className="font-display font-bold text-sm text-[#062356]">Add Ad / Wish Card</h3>
                <select
                  value={adForm.bannerKind}
                  onChange={(e) => setAdForm({ ...adForm, bannerKind: e.target.value })}
                  className={INPUT}
                >
                  <option value="ad">Sponsored Ad</option>
                  <option value="wish">Community Wish</option>
                  <option value="festival">Festival Banner</option>
                </select>
                <input
                  type="url"
                  className={INPUT}
                  placeholder="https:// sponsor link"
                  value={adForm.ctaUrl}
                  onChange={(e) => setAdForm({ ...adForm, ctaUrl: e.target.value })}
                />
                <label className="block text-[11px] font-semibold text-slate-500">
                  Campaign end (IST)
                  <input
                    className={`${INPUT} mt-1`}
                    type="date"
                    value={adForm.until}
                    onChange={(e) => setAdForm({ ...adForm, until: e.target.value })}
                  />
                </label>
                <input
                  value={adForm.sponsorName}
                  onChange={(e) => setAdForm({ ...adForm, sponsorName: e.target.value })}
                  placeholder="Sponsor Name"
                  className={INPUT}
                />
                <select
                  className={INPUT}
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
                  className={INPUT}
                />
                <input
                  value={adForm.titleEn}
                  onChange={(e) => setAdForm({ ...adForm, titleEn: e.target.value })}
                  placeholder="Banner Headline (EN)"
                  className={INPUT}
                />
                <input
                  value={adForm.subtitleEn}
                  onChange={(e) => setAdForm({ ...adForm, subtitleEn: e.target.value })}
                  placeholder="Details / Offer / Phone"
                  className={INPUT}
                />
                {(adForm.sponsorName || adForm.titleEn) && (
                  <div className="bg-[#062356] text-white rounded-xl p-3.5 text-center space-y-1">
                    <div className="text-[10px] text-[#FFD000] font-bold uppercase tracking-wide">
                      Live preview · {adForm.bannerKind}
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
                  className="w-full py-2.5 rounded-xl bg-[#062356] text-[#FFD000] text-xs font-extrabold"
                >
                  Publish Banner
                </button>
                <div className="pt-2 border-t border-slate-100 space-y-1.5">
                  {banners.map((b) => (
                    <div
                      key={b.id}
                      className="flex justify-between items-center text-xs bg-[#F8F7F3] p-2 rounded-xl"
                    >
                      <div className="min-w-0 pr-2">
                        <div className="truncate font-semibold">{b.title_en}</div>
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

          {/* ============ PUSH NOTIFICATIONS ============ */}
          {section === "push" && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display font-bold text-base text-[#062356]">
                    Send Breaking Push Alert
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Registered devices: <strong>{pushCount}</strong> · Quiet hours: 10 PM – 7 AM IST
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full bg-[#062356] text-[#FFD000] text-xs font-bold tabular-nums">
                  {pushToday} / 4 sent today
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full bg-[#FFD000] transition-all"
                  style={{ width: `${Math.min(100, (pushToday / 4) * 100)}%` }}
                />
              </div>
              <input
                value={pushCode}
                onChange={(e) => setPushCode(e.target.value)}
                placeholder="Published story code (optional)"
                className={INPUT}
              />
              <input
                value={pushTitle}
                onChange={(e) => setPushTitle(e.target.value)}
                placeholder="Short headline (max 90 chars)"
                className={INPUT}
              />
              <textarea
                rows={3}
                value={pushBody}
                onChange={(e) => setPushBody(e.target.value)}
                placeholder="Alert message (max 180 chars)"
                className={INPUT}
              />
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <input
                  value={pushMandal}
                  onChange={(e) => setPushMandal(e.target.value)}
                  placeholder="Mandal ID or 'all'"
                  className="px-3 py-2 border border-slate-200 rounded-xl w-44 bg-[#F8F7F3]"
                />
                <label className="inline-flex items-center gap-2 font-semibold text-[#062356]">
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
                className="px-5 py-2.5 rounded-xl bg-[#062356] text-[#FFD000] text-xs font-extrabold inline-flex items-center gap-1.5"
              >
                <Bell className="w-4 h-4" /> Send Push Broadcast
              </button>
            </div>
          )}

          {/* ============ REPORTER VERIFICATION REQUESTS ============ */}
          {section === "reporters" && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display font-bold text-base text-[#062356]">
                    Reporter Verification Requests ({reporterApps.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Review Reporter ID details before granting verified Reporter role.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void loadReporterApps()}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold hover:bg-slate-50"
                >
                  Refresh
                </button>
              </div>

              {reporterApps.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">
                  No reporter applications yet.
                </div>
              ) : (
                reporterApps.map((app) => (
                  <div key={app.id} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-bold text-sm text-[#062356]">{app.full_name}</div>
                        <div className="text-xs text-slate-500">
                          {app.email} · {app.phone}
                        </div>
                      </div>
                      <span
                        className={`text-[10.5px] font-bold uppercase px-2.5 py-0.5 rounded-full ${
                          app.status === "approved"
                            ? "bg-emerald-100 text-emerald-800"
                            : app.status === "rejected"
                              ? "bg-red-100 text-red-700"
                              : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {app.status}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs bg-[#F8F7F3] p-3 rounded-xl">
                      <div>
                        <span className="text-slate-500 block text-[10px] font-bold uppercase">Reporter ID</span>
                        <span className="font-mono font-bold text-[#062356]">{app.reporter_id_code}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block text-[10px] font-bold uppercase">Organization</span>
                        <span>{app.organization || "—"}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block text-[10px] font-bold uppercase">Mandal</span>
                        <span>{MARKAPUR_MANDALS.find((m) => m.id === app.mandal_id)?.nameEn || app.mandal_id}</span>
                      </div>
                    </div>
                    {app.details && <p className="text-xs text-slate-600">{app.details}</p>}
                    {app.review_note && (
                      <p className="text-xs text-red-700 bg-red-50 rounded-lg px-2.5 py-1.5">
                        Note: {app.review_note}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      <span className="text-[11px] text-slate-400">
                        Submitted {new Date(app.created_at).toLocaleDateString("en-IN")}
                      </span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={busy || app.status === "approved"}
                          onClick={() => void reviewReporterApp(app.id, "approved")}
                          className="px-3.5 py-1.5 rounded-lg bg-[#15803D] text-white text-xs font-bold disabled:opacity-40"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={busy || app.status === "rejected"}
                          onClick={() => void reviewReporterApp(app.id, "rejected")}
                          className="px-3.5 py-1.5 rounded-lg border border-red-300 text-red-700 text-xs font-bold hover:bg-red-50 disabled:opacity-40"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* ============ GRIEVANCES & STORY REPORTS ============ */}
          {section === "grievances" && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display font-bold text-base text-[#062356]">
                    IT Rules 2021 Grievance Desk (15-Day SLA)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Public tickets submitted via <code>/grievance</code> and reader story reports.
                  </p>
                </div>
                <button
                  onClick={() => {
                    void loadGrievances();
                    void cases();
                  }}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold hover:bg-slate-50"
                >
                  Refresh All
                </button>
              </div>

              {flags.length > 0 && (
                <section className="space-y-2">
                  <h3 className="font-display font-bold text-sm text-[#062356]">
                    Story Reports ({flags.length})
                  </h3>
                  {flags.map((f) => (
                    <article
                      className="bg-white border border-slate-200 p-4 rounded-2xl text-xs space-y-2"
                      key={f.id}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-slate-500">{f.id}</span>
                        <span className="uppercase font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px]">
                          {f.status}
                        </span>
                      </div>
                      {f.articles && (
                        <a
                          href={"/?story=" + encodeURIComponent(f.articles.slug)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block font-bold text-[#062356] underline"
                        >
                          {f.articles.title_en}
                        </a>
                      )}
                      <p className="text-slate-600">{f.reason}</p>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          className="px-3 py-1.5 rounded-lg border border-slate-200 font-bold"
                          onClick={() => void cases(f.id, "reviewed")}
                        >
                          Mark Reviewed
                        </button>
                        <button
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold"
                          onClick={() => void cases(f.id, "resolved")}
                        >
                          Resolve
                        </button>
                        {f.articles && (
                          <button
                            className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-bold"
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
                            Withdraw Story
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </section>
              )}

              {grievances.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">
                  No grievance tickets found.
                </div>
              ) : (
                grievances.map((g) => (
                  <div key={g.id} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-bold text-[#062356]">{g.ticket_no}</span>
                      <span className="uppercase font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px]">
                        {g.status.replace("_", " ")}
                      </span>
                    </div>
                    <div className="text-xs text-slate-700 font-semibold">
                      {g.complainant_name} · {g.contact_email}
                    </div>
                    <p className="text-xs text-slate-600 bg-[#F8F7F3] p-3 rounded-xl">{g.complaint}</p>
                    {g.article_url && (
                      <div className="text-[11px] text-slate-500 truncate">URL: {g.article_url}</div>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      <span className="text-[11px] text-slate-500">
                        SLA due: {new Date(g.sla_due_at).toLocaleDateString("en-IN")}
                      </span>
                      <div className="flex gap-1.5">
                        {(["open", "in_progress", "resolved"] as const).map((st) => (
                          <button
                            key={st}
                            disabled={busy || g.status === st}
                            onClick={() => void updateGrievanceStatus(g.id, st)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                              g.status === st
                                ? "bg-[#062356] text-[#FFD000] border-[#062356]"
                                : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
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
            </>
          )}
        </main>
      </div>
    </div>
  );
}
