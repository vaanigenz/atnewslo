"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Bell, Bookmark, Briefcase, Calendar, CalendarDays, Check, CheckCircle2,
  ChevronLeft, ChevronRight, Eye, Flag, Flame, Home, Layers, MapPin, Menu,
  MessageCircle, MessageSquare, Moon, Play, Plus, Radio, RefreshCw, Search,
  Send, Share2, ShieldAlert, ShieldCheck, Sparkles, Sun, ThumbsDown,
  ThumbsUp, User, UserCheck, Users, Volume2, VolumeX, X
} from "lucide-react";
import { BrandLogo, WatermarkBadge } from "./Brand";
import { FlipDeck } from "./FlipDeck";
import { ShareCardModal } from "./ShareCardCanvas";
import { FactCheckModal } from "./FactCheckModal";
import { LocationPickerModal } from "./LocationPickerModal";
import { JobsView } from "./JobsView";
import { CalendarRasiView } from "./CalendarRasiView";
import { DISTRICT_CONFIG, MARKAPUR_MANDALS, MANDI_PRICES } from "@/lib/markapur-data";
import {
  SAMPLE_ARTICLES, SAMPLE_BANNERS, SAMPLE_CRICKET, SAMPLE_EVENTS,
  SAMPLE_MAGAZINES, SAMPLE_POLLS, SAMPLE_REELS, SAMPLE_STREAMS, SAMPLE_TICKER
} from "@/lib/demo-data";
import type { Article, Banner, Lang, Scope } from "@/lib/types";

type TabKey = "home" | "flip" | "live" | "reels" | "me";
type OverlayView = null | "jobs" | "calendar";

type DeckCard =
  | { kind: "digest"; id: string }
  | { kind: "article"; id: string; data: Article }
  | { kind: "banner"; id: string; data: Banner }
  | { kind: "invite"; id: string }
  | { kind: "end"; id: string };

interface CommentItem {
  id: string;
  author: string;
  text: string;
  time: string;
}

export function NewsApp({ initialArticles }: { initialArticles?: Article[] }) {
  const [articles, setArticles] = useState<Article[]>(initialArticles?.length ? initialArticles : SAMPLE_ARTICLES);
  const [lang, setLang] = useState<Lang>("en");
  const [dark, setDark] = useState(false);
  const [dataSaver, setDataSaver] = useState(false);
  const [largeFont, setLargeFont] = useState(false);
  const [scope, setScope] = useState<Scope>("local");
  const [selectedMandal, setSelectedMandal] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [tab, setTab] = useState<TabKey>("home");
  const [overlayView, setOverlayView] = useState<OverlayView>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [factCheckOpen, setFactCheckOpen] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [likedIds, setLikedIds] = useState<string[]>([]);
  const [dislikedIds, setDislikedIds] = useState<string[]>([]);
  const [revealedSensitive, setRevealedSensitive] = useState<string[]>([]);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [shareArticle, setShareArticle] = useState<Article | null>(null);
  const [authorDrawer, setAuthorDrawer] = useState<Article | null>(null);
  const [commentArticle, setCommentArticle] = useState<Article | null>(null);
  const [commentsMap, setCommentsMap] = useState<Record<string, CommentItem[]>>({});
  const [commentDraft, setCommentDraft] = useState("");
  const [reportArticle, setReportArticle] = useState<Article | null>(null);
  const [reportReason, setReportReason] = useState("Misinformation / Rumor");
  const [reportSent, setReportSent] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [pollVotes, setPollVotes] = useState<Record<string, string>>({});
  const [activeIndex, setActiveIndex] = useState(0);
  const [homeDot, setHomeDot] = useState(0);
  const [weatherSummary, setWeatherSummary] = useState<{ temp: number; wind: number } | null>(null);
  const [magOpen, setMagOpen] = useState<string | null>(null);
  const [activeReel, setActiveReel] = useState<string | null>(null);

  const carouselRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const savedLang = localStorage.getItem("at_lang") as Lang | null;
      const savedMandal = localStorage.getItem("at_mandal");
      const savedBm = JSON.parse(localStorage.getItem("at_bookmarks") || "[]");
      if (savedLang) setLang(savedLang);
      if (savedMandal) setSelectedMandal(savedMandal);
      if (Array.isArray(savedBm)) setBookmarks(savedBm);
    } catch {}
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  useEffect(() => {
    fetch(`/api/weather?mandal=${selectedMandal === "all" ? "markapuram" : selectedMandal}`)
      .then((r) => r.json())
      .then((d) => {
        if (typeof d?.temperature_c === "number") {
          setWeatherSummary({ temp: d.temperature_c, wind: d.wind_kmh });
        }
      })
      .catch(() => {});
  }, [selectedMandal]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3200);
  };

  const toggleLang = (next: Lang) => {
    setLang(next);
    try { localStorage.setItem("at_lang", next); } catch {}
  };

  const mandalLabel = useMemo(() => {
    if (selectedMandal === "all") return lang === "te" ? "మార్కాపురం" : "Markapur";
    const m = MARKAPUR_MANDALS.find((x) => x.id === selectedMandal);
    return m ? (lang === "te" ? m.nameTe : m.nameEn) : "Markapur";
  }, [lang, selectedMandal]);

  const pickMandal = (id: string, customLabel?: string) => {
    setSelectedMandal(id);
    setScope("local");
    setCategoryFilter("All");
    setOverlayView(null);
    setActiveIndex(0);
    try { localStorage.setItem("at_mandal", id); } catch {}
    showToast(id === "all" ? "All 21 Markapur Mandals" : `${customLabel || MARKAPUR_MANDALS.find((m) => m.id === id)?.nameEn || id} selected`);
  };

  const filteredArticles = useMemo(() => {
    return articles.filter((a) => {
      if (a.scope !== scope) return false;
      if (scope === "local" && selectedMandal !== "all" && a.mandalId !== selectedMandal) return false;
      if (categoryFilter !== "All" && a.category !== categoryFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          a.titleEn.toLowerCase().includes(q) ||
          a.titleTe.toLowerCase().includes(q) ||
          a.category.toLowerCase().includes(q) ||
          a.mandalNameEn.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [articles, scope, selectedMandal, categoryFilter, searchQuery]);

  // Complete Deck: Digest (#1) -> Articles + Interleaved Ads/Wishes -> Invite Card -> Caught-Up End Card
  const flipDeck = useMemo<DeckCard[]>(() => {
    if (filteredArticles.length === 0) return [];
    const out: DeckCard[] = [{ kind: "digest", id: "digest-0" }];
    let bIdx = 0;
    filteredArticles.forEach((art, idx) => {
      out.push({ kind: "article", id: art.id, data: art });
      if ((idx + 1) % 2 === 0 && bIdx < SAMPLE_BANNERS.length) {
        const b = SAMPLE_BANNERS[bIdx++];
        out.push({ kind: "banner", id: `banner-${b.id}`, data: b });
      }
    });
    out.push({ kind: "invite", id: "invite-card" });
    out.push({ kind: "end", id: "end-card" });
    return out;
  }, [filteredArticles]);

  const unreadCount = Math.max(0, filteredArticles.length - Math.min(filteredArticles.length, Math.max(0, activeIndex)));

  const jumpToArticle = (art: Article) => {
    setScope(art.scope);
    if (art.scope === "local") setSelectedMandal("all");
    setCategoryFilter("All");
    setSearchQuery("");
    setOverlayView(null);
    setTab("flip");
    // Locate index after next render cycle
    window.setTimeout(() => {
      setActiveIndex(1);
    }, 30);
  };

  const toggleBookmark = (id: string) => {
    setBookmarks((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try { localStorage.setItem("at_bookmarks", JSON.stringify(next)); } catch {}
      showToast(prev.includes(id) ? "Removed from Saved" : "Saved to Bookmarks");
      return next;
    });
  };

  const toggleLike = (id: string) => {
    const already = likedIds.includes(id);
    setLikedIds((p) => (already ? p.filter((x) => x !== id) : [...p, id]));
    setDislikedIds((p) => p.filter((x) => x !== id));
    setArticles((p) => p.map((a) => (a.id === id ? { ...a, likes: a.likes + (already ? -1 : 1) } : a)));
  };

  const toggleDislike = (id: string) => {
    const already = dislikedIds.includes(id);
    setDislikedIds((p) => (already ? p.filter((x) => x !== id) : [...p, id]));
    setLikedIds((p) => p.filter((x) => x !== id));
  };

  const speakStory = (article: Article) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      showToast("Audio read-aloud not supported on this browser");
      return;
    }
    if (speakingId === article.id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const text = lang === "te" ? `${article.titleTe}. ${article.summaryTe}` : `${article.titleEn}. ${article.summaryEn}`;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang === "te" ? "te-IN" : "en-IN";
    u.onend = () => setSpeakingId(null);
    setSpeakingId(article.id);
    window.speechSynthesis.speak(u);
  };

  const addComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentArticle || !commentDraft.trim()) return;
    const item: CommentItem = {
      id: String(Date.now()),
      author: "Reader (You)",
      text: commentDraft.trim(),
      time: "Just now"
    };
    setCommentsMap((p) => ({
      ...p,
      [commentArticle.id]: [item, ...(p[commentArticle.id] || [])]
    }));
    setArticles((p) =>
      p.map((a) => (a.id === commentArticle.id ? { ...a, commentsCount: (a.commentsCount || 0) + 1 } : a))
    );
    setCommentDraft("");
  };

  const submitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportArticle) return;
    try {
      await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ articleId: reportArticle.id, reason: reportReason })
      });
    } catch {}
    setReportSent(true);
    window.setTimeout(() => {
      setReportSent(false);
      setReportArticle(null);
      showToast("Flagged — sent to L2 Fact-Check Desk.");
    }, 850);
  };

  // Home 6-Deck Carousel config
  const homeDecks = [
    {
      num: 1,
      title: lang === "te" ? "తాజా వార్తలు" : "News",
      sub: lang === "te" ? "ఆంధ్రప్రదేశ్ & దేశం" : "AP State & India",
      badge: "60 Words",
      bg: "linear-gradient(145deg, #062356 0%, #0D3A82 100%)",
      numColor: "#FFD000",
      action: () => { setScope("state"); setCategoryFilter("All"); setTab("flip"); setActiveIndex(0); }
    },
    {
      num: 2,
      title: lang === "te" ? "స్థానిక వార్తలు" : "Local News",
      sub: `${mandalLabel} · 21 Mandals`,
      badge: `${SAMPLE_ARTICLES.filter((a) => a.scope === "local").length} Live`,
      bg: "linear-gradient(145deg, #111827 0%, #1F2937 100%)",
      numColor: "#FFD000",
      action: () => { setScope("local"); setCategoryFilter("All"); setTab("flip"); setActiveIndex(0); }
    },
    {
      num: 3,
      title: lang === "te" ? "న్యూస్ రీల్స్" : "News Reels",
      sub: lang === "te" ? "60 సెకన్ల వీడియోలు" : "Quick video updates",
      badge: "NEW",
      bg: "linear-gradient(145deg, #B45309 0%, #D97706 100%)",
      numColor: "#FFFFFF",
      action: () => setTab("reels")
    },
    {
      num: 4,
      title: lang === "te" ? "తెలుగు క్యాలెండర్" : "Calendar & Rasi",
      sub: lang === "te" ? "పంచాంగం & రాశి ఫలాలు" : "Panchangam & Horoscope",
      badge: "Today",
      bg: "linear-gradient(145deg, #15803D 0%, #166534 100%)",
      numColor: "#FFD000",
      action: () => setOverlayView("calendar")
    },
    {
      num: 5,
      title: lang === "te" ? "వైరల్ & ఫాక్ట్-చెక్" : "Fact-Check",
      sub: lang === "te" ? "atn.co ID తో నిర్ధారించండి" : "Verify forwarded cards",
      badge: "Truth",
      bg: "linear-gradient(145deg, #7C2D12 0%, #FF5A1F 100%)",
      numColor: "#FFFFFF",
      action: () => setFactCheckOpen(true)
    },
    {
      num: 6,
      title: lang === "te" ? "స్థానిక ఉద్యోగాలు" : "Local Jobs",
      sub: lang === "te" ? "మార్కాపురం జిల్లా" : "Markapur District alerts",
      badge: "Hiring",
      bg: "linear-gradient(145deg, #1E293B 0%, #0F172A 100%)",
      numColor: "#22C55E",
      action: () => setOverlayView("jobs")
    }
  ];

  const handleCarouselScroll = () => {
    const el = carouselRef.current;
    if (!el) return;
    const cardW = el.firstElementChild ? (el.firstElementChild as HTMLElement).offsetWidth + 10 : 180;
    const idx = Math.round(el.scrollLeft / cardW);
    setHomeDot(Math.max(0, Math.min(homeDecks.length - 1, idx)));
  };

  /* =================== DECK CARD RENDERER =================== */
  const renderDeckCard = (item: DeckCard, idx: number) => {
    /* Card #1: Summary Digest ("Have you read these stories?") */
    if (item.kind === "digest") {
      return (
        <section className="w-full h-full bg-[#062356] text-white flex flex-col justify-between p-5 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <WatermarkBadge />
            <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#FFD000] text-[#062356]">
              Quick Brief
            </span>
          </div>

          <div className="space-y-4 my-auto">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#FFD000]">
                {scope === "local" ? mandalLabel : scope.toUpperCase()} Edition
              </p>
              <h2 className="font-display font-extrabold text-2xl leading-tight mt-1">
                {lang === "te" ? "ఈ ముఖ్య వార్తలు చదివారా?" : "Have you read these stories?"}
              </h2>
            </div>

            <div className="space-y-2.5">
              {filteredArticles.slice(0, 4).map((art, i) => {
                const targetDeckIdx = flipDeck.findIndex((c) => c.kind === "article" && c.data.id === art.id);
                return (
                  <button
                    key={art.id}
                    data-no-flip
                    onClick={() => targetDeckIdx >= 0 && setActiveIndex(targetDeckIdx)}
                    className="w-full text-left flex items-start gap-3 p-2.5 rounded-2xl bg-white/10 border border-white/10 pressable"
                  >
                    <span className="w-6 h-6 rounded-full bg-[#FFD000] text-[#062356] font-extrabold text-xs flex items-center justify-center shrink-0 mt-0.5">
                      {i + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-bold leading-snug line-clamp-2">
                        {lang === "te" ? art.titleTe : art.titleEn}
                      </p>
                      <span className="text-[10px] text-slate-300">{art.mandalNameEn} · {art.publishedAt}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-300 pt-2">
            <span>Pull down to refresh</span>
            <button
              data-no-flip
              onClick={() => setActiveIndex(1)}
              className="font-extrabold text-[#FFD000] pressable"
            >
              Flip Up to Start ↑
            </button>
          </div>
        </section>
      );
    }

    /* Full-Bleed Sponsored Ad / Festival Wish Card */
    if (item.kind === "banner") {
      const b = item.data;
      const shareText = `${lang === "te" ? b.titleTe : b.titleEn}\n${lang === "te" ? b.subtitleTe : b.subtitleEn}\n— via AT@NewsLo`;
      return (
        <section
          className="w-full h-full flex flex-col justify-between p-6 text-white relative overflow-hidden"
          style={{ background: `linear-gradient(160deg, #062356 0%, #0B1220 55%, ${b.accentHex} 165%)` }}
        >
          <div className="flex items-center justify-between pt-1">
            <WatermarkBadge />
            <span className="text-[10px] font-extrabold uppercase tracking-wider bg-white/15 px-2.5 py-0.5 rounded-full">
              {b.sponsor}
            </span>
          </div>

          <div className="space-y-4 text-center my-auto px-2">
            <div className="w-14 h-14 rounded-2xl bg-[#FFD000] text-[#062356] mx-auto flex items-center justify-center shadow-lg">
              <Sparkles className="w-7 h-7" />
            </div>
            <h2 className="font-display font-extrabold text-[26px] leading-tight">
              {lang === "te" ? b.titleTe : b.titleEn}
            </h2>
            <p className="text-sm text-slate-100 leading-relaxed max-w-xs mx-auto">
              {lang === "te" ? b.subtitleTe : b.subtitleEn}
            </p>
            <a
              href={b.ctaUrl}
              target={b.ctaUrl.startsWith("http") ? "_blank" : undefined}
              rel="noreferrer"
              className="inline-flex items-center justify-center px-6 py-2.5 rounded-full bg-[#FFD000] text-[#062356] font-extrabold text-sm shadow-lg pressable"
            >
              {b.ctaLabel} →
            </a>
          </div>

          <div className="flex flex-col items-center gap-2 pb-1">
            <div className="flex gap-1.5">
              {SAMPLE_BANNERS.map((sb) => (
                <span key={sb.id} className={`h-1.5 rounded-full ${sb.id === b.id ? "w-5 bg-[#FFD000]" : "w-1.5 bg-white/40"}`} />
              ))}
            </div>
            <button
              onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, "_blank", "noopener,noreferrer")}
              className="inline-flex flex-col items-center gap-1 pressable"
            >
              <span className="w-11 h-11 rounded-full bg-[#25D366] text-white flex items-center justify-center shadow-lg">
                <MessageCircle className="w-5 h-5 fill-white" />
              </span>
              <span className="text-[10px] font-bold tracking-wider uppercase text-white/90">Share</span>
            </button>
          </div>
        </section>
      );
    }

    /* Invite Friends Community Card */
    if (item.kind === "invite") {
      return (
        <section className="w-full h-full bg-[#06132C] text-white flex flex-col justify-between p-6 text-center relative overflow-hidden">
          <div className="flex items-center justify-between">
            <WatermarkBadge />
            <span className="text-[10px] font-bold text-[#FFD000]">Community</span>
          </div>
          <div className="space-y-4 my-auto">
            <div className="w-16 h-16 rounded-full bg-[#FFD000] text-[#062356] mx-auto flex items-center justify-center shadow-xl">
              <Users className="w-8 h-8" />
            </div>
            <div className="font-display font-extrabold text-4xl text-[#FFD000]">21 Mandals</div>
            <h3 className="font-display font-extrabold text-xl">
              {lang === "te" ? "నిజమైన వార్తలను అందరితో పంచుకోండి" : "Share verified local news with your town"}
            </h3>
            <p className="text-xs text-slate-300 max-w-xs mx-auto leading-relaxed">
              Help friends &amp; family in Markapur District stop fake WhatsApp forwards with 3-level verified 60-word updates.
            </p>
            <button
              onClick={() =>
                window.open(
                  `https://wa.me/?text=${encodeURIComponent("Read verified 60-word Markapur District news on AT@NewsLo — No Spin. Real Truth.")}`,
                  "_blank",
                  "noopener,noreferrer"
                )
              }
              className="px-6 py-3 rounded-full bg-[#25D366] text-white font-extrabold text-sm shadow-lg inline-flex items-center gap-2 pressable"
            >
              <MessageCircle className="w-4 h-4 fill-white" /> Invite Friends on WhatsApp
            </button>
          </div>
          <p className="text-[10px] text-slate-400">Flip up for summary →</p>
        </section>
      );
    }

    /* Caught-Up End-of-Deck Card */
    if (item.kind === "end") {
      return (
        <section className="w-full h-full bg-[var(--surface)] text-[var(--ink)] flex flex-col items-center justify-center p-8 text-center space-y-4">
          <span className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950 text-[#15803D] flex items-center justify-center shadow-sm">
            <Check className="w-9 h-9 stroke-[3]" />
          </span>
          <h3 className="font-display font-extrabold text-xl">
            {lang === "te" ? "మీరు అన్ని వార్తలు చదివారు!" : "You've read all articles"}
          </h3>
          <p className="text-xs text-slate-500 max-w-xs leading-relaxed">
            You&apos;re all caught up on this edition. Return to the top digest or switch scope to AP, India, or World.
          </p>
          <div className="flex flex-col gap-2 w-full max-w-[220px] pt-2">
            <button
              onClick={() => setActiveIndex(0)}
              className="py-2.5 rounded-xl bg-[#062356] text-[#FFD000] text-xs font-extrabold pressable"
            >
              Back to Top Digest
            </button>
            <button
              onClick={() => { setTab("home"); setActiveIndex(0); }}
              className="py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold pressable"
            >
              Explore Home Decks
            </button>
          </div>
        </section>
      );
    }

    /* Standard 60-Word Story Card */
    const a = item.data;
    const isSensitive = a.sensitivityFlag === "sensitive_blur";
    const isRevealed = revealedSensitive.includes(a.id);
    const isLiked = likedIds.includes(a.id);
    const isDisliked = dislikedIds.includes(a.id);
    const isSaved = bookmarks.includes(a.id);
    const isSpeaking = speakingId === a.id;
    const title = lang === "te" ? a.titleTe : a.titleEn;
    const summary = lang === "te" ? a.summaryTe : a.summaryEn;
    const mandal = lang === "te" ? a.mandalNameTe : a.mandalNameEn;

    return (
      <article className="w-full h-full bg-[var(--surface)] flex flex-col overflow-hidden">
        {/* TOP 44%: Full-Bleed HD Photo + Overlapping AT@NewsLo + atn.co/ID Watermark */}
        <div className="relative h-[44%] w-full bg-slate-900 shrink-0">
          <img
            src={dataSaver ? a.imageUrl.replace("w=1200", "w=480") : a.imageUrl}
            alt={title}
            draggable={false}
            className={`w-full h-full object-cover ${isSensitive && !isRevealed ? "blur-xl scale-105" : ""}`}
          />
          {isSensitive && !isRevealed && (
            <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center p-4 text-center text-white">
              <ShieldAlert className="w-8 h-8 text-[#FFD000] mb-1" />
              <p className="text-xs font-extrabold uppercase">Sensitive Content</p>
              <button
                onClick={() => setRevealedSensitive((p) => [...p, a.id])}
                className="mt-2 px-3 py-1.5 rounded-full bg-white text-[#062356] text-xs font-bold pressable"
              >
                Tap to view
              </button>
            </div>
          )}

          <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1 bg-[#15803D] text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow">
              <CheckCircle2 className="w-3 h-3" /> {mandal}
            </span>
            {a.tagLabel && (
              <span className="bg-[#FFD000] text-[#062356] text-[9.5px] font-extrabold px-2 py-0.5 rounded-full shadow">
                {a.tagLabel}
              </span>
            )}
          </div>

          {/* Signature Seam Watermark Pill with unique short Article ID! */}
          <button
            onClick={() => setFactCheckOpen(true)}
            className="absolute -bottom-2.5 left-3 z-10 pressable"
            title="Tap to verify this Article ID"
          >
            <WatermarkBadge shortCode={a.shortCode} />
          </button>

          <button
            onClick={() => setAuthorDrawer(a)}
            className="absolute bottom-2 right-2.5 bg-black/65 backdrop-blur-xs text-white text-[10px] font-semibold px-2 py-0.5 rounded-full inline-flex items-center gap-1 pressable"
          >
            <UserCheck className="w-3 h-3 text-[#22C55E]" /> {a.authorName}
          </button>
        </div>

        {/* BOTTOM 56%: Crisp Story + Author Row + Action Bar */}
        <div className="flex-1 px-4 pt-5 pb-1.5 flex flex-col justify-between min-h-0">
          <div className="space-y-1.5 overflow-hidden">
            <h2 className={`font-display font-extrabold leading-[1.28] text-[var(--ink)] ${largeFont ? "text-[20px]" : "text-[17.5px]"}`}>
              {title}
            </h2>
            <p className={`text-slate-600 dark:text-slate-300 leading-[1.56] ${largeFont ? "text-[15.5px]" : "text-[13.5px]"}`}>
              {summary}
            </p>
            <div className="flex items-center justify-between text-[10.5px] text-slate-400 pt-1">
              <span>{a.publishedAt} · <Eye className="w-3 h-3 inline -mt-0.5" /> {a.views.toLocaleString()}</span>
              <span className="font-semibold text-slate-500">{idx + 1} of {flipDeck.length} Pages</span>
            </div>
          </div>

          {/* Action Bar w/ Floating Green WhatsApp Circle + Comments */}
          <div className="border-t border-slate-200 dark:border-slate-800 pt-2 pb-1 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-0.5">
              <button onClick={() => toggleLike(a.id)} className={`flex items-center gap-1 text-[11px] font-bold px-1.5 py-1 rounded-lg pressable ${isLiked ? "text-[#062356] dark:text-[#FFD000]" : "text-slate-600 dark:text-slate-300"}`}>
                <ThumbsUp className={`w-4 h-4 ${isLiked ? "fill-current" : ""}`} />
                <span>{a.likes}</span>
              </button>
              <button onClick={() => toggleDislike(a.id)} className={`p-1.5 rounded-lg pressable ${isDisliked ? "text-red-500" : "text-slate-500"}`} aria-label="Dislike">
                <ThumbsDown className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              onClick={() => setShareArticle(a)}
              className="-mt-4 flex flex-col items-center pressable"
              aria-label="Share on WhatsApp"
            >
              <span className="w-11 h-11 rounded-full bg-[#25D366] text-white flex items-center justify-center shadow-lg ring-4 ring-[var(--surface)]">
                <MessageCircle className="w-5 h-5 fill-white" />
              </span>
              <span className="text-[8.5px] font-extrabold tracking-wide text-slate-500 mt-0.5">SHARE</span>
            </button>

            <div className="flex items-center gap-0.5">
              <button onClick={() => setCommentArticle(a)} className="flex items-center gap-0.5 text-[11px] font-bold px-1.5 py-1 rounded-lg text-slate-600 dark:text-slate-300 pressable" aria-label="Comments">
                <MessageSquare className="w-4 h-4" />
                <span>{a.commentsCount || 0}</span>
              </button>
              <button onClick={() => speakStory(a)} className={`p-1.5 rounded-lg pressable ${isSpeaking ? "text-[#15803D]" : "text-slate-500"}`} aria-label="Listen audio">
                {isSpeaking ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button onClick={() => toggleBookmark(a.id)} className={`p-1.5 rounded-lg pressable ${isSaved ? "text-[#FF5A1F]" : "text-slate-500"}`} aria-label="Bookmark">
                <Bookmark className={`w-4 h-4 ${isSaved ? "fill-[#FF5A1F]" : ""}`} />
              </button>
              <button onClick={() => setReportArticle(a)} className="p-1.5 rounded-lg text-slate-400 pressable" aria-label="Flag story">
                <Flag className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="h-[100dvh] w-full bg-[#06132C] md:bg-[#E6EBF2] md:dark:bg-[#050B16] flex flex-col items-center overflow-hidden">
      <div className="w-full md:max-w-[440px] h-full bg-[var(--paper)] text-[var(--ink)] flex flex-col relative md:shadow-2xl md:border-x md:border-slate-300/60 overflow-hidden">

        {/* In-App Notification Pop-Up Toast */}
        {toast && (
          <div className="absolute top-14 left-3 right-3 z-50 bg-[#062356] text-white border-l-4 border-[#FFD000] px-3.5 py-2.5 rounded-xl shadow-2xl flex items-center justify-between gap-2 animate-sheet-up">
            <div className="flex items-center gap-2 text-xs font-semibold min-w-0">
              <Bell className="w-4 h-4 text-[#FFD000] shrink-0" />
              <span className="truncate">{toast}</span>
            </div>
            <button onClick={() => setToast(null)} className="pressable"><X className="w-3.5 h-3.5 text-slate-300" /></button>
          </div>
        )}

        {/* Full-screen overlay sub-views (Jobs / Telugu Calendar & Rasi) */}
        {overlayView === "jobs" ? (
          <JobsView
            lang={lang}
            onBack={() => setOverlayView(null)}
            onOpenLocation={() => setLocationOpen(true)}
            mandalLabel={mandalLabel}
            onToast={showToast}
          />
        ) : overlayView === "calendar" ? (
          <CalendarRasiView lang={lang} onBack={() => setOverlayView(null)} />
        ) : (
          <>
            {/* Top Bar — Dark Navy on Home Hub, crisp on Reader */}
            <header className={`shrink-0 z-30 pt-safe ${tab === "home" ? "bg-[#062356] text-white" : "bg-[var(--surface)] border-b border-slate-200 dark:border-slate-800"}`}>
              <div className="px-3 h-12 flex items-center justify-between gap-2">
                <button
                  onClick={() => setMenuOpen(true)}
                  className={`p-1.5 rounded-xl pressable ${tab === "home" ? "bg-white/10 text-white" : "hover-tint text-[#062356] dark:text-white"}`}
                  aria-label="Open Menu"
                >
                  <Menu className="w-5 h-5" />
                </button>

                {tab === "flip" ? (
                  <button
                    onClick={() => setLocationOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#062356] text-white text-[11px] font-bold pressable shadow-xs"
                  >
                    <MapPin className="w-3 h-3 text-[#FFD000]" />
                    <span>{scope === "local" ? mandalLabel : scope.toUpperCase()}</span>
                    <span className="text-[#FFD000] font-extrabold">· {unreadCount}</span>
                  </button>
                ) : (
                  <button onClick={() => setTab("home")} className="pressable">
                    <BrandLogo inverted={tab === "home" || dark} compact />
                  </button>
                )}

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setFactCheckOpen(true)}
                    className={`p-1.5 rounded-xl pressable ${tab === "home" ? "bg-white/10 text-[#FFD000]" : "hover-tint text-[#062356] dark:text-[#FFD000]"}`}
                    aria-label="Fact-Check Verifier"
                    title="Verify Article ID"
                  >
                    <ShieldCheck className="w-4.5 h-4.5" />
                  </button>
                  <Link
                    href="/reporter"
                    className="w-8 h-8 rounded-xl bg-[#FFD000] text-[#062356] flex items-center justify-center shadow-xs pressable"
                    aria-label="Submit news"
                  >
                    <Plus className="w-4.5 h-4.5 stroke-[2.5]" />
                  </Link>
                </div>
              </div>

              {/* Breaking News Ticker + Live Cricket */}
              <div className="bg-[#041738] text-white text-[10.5px] flex items-center overflow-hidden">
                <span className="bg-[#FFD000] text-[#062356] font-extrabold px-2 py-1 text-[9px] tracking-wider uppercase shrink-0">
                  LIVE
                </span>
                <div className="overflow-hidden flex-1 py-1">
                  <div className="animate-marquee gap-8 pr-8">
                    {[...SAMPLE_TICKER, { id: "cr", textEn: `CRICKET: ${SAMPLE_CRICKET.score} (${SAMPLE_CRICKET.status})`, textTe: `క్రికెట్: ${SAMPLE_CRICKET.score}` }, ...SAMPLE_TICKER].map((t, i) => (
                      <span key={`${t.id}-${i}`} className="whitespace-nowrap">● {lang === "te" ? t.textTe : t.textEn}</span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Scope Strip on Flip Tab */}
              {tab === "flip" && (
                <div className="px-2 py-1 flex items-center justify-between gap-1 border-t border-slate-100 dark:border-slate-800 bg-[var(--surface)]">
                  <div className="flex items-center gap-1 overflow-x-auto h-snap">
                    {(
                      [
                        { key: "local", en: "Markapur", te: "మార్కాపురం" },
                        { key: "state", en: "AP", te: "ఏపీ" },
                        { key: "national", en: "India", te: "దేశం" },
                        { key: "international", en: "World", te: "ప్రపంచం" }
                      ] as const
                    ).map((s) => (
                      <button
                        key={s.key}
                        onClick={() => { setScope(s.key); setActiveIndex(0); }}
                        className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold whitespace-nowrap shrink-0 pressable ${
                          scope === s.key ? "bg-[#062356] text-[#FFD000]" : "text-slate-500"
                        }`}
                      >
                        {lang === "te" ? s.te : s.en}
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={() => setTab("home")}
                    className="inline-flex items-center gap-0.5 text-[10px] font-extrabold text-[#062356] dark:text-[#FFD000] shrink-0 pr-1 pressable"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" /> Home
                  </button>
                </div>
              )}
            </header>

            {/* ================= TAB 1: HOME DISCOVERY HUB ================= */}
            {tab === "home" && (
              <div className="flex-1 overflow-y-auto scroll-contain bg-[#06132C] text-white pb-4">
                {/* Greeting + Location + News > quick jump */}
                <div className="px-3.5 pt-3 pb-2 flex items-center justify-between gap-2">
                  <button
                    onClick={() => setLocationOpen(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold bg-white/10 px-3 py-1.5 rounded-full pressable"
                  >
                    <MapPin className="w-3.5 h-3.5 text-[#FFD000]" />
                    <span>{mandalLabel}</span>
                    <span className="text-slate-300 text-[10px]">Change</span>
                  </button>
                  <button
                    onClick={() => { setScope("local"); setTab("flip"); setActiveIndex(0); }}
                    className="inline-flex items-center gap-1 text-xs font-extrabold text-[#FFD000] pressable"
                  >
                    Read News <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Horizontal Numbered Deck Carousel (1..6 of 6) */}
                <div
                  ref={carouselRef}
                  onScroll={handleCarouselScroll}
                  className="h-snap gap-2.5 px-3.5 pt-1 pb-2"
                >
                  {homeDecks.map((d) => (
                    <button
                      key={d.num}
                      onClick={d.action}
                      className="w-[46%] min-w-[162px] h-44 rounded-3xl p-4 text-left flex flex-col justify-between shrink-0 border border-white/15 shadow-lg pressable relative overflow-hidden"
                      style={{ background: d.bg }}
                    >
                      <div className="flex items-start justify-between">
                        <span className="font-display font-extrabold text-4xl leading-none" style={{ color: d.numColor }}>
                          {d.num}
                        </span>
                        <span className="text-[9.5px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-white/20 text-white">
                          {d.badge}
                        </span>
                      </div>
                      <div className="space-y-0.5">
                        <div className="text-[9.5px] font-bold text-white/70">{d.num} of {homeDecks.length}</div>
                        <div className="font-display font-extrabold text-base leading-tight">{d.title}</div>
                        <div className="text-[11px] text-white/80 truncate">{d.sub}</div>
                      </div>
                    </button>
                  ))}
                </div>

                {/* Pagination Dots */}
                <div className="flex items-center justify-center gap-1.5 py-1.5">
                  {homeDecks.map((d, i) => (
                    <span
                      key={d.num}
                      className={`h-1.5 rounded-full transition-all ${homeDot === i ? "w-5 bg-[#FFD000]" : "w-1.5 bg-white/30"}`}
                    />
                  ))}
                </div>

                {/* NEWS REELS 3-column vertical thumbnail strip */}
                <div className="px-3.5 pt-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display font-extrabold text-xs uppercase tracking-wider text-[#FFD000] flex items-center gap-1.5">
                      <Flame className="w-3.5 h-3.5" /> News Reels
                    </h3>
                    <button onClick={() => setTab("reels")} className="text-[11px] font-bold text-slate-300 pressable">
                      See all →
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {SAMPLE_REELS.slice(0, 3).map((reel) => (
                      <button
                        key={reel.id}
                        onClick={() => setActiveReel(reel.id)}
                        className="relative aspect-[3/4] rounded-2xl overflow-hidden bg-slate-900 text-left group pressable border border-white/10"
                      >
                        <img src={reel.thumbnail} alt={reel.titleEn} className="w-full h-full object-cover opacity-85" />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
                        <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-white/25 backdrop-blur-xs flex items-center justify-center">
                          <Play className="w-3 h-3 fill-white text-white ml-0.5" />
                        </span>
                        <div className="absolute bottom-2 inset-x-2">
                          <div className="text-[9px] font-bold text-[#FFD000]">{reel.duration} · {reel.views}</div>
                          <div className="text-[10.5px] font-bold leading-tight line-clamp-2">
                            {lang === "te" ? reel.titleTe : reel.titleEn}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quick Utility Bar: Fact-Check + Weather + Mandi */}
                <div className="px-3.5 pt-4 grid grid-cols-2 gap-2.5">
                  <button
                    onClick={() => setFactCheckOpen(true)}
                    className="rounded-2xl bg-[#FFD000] text-[#062356] p-3 text-left pressable"
                  >
                    <ShieldCheck className="w-5 h-5 mb-1" />
                    <div className="font-display font-extrabold text-xs">Fact-Check ID</div>
                    <div className="text-[10px] font-semibold opacity-80">Verify WhatsApp card</div>
                  </button>
                  <div className="rounded-2xl bg-white/10 border border-white/15 p-3">
                    <div className="text-[10px] font-bold text-[#FFD000] uppercase">Weather · {mandalLabel}</div>
                    <div className="font-display font-extrabold text-xl mt-0.5">
                      {weatherSummary ? `${weatherSummary.temp}°C` : "28°C"}
                    </div>
                    <div className="text-[10px] text-slate-300">
                      Chilli: {MANDI_PRICES[0].price.split(" ")[0]} ({MANDI_PRICES[0].change})
                    </div>
                  </div>
                </div>

                {/* Daily Opinion Poll */}
                <div className="px-3.5 pt-4">
                  {SAMPLE_POLLS.map((poll) => {
                    const total = poll.options.reduce((s, o) => s + o.votes, 0) + (pollVotes[poll.id] ? 1 : 0);
                    return (
                      <div key={poll.id} className="bg-white/10 border border-white/15 rounded-2xl p-3.5 space-y-2">
                        <div className="text-[10px] font-extrabold uppercase text-[#FFD000]">Daily Citizen Poll</div>
                        <h3 className="font-display font-extrabold text-sm leading-snug">{lang === "te" ? poll.questionTe : poll.questionEn}</h3>
                        {poll.options.map((opt) => {
                          const voted = pollVotes[poll.id] === opt.id;
                          const count = opt.votes + (voted ? 1 : 0);
                          const pct = Math.round((count / total) * 100);
                          return (
                            <button
                              key={opt.id}
                              onClick={() => setPollVotes((p) => ({ ...p, [poll.id]: opt.id }))}
                              className="w-full text-left relative overflow-hidden border border-white/20 rounded-xl p-2 text-xs font-semibold pressable"
                            >
                              {pollVotes[poll.id] && <div className="absolute inset-y-0 left-0 bg-[#FFD000]/30" style={{ width: `${pct}%` }} />}
                              <div className="relative flex justify-between">
                                <span>{lang === "te" ? opt.labelTe : opt.labelEn}</span>
                                {pollVotes[poll.id] && <span className="font-extrabold text-[#FFD000]">{pct}%</span>}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ================= TAB 2: 3D FLIP FEED ================= */}
            {tab === "flip" && (
              <div className="flex-1 flex flex-col relative overflow-hidden">
                <FlipDeck
                  items={flipDeck}
                  activeIndex={Math.min(activeIndex, Math.max(0, flipDeck.length - 1))}
                  onIndexChange={setActiveIndex}
                  renderCard={renderDeckCard}
                  onRefresh={() => showToast("Feed refreshed with latest verified news")}
                  emptyState={
                    <div className="h-full flex flex-col items-center justify-center p-6 text-center space-y-3">
                      <p className="font-bold text-sm">No stories for this filter yet.</p>
                      <button
                        onClick={() => { setSelectedMandal("all"); setCategoryFilter("All"); setSearchQuery(""); setActiveIndex(0); }}
                        className="px-4 py-2 rounded-xl bg-[#062356] text-[#FFD000] text-xs font-bold pressable"
                      >
                        Show All 21 Mandals
                      </button>
                    </div>
                  }
                />
                {/* Thin bottom local switcher pill */}
                <div className="shrink-0 bg-[var(--paper)] border-t border-slate-200 dark:border-slate-800 px-3 py-1 flex items-center justify-between text-[10.5px]">
                  <button
                    onClick={() => setActiveIndex(0)}
                    className="inline-flex items-center gap-1 font-extrabold text-[#062356] dark:text-[#FFD000] pressable"
                  >
                    {scope === "local" ? mandalLabel : scope.toUpperCase()} ^
                  </button>
                  <button
                    onClick={() => { setActiveIndex(0); showToast("Checked for fresh updates"); }}
                    className="inline-flex items-center gap-1 font-bold text-slate-500 pressable"
                  >
                    <RefreshCw className="w-3 h-3" /> Reload
                  </button>
                </div>
              </div>
            )}

            {/* ================= TAB 3: LIVE STREAMING & FESTIVALS ================= */}
            {tab === "live" && (
              <div className="flex-1 overflow-y-auto scroll-contain p-3.5 space-y-4">
                {SAMPLE_STREAMS.map((s) => (
                  <div key={s.id} className="bg-[var(--surface)] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800">
                    <div className="relative aspect-video bg-black">
                      <iframe src={s.streamUrl} title={s.titleEn} className="w-full h-full" allowFullScreen />
                      <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 bg-red-600 text-white text-[9.5px] font-extrabold px-2 py-0.5 rounded-full">
                        <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" /> LIVE · {s.viewers.toLocaleString()}
                      </span>
                    </div>
                    <div className="p-3">
                      <div className="text-[10px] font-bold text-[#062356] dark:text-[#FFD000] uppercase">{s.mandalName}</div>
                      <h2 className="font-display font-extrabold text-sm">{lang === "te" ? s.titleTe : s.titleEn}</h2>
                    </div>
                  </div>
                ))}
                <h3 className="font-display font-extrabold text-sm flex items-center gap-1.5"><Calendar className="w-4 h-4 text-[#062356] dark:text-[#FFD000]" /> Markapur Festivals &amp; Programs</h3>
                <div className="space-y-2">
                  {SAMPLE_EVENTS.map((ev) => (
                    <div key={ev.id} className="bg-[var(--surface)] border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5">
                      <div className="flex justify-between text-[10px] font-bold"><span className="text-[#062356] dark:text-[#FFD000] uppercase">{ev.category} · {ev.mandalName}</span><span className="text-[#15803D]">{ev.dateLabel}</span></div>
                      <div className="font-bold text-sm mt-1">{lang === "te" ? ev.titleTe : ev.titleEn}</div>
                      <div className="text-[11px] text-slate-500">{ev.venue}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ================= TAB 4: REELS ================= */}
            {tab === "reels" && (
              <div className="flex-1 overflow-y-auto scroll-contain p-3.5 bg-[#06132C] text-white space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-display font-extrabold text-base">Short News Reels</h2>
                  <span className="text-[10px] font-extrabold bg-[#FFD000] text-[#062356] px-2 py-0.5 rounded-full">SAMPLE</span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {SAMPLE_REELS.map((reel) => (
                    <button
                      key={reel.id}
                      onClick={() => setActiveReel(reel.id)}
                      className="relative aspect-[3/4] rounded-2xl overflow-hidden bg-slate-900 text-left pressable border border-white/10"
                    >
                      <img src={reel.thumbnail} alt={reel.titleEn} className="w-full h-full object-cover opacity-85" />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/10 to-transparent" />
                      <span className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-[#FFD000] text-[#062356] flex items-center justify-center shadow-lg">
                        <Play className="w-4 h-4 fill-current ml-0.5" />
                      </span>
                      <div className="absolute bottom-2.5 inset-x-2.5 space-y-0.5">
                        <div className="text-[9.5px] font-bold text-[#FFD000]">{reel.mandalEn} · {reel.duration}</div>
                        <div className="text-xs font-extrabold leading-tight line-clamp-2">
                          {lang === "te" ? reel.titleTe : reel.titleEn}
                        </div>
                        <div className="text-[10px] text-slate-300">{reel.views} views</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* ================= TAB 5: ME / PROFILE / FACT-CHECK ================= */}
            {tab === "me" && (
              <div className="flex-1 overflow-y-auto scroll-contain p-3.5 space-y-3">
                <div className="bg-[#062356] text-white rounded-3xl p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="w-11 h-11 rounded-2xl bg-[#FFD000] text-[#062356] flex items-center justify-center">
                      <User className="w-5 h-5" />
                    </span>
                    <div>
                      <div className="font-display font-extrabold text-sm">Reader Account</div>
                      <div className="text-[11px] text-slate-300">Location: {mandalLabel} · {lang === "te" ? "తెలుగు" : "English"}</div>
                    </div>
                  </div>
                  <Link href="/login" className="px-3 py-1.5 rounded-full bg-[#FFD000] text-[#062356] text-[10.5px] font-extrabold pressable">
                    Sign In
                  </Link>
                </div>

                {/* Fact Check highlight */}
                <button
                  onClick={() => setFactCheckOpen(true)}
                  className="w-full rounded-2xl bg-[#FFD000] text-[#062356] p-3.5 flex items-center justify-between pressable shadow-xs"
                >
                  <div className="flex items-center gap-2.5 text-left">
                    <ShieldCheck className="w-6 h-6 shrink-0" />
                    <div>
                      <div className="font-display font-extrabold text-sm">Fact-Check Verifier</div>
                      <div className="text-[11px] font-semibold opacity-80">Enter atn.co/ID to verify screenshots</div>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#062356] text-[#FFD000] text-[10px] font-extrabold">CHECK NOW</span>
                </button>

                {/* Quick Modules */}
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => setLocationOpen(true)} className="p-3 rounded-2xl bg-[var(--surface)] border border-slate-200 dark:border-slate-800 text-left pressable">
                    <MapPin className="w-4 h-4 text-[#062356] dark:text-[#FFD000] mb-1" />
                    <div className="text-xs font-extrabold">Change Location</div>
                    <div className="text-[10px] text-slate-500">{mandalLabel}</div>
                  </button>
                  <button onClick={() => setOverlayView("jobs")} className="p-3 rounded-2xl bg-[var(--surface)] border border-slate-200 dark:border-slate-800 text-left pressable">
                    <Briefcase className="w-4 h-4 text-[#15803D] mb-1" />
                    <div className="text-xs font-extrabold">Local Jobs</div>
                    <div className="text-[10px] text-slate-500">Markapur District</div>
                  </button>
                  <button onClick={() => setOverlayView("calendar")} className="p-3 rounded-2xl bg-[var(--surface)] border border-slate-200 dark:border-slate-800 text-left pressable">
                    <CalendarDays className="w-4 h-4 text-[#FF5A1F] mb-1" />
                    <div className="text-xs font-extrabold">Telugu Calendar</div>
                    <div className="text-[10px] text-slate-500">Panchangam &amp; Rasi</div>
                  </button>
                  <button onClick={() => setMagOpen(SAMPLE_MAGAZINES[0].id)} className="p-3 rounded-2xl bg-[var(--surface)] border border-slate-200 dark:border-slate-800 text-left pressable">
                    <Layers className="w-4 h-4 text-[#D97706] mb-1" />
                    <div className="text-xs font-extrabold">Magazines</div>
                    <div className="text-[10px] text-slate-500">4 Special Decks</div>
                  </button>
                </div>

                {/* Newsroom Links */}
                <div className="grid grid-cols-1 gap-2 text-xs font-bold">
                  <Link href="/reporter" className="p-3.5 rounded-2xl bg-[#062356] text-[#FFD000] flex justify-between items-center pressable">
                    <span>Citizen Reporter Studio (Voice + GPS)</span><span>→</span>
                  </Link>
                  <Link href="/admin" className="p-3.5 rounded-2xl bg-[#111827] text-white flex justify-between items-center pressable">
                    <span>3-Level Editorial CMS &amp; AI Desk</span><span>→</span>
                  </Link>
                </div>

                {/* Reading Preferences */}
                <div className="bg-[var(--surface)] border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 space-y-2.5 text-xs font-semibold">
                  <div className="flex items-center justify-between">
                    <span>Language</span>
                    <div className="inline-flex rounded-full border border-slate-300 dark:border-slate-700 p-0.5 text-[10.5px] font-bold">
                      <button onClick={() => toggleLang("te")} className={`px-2.5 py-0.5 rounded-full pressable ${lang === "te" ? "bg-[#062356] text-[#FFD000]" : "text-slate-500"}`}>తెలుగు</button>
                      <button onClick={() => toggleLang("en")} className={`px-2.5 py-0.5 rounded-full pressable ${lang === "en" ? "bg-[#062356] text-white" : "text-slate-500"}`}>EN</button>
                    </div>
                  </div>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span>Dark Mode</span>
                    <button onClick={() => setDark((d) => !d)} className="px-2.5 py-1 rounded-lg bg-[var(--paper)] border border-slate-200 dark:border-slate-700 inline-flex items-center gap-1 pressable">
                      {dark ? <><Sun className="w-3.5 h-3.5 text-[#FFD000]" /> Light</> : <><Moon className="w-3.5 h-3.5 text-[#062356]" /> Dark</>}
                    </button>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={largeFont} onChange={(e) => setLargeFont(e.target.checked)} /> Larger Reading Font</label>
                  <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={dataSaver} onChange={(e) => setDataSaver(e.target.checked)} /> Data-Saver Images (4G)</label>
                  <div className="text-[11px] text-slate-500">Saved Bookmarks: <strong>{bookmarks.length}</strong></div>
                </div>

                {/* Legal Links */}
                <div className="bg-[var(--surface)] border border-slate-200 dark:border-slate-800 rounded-2xl p-3 flex flex-wrap gap-1.5 text-[10.5px] font-bold">
                  <Link href="/privacy" className="px-2.5 py-1.5 rounded-lg border">Privacy (DPDP)</Link>
                  <Link href="/terms" className="px-2.5 py-1.5 rounded-lg border">Terms</Link>
                  <Link href="/editorial-policy" className="px-2.5 py-1.5 rounded-lg border">Editorial Policy</Link>
                  <Link href="/grievance" className="px-2.5 py-1.5 rounded-lg border">Grievance Officer</Link>
                  <Link href="/delete-account" className="px-2.5 py-1.5 rounded-lg border text-red-600">Delete Account</Link>
                </div>
              </div>
            )}

            {/* Fixed 5-Tab Bottom Navigation w/ Safe Area */}
            <nav className="shrink-0 bg-[var(--surface)] border-t border-slate-200 dark:border-slate-800 pb-safe z-30">
              <div className="h-14 grid grid-cols-5 text-[10px] font-bold">
                {[
                  { key: "home", icon: Home, label: "Home" },
                  { key: "flip", icon: Layers, label: "News" },
                  { key: "live", icon: Radio, label: "Live" },
                  { key: "reels", icon: Play, label: "Reels" },
                  { key: "me", icon: User, label: "Me" }
                ].map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.key;
                  return (
                    <button
                      key={item.key}
                      onClick={() => setTab(item.key as TabKey)}
                      className={`flex flex-col items-center justify-center gap-0.5 pressable ${active ? "text-[#062356] dark:text-[#FFD000]" : "text-slate-400"}`}
                    >
                      <Icon className="w-4.5 h-4.5" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </nav>
          </>
        )}

        {/* ================= SLIDE-OUT MENU DRAWER (Left) ================= */}
        {menuOpen && (
          <div className="fixed inset-0 z-50 bg-black/60 flex" data-no-flip>
            <div className="w-[84%] max-w-[320px] h-full bg-[var(--surface)] text-[var(--ink)] flex flex-col animate-drawer-left shadow-2xl pt-safe pb-safe">
              <div className="bg-[#062356] text-white p-4 flex items-center justify-between">
                <BrandLogo inverted compact />
                <button onClick={() => setMenuOpen(false)} className="p-1.5 rounded-full bg-white/10 pressable" aria-label="Close menu">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto scroll-contain p-4 space-y-4">
                {/* Search */}
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") { setMenuOpen(false); setTab("flip"); setActiveIndex(0); }
                    }}
                    placeholder="Search news, mandal..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl text-sm bg-[var(--paper)] border border-slate-200 dark:border-slate-700"
                  />
                </div>

                {/* Language & Location Rows */}
                <div className="space-y-2 text-xs font-bold">
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--paper)]">
                    <span>Language</span>
                    <div className="inline-flex rounded-full border border-slate-300 dark:border-slate-700 p-0.5 text-[10px]">
                      <button onClick={() => toggleLang("te")} className={`px-2 py-0.5 rounded-full ${lang === "te" ? "bg-[#062356] text-[#FFD000]" : "text-slate-500"}`}>తె</button>
                      <button onClick={() => toggleLang("en")} className={`px-2 py-0.5 rounded-full ${lang === "en" ? "bg-[#062356] text-white" : "text-slate-500"}`}>EN</button>
                    </div>
                  </div>
                  <button
                    onClick={() => { setMenuOpen(false); setLocationOpen(true); }}
                    className="w-full flex items-center justify-between p-2.5 rounded-xl bg-[var(--paper)] pressable"
                  >
                    <span className="inline-flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-[#FF5A1F]" /> {mandalLabel}</span>
                    <span className="text-[#062356] dark:text-[#FFD000]">Change</span>
                  </button>
                </div>

                {/* Categories */}
                <div className="space-y-2">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Categories</div>
                  <div className="flex flex-wrap gap-1.5">
                    {["All", "Civic", "Politics", "Crime", "Weather", "Business", "Tech"].map((c) => (
                      <button
                        key={c}
                        onClick={() => { setCategoryFilter(c); setMenuOpen(false); setTab("flip"); setActiveIndex(0); }}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold border pressable ${
                          categoryFilter === c ? "bg-[#062356] text-[#FFD000] border-[#062356]" : "border-slate-200 dark:border-slate-700"
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Fact-Check Highlight Row */}
                <button
                  onClick={() => { setMenuOpen(false); setFactCheckOpen(true); }}
                  className="w-full p-3 rounded-2xl bg-[#FFD000] text-[#062356] flex items-center justify-between text-xs font-extrabold pressable"
                >
                  <span className="inline-flex items-center gap-2"><ShieldCheck className="w-4 h-4" /> Fact Check</span>
                  <span className="px-2 py-0.5 rounded-full bg-[#062356] text-[#FFD000] text-[9.5px]">CHECK NOW</span>
                </button>

                {/* Feature Shortcuts */}
                <div className="space-y-1 text-xs font-bold">
                  <button onClick={() => { setMenuOpen(false); setOverlayView("jobs"); }} className="w-full text-left px-3 py-2.5 rounded-xl hover-tint flex items-center gap-2.5 pressable">
                    <Briefcase className="w-4 h-4 text-[#15803D]" /> Local Jobs (Markapur)
                  </button>
                  <button onClick={() => { setMenuOpen(false); setOverlayView("calendar"); }} className="w-full text-left px-3 py-2.5 rounded-xl hover-tint flex items-center gap-2.5 pressable">
                    <CalendarDays className="w-4 h-4 text-[#FF5A1F]" /> Telugu Calendar &amp; Rasi
                  </button>
                  <button onClick={() => { setMenuOpen(false); setTab("reels"); }} className="w-full text-left px-3 py-2.5 rounded-xl hover-tint flex items-center gap-2.5 pressable">
                    <Play className="w-4 h-4 text-[#D97706]" /> Status Videos &amp; Reels
                  </button>
                  <Link href="/grievance" onClick={() => setMenuOpen(false)} className="w-full text-left px-3 py-2.5 rounded-xl hover-tint flex items-center gap-2.5">
                    <Flag className="w-4 h-4 text-slate-500" /> Feedback / Grievance Officer
                  </Link>
                </div>

                {/* Markapur 21 Mandals Quick Jump */}
                <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    {DISTRICT_CONFIG.nameEn} · 21 Mandals
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {MARKAPUR_MANDALS.slice(0, 8).map((m) => (
                      <button
                        key={m.id}
                        onClick={() => { pickMandal(m.id); setMenuOpen(false); setTab("flip"); }}
                        className="px-2 py-1.5 rounded-lg bg-[var(--paper)] text-[10.5px] font-semibold truncate text-left pressable"
                      >
                        {lang === "te" ? m.nameTe : m.nameEn}
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={() => { setMenuOpen(false); setLocationOpen(true); }}
                    className="text-[11px] font-extrabold text-[#062356] dark:text-[#FFD000]"
                  >
                    View all 21 mandals &amp; pincodes →
                  </button>
                </div>
              </div>
            </div>
            <button className="flex-1" onClick={() => setMenuOpen(false)} aria-label="Dismiss menu backdrop" />
          </div>
        )}

        {/* ================= MODALS ================= */}
        {factCheckOpen && (
          <FactCheckModal
            articles={articles}
            lang={lang}
            onClose={() => setFactCheckOpen(false)}
            onOpenArticle={jumpToArticle}
          />
        )}

        {locationOpen && (
          <LocationPickerModal
            lang={lang}
            currentMandalId={selectedMandal}
            onSelectMandal={pickMandal}
            onClose={() => setLocationOpen(false)}
          />
        )}

        {shareArticle && (
          <ShareCardModal
            article={shareArticle}
            lang={lang}
            onClose={() => setShareArticle(null)}
            onShared={() => setArticles((p) => p.map((a) => (a.id === shareArticle.id ? { ...a, shares: a.shares + 1 } : a)))}
          />
        )}

        {commentArticle && (
          <div className="fixed inset-0 z-50 bg-black/65 flex items-end sm:items-center justify-center p-0 sm:p-4" data-no-flip>
            <div className="w-full max-w-sm max-h-[75dvh] bg-[var(--surface)] text-[var(--ink)] rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl animate-sheet-up pb-safe">
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <h3 className="font-display font-extrabold text-sm">Comments ({commentArticle.commentsCount || 0})</h3>
                <button onClick={() => setCommentArticle(null)} className="pressable"><X className="w-5 h-5" /></button>
              </div>
              <div className="flex-1 overflow-y-auto scroll-contain p-4 space-y-2.5">
                {(commentsMap[commentArticle.id] || []).length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-6">Be the first to share a respectful local view.</p>
                ) : (
                  (commentsMap[commentArticle.id] || []).map((c) => (
                    <div key={c.id} className="p-2.5 rounded-xl bg-[var(--paper)] text-xs space-y-0.5">
                      <div className="flex justify-between"><strong className="text-[#062356] dark:text-[#FFD000]">{c.author}</strong><span className="text-[10px] text-slate-400">{c.time}</span></div>
                      <p>{c.text}</p>
                    </div>
                  ))
                )}
              </div>
              <form onSubmit={addComment} className="p-3 border-t border-slate-200 dark:border-slate-800 flex gap-2">
                <input
                  value={commentDraft}
                  onChange={(e) => setCommentDraft(e.target.value)}
                  placeholder="Write a comment..."
                  className="flex-1 px-3 py-2 rounded-xl text-sm bg-[var(--paper)] border border-slate-200 dark:border-slate-700"
                />
                <button type="submit" className="px-3.5 rounded-xl bg-[#062356] text-[#FFD000] pressable" aria-label="Post comment">
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        )}

        {authorDrawer && (
          <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" data-no-flip>
            <div className="w-full max-w-xs bg-[var(--surface)] rounded-2xl p-5 shadow-2xl space-y-3 animate-sheet-up">
              <div className="flex justify-between items-start">
                <div>
                  <div className="inline-flex items-center gap-1 text-[10px] font-extrabold text-[#15803D] uppercase"><CheckCircle2 className="w-3.5 h-3.5" /> Verified Author</div>
                  <h3 className="font-display font-extrabold text-lg">{authorDrawer.authorName}</h3>
                  <p className="text-xs text-slate-500">{authorDrawer.authorRole}</p>
                </div>
                <button onClick={() => setAuthorDrawer(null)} className="pressable"><X className="w-5 h-5" /></button>
              </div>
              <div className="grid grid-cols-2 gap-2 text-center bg-[var(--paper)] p-3 rounded-xl">
                <div><div className="font-extrabold text-lg">{authorDrawer.views.toLocaleString()}</div><div className="text-[10px] text-slate-500">Views</div></div>
                <div><div className="font-extrabold text-lg">{authorDrawer.likes}</div><div className="text-[10px] text-slate-500">Likes</div></div>
              </div>
            </div>
          </div>
        )}

        {reportArticle && (
          <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" data-no-flip>
            <form onSubmit={submitReport} className="w-full max-w-xs bg-[var(--surface)] rounded-2xl p-5 shadow-2xl space-y-3 animate-sheet-up">
              <div className="flex justify-between items-center">
                <h3 className="font-display font-extrabold text-base">Flag / Report Story</h3>
                <button type="button" onClick={() => setReportArticle(null)} className="pressable"><X className="w-5 h-5" /></button>
              </div>
              <select value={reportReason} onChange={(e) => setReportReason(e.target.value)} className="w-full p-2.5 rounded-xl border text-sm bg-[var(--paper)]">
                <option>Misinformation / Rumor</option>
                <option>Defamation / Unverified Political Claim</option>
                <option>Sensitive / Graphic Image</option>
                <option>Copyright / Duplicate Photo</option>
                <option>Minor / POCSO Privacy Concern</option>
              </select>
              <button type="submit" disabled={reportSent} className="w-full py-2.5 rounded-xl bg-[#062356] text-[#FFD000] font-bold text-xs pressable">
                {reportSent ? "Sent to L2 Fact-Check Desk ✓" : "Submit Flag"}
              </button>
            </form>
          </div>
        )}

        {magOpen && (
          <div className="fixed inset-0 z-50 bg-[#062356] text-white flex flex-col justify-between p-6 pt-safe pb-safe">
            <div className="flex justify-between items-center"><BrandLogo inverted /><button onClick={() => setMagOpen(null)} className="p-2 rounded-full bg-white/10 pressable"><X className="w-5 h-5" /></button></div>
            <div className="text-center space-y-3 my-auto">
              <span className="text-[10px] font-extrabold uppercase tracking-widest bg-[#FFD000] text-[#062356] px-3 py-1 rounded-full">Digital Magazine</span>
              <h2 className="font-display font-extrabold text-2xl">{SAMPLE_MAGAZINES.find((m) => m.id === magOpen)?.titleEn}</h2>
              <p className="text-sm text-slate-200 max-w-xs mx-auto">Swipeable magazine decks connect to Supabase CMS table once populated.</p>
            </div>
            <button onClick={() => setMagOpen(null)} className="w-full py-3 rounded-xl bg-[#FFD000] text-[#062356] font-extrabold text-sm pressable">Close Deck</button>
          </div>
        )}

        {activeReel && (() => {
          const reel = SAMPLE_REELS.find((r) => r.id === activeReel);
          if (!reel) return null;
          return (
            <div className="fixed inset-0 z-50 bg-black text-white flex flex-col justify-between p-5 pt-safe pb-safe">
              <img src={reel.thumbnail} alt={reel.titleEn} className="absolute inset-0 w-full h-full object-cover opacity-55" />
              <div className="relative flex justify-between items-center">
                <WatermarkBadge />
                <button onClick={() => setActiveReel(null)} className="p-2 rounded-full bg-black/50 pressable"><X className="w-5 h-5" /></button>
              </div>
              <div className="relative text-center my-auto space-y-2">
                <span className="w-16 h-16 rounded-full bg-[#FFD000] text-[#062356] mx-auto flex items-center justify-center shadow-xl">
                  <Play className="w-7 h-7 fill-current ml-0.5" />
                </span>
                <p className="text-[11px] font-bold text-[#FFD000] uppercase">Sample Reel Preview · {reel.duration}</p>
                <p className="text-xs text-slate-200 max-w-xs mx-auto">Connect Cloudflare R2 MP4 / YouTube Shorts URLs in CMS to play live reels.</p>
              </div>
              <div className="relative space-y-1">
                <div className="text-[10px] font-bold text-[#FFD000]">{reel.mandalEn} · {reel.views} views</div>
                <h3 className="font-display font-extrabold text-lg leading-snug">{lang === "te" ? reel.titleTe : reel.titleEn}</h3>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
}
