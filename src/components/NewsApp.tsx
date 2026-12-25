"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Bell, Bookmark, Briefcase, Calendar, CalendarDays, Check, CheckCircle2,
  ChevronLeft, ChevronRight, CloudSun, Eye, Flag, Home, Layers, MapPin, Menu,
  MessageCircle, MessageSquare, Moon, Play, Plus, Radio, RefreshCw, Search,
  Send, ShieldAlert, ShieldCheck, Sparkles, Sun, ThumbsDown, ThumbsUp,
  TrendingUp, User, UserCheck, Users, Volume2, VolumeX, X
} from "lucide-react";
import { BrandLogo, BrandMark, WatermarkBadge } from "./Brand";
import { FlipDeck } from "./FlipDeck";
import { ShareCardModal } from "./ShareCardCanvas";
import { FactCheckModal } from "./FactCheckModal";
import { LocationPickerModal } from "./LocationPickerModal";
import { JobsView } from "./JobsView";
import { CalendarRasiView } from "./CalendarRasiView";
import { DISTRICT_CONFIG, MARKAPUR_MANDALS, MANDI_PRICES } from "@/lib/markapur-data";
import { t } from "@/lib/i18n";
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
  | { kind: "quote"; id: string }
  | { kind: "quiz"; id: string }
  | { kind: "banner"; id: string; data: Banner }
  | { kind: "invite"; id: string }
  | { kind: "end"; id: string };

interface CommentItem {
  id: string;
  author: string;
  text: string;
  time: string;
}

interface ToastState {
  msg: string;
  undoLabel?: string;
  onUndo?: () => void;
}

export function NewsApp({ initialArticles }: { initialArticles?: Article[] }) {
  const [articles, setArticles] = useState<Article[]>(initialArticles?.length ? initialArticles : SAMPLE_ARTICLES);
  const [lang, setLang] = useState<Lang>("en");
  const [dark, setDark] = useState(false);
  const [dataSaver, setDataSaver] = useState(false);
  const [largeFont, setLargeFont] = useState(false);
  const [scope, setScope] = useState<Scope | "all">("all");
  const [selectedMandal, setSelectedMandal] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [tab, setTab] = useState<TabKey>("home");
  const [overlayView, setOverlayView] = useState<OverlayView>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [savedOpen, setSavedOpen] = useState(false);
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
  const [toast, setToast] = useState<ToastState | null>(null);
  const [pollVotes, setPollVotes] = useState<Record<string, string>>({});
  const [activeIndex, setActiveIndex] = useState(0);
  const [weatherSummary, setWeatherSummary] = useState<{ temp: number; wind: number } | null>(null);
  const [magOpen, setMagOpen] = useState<string | null>(null);
  const [activeReel, setActiveReel] = useState<string | null>(null);
  const [marketsExpanded, setMarketsExpanded] = useState(false);
  const [liveCricket, setLiveCricket] = useState<{ en: string; te: string } | null>(null);
  const [liveBanners, setLiveBanners] = useState<Banner[]>(SAMPLE_BANNERS);
  const [livePolls, setLivePolls] = useState(SAMPLE_POLLS);
  const [mandiList, setMandiList] = useState<{ cropEn: string; cropTe: string; price: string; change: string }[]>(MANDI_PRICES);
  const [isLiveMandi, setIsLiveMandi] = useState(false);
  const [zoomArticle, setZoomArticle] = useState<Article | null>(null);
  const [quizPicked, setQuizPicked] = useState<string | null>(null);
  const [hasMoreArticles, setHasMoreArticles] = useState(true);
  const loadingMoreRef = useRef(false);
  const seenBannerIdsRef = useRef<Set<string>>(new Set());

  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      const savedLang = localStorage.getItem("at_lang") as Lang | null;
      const savedMandal = localStorage.getItem("at_mandal");
      const savedBm = JSON.parse(localStorage.getItem("at_bookmarks") || "[]");
      const savedLikes = JSON.parse(localStorage.getItem("at_likes") || "[]");
      const savedDislikes = JSON.parse(localStorage.getItem("at_dislikes") || "[]");
      const savedPolls = JSON.parse(localStorage.getItem("at_poll_votes") || "{}");
      if (savedLang) setLang(savedLang);
      if (savedMandal) setSelectedMandal(savedMandal);
      if (Array.isArray(savedBm)) setBookmarks(savedBm);
      if (Array.isArray(savedLikes)) setLikedIds(savedLikes);
      if (Array.isArray(savedDislikes)) setDislikedIds(savedDislikes);
      if (savedPolls && typeof savedPolls === "object") setPollVotes(savedPolls);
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

  // Sync live Supabase 004 modules (cricket ticker + sponsor banners) identically with Mobile App
  useEffect(() => {
    fetch("/api/cricket")
      .then((r) => r.json())
      .then((d) => {
        if (d?.ok && d?.live && d?.tickerEn) {
          setLiveCricket({
            en: String(d.tickerEn),
            te: String(d.tickerTe || d.tickerEn)
          });
        }
      })
      .catch(() => {});

    fetch("/api/modules")
      .then((r) => r.json())
      .then((d) => {
        if (!d?.ok) return;
        if (d.config?.live_cricket_en) {
          setLiveCricket((prev) =>
            prev || {
              en: d.config.live_cricket_en,
              te: d.config.live_cricket_te || d.config.live_cricket_en
            }
          );
        }
        if (Array.isArray(d.polls) && d.polls.length > 0) {
          setLivePolls(
            d.polls.map((p: { id: string; question_en: string; question_te: string; options?: Array<{ id: string; label_en: string; label_te: string; votes?: number }> }) => ({
              id: p.id,
              questionEn: p.question_en,
              questionTe: p.question_te,
              options: Array.isArray(p.options)
                ? p.options.map((o) => ({ id: o.id, labelEn: o.label_en, labelTe: o.label_te, votes: o.votes || 0 }))
                : []
            }))
          );
        }
        if (Array.isArray(d.mandiPrices) && d.mandiPrices.length > 0) {
          setIsLiveMandi(true);
          setMandiList(
            d.mandiPrices.map((m: { crop_en: string; crop_te: string; price_label: string; change_label: string }) => ({
              cropEn: m.crop_en,
              cropTe: m.crop_te,
              price: m.price_label,
              change: m.change_label
            }))
          );
        }
        if (Array.isArray(d.banners) && d.banners.length > 0) {
          setLiveBanners(
            d.banners.map((b: { id: string; kind: string; sponsor_name?: string; title_en: string; title_te: string; subtitle_en?: string; subtitle_te?: string; cta_label?: string }) => ({
              id: b.id,
              kind: b.kind === "wish" || b.kind === "festival" ? "wish" : "ad",
              sponsor: b.sponsor_name || "Local Sponsor",
              titleEn: b.title_en,
              titleTe: b.title_te,
              subtitleEn: b.subtitle_en || "",
              subtitleTe: b.subtitle_te || "",
              ctaLabel: b.cta_label || "Share on WhatsApp",
              ctaUrl: `https://wa.me/?text=${encodeURIComponent(b.title_en)}`,
              accent: "#062356"
            }))
          );
        }
      })
      .catch(() => {});
  }, []);

  // Automatic infinite pagination as user approaches the end of loaded stories
  useEffect(() => {
    if (!hasMoreArticles || loadingMoreRef.current) return;
    if (articles.length < 15 || activeIndex < Math.max(0, articles.length - 8)) return;
    loadingMoreRef.current = true;
    fetch(`/api/articles?status=published&limit=30&offset=${articles.length}`)
      .then((r) => r.json())
      .then((d) => {
        if (!d?.ok || d?.source !== "supabase" || !Array.isArray(d.items) || d.items.length === 0) {
          setHasMoreArticles(false);
          return;
        }
        if (d.items.length < 30) setHasMoreArticles(false);
        setArticles((prev) => {
          const seen = new Set(prev.map((x) => x.id));
          const fresh = (d.items as Article[]).filter((x) => !seen.has(x.id));
          return fresh.length ? [...prev, ...fresh] : prev;
        });
      })
      .catch(() => {})
      .finally(() => {
        loadingMoreRef.current = false;
      });
  }, [activeIndex, articles.length, hasMoreArticles]);

  const showToast = (msg: string, opts?: { undoLabel?: string; onUndo?: () => void }) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ msg, undoLabel: opts?.undoLabel, onUndo: opts?.onUndo });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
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
    showToast(id === "all" ? "Showing all 21 Markapur mandals" : `Location set to ${customLabel || MARKAPUR_MANDALS.find((m) => m.id === id)?.nameEn || id}`);
  };

  const filteredArticles = useMemo(() => {
    return articles.filter((a) => {
      if (scope !== "all" && a.scope !== scope) return false;
      if (scope === "local" && selectedMandal !== "all" && a.mandalId !== selectedMandal) return false;
      if (scope === "all" && selectedMandal !== "all" && a.scope === "local" && a.mandalId !== selectedMandal) return false;
      if (categoryFilter !== "All" && a.category !== categoryFilter) return false;
      return true;
    });
  }, [articles, scope, selectedMandal, categoryFilter]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return articles.filter(
      (a) =>
        a.titleEn.toLowerCase().includes(q) ||
        a.titleTe.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        a.mandalNameEn.toLowerCase().includes(q) ||
        (a.shortCode || "").toLowerCase().includes(q)
    );
  }, [articles, searchQuery]);

  const savedArticles = useMemo(() => {
    return articles.filter((a) => bookmarks.includes(a.id));
  }, [articles, bookmarks]);

  const leadArticle = useMemo(() => {
    return articles.find((a) => a.scope === "local" && (selectedMandal === "all" || a.mandalId === selectedMandal)) || articles[0];
  }, [articles, selectedMandal]);

  const flipDeck = useMemo<DeckCard[]>(() => {
    if (filteredArticles.length === 0) return [];
    const out: DeckCard[] = [{ kind: "digest", id: "digest-0" }];
    let bIdx = 0;
    filteredArticles.forEach((art, idx) => {
      out.push({ kind: "article", id: art.id, data: art });
      if (idx === 1) {
        out.push({ kind: "quiz", id: "daily-quiz-1" });
      }
      if (idx === 2) {
        out.push({ kind: "quote", id: "daily-quote-1" });
      }
      if ((idx + 1) % 3 === 0 && bIdx < liveBanners.length) {
        const b = liveBanners[bIdx++];
        out.push({ kind: "banner", id: `banner-${b.id}`, data: b });
      }
    });
    out.push({ kind: "invite", id: "invite-card" });
    out.push({ kind: "end", id: "end-card" });
    return out;
  }, [filteredArticles, liveBanners]);

  const unreadCount = Math.max(0, filteredArticles.length - Math.min(filteredArticles.length, Math.max(0, activeIndex)));

  const jumpToArticle = (art: Article) => {
    setScope(art.scope);
    if (art.scope === "local") setSelectedMandal("all");
    setCategoryFilter("All");
    setSearchOpen(false);
    setSavedOpen(false);
    setOverlayView(null);
    setTab("flip");
    window.setTimeout(() => {
      const idx = flipDeck.findIndex((c) => c.kind === "article" && c.data.id === art.id);
      setActiveIndex(idx >= 0 ? idx : 1);
    }, 30);
  };

  const toggleBookmark = (id: string) => {
    const wasSaved = bookmarks.includes(id);
    const next = wasSaved ? bookmarks.filter((x) => x !== id) : [...bookmarks, id];
    setBookmarks(next);
    try { localStorage.setItem("at_bookmarks", JSON.stringify(next)); } catch {}
    showToast(wasSaved ? "Removed from saved" : "Saved to bookmarks", {
      undoLabel: "Undo",
      onUndo: () => {
        setBookmarks(bookmarks);
        try { localStorage.setItem("at_bookmarks", JSON.stringify(bookmarks)); } catch {}
        setToast(null);
      }
    });
  };

  const postReaction = (articleId: string, kind: "like" | "unlike" | "dislike" | "undislike") => {
    fetch("/api/articles/react", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ articleId, kind })
    }).catch(() => {});
  };

  const toggleLike = (id: string) => {
    const alreadyLiked = likedIds.includes(id);
    const wasDisliked = dislikedIds.includes(id);
    const nextLikes = alreadyLiked ? likedIds.filter((x) => x !== id) : [...likedIds, id];
    const nextDislikes = dislikedIds.filter((x) => x !== id);
    setLikedIds(nextLikes);
    setDislikedIds(nextDislikes);
    try {
      localStorage.setItem("at_likes", JSON.stringify(nextLikes));
      localStorage.setItem("at_dislikes", JSON.stringify(nextDislikes));
    } catch {}
    setArticles((p) =>
      p.map((a) =>
        a.id === id
          ? {
              ...a,
              likes: Math.max(0, a.likes + (alreadyLiked ? -1 : 1)),
              dislikes: wasDisliked ? Math.max(0, (a.dislikes || 0) - 1) : a.dislikes || 0
            }
          : a
      )
    );
    postReaction(id, alreadyLiked ? "unlike" : "like");
    if (!alreadyLiked && wasDisliked) {
      postReaction(id, "undislike");
    }
  };

  const toggleDislike = (id: string) => {
    const alreadyDisliked = dislikedIds.includes(id);
    const wasLiked = likedIds.includes(id);
    const nextDislikes = alreadyDisliked ? dislikedIds.filter((x) => x !== id) : [...dislikedIds, id];
    const nextLikes = likedIds.filter((x) => x !== id);
    setDislikedIds(nextDislikes);
    setLikedIds(nextLikes);
    try {
      localStorage.setItem("at_dislikes", JSON.stringify(nextDislikes));
      localStorage.setItem("at_likes", JSON.stringify(nextLikes));
    } catch {}
    setArticles((p) =>
      p.map((a) =>
        a.id === id
          ? {
              ...a,
              likes: wasLiked ? Math.max(0, a.likes - 1) : a.likes,
              dislikes: Math.max(0, (a.dislikes || 0) + (alreadyDisliked ? -1 : 1))
            }
          : a
      )
    );
    postReaction(id, alreadyDisliked ? "undislike" : "dislike");
    if (!alreadyDisliked && wasLiked) {
      postReaction(id, "unlike");
    }
  };

  const handleVotePoll = (pollId: string, optionId: string) => {
    const next = { ...pollVotes, [pollId]: optionId };
    setPollVotes(next);
    try {
      localStorage.setItem("at_poll_votes", JSON.stringify(next));
    } catch {}
    fetch("/api/polls/vote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pollId, optionId })
    }).catch(() => {});
  };

  const recordBannerMetric = (bannerId: string, kind: "impression" | "click") => {
    fetch("/api/banners/metric", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bannerId, kind })
    }).catch(() => {});
  };

  // Load real comments from Supabase when opening Comments modal on a live UUID article
  useEffect(() => {
    if (!commentArticle || commentArticle.id.length !== 36) return;
    let active = true;
    fetch(`/api/comments?articleId=${encodeURIComponent(commentArticle.id)}`)
      .then((r) => r.json())
      .then((d) => {
        if (!active || !d?.ok || !Array.isArray(d.items)) return;
        setCommentsMap((prev) => ({
          ...prev,
          [commentArticle.id]: d.items.map((row: { id: string; author_name?: string; body: string; created_at?: string }) => ({
            id: row.id,
            author: row.author_name || "Reader",
            text: row.body,
            time: row.created_at ? new Date(row.created_at).toLocaleDateString() : "Verified"
          }))
        }));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [commentArticle]);

  // Track single banner impression when active card is a banner
  useEffect(() => {
    const active = flipDeck[activeIndex];
    if (active?.kind === "banner" && !seenBannerIdsRef.current.has(active.data.id)) {
      seenBannerIdsRef.current.add(active.data.id);
      recordBannerMetric(active.data.id, "impression");
    }
  }, [activeIndex, flipDeck]);

  const speakStory = (article: Article) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      showToast("Audio read-aloud is not supported in this browser");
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

  const addComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentArticle || !commentDraft.trim()) return;
    const text = commentDraft.trim();
    const articleId = commentArticle.id;
    const tempItem: CommentItem = {
      id: String(Date.now()),
      author: "Reader",
      text,
      time: "Just now"
    };
    setCommentsMap((p) => ({
      ...p,
      [articleId]: [tempItem, ...(p[articleId] || [])]
    }));
    setArticles((p) =>
      p.map((a) => (a.id === articleId ? { ...a, commentsCount: (a.commentsCount || 0) + 1 } : a))
    );
    setCommentDraft("");

    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ articleId, authorName: "Reader", body: text })
      });
      const d = await res.json();
      if (d?.ok && d?.storedInDb && d?.item?.id) {
        setCommentsMap((p) => ({
          ...p,
          [articleId]: (p[articleId] || []).map((c) => (c.id === tempItem.id ? { ...c, id: d.item.id } : c))
        }));
      }
    } catch {}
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
      showToast("Flag sent to L2 fact-check desk");
    }, 750);
  };

  // Distinct, non-duplicate editions on Home (quiet ink & paper cards!)
  const editionCards = [
    {
      id: "local",
      title: lang === "te" ? "మార్కాపురం" : "Local news",
      meta: `${mandalLabel} · 21 mandals`,
      icon: MapPin,
      action: () => { setScope("local"); setCategoryFilter("All"); setTab("flip"); setActiveIndex(0); }
    },
    {
      id: "state",
      title: lang === "te" ? "ఆంధ్రప్రదేశ్" : "State & India",
      meta: lang === "te" ? "60 పదాల వార్తలు" : "60-word briefs",
      icon: Layers,
      action: () => { setScope("state"); setCategoryFilter("All"); setTab("flip"); setActiveIndex(0); }
    },
    {
      id: "jobs",
      title: lang === "te" ? "స్థానిక ఉద్యోగాలు" : "Local jobs",
      meta: "5 sample listings",
      icon: Briefcase,
      action: () => setOverlayView("jobs")
    },
    {
      id: "calendar",
      title: lang === "te" ? "పంచాంగం" : "Calendar & Rasi",
      meta: "Telugu panchangam",
      icon: CalendarDays,
      action: () => setOverlayView("calendar")
    }
  ];

  /* =================== DECK CARD RENDERER =================== */
  const renderDeckCard = (item: DeckCard, idx: number) => {
    /* Card #1: Editorial Digest */
    if (item.kind === "digest") {
      return (
        <section className="w-full h-full bg-[#062356] text-white flex flex-col justify-between p-5 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <WatermarkBadge />
            <span className="text-[11px] font-medium text-[#FFD000]">
              {scope === "all" ? "All News" : scope === "local" ? mandalLabel : scope === "state" ? "Andhra Pradesh" : scope === "national" ? "India" : "World"}
            </span>
          </div>

          <div className="space-y-4 my-auto">
            <div>
              <p className="text-xs text-slate-300">{t(lang, "editionDigest")}</p>
              <h2 className="font-display font-semibold text-2xl leading-snug mt-1 tracking-tight">
                {lang === "te" ? "ఈ ముఖ్య వార్తలు చదివారా?" : "Top verified stories right now"}
              </h2>
            </div>

            <div className="divide-y divide-white/10 border-y border-white/10">
              {filteredArticles.slice(0, 4).map((art, i) => {
                const targetDeckIdx = flipDeck.findIndex((c) => c.kind === "article" && c.data.id === art.id);
                return (
                  <button
                    key={art.id}
                    data-no-flip
                    onClick={() => targetDeckIdx >= 0 && setActiveIndex(targetDeckIdx)}
                    className="w-full text-left flex items-start gap-3 py-3 pressable"
                  >
                    <span className="text-sm font-mono font-medium text-[#FFD000] w-5 shrink-0 tabular">
                      0{i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-medium leading-snug line-clamp-2 text-white">
                        {lang === "te" ? art.titleTe : art.titleEn}
                      </p>
                      <span className="text-[11px] text-slate-300 tabular">{art.mandalNameEn} · {art.publishedAt}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-300 pt-2">
            <span>{t(lang, "pullDownUpdate")}</span>
            <button
              data-no-flip
              onClick={() => setActiveIndex(1)}
              className="font-medium text-[#FFD000] inline-flex items-center gap-1 pressable"
            >
              {t(lang, "startReading")} <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      );
    }

    /* Daily Thought Quote Card */
    if (item.kind === "quote") {
      const text = lang === "te"
        ? "సమయానికి అందించిన నిజమైన సమాచారం ఊరంతటినీ వదంతుల నుండి కాపాడుతుంది."
        : "Clear facts shared quickly protect an entire town from rumor.";
      return (
        <section className="w-full h-full bg-[#062356] text-white flex flex-col justify-between p-6 text-center">
          <div className="flex items-center justify-between">
            <WatermarkBadge />
            <span className="text-[11px] font-semibold text-[#FFD000]">{t(lang, "dailyThought")}</span>
          </div>
          <div className="space-y-4 my-auto px-2">
            <h2 className="font-display font-semibold text-2xl leading-snug tracking-tight">&ldquo;{text}&rdquo;</h2>
            <p className="text-xs font-semibold text-[#FFD000]">AT@NewsLo Editorial Desk</p>
          </div>
          <button
            onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`"${text}" via AT@NewsLo`)}`, "_blank", "noopener,noreferrer")}
            className="mx-auto inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#FFD000] text-[#062356] text-xs font-bold pressable"
          >
            <MessageCircle className="w-4 h-4" /> {t(lang, "shareOnWhatsapp")}
          </button>
        </section>
      );
    }

    /* Interactive Daily Quiz Card */
    if (item.kind === "quiz") {
      const opts = [
        { id: "a", en: "15 mandals", te: "15 మండలాలు" },
        { id: "b", en: "21 mandals", te: "21 మండలాలు" },
        { id: "c", en: "12 mandals", te: "12 మండలాలు" },
        { id: "d", en: "28 mandals", te: "28 మండలాలు" }
      ];
      const correctId = "b";
      return (
        <section className="w-full h-full bg-[var(--surface)] text-[var(--ink)] flex flex-col justify-between p-6">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#FFF8DB] text-[#92400E] border border-amber-200">
              {t(lang, "dailyQuiz")}
            </span>
          </div>
          <div className="space-y-4 my-auto">
            <h2 className="font-display font-semibold text-xl leading-snug">
              {lang === "te"
                ? "మార్కాపురం, కనిగిరి డివిజన్లలో మొత్తం ఎన్ని మండలాలు ఉన్నాయి?"
                : "How many mandals are covered across Markapuram and Kanigiri divisions?"}
            </h2>
            <div className="space-y-2">
              {opts.map((o) => {
                const picked = quizPicked === o.id;
                const isCorrect = o.id === correctId;
                const cls = quizPicked
                  ? isCorrect
                    ? "bg-emerald-50 border-emerald-500 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200"
                    : picked
                    ? "bg-red-50 border-red-400 text-red-900 dark:bg-red-950/50 dark:text-red-200"
                    : "bg-[var(--surface-raised)] border-[var(--hairline)] opacity-70"
                  : "bg-[var(--surface-raised)] border-[var(--hairline-strong)] hover-surface";
                return (
                  <button
                    key={o.id}
                    data-no-flip
                    onClick={() => !quizPicked && setQuizPicked(o.id)}
                    className={`w-full text-left px-4 py-3 rounded-xl border text-sm font-medium flex items-center justify-between pressable ${cls}`}
                  >
                    <span>{lang === "te" ? o.te : o.en}</span>
                    {quizPicked && isCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                  </button>
                );
              })}
            </div>
            {quizPicked && (
              <p className="text-xs text-[var(--ink-secondary)]">
                {quizPicked === correctId ? t(lang, "correct") : t(lang, "goodTry")}
                {t(lang, "quizExplain")}
              </p>
            )}
          </div>
          <p className="text-[11px] text-center text-[var(--ink-muted)]">{t(lang, "swipeHint")}</p>
        </section>
      );
    }

    /* Sponsored Ad / Wish Card */
    if (item.kind === "banner") {
      const b = item.data;
      const shareText = `${lang === "te" ? b.titleTe : b.titleEn}\n${lang === "te" ? b.subtitleTe : b.subtitleEn}\n— via AT@NewsLo`;
      return (
        <section className="w-full h-full flex flex-col justify-between p-6 text-white relative overflow-hidden bg-[#062356]">
          <div className="flex items-center justify-between">
            <WatermarkBadge />
            <span className="text-[11px] font-medium text-slate-200">{b.sponsor}</span>
          </div>

          <div className="space-y-4 text-center my-auto px-2">
            <div className="w-12 h-12 rounded-2xl bg-[#FFD000] text-[#062356] mx-auto flex items-center justify-center">
              <Sparkles className="w-6 h-6" strokeWidth={1.75} />
            </div>
            <h2 className="font-display font-semibold text-2xl leading-snug tracking-tight">
              {lang === "te" ? b.titleTe : b.titleEn}
            </h2>
            <p className="text-sm text-slate-200 leading-relaxed max-w-xs mx-auto">
              {lang === "te" ? b.subtitleTe : b.subtitleEn}
            </p>
            <a
              href={b.ctaUrl}
              target={b.ctaUrl.startsWith("http") ? "_blank" : undefined}
              rel="noreferrer"
              onClick={() => recordBannerMetric(b.id, "click")}
              className="inline-flex items-center justify-center px-6 py-2.5 rounded-full bg-[#FFD000] text-[#062356] font-semibold text-sm pressable"
            >
              {b.ctaLabel}
            </a>
          </div>

          <div className="flex flex-col items-center gap-2 pb-1">
            <button
              onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, "_blank", "noopener,noreferrer")}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#25D366] text-white text-xs font-medium pressable"
            >
              <MessageCircle className="w-4 h-4 fill-white" /> {t(lang, "shareOnWhatsapp")}
            </button>
          </div>
        </section>
      );
    }

    /* Invite Card */
    if (item.kind === "invite") {
      return (
        <section className="w-full h-full bg-[#0A101D] text-white flex flex-col justify-between p-6 text-center">
          <div className="flex items-center justify-between">
            <WatermarkBadge />
            <span className="text-[11px] text-slate-400">{t(lang, "community")}</span>
          </div>
          <div className="space-y-4 my-auto">
            <div className="w-12 h-12 rounded-2xl bg-white/10 text-[#FFD000] mx-auto flex items-center justify-center">
              <Users className="w-6 h-6" strokeWidth={1.75} />
            </div>
            <h3 className="font-display font-semibold text-xl leading-snug">
              {lang === "te" ? "నిజమైన వార్తలను పంచుకోండి" : "Help stop rumors in Markapur"}
            </h3>
            <p className="text-sm text-slate-300 max-w-xs mx-auto leading-relaxed">
              {t(lang, "inviteBody")}
            </p>
            <button
              onClick={() =>
                window.open(
                  `https://wa.me/?text=${encodeURIComponent("Read verified 60-word Markapur District news on AT@NewsLo")}`,
                  "_blank",
                  "noopener,noreferrer"
                )
              }
              className="px-5 py-2.5 rounded-full bg-[#25D366] text-white font-medium text-sm inline-flex items-center gap-2 pressable"
            >
              <MessageCircle className="w-4 h-4 fill-white" /> {t(lang, "inviteWhatsapp")}
            </button>
          </div>
          <p className="text-xs text-slate-500">{t(lang, "flipToFinish")}</p>
        </section>
      );
    }

    /* Caught-Up End Card */
    if (item.kind === "end") {
      return (
        <section className="w-full h-full bg-[var(--surface)] text-[var(--ink)] flex flex-col items-center justify-center p-8 text-center space-y-4">
          <span className="w-14 h-14 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-[#15803D] dark:text-[#22C55E] flex items-center justify-center">
            <Check className="w-7 h-7" strokeWidth={2.25} />
          </span>
          <div className="space-y-1">
            <h3 className="font-display font-semibold text-xl">
              {t(lang, "caughtUp")}
            </h3>
            <p className="text-xs text-[var(--ink-muted)] max-w-xs leading-relaxed">
              {t(lang, "caughtUpBody")}
            </p>
          </div>
          <div className="flex flex-col gap-2 w-full max-w-[216px] pt-2">
            <button
              onClick={() => setActiveIndex(0)}
              className="py-2.5 rounded-xl bg-[#062356] text-white text-xs font-medium pressable"
            >
              {t(lang, "backToDigest")}
            </button>
            <button
              onClick={() => { setTab("home"); setActiveIndex(0); }}
              className="py-2.5 rounded-xl border border-[var(--hairline-strong)] text-xs font-medium pressable"
            >
              {t(lang, "goToHome")}
            </button>
          </div>
        </section>
      );
    }

    /* Standard Verified 60-Word Story Card */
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

    const regionPrefix =
      a.scope === "local"
        ? `${mandal}: `
        : a.scope === "state"
          ? "AP/TS: "
          : a.scope === "national"
            ? "INDIA: "
            : "WORLD: ";
    const showPrefix = !/^(AP|TG|TS|INDIA|WORLD):/i.test(summary.trim());

    return (
      <article className="w-full h-full bg-[var(--surface)] flex flex-col overflow-hidden">
        {/* TOP 42%: FULL uncropped image (`object-contain`) over blurred backdrop so 100% fits */}
        <div
          onClick={() => a.imageUrl && !(isSensitive && !isRevealed) && setZoomArticle(a)}
          className={`relative h-[42%] w-full bg-[#062356] shrink-0 overflow-hidden ${a.imageUrl && !(isSensitive && !isRevealed) ? "cursor-zoom-in" : ""}`}
        >
          {a.imageUrl ? (
            <>
              <img
                src={dataSaver ? a.imageUrl.replace("w=1200", "w=480") : a.imageUrl}
                alt=""
                aria-hidden="true"
                draggable={false}
                className="absolute inset-0 w-full h-full object-cover blur-xl scale-110 opacity-75 pointer-events-none"
              />
              <img
                src={dataSaver ? a.imageUrl.replace("w=1200", "w=480") : a.imageUrl}
                alt={title}
                draggable={false}
                className={`relative z-[1] w-full h-full object-contain ${isSensitive && !isRevealed ? "blur-2xl scale-105" : ""}`}
              />
            </>
          ) : (
            <div className="w-full h-full bg-[#062356] flex flex-col items-center justify-center p-6 text-center text-white">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#FFD000]">{a.category}</span>
              <span className="text-xs text-slate-300 mt-1">{a.sourceName} · {t(lang, "noPhoto")}</span>
            </div>
          )}

          {isSensitive && !isRevealed && (
            <div className="absolute inset-0 z-20 bg-black/65 flex flex-col items-center justify-center p-4 text-center text-white">
              <ShieldAlert className="w-7 h-7 text-[#FFD000] mb-2" strokeWidth={1.75} />
              <p className="text-xs font-medium">Sensitive photo hidden</p>
              <button
                onClick={() => setRevealedSensitive((p) => [...p, a.id])}
                className="mt-3 px-4 py-1.5 rounded-full bg-white text-[#062356] text-xs font-medium pressable"
              >
                Tap to view
              </button>
            </div>
          )}

          {/* Signature AT@NewsLo watermark stamp pinned cleanly on bottom-left edge */}
          <button
            onClick={() => setFactCheckOpen(true)}
            className="absolute bottom-2 left-3 z-10 pressable"
            aria-label={`Verify article ${a.shortCode || ""}`}
          >
            <WatermarkBadge shortCode={a.shortCode} />
          </button>

          <button
            onClick={() => setAuthorDrawer(a)}
            className="absolute bottom-2 right-3 text-white bg-black/55 backdrop-blur-xs px-2 py-0.5 rounded-full text-[11px] font-medium inline-flex items-center gap-1 pressable"
          >
            <UserCheck className="w-3 h-3 text-[#22C55E]" strokeWidth={1.75} /> {mandal}
          </button>
        </div>

        {/* BOTTOM 58%: Crisp Pure White Newspaper Reading Canvas */}
        <div className="flex-1 px-4 pt-3.5 pb-2 flex flex-col justify-between min-h-0">
          <div className="space-y-2.5 overflow-hidden">
            <h2 className={`font-display font-bold leading-[1.3] tracking-tight text-[var(--ink)] ${largeFont ? "text-[21px]" : "text-[19px]"}`}>
              {title}
            </h2>
            <p className={`text-[var(--ink-secondary)] leading-[1.65] ${largeFont ? "text-[16.5px]" : "text-[15.2px]"}`}>
              {showPrefix && <span className="font-bold text-[#062356] dark:text-[#FFD000]">{regionPrefix}</span>}
              {summary}
            </p>
            <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px]">
              <span className="inline-flex items-center gap-1 text-[var(--ink-muted)] truncate">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#15803D] shrink-0" />
                {a.sourceName} · {a.category}
              </span>
              {a.sourceUrl && (
                <a
                  href={a.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-no-flip
                  className="shrink-0 font-semibold text-[#062356] dark:text-[#FFD000] hover:underline"
                >
                  {lang === "te" ? "పూర్తి వార్త ›" : "Read more ›"}
                </a>
              )}
            </div>
          </div>

          <div className="space-y-2 shrink-0">
            <div className="flex items-center justify-between text-[11px] text-[var(--ink-muted)] tabular">
              <span>{a.publishedAt}</span>
              <span>
                {idx + 1} of {flipDeck.length} {lang === "te" ? "పేజీలు" : "Pages"}
              </span>
            </div>

            {/* Symmetric 3-Column Action Bar — WhatsApp mathematically dead center */}
            <div className="border-t border-[var(--hairline)] pt-2 pb-1 flex items-center">
              <div className="flex-1 flex items-center justify-start gap-0.5">
                <button
                  onClick={() => toggleLike(a.id)}
                  className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-1.5 rounded-lg tap-pop tabular ${isLiked ? "text-[#062356] dark:text-[#FFD000]" : "text-[var(--ink-muted)] hover-surface"}`}
                >
                  <ThumbsUp className={`w-4 h-4 ${isLiked ? "fill-current" : ""}`} strokeWidth={1.6} />
                  <span>{a.likes}</span>
                </button>
                <button
                  onClick={() => toggleDislike(a.id)}
                  className={`p-1.5 rounded-lg tap-pop ${isDisliked ? "text-[#DC2626]" : "text-[var(--ink-muted)] hover-surface"}`}
                  aria-label="Dislike"
                >
                  <ThumbsDown className="w-4 h-4" strokeWidth={1.6} />
                </button>
              </div>

              <div className="w-14 flex items-center justify-center shrink-0">
                <button
                  onClick={() => setShareArticle(a)}
                  className="-mt-4 flex flex-col items-center pressable"
                  aria-label="Share card"
                >
                  <span className="w-11 h-11 rounded-full bg-[#16A34A] text-white flex items-center justify-center shadow-md ring-4 ring-[var(--surface)]">
                    <MessageCircle className="w-5 h-5 fill-white" />
                  </span>
                </button>
              </div>

              <div className="flex-1 flex items-center justify-end gap-0">
                <button
                  onClick={() => setCommentArticle(a)}
                  className="inline-flex items-center gap-1 text-xs font-medium px-1.5 py-1.5 rounded-lg text-[var(--ink-muted)] hover-surface tap-pop tabular"
                  aria-label="Comments"
                >
                  <MessageSquare className="w-4 h-4" strokeWidth={1.6} />
                  <span>{a.commentsCount || 0}</span>
                </button>
                <button
                  onClick={() => speakStory(a)}
                  className={`p-1.5 rounded-lg tap-pop ${isSpeaking ? "text-[#15803D]" : "text-[var(--ink-muted)] hover-surface"}`}
                  aria-label="Listen"
                >
                  {isSpeaking ? <VolumeX className="w-4 h-4" strokeWidth={1.6} /> : <Volume2 className="w-4 h-4" strokeWidth={1.6} />}
                </button>
                <button
                  onClick={() => toggleBookmark(a.id)}
                  className={`p-1.5 rounded-lg tap-pop ${isSaved ? "text-[#062356] dark:text-[#FFD000]" : "text-[var(--ink-muted)] hover-surface"}`}
                  aria-label="Bookmark"
                >
                  <Bookmark className={`w-4 h-4 ${isSaved ? "fill-current" : ""}`} strokeWidth={1.6} />
                </button>
                <button
                  onClick={() => setReportArticle(a)}
                  className="p-1.5 rounded-lg text-[var(--ink-muted)] hover-surface tap-pop"
                  aria-label="Flag"
                >
                  <Flag className="w-3.5 h-3.5" strokeWidth={1.6} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="h-[100dvh] w-full bg-[#0A0F1A] md:bg-[#E7EBF0] md:dark:bg-[#050811] flex flex-col items-center overflow-hidden">
      <div className="w-full md:max-w-[440px] h-full bg-[var(--paper)] text-[var(--ink)] flex flex-col relative md:shadow-xl md:border-x md:border-[var(--hairline-strong)] overflow-hidden">

        {/* Toast w/ Undo (spatial consistency, never shouts) */}
        {toast && (
          <div className="absolute top-14 left-3 right-3 z-50 bg-[#062356] text-white px-4 py-2.5 rounded-xl shadow-lg flex items-center justify-between gap-3 animate-sheet-up">
            <div className="flex items-center gap-2 text-xs font-medium min-w-0">
              <Bell className="w-3.5 h-3.5 text-[#FFD000] shrink-0" strokeWidth={1.75} />
              <span className="truncate">{toast.msg}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {toast.undoLabel && toast.onUndo && (
                <button onClick={toast.onUndo} className="text-xs font-semibold text-[#FFD000] pressable">
                  {toast.undoLabel}
                </button>
              )}
              <button onClick={() => setToast(null)} className="text-slate-300 pressable" aria-label="Dismiss">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Full-screen sub-views */}
        {overlayView === "jobs" ? (
          <JobsView
            lang={lang}
            onBack={() => setOverlayView(null)}
            onOpenLocation={() => setLocationOpen(true)}
            mandalLabel={mandalLabel}
            onToast={(m) => showToast(m)}
          />
        ) : overlayView === "calendar" ? (
          <CalendarRasiView lang={lang} onBack={() => setOverlayView(null)} />
        ) : (
          <>
            {/* Quiet Editorial Top Bar — ZERO duplicate icons */}
            <header className="shrink-0 z-30 pt-safe bg-[var(--surface)] border-b border-[var(--hairline)]">
              <div className="px-3 h-12 flex items-center justify-between gap-2">
                <button
                  onClick={() => setMenuOpen(true)}
                  className="p-2 rounded-lg text-[var(--ink-secondary)] hover-surface pressable"
                  aria-label="Browse menu"
                >
                  <Menu className="w-5 h-5" strokeWidth={1.6} />
                </button>

                {tab === "flip" ? (
                  <button
                    onClick={() => setLocationOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--paper)] border border-[var(--hairline-strong)] text-xs font-medium pressable"
                  >
                    <MapPin className="w-3.5 h-3.5 text-[#062356] dark:text-[#FFD000]" strokeWidth={1.75} />
                    <span>{scope === "all" ? "All News" : scope === "local" ? mandalLabel : scope === "state" ? "AP" : scope === "national" ? "India" : "World"}</span>
                    <span className="text-[var(--ink-muted)] tabular">{unreadCount} left</span>
                  </button>
                ) : (
                  <button onClick={() => setTab("home")} className="pressable" aria-label="AT@NewsLo home">
                    <BrandMark size={34} inverted={dark} />
                  </button>
                )}

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setFactCheckOpen(true)}
                    className="p-2 rounded-lg text-[#062356] dark:text-[#FFD000] hover-surface pressable"
                    aria-label="Verify screenshot"
                  >
                    <ShieldCheck className="w-[19px] h-[19px]" strokeWidth={1.7} />
                  </button>
                  <button
                    onClick={() => setSearchOpen(true)}
                    className="p-2 rounded-lg text-[var(--ink-secondary)] hover-surface pressable"
                    aria-label="Search news"
                  >
                    <Search className="w-[18px] h-[18px]" strokeWidth={1.6} />
                  </button>
                  <button
                    onClick={() => toggleLang(lang === "en" ? "te" : "en")}
                    className="min-w-[34px] h-7 px-2 rounded-full border border-[var(--hairline-strong)] bg-[var(--surface-raised)] text-[11px] font-bold text-[var(--ink)] pressable"
                    aria-label="Switch language"
                  >
                    {lang === "en" ? "తె" : "EN"}
                  </button>
                </div>
              </div>

              {/* Light Editorial Live Ticker Ribbon (Synced 1:1 with Mobile App) */}
              {(tab === "home" || tab === "flip") && (
                <div className="bg-[var(--surface-raised)] border-t border-[var(--hairline)] text-[var(--ink-secondary)] text-[12px] flex items-center overflow-hidden h-8 px-3 gap-2.5">
                  <span className="inline-flex items-center gap-1.5 text-[#B91C1C] dark:text-[#F87171] font-bold text-[11px] shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#B91C1C] dark:bg-[#F87171]" />
                    Live
                  </span>
                  <span className="w-px h-3 bg-[var(--hairline-strong)] shrink-0" />
                  <div className="overflow-hidden flex-1">
                    <div className="animate-marquee gap-10 pr-10">
                      {[
                        ...(liveCricket ? [{ id: "cr-live", textEn: liveCricket.en, textTe: liveCricket.te }] : [{ id: "cr", textEn: `Cricket: ${SAMPLE_CRICKET.score} (${SAMPLE_CRICKET.status})`, textTe: `క్రికెట్: ${SAMPLE_CRICKET.score}` }]),
                        ...SAMPLE_TICKER
                      ].map((t, i) => (
                        <span key={`${t.id}-${i}`} className="whitespace-nowrap">{lang === "te" ? t.textTe : t.textEn}</span>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Segmented Scope Bar on Flip Tab */}
              {tab === "flip" && (
                <div className="px-3 py-1.5 flex items-center justify-between gap-2 bg-[var(--surface)] border-t border-[var(--hairline)]">
                  <div className="flex items-center gap-1 overflow-x-auto h-snap">
                    {(
                      [
                        { key: "all", en: "All News", te: "అన్ని" },
                        { key: "local", en: "Local", te: "స్థానికం" },
                        { key: "state", en: "AP", te: "ఏపీ" },
                        { key: "national", en: "India", te: "దేశం" },
                        { key: "international", en: "World", te: "ప్రపంచం" }
                      ] as const
                    ).map((s) => (
                      <button
                        key={s.key}
                        onClick={() => { setScope(s.key); setActiveIndex(0); }}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors pressable ${
                          scope === s.key
                            ? "bg-[#062356] text-white dark:bg-[#FFD000] dark:text-[#062356]"
                            : "text-[var(--ink-muted)] hover-surface"
                        }`}
                      >
                        {lang === "te" ? s.te : s.en}
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={() => setTab("home")}
                    className="inline-flex items-center gap-0.5 text-xs font-medium text-[var(--ink-muted)] shrink-0 pressable"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" /> Home
                  </button>
                </div>
              )}
            </header>

            {/* ================= TAB 1: HOME (Calm Editorial + Smart Widgets) ================= */}
            {tab === "home" && (
              <div className="flex-1 overflow-y-auto scroll-contain p-4 space-y-5">
                {/* 1. Single Rich Hero Moment — Lead Story */}
                {leadArticle && (
                  <button
                    onClick={() => jumpToArticle(leadArticle)}
                    className="w-full text-left relative aspect-[16/10] rounded-2xl overflow-hidden bg-slate-900 shadow-sm pressable animate-rise block"
                  >
                    <img
                      src={leadArticle.imageUrl}
                      alt={leadArticle.titleEn}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
                    <div className="absolute top-3 left-3">
                      <WatermarkBadge shortCode={leadArticle.shortCode} />
                    </div>
                    <div className="absolute bottom-3 inset-x-4 text-white space-y-1">
                      <div className="text-[11px] text-[#FFD000] font-medium tabular">
                        Lead story · {lang === "te" ? leadArticle.mandalNameTe : leadArticle.mandalNameEn} · {leadArticle.publishedAt}
                      </div>
                      <h1 className="font-display font-semibold text-[18px] leading-snug line-clamp-2 tracking-tight">
                        {lang === "te" ? leadArticle.titleTe : leadArticle.titleEn}
                      </h1>
                    </div>
                  </button>
                )}

                {/* 2. Quiet 2×2 Editions Grid (NO rainbow gradients, NO duplicates) */}
                <section className="space-y-2 animate-rise-delay">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-medium text-[var(--ink-muted)]">Explore sections</h2>
                    <button onClick={() => setLocationOpen(true)} className="text-xs font-medium text-[#062356] dark:text-[#FFD000] inline-flex items-center gap-1 pressable">
                      <MapPin className="w-3 h-3" strokeWidth={1.75} /> {mandalLabel}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    {editionCards.map((ed) => {
                      const Icon = ed.icon;
                      return (
                        <button
                          key={ed.id}
                          onClick={ed.action}
                          className="p-3.5 rounded-xl bg-[var(--surface)] border border-[var(--hairline)] text-left flex flex-col gap-2 hover-surface pressable"
                        >
                          <Icon className="w-4.5 h-4.5 text-[#062356] dark:text-[#FFD000]" strokeWidth={1.6} />
                          <div>
                            <div className="text-sm font-semibold leading-tight text-[var(--ink)]">{ed.title}</div>
                            <div className="text-[11px] text-[var(--ink-muted)] mt-0.5 truncate">{ed.meta}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* 3. OpenUI-Style Smart Snapshot: Live Weather + Mandi Rates (Expandable) */}
                <section className="rounded-xl bg-[var(--surface)] border border-[var(--hairline)] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <CloudSun className="w-5 h-5 text-[#062356] dark:text-[#FFD000]" strokeWidth={1.6} />
                      <div>
                        <div className="text-xs text-[var(--ink-muted)]">{mandalLabel} today</div>
                        <div className="font-display font-semibold text-xl leading-tight tabular">
                          {weatherSummary ? `${weatherSummary.temp}°C` : "28°C"}
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => setMarketsExpanded((x) => !x)}
                      className="text-xs font-medium text-[#062356] dark:text-[#FFD000] inline-flex items-center gap-1 pressable"
                    >
                      <TrendingUp className="w-3.5 h-3.5" strokeWidth={1.6} />
                      {marketsExpanded ? "Hide mandi" : "Mandi rates"}
                    </button>
                  </div>

                  {marketsExpanded ? (
                    <div className="divide-y divide-[var(--hairline)] border-t border-[var(--hairline)] pt-1">
                      {mandiList.map((mp) => (
                        <div key={mp.cropEn} className="flex items-center justify-between py-2 text-xs">
                          <span className="text-[var(--ink-secondary)]">{lang === "te" ? mp.cropTe : mp.cropEn}</span>
                          <span className="font-medium tabular">
                            {mp.price}{" "}
                            <span className={mp.change.startsWith("+") ? "text-[#15803D] dark:text-[#22C55E]" : "text-[#DC2626]"}>
                              {mp.change}
                            </span>
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="flex items-center justify-between pt-2 border-t border-[var(--hairline)] text-xs">
                      <span className="text-[var(--ink-muted)]">
                        {lang === "te" ? mandiList[0].cropTe : mandiList[0].cropEn} ({isLiveMandi ? t(lang, "liveMandi") : t(lang, "sampleMandi")})
                      </span>
                      <span className="font-medium tabular">
                        {mandiList[0].price} <span className="text-[#15803D] dark:text-[#22C55E]">{mandiList[0].change}</span>
                      </span>
                    </div>
                  )}
                </section>

                {/* 4. Warm Gold-Tinted Fact-Check Strip (Synced 1:1 with Mobile App) */}
                <button
                  onClick={() => setFactCheckOpen(true)}
                  className="w-full rounded-2xl bg-[#FFF8DB] dark:bg-[#FFD000]/10 border border-[#A67300]/25 dark:border-[#FFD000]/30 p-3.5 flex items-center justify-between gap-3 text-left pressable"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <ShieldCheck className="w-5 h-5 text-[#A67300] dark:text-[#FFD000] shrink-0" strokeWidth={2} />
                    <div className="min-w-0">
                      <div className="text-[13px] font-bold text-[var(--ink)]">Verify a news screenshot</div>
                      <div className="text-xs text-[var(--ink-muted)] truncate">Check any atn.co/ID printed on a story card</div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[var(--ink-secondary)] shrink-0" />
                </button>

                {/* 5. News Reels Preview Strip */}
                <section className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-medium text-[var(--ink-muted)]">Short reels</h2>
                    <button onClick={() => setTab("reels")} className="text-xs font-medium text-[#062356] dark:text-[#FFD000] pressable">
                      All reels
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {SAMPLE_REELS.slice(0, 3).map((reel) => (
                      <button
                        key={reel.id}
                        onClick={() => setActiveReel(reel.id)}
                        className="relative aspect-[3/4] rounded-xl overflow-hidden bg-slate-900 text-left pressable"
                      >
                        <img src={reel.thumbnail} alt={reel.titleEn} className="w-full h-full object-cover opacity-90" />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                        <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/50 flex items-center justify-center">
                          <Play className="w-3 h-3 fill-white text-white ml-0.5" />
                        </span>
                        <div className="absolute bottom-2 inset-x-2 text-white">
                          <div className="text-[10px] text-white/80 tabular">{reel.duration}</div>
                          <div className="text-[11px] font-medium leading-tight line-clamp-2">
                            {lang === "te" ? reel.titleTe : reel.titleEn}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>

                {/* 6. Interactive Citizen Poll w/ GPU scaleX bars */}
                <section className="space-y-2 pb-2">
                  {livePolls.map((poll) => {
                    const hasVoted = Boolean(pollVotes[poll.id]);
                    const total = poll.options.reduce((s, o) => s + o.votes, 0) + (hasVoted ? 1 : 0);
                    return (
                      <div key={poll.id} className="rounded-xl bg-[var(--surface)] border border-[var(--hairline)] p-4 space-y-3">
                        <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
                          <span>Citizen poll</span>
                          <span className="tabular">{total.toLocaleString()} votes</span>
                        </div>
                        <h3 className="font-display font-semibold text-sm leading-snug">
                          {lang === "te" ? poll.questionTe : poll.questionEn}
                        </h3>
                        <div className="space-y-2">
                          {poll.options.map((opt) => {
                            const voted = pollVotes[poll.id] === opt.id;
                            const count = opt.votes + (voted ? 1 : 0);
                            const pct = Math.round((count / total) * 100);
                            return (
                              <button
                                key={opt.id}
                                onClick={() => handleVotePoll(poll.id, opt.id)}
                                className={`w-full text-left relative overflow-hidden border rounded-lg px-3 py-2.5 text-xs font-medium pressable transition-colors ${
                                  voted ? "border-[#062356] dark:border-[#FFD000]" : "border-[var(--hairline)]"
                                }`}
                              >
                                <div
                                  className="absolute inset-0 bg-[#062356]/10 dark:bg-[#FFD000]/15 bar-fill"
                                  style={{ transform: `scaleX(${hasVoted ? pct / 100 : 0})` }}
                                />
                                <div className="relative flex items-center justify-between gap-2">
                                  <span>{lang === "te" ? opt.labelTe : opt.labelEn}</span>
                                  {hasVoted && <span className="font-semibold tabular">{pct}%</span>}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </section>
              </div>
            )}

            {/* ================= TAB 2: 3D FLIP READER ================= */}
            {tab === "flip" && (
              <div className="flex-1 flex flex-col relative overflow-hidden">
                <FlipDeck
                  items={flipDeck}
                  activeIndex={Math.min(activeIndex, Math.max(0, flipDeck.length - 1))}
                  onIndexChange={setActiveIndex}
                  renderCard={renderDeckCard}
                  onRefresh={() => showToast("Checked for latest verified stories")}
                  emptyState={
                    <div className="h-full flex flex-col items-center justify-center p-6 text-center space-y-3">
                      <p className="font-medium text-sm">No stories for this filter yet</p>
                      <button
                        onClick={() => { setSelectedMandal("all"); setCategoryFilter("All"); setActiveIndex(0); }}
                        className="px-4 py-2 rounded-lg bg-[#062356] text-white text-xs font-medium pressable"
                      >
                        Show all 21 mandals
                      </button>
                    </div>
                  }
                />
                <div className="shrink-0 bg-[var(--surface)] border-t border-[var(--hairline)] px-4 h-9 flex items-center justify-between text-[11px] text-[var(--ink-muted)]">
                  <button onClick={() => setActiveIndex(0)} className="font-medium text-[var(--ink)] pressable">
                    Back to digest
                  </button>
                  <button
                    onClick={() => { setActiveIndex(0); showToast("Feed refreshed"); }}
                    className="inline-flex items-center gap-1 font-medium pressable"
                  >
                    <RefreshCw className="w-3 h-3" strokeWidth={1.6} /> Refresh
                  </button>
                </div>
              </div>
            )}

            {/* ================= TAB 3: LIVE & FESTIVALS ================= */}
            {tab === "live" && (
              <div className="flex-1 overflow-y-auto scroll-contain p-4 space-y-4">
                {SAMPLE_STREAMS.map((s) => (
                  <div key={s.id} className="bg-[var(--surface)] rounded-2xl overflow-hidden border border-[var(--hairline)]">
                    <div className="relative aspect-video bg-[#062356] flex flex-col items-center justify-center p-6 text-center text-white">
                      <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 bg-white/15 text-white text-[11px] font-medium px-2.5 py-1 rounded-full tabular">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#FFD000]" /> Standby · Sample stream
                      </span>
                      <Radio className="w-8 h-8 text-[#FFD000] mb-2" strokeWidth={1.6} />
                      <p className="font-display font-semibold text-sm">No live broadcast right now</p>
                      <p className="text-xs text-slate-300 mt-1 max-w-xs">
                        Add an active YouTube Live or HLS (.m3u8) URL in Editorial CMS to stream live coverage here.
                      </p>
                      <Link
                        href="/admin"
                        className="mt-3 px-4 py-1.5 rounded-full bg-[#FFD000] text-[#062356] text-xs font-semibold pressable"
                      >
                        Configure live stream
                      </Link>
                    </div>
                    <div className="p-3.5 space-y-0.5">
                      <div className="text-[11px] text-[var(--ink-muted)]">{s.mandalName} · {s.venue}</div>
                      <h2 className="font-display font-semibold text-sm leading-snug">{lang === "te" ? s.titleTe : s.titleEn}</h2>
                    </div>
                  </div>
                ))}

                <div className="space-y-2">
                  <h3 className="text-xs font-medium text-[var(--ink-muted)] flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" strokeWidth={1.6} /> Markapur festivals &amp; programs
                  </h3>
                  <div className="divide-y divide-[var(--hairline)] bg-[var(--surface)] border border-[var(--hairline)] rounded-xl overflow-hidden">
                    {SAMPLE_EVENTS.map((ev) => (
                      <div key={ev.id} className="p-3.5 space-y-0.5">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-[var(--ink-muted)]">{ev.category} · {ev.mandalName}</span>
                          <span className="font-medium text-[#15803D] dark:text-[#22C55E]">{ev.dateLabel}</span>
                        </div>
                        <div className="font-medium text-sm">{lang === "te" ? ev.titleTe : ev.titleEn}</div>
                        <div className="text-xs text-[var(--ink-muted)]">{ev.venue}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ================= TAB 4: REELS ================= */}
            {tab === "reels" && (
              <div className="flex-1 overflow-y-auto scroll-contain p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-display font-semibold text-base">Short reels</h2>
                  <span className="text-[11px] text-[var(--ink-muted)]">Sample previews</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {SAMPLE_REELS.map((reel) => (
                    <button
                      key={reel.id}
                      onClick={() => setActiveReel(reel.id)}
                      className="relative aspect-[3/4] rounded-2xl overflow-hidden bg-slate-900 text-left pressable"
                    >
                      <img src={reel.thumbnail} alt={reel.titleEn} className="w-full h-full object-cover opacity-90" />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-transparent" />
                      <span className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white/25 backdrop-blur-xs text-white flex items-center justify-center">
                        <Play className="w-3.5 h-3.5 fill-white ml-0.5" />
                      </span>
                      <div className="absolute bottom-3 inset-x-3 space-y-0.5 text-white">
                        <div className="text-[10px] text-[#FFD000] tabular">{reel.mandalEn} · {reel.duration}</div>
                        <div className="text-xs font-medium leading-tight line-clamp-2">
                          {lang === "te" ? reel.titleTe : reel.titleEn}
                        </div>
                        <div className="text-[10px] text-slate-300 tabular">{reel.views} views</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* ================= TAB 5: ME (Account, Saved, Settings, Newsroom, Legal) ================= */}
            {tab === "me" && (
              <div className="flex-1 overflow-y-auto scroll-contain p-4 space-y-4">
                <div className="bg-[var(--surface)] border border-[var(--hairline)] rounded-xl p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-full bg-[#062356] text-[#FFD000] flex items-center justify-center shrink-0">
                      <User className="w-5 h-5" strokeWidth={1.6} />
                    </span>
                    <div className="min-w-0">
                      <div className="font-display font-semibold text-sm">Reader account</div>
                      <div className="text-xs text-[var(--ink-muted)] truncate">{mandalLabel} · Optional sign-in</div>
                    </div>
                  </div>
                  <Link href="/login" className="px-3.5 py-1.5 rounded-lg bg-[#062356] text-white text-xs font-medium pressable shrink-0">
                    Sign in
                  </Link>
                </div>

                {/* Real clickable Saved Bookmarks row */}
                <button
                  onClick={() => setSavedOpen(true)}
                  className="w-full bg-[var(--surface)] border border-[var(--hairline)] rounded-xl p-4 flex items-center justify-between hover-surface pressable"
                >
                  <div className="flex items-center gap-3">
                    <Bookmark className="w-4 h-4 text-[var(--ink-secondary)]" strokeWidth={1.6} />
                    <span className="text-sm font-medium">Saved stories</span>
                  </div>
                  <span className="text-xs text-[var(--ink-muted)] tabular inline-flex items-center gap-1">
                    {bookmarks.length} <ChevronRight className="w-4 h-4" />
                  </span>
                </button>

                {/* Preferences */}
                <div className="bg-[var(--surface)] border border-[var(--hairline)] rounded-xl divide-y divide-[var(--hairline)] text-sm">
                  <div className="px-4 py-3 flex items-center justify-between">
                    <span className="font-medium">Language</span>
                    <div className="inline-flex rounded-lg border border-[var(--hairline-strong)] p-0.5 text-xs font-medium">
                      <button onClick={() => toggleLang("te")} className={`px-2.5 py-1 rounded-md pressable ${lang === "te" ? "bg-[#062356] text-white" : "text-[var(--ink-muted)]"}`}>తెలుగు</button>
                      <button onClick={() => toggleLang("en")} className={`px-2.5 py-1 rounded-md pressable ${lang === "en" ? "bg-[#062356] text-white" : "text-[var(--ink-muted)]"}`}>English</button>
                    </div>
                  </div>
                  <div className="px-4 py-3 flex items-center justify-between">
                    <span className="font-medium">Appearance</span>
                    <button onClick={() => setDark((d) => !d)} className="px-3 py-1 rounded-lg border border-[var(--hairline-strong)] text-xs font-medium inline-flex items-center gap-1.5 pressable">
                      {dark ? <><Sun className="w-3.5 h-3.5 text-[#FFD000]" /> Light</> : <><Moon className="w-3.5 h-3.5" /> Dark</>}
                    </button>
                  </div>
                  <label className="px-4 py-3 flex items-center justify-between cursor-pointer">
                    <span className="font-medium">Larger reading font</span>
                    <input type="checkbox" checked={largeFont} onChange={(e) => setLargeFont(e.target.checked)} className="accent-[#062356] w-4 h-4" />
                  </label>
                  <label className="px-4 py-3 flex items-center justify-between cursor-pointer">
                    <span className="font-medium">Data-saver images</span>
                    <input type="checkbox" checked={dataSaver} onChange={(e) => setDataSaver(e.target.checked)} className="accent-[#062356] w-4 h-4" />
                  </label>
                </div>

                {/* Newsroom Tools */}
                <div className="space-y-2">
                  <div className="text-xs font-medium text-[var(--ink-muted)] px-1">Newsroom</div>
                  <div className="bg-[var(--surface)] border border-[var(--hairline)] rounded-xl divide-y divide-[var(--hairline)] text-sm font-medium">
                    <Link href="/reporter" className="px-4 py-3 flex items-center justify-between hover-surface">
                      <span>Citizen Reporter Studio</span><ChevronRight className="w-4 h-4 text-[var(--ink-muted)]" />
                    </Link>
                    <Link href="/admin" className="px-4 py-3 flex items-center justify-between hover-surface">
                      <span>Editorial CMS &amp; AI Desk</span><ChevronRight className="w-4 h-4 text-[var(--ink-muted)]" />
                    </Link>
                  </div>
                </div>

                {/* Legal */}
                <div className="flex flex-wrap gap-x-4 gap-y-2 px-1 text-xs text-[var(--ink-muted)]">
                  <Link href="/privacy" className="hover:underline">Privacy</Link>
                  <Link href="/terms" className="hover:underline">Terms</Link>
                  <Link href="/editorial-policy" className="hover:underline">Editorial policy</Link>
                  <Link href="/grievance" className="hover:underline">Grievance officer</Link>
                  <Link href="/delete-account" className="text-[#DC2626] hover:underline">Delete account</Link>
                </div>
              </div>
            )}

            {/* Calm 5-Tab Bottom Navigation */}
            <nav className="shrink-0 bg-[var(--surface)] border-t border-[var(--hairline)] pb-safe z-30">
              <div className="h-14 grid grid-cols-5 text-[11px] font-medium">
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
                      className={`flex flex-col items-center justify-center gap-0.5 relative pressable transition-colors ${
                        active ? "text-[#062356] dark:text-[#FFD000]" : "text-[var(--ink-muted)]"
                      }`}
                    >
                      {active && (
                        <span className="absolute top-0 w-8 h-[2px] rounded-full bg-[#062356] dark:bg-[#FFD000]" />
                      )}
                      <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2 : 1.5} />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </nav>
          </>
        )}

        {/* ================= LEFT DRAWER: Browse Categories & 21 Mandals ONLY ================= */}
        {menuOpen && (
          <div className="fixed inset-0 z-50 bg-black/50 flex" data-no-flip>
            <div className="w-[82%] max-w-[300px] h-full bg-[var(--surface)] text-[var(--ink)] flex flex-col animate-drawer-left shadow-2xl pt-safe pb-safe">
              <div className="px-4 h-14 border-b border-[var(--hairline)] flex items-center justify-between">
                <BrandLogo inverted={dark} compact />
                <button onClick={() => setMenuOpen(false)} className="p-1.5 rounded-lg hover-surface pressable" aria-label="Close">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto scroll-contain p-4 space-y-5">
                <div className="space-y-2">
                  <div className="text-xs font-medium text-[var(--ink-muted)]">Categories</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {["All", "Civic", "Politics", "Crime", "Weather", "Business", "Tech"].map((c) => (
                      <button
                        key={c}
                        onClick={() => { setCategoryFilter(c); setMenuOpen(false); setTab("flip"); setActiveIndex(0); }}
                        className={`px-3 py-2 rounded-lg text-xs font-medium text-left border pressable ${
                          categoryFilter === c
                            ? "bg-[#062356] text-white border-[#062356] dark:bg-[#FFD000] dark:text-[#062356] dark:border-[#FFD000]"
                            : "border-[var(--hairline)] hover-surface"
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[var(--ink-muted)]">{DISTRICT_CONFIG.nameEn} · 21 mandals</span>
                    <button
                      onClick={() => { setMenuOpen(false); setLocationOpen(true); }}
                      className="text-xs font-medium text-[#062356] dark:text-[#FFD000]"
                    >
                      Pincode
                    </button>
                  </div>
                  <button
                    onClick={() => { pickMandal("all"); setMenuOpen(false); setTab("flip"); }}
                    className={`w-full px-3 py-2 rounded-lg text-xs font-medium text-left border pressable ${
                      selectedMandal === "all" ? "bg-[#062356] text-white border-[#062356]" : "border-[var(--hairline)] hover-surface"
                    }`}
                  >
                    All 21 mandals
                  </button>
                  <div className="divide-y divide-[var(--hairline)] border border-[var(--hairline)] rounded-xl overflow-hidden">
                    {MARKAPUR_MANDALS.map((m) => (
                      <button
                        key={m.id}
                        onClick={() => { pickMandal(m.id); setMenuOpen(false); setTab("flip"); }}
                        className={`w-full px-3 py-2 text-xs text-left flex items-center justify-between hover-surface ${
                          selectedMandal === m.id ? "font-semibold text-[#062356] dark:text-[#FFD000]" : "text-[var(--ink-secondary)]"
                        }`}
                      >
                        <span>{lang === "te" ? m.nameTe : m.nameEn}</span>
                        {selectedMandal === m.id && <Check className="w-3.5 h-3.5" />}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1 pt-2 border-t border-[var(--hairline)] text-xs font-medium text-[var(--ink-secondary)]">
                  <button onClick={() => { setMenuOpen(false); setMagOpen(SAMPLE_MAGAZINES[0].id); }} className="w-full text-left py-2 hover-surface rounded-lg px-2">
                    Special magazines
                  </button>
                  <Link href="/editorial-policy" onClick={() => setMenuOpen(false)} className="block py-2 hover-surface rounded-lg px-2">
                    How we verify stories
                  </Link>
                </div>
              </div>
            </div>
            <button className="flex-1" onClick={() => setMenuOpen(false)} aria-label="Close drawer" />
          </div>
        )}

        {/* ================= SEARCH SHEET ================= */}
        {searchOpen && (
          <div className="fixed inset-0 z-50 bg-black/55 flex items-start justify-center p-4 pt-safe" data-no-flip>
            <div className="w-full max-w-sm bg-[var(--surface)] rounded-2xl shadow-2xl overflow-hidden animate-sheet-up mt-8">
              <div className="p-3 border-b border-[var(--hairline)] flex items-center gap-2">
                <Search className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search headline, mandal, or ID"
                  autoFocus
                  className="flex-1 text-sm bg-transparent focus:outline-none"
                />
                <button onClick={() => setSearchOpen(false)} className="p-1 text-[var(--ink-muted)] pressable" aria-label="Close search">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="max-h-[60dvh] overflow-y-auto scroll-contain divide-y divide-[var(--hairline)]">
                {searchQuery.trim() === "" ? (
                  <div className="p-4 space-y-2.5">
                    <p className="text-[11px] font-semibold text-[var(--ink-muted)]">Quick topics</p>
                    <div className="flex flex-wrap gap-1.5">
                      {["Markapuram", "Cumbum", "Giddalur", "Kanigiri", "Water", "Weather", "mkp01"].map((term) => (
                        <button
                          key={term}
                          onClick={() => setSearchQuery(term)}
                          className="px-2.5 py-1 rounded-full bg-[var(--surface-raised)] border border-[var(--hairline)] text-xs font-medium hover-surface pressable"
                        >
                          {term}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : searchResults.length === 0 ? (
                  <p className="p-5 text-xs text-center text-[var(--ink-muted)]">No matching stories found</p>
                ) : (
                  searchResults.map((art) => (
                    <button
                      key={art.id}
                      onClick={() => jumpToArticle(art)}
                      className="w-full text-left p-3.5 hover-surface pressable space-y-0.5"
                    >
                      <div className="text-[11px] text-[var(--ink-muted)]">{art.mandalNameEn} · {art.category}</div>
                      <div className="text-sm font-medium leading-snug">{lang === "te" ? art.titleTe : art.titleEn}</div>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* ================= SAVED BOOKMARKS SHEET ================= */}
        {savedOpen && (
          <div className="fixed inset-0 z-50 bg-black/55 flex items-end sm:items-center justify-center p-0 sm:p-4" data-no-flip>
            <div className="w-full max-w-sm max-h-[75dvh] bg-[var(--surface)] rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden shadow-2xl animate-sheet-up pb-safe">
              <div className="p-4 border-b border-[var(--hairline)] flex items-center justify-between">
                <h3 className="font-display font-semibold text-sm">Saved stories ({savedArticles.length})</h3>
                <button onClick={() => setSavedOpen(false)} className="pressable"><X className="w-5 h-5" /></button>
              </div>
              <div className="flex-1 overflow-y-auto scroll-contain divide-y divide-[var(--hairline)]">
                {savedArticles.length === 0 ? (
                  <p className="p-8 text-xs text-center text-[var(--ink-muted)]">Tap the bookmark icon on any story card to save it here</p>
                ) : (
                  savedArticles.map((art) => (
                    <button
                      key={art.id}
                      onClick={() => jumpToArticle(art)}
                      className="w-full text-left p-4 flex items-center gap-3 hover-surface pressable"
                    >
                      <img src={art.imageUrl} alt="" className="w-12 h-12 rounded-lg object-cover shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] text-[var(--ink-muted)]">{art.mandalNameEn}</div>
                        <div className="text-xs font-medium leading-snug line-clamp-2">{lang === "te" ? art.titleTe : art.titleEn}</div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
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
            onShared={() => {
              setArticles((p) => p.map((a) => (a.id === shareArticle.id ? { ...a, shares: a.shares + 1 } : a)));
              fetch("/api/articles/react", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ articleId: shareArticle.id, kind: "share" })
              }).catch(() => {});
            }}
          />
        )}

        {zoomArticle && (
          <div
            onClick={() => setZoomArticle(null)}
            className="fixed inset-0 z-50 bg-black/95 flex flex-col justify-between p-4 pt-safe pb-safe"
            data-no-flip
          >
            <div className="flex items-center justify-between text-white">
              <span className="text-xs text-[#FFD000]">Tap anywhere to close</span>
              <button onClick={() => setZoomArticle(null)} className="p-2 rounded-full bg-white/15 pressable" aria-label="Close image">
                <X className="w-5 h-5" />
              </button>
            </div>
            <img
              src={zoomArticle.imageUrl}
              alt={zoomArticle.titleEn}
              className="max-h-[75dvh] w-auto mx-auto object-contain rounded-lg"
            />
            <p className="text-xs text-white/90 text-center max-w-sm mx-auto">
              {lang === "te" ? zoomArticle.titleTe : zoomArticle.titleEn}
            </p>
          </div>
        )}

        {commentArticle && (
          <div className="fixed inset-0 z-50 bg-black/55 flex items-end sm:items-center justify-center p-0 sm:p-4" data-no-flip>
            <div className="w-full max-w-sm max-h-[75dvh] bg-[var(--surface)] text-[var(--ink)] rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden shadow-2xl animate-sheet-up pb-safe">
              <div className="p-4 border-b border-[var(--hairline)] flex items-center justify-between">
                <h3 className="font-display font-semibold text-sm tabular">Comments ({commentArticle.commentsCount || 0})</h3>
                <button onClick={() => setCommentArticle(null)} className="pressable"><X className="w-5 h-5" /></button>
              </div>
              <div className="flex-1 overflow-y-auto scroll-contain p-4 space-y-2">
                {(commentsMap[commentArticle.id] || []).length === 0 ? (
                  <p className="text-xs text-[var(--ink-muted)] text-center py-6">Be the first to share a respectful note</p>
                ) : (
                  (commentsMap[commentArticle.id] || []).map((c) => (
                    <div key={c.id} className="p-3 rounded-xl bg-[var(--paper)] text-xs space-y-1">
                      <div className="flex justify-between"><strong className="font-medium">{c.author}</strong><span className="text-[11px] text-[var(--ink-muted)]">{c.time}</span></div>
                      <p className="text-[var(--ink-secondary)]">{c.text}</p>
                    </div>
                  ))
                )}
              </div>
              <form onSubmit={addComment} className="p-3 border-t border-[var(--hairline)] flex gap-2">
                <input
                  value={commentDraft}
                  onChange={(e) => setCommentDraft(e.target.value)}
                  placeholder="Write a comment"
                  className="flex-1 px-3 py-2 rounded-lg text-sm bg-[var(--paper)] border border-[var(--hairline)]"
                />
                <button type="submit" className="px-3.5 rounded-lg bg-[#062356] text-white pressable" aria-label="Post">
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        )}

        {authorDrawer && (
          <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4" data-no-flip>
            <div className="w-full max-w-xs bg-[var(--surface)] rounded-2xl p-5 shadow-2xl space-y-4 animate-sheet-up">
              <div className="flex justify-between items-start">
                <div>
                  <div className="inline-flex items-center gap-1 text-[11px] font-medium text-[#15803D] dark:text-[#22C55E]"><CheckCircle2 className="w-3.5 h-3.5" /> Verified author</div>
                  <h3 className="font-display font-semibold text-lg mt-0.5">{authorDrawer.authorName}</h3>
                  <p className="text-xs text-[var(--ink-muted)]">{authorDrawer.authorRole}</p>
                </div>
                <button onClick={() => setAuthorDrawer(null)} className="pressable"><X className="w-5 h-5" /></button>
              </div>
              <div className="grid grid-cols-2 gap-2 text-center bg-[var(--paper)] p-3 rounded-xl tabular">
                <div><div className="font-semibold text-lg">{authorDrawer.views.toLocaleString()}</div><div className="text-[11px] text-[var(--ink-muted)]">Views</div></div>
                <div><div className="font-semibold text-lg">{authorDrawer.likes}</div><div className="text-[11px] text-[var(--ink-muted)]">Likes</div></div>
              </div>
            </div>
          </div>
        )}

        {reportArticle && (
          <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4" data-no-flip>
            <form onSubmit={submitReport} className="w-full max-w-xs bg-[var(--surface)] rounded-2xl p-5 shadow-2xl space-y-3 animate-sheet-up">
              <div className="flex justify-between items-center">
                <h3 className="font-display font-semibold text-base">Report story</h3>
                <button type="button" onClick={() => setReportArticle(null)} className="pressable"><X className="w-5 h-5" /></button>
              </div>
              <select value={reportReason} onChange={(e) => setReportReason(e.target.value)} className="w-full p-2.5 rounded-lg border border-[var(--hairline-strong)] text-sm bg-[var(--paper)]">
                <option>Misinformation / Rumor</option>
                <option>Defamation / Unverified political claim</option>
                <option>Sensitive / Graphic image</option>
                <option>Copyright / Duplicate photo</option>
                <option>Minor / POCSO privacy concern</option>
              </select>
              <button type="submit" disabled={reportSent} className="w-full py-2.5 rounded-lg bg-[#062356] text-white font-medium text-sm pressable">
                {reportSent ? "Sent to fact-check desk" : "Submit flag"}
              </button>
            </form>
          </div>
        )}

        {magOpen && (
          <div className="fixed inset-0 z-50 bg-[#062356] text-white flex flex-col justify-between p-6 pt-safe pb-safe">
            <div className="flex justify-between items-center"><BrandLogo inverted /><button onClick={() => setMagOpen(null)} className="p-2 rounded-full bg-white/10 pressable"><X className="w-5 h-5" /></button></div>
            <div className="text-center space-y-3 my-auto">
              <span className="text-xs font-medium text-[#FFD000]">Special magazine</span>
              <h2 className="font-display font-semibold text-2xl">{SAMPLE_MAGAZINES.find((m) => m.id === magOpen)?.titleEn}</h2>
              <p className="text-sm text-slate-200 max-w-xs mx-auto">Swipeable magazine decks connect to Supabase CMS once populated.</p>
            </div>
            <button onClick={() => setMagOpen(null)} className="w-full py-3 rounded-xl bg-[#FFD000] text-[#062356] font-semibold text-sm pressable">Close</button>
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
                <span className="w-14 h-14 rounded-full bg-[#FFD000] text-[#062356] mx-auto flex items-center justify-center">
                  <Play className="w-6 h-6 fill-current ml-0.5" />
                </span>
                <p className="text-xs font-medium text-[#FFD000] tabular">Sample preview · {reel.duration}</p>
                <p className="text-xs text-slate-200 max-w-xs mx-auto">Connect Cloudflare R2 MP4 or YouTube Shorts URLs in CMS to play live reels.</p>
              </div>
              <div className="relative space-y-1">
                <div className="text-xs text-[#FFD000] tabular">{reel.mandalEn} · {reel.views} views</div>
                <h3 className="font-display font-semibold text-lg leading-snug">{lang === "te" ? reel.titleTe : reel.titleEn}</h3>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
}
