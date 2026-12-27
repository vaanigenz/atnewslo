"use client";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  ChevronRight,
  ChevronUp,
  Clapperboard,
  Home,
  LayoutGrid,
  MapPin,
  Newspaper,
  Plus,
  RotateCw,
  UserRound,
  X,
} from "lucide-react";
import { AccountDrawer } from "./AccountDrawer";
import { CategoriesSheet } from "./CategoriesSheet";
import { CommandPalette } from "./CommandPalette";
import { DistrictWeek } from "./DistrictWeek";
import { FlipDeck } from "./FlipDeck";
import { HomeView, type HomeCoverItem } from "./HomeView";
import { LocalDesk } from "./LocalDesk";
import { LocationPickerModal } from "./LocationPickerModal";
import { PostAndHelp } from "./PostAndHelp";
import { ReelsPlayer } from "./ReelsPlayer";
import { ShareCardModal } from "./ShareCardCanvas";
import { Dialog, Feedback, Story, type Action } from "./StoryTools";
import { BrowserAlerts } from "./BrowserAlerts";
import { clearFrontCache, labels, request, save, stored, summary, time, title, useFeed, type Edition } from "./reader-data";
import { MARKAPUR_MANDALS } from "@/lib/markapur-data";
import { getSupabaseBrowser } from "@/lib/supabase";
import { applyTranslationOverlay, countUnreadStories, filterUnreadStories, needsTranslation } from "@/lib/editorial-guards";
import { useAutoTranslate, type TranslatableInput } from "./useAutoTranslate";
import { districtHeadline, newsTopics, teluguName } from "@/lib/telugu";
import type { DistrictLink } from "@/lib/rss-parser";
import type { LiveNewsArticle } from "@/lib/telugu-news";
import type { VideoFeedItem } from "@/lib/video-feeds";
import type { Article, Lang, PincodeEntry } from "@/lib/types";

type Page = "home" | "post" | "reels" | Edition;
type Panel =
  | null
  | "account"
  | "categories"
  | "location"
  | "verify"
  | "archive"
  | "photo"
  | "read"
  | "share"
  | "report"
  | "comments";

type GoOpts = {
  category?: string;
  unread?: boolean;
  viral?: boolean;
};

export function NewsApp() {
  const [ready, start] = useState(false);
  const [splashDone, setSplashDone] = useState(false);
  const [lang, language] = useState<Lang>("te");
  const [dark, setDark] = useState(false);
  const [mandal, locate] = useState("all");
  const [village, choose] = useState<PincodeEntry | undefined>();
  const [page, navigate] = useState<Page>("home"); // Cold launch lands cleanly on Home
  const [category, filter] = useState("");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [unreadSnapshot, setUnreadSnapshot] = useState<Set<string> | null>(null);
  const [viralOnly, setViralOnly] = useState(false);
  const [controls, setControls] = useState(true); // Show navigation when reader opens; tap background for distraction-free mode
  const [query, type] = useState("");
  const [term, submit] = useState("");
  const [slug, open] = useState("");
  const [panel, showRaw] = useState<Panel>(null);
  const [refresh, setRefresh] = useState(0);
  const [position, setPosition] = useState(0);
  const [marks, bookmark] = useState<string[]>([]);
  const [savedIds, selectSaved] = useState<string[]>([]);
  const [readIds, setReadIds] = useState<string[]>([]);
  const [large, enlarge] = useState(false);
  const [lite, limitData] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [code, check] = useState("");
  const [message, notify] = useState("");
  const [offline, setOffline] = useState(false);
  const [streak, setStreak] = useState<{ date: string; count: number; days: number }>({ date: "", count: 0, days: 0 });
  const [reloading, setReloading] = useState(false);
  const [press, setPress] = useState<DistrictLink[]>([]);
  const [pressError, failPress] = useState(false);
  const [checking, checkingPress] = useState(false);
  const [checkedAt, setCheckedAt] = useState(0);
  const [liveVideos, setLiveVideos] = useState<VideoFeedItem[]>([]);
  const [videosLoading, setVideosLoading] = useState(false);
  const [liveRss, setLiveRss] = useState<LiveNewsArticle[]>([]);
  const [liveUpdatedAt, setLiveUpdatedAt] = useState(0);
  const [reelIndex, setReelIndex] = useState(0);
  const [reelSoundOn, setReelSoundOn] = useState(false);
  const [deskTab, setDeskTab] = useState(0);
  const [paletteOpen, setPaletteOpen] = useState(false);

  // Ctrl+K / Cmd+K quick-jump palette
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Saved positions keyed by feedKey so returning from Home/Categories/Post restores exact article
  const savedPositions = useRef<Map<string, { index: number; id: string }>>(new Map());
  // Anchor tracks the currently active story ONLY for background refresh reconciliation
  const anchor = useRef<{ key: string; id: string } | null>(null);
  const lastRowsRef = useRef<{ key: string; firstId: string; len: number }>({ key: "", firstId: "", len: 0 });
  const lastFocusRef = useRef<HTMLElement | null>(null);
  const seen = useRef(new Set<string>());
  const lastReaderPage = useRef<Edition>("all");
  const prevPage = useRef<Page>("all");

  const te = lang === "te";
  const t = (en: string, tel: string) => (te ? tel : en);
  const label = (e: Edition) => labels[e][te ? 1 : 0];
  const isReader = (["all", "local", "ap", "ts", "india", "breaking", "saved", "story", "search"] as Page[]).includes(page);

  const mandalObj = MARKAPUR_MANDALS.find((m) => m.id === mandal);
  const place = village
    ? te ? village.villageTe : village.villageEn
    : mandalObj
      ? te ? mandalObj.nameTe : mandalObj.nameEn
      : t("Markapuram", "మార్కాపురం");
  const localNavLabel = village || mandalObj ? place : t("Local", "మార్కాపురం");

  // Panel open/close with focus restoration & shallow history push
  const show = useCallback((next: Panel) => {
    showRaw((curr) => {
      if (next && !curr) {
        lastFocusRef.current = (document.activeElement as HTMLElement | null) || null;
        try {
          window.history.pushState({ rnOverlay: next }, "");
        } catch {
          // Ignore history restrictions
        }
      } else if (!next && curr) {
        window.setTimeout(() => lastFocusRef.current?.focus?.(), 0);
      }
      return next;
    });
  }, []);

  // Hydrate prefs + initial URL route
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const savedMandal = localStorage.getItem("at_mandal");
    const savedPlace = stored<PincodeEntry | null>("selectedPlace", null);
    if (savedMandal && MARKAPUR_MANDALS.some((m) => m.id === savedMandal)) locate(savedMandal);
    if (savedPlace?.placeId && MARKAPUR_MANDALS.some((m) => m.id === savedPlace.mandalId)) {
      choose(savedPlace);
      locate(savedPlace.mandalId);
    }
    language(localStorage.getItem("at_lang") === "en" ? "en" : "te");
    const savedDark = localStorage.getItem("at_theme") === "dark";
    setDark(savedDark);
    document.documentElement.classList.toggle("dark", savedDark);
    bookmark(stored("marks", []));
    setReadIds(stored("read.ids", []));
    setStreak(stored("at_streak", { date: "", count: 0, days: 0 }));
    enlarge(stored("large", false));
    limitData(stored("lite", false));

    setOffline(!navigator.onLine);
    const onOff = () => setOffline(true);
    const onOn = () => setOffline(false);
    window.addEventListener("offline", onOff);
    window.addEventListener("online", onOn);

    const reqStory = params.get("story");
    const reqEdition = params.get("edition") as Edition | null;
    const reqPage = params.get("page") as Page | null;
    if (reqStory) {
      open(reqStory);
      navigate("story");
    } else if (reqEdition && reqEdition in labels) {
      navigate(reqEdition);
    } else if (reqPage && ["home", "post", "reels", "desk", "settings"].includes(reqPage)) {
      navigate(reqPage);
    } else {
      navigate("home"); // Default cold launch opens Home
      try {
        window.history.replaceState({ rnPage: "home", rnDepth: 0 }, "");
        window.history.pushState({ rnPage: "home", rnDepth: 0, rnGuard: 1 }, "");
      } catch {
        // Ignore history restrictions
      }
    }
    start(true);
    const timer = window.setTimeout(() => setSplashDone(true), 420);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("offline", onOff);
      window.removeEventListener("online", onOn);
    };
  }, []);

  // Sync dark mode class
  useEffect(() => {
    if (!ready) return;
    document.documentElement.classList.toggle("dark", dark);
    try {
      localStorage.setItem("at_theme", dark ? "dark" : "light");
    } catch {
      // Ignore storage quota
    }
  }, [dark, ready]);

  // Auth listener
  useEffect(() => {
    const sb = getSupabaseBrowser();
    if (!sb) return;
    sb.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session))).catch(() => {});
    const { data } = sb.auth.onAuthStateChange((_ev, s) => setSignedIn(Boolean(s)));
    return () => data.subscription.unsubscribe();
  }, []);

  // Persist prefs & keep <html lang> synchronized with active locale (BUG-08!)
  useEffect(() => {
    document.documentElement.lang = lang;
    if (!ready) return;
    save("at_lang", lang);
    try {
      localStorage.setItem("at_lang", lang);
      localStorage.setItem("at_mandal", mandal);
    } catch {
      // Ignore storage quota
    }
  }, [lang, mandal, ready]);

  // Real navigation stack so Android/mobile Back steps screen-by-screen back to Home instead of exiting
  const navStackRef = useRef<Page[]>(["home"]);
  const lastBackExitRef = useRef<number>(0);

  // Android Back / Browser popstate closes top overlay first, then pops navigation stack back to Home
  useEffect(() => {
    const onPop = () => {
      if (panel) {
        show(null);
        return;
      }
      if (navStackRef.current.length > 1) {
        navStackRef.current.pop();
        const prev = navStackRef.current[navStackRef.current.length - 1] || "home";
        prevPage.current = navStackRef.current[navStackRef.current.length - 2] || "home";
        navigate(prev);
        if (prev === "all" || prev === "local" || prev === "ap" || prev === "ts" || prev === "india") {
          setControls(true);
        }
        return;
      }
      if (page !== "home") {
        navStackRef.current = ["home"];
        navigate("home");
        try {
          window.history.pushState({ rnPage: "home", rnDepth: 0 }, "");
        } catch {
          // Ignore history restrictions
        }
        return;
      }
      // On Home: guard accidental single Back exit with 2s double-back toast
      const now = Date.now();
      if (now - lastBackExitRef.current > 2000) {
        lastBackExitRef.current = now;
        try {
          window.history.pushState({ rnPage: "home", rnDepth: 0 }, "");
        } catch {
          // Ignore history restrictions
        }
        notify(t("Press Back again to exit", "యాప్ నుండి బయటకు వెళ్లడానికి మళ్ళీ వెనక్కి నొక్కండి"));
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [panel, page, show, te]);

  // Feed keys
  const keyFor = useCallback(
    (e: Edition) =>
      "edition=" +
      e +
      (e === "local"
        ? "&mandal=" + mandal + (village?.placeId ? "&place=" + encodeURIComponent(village.placeId) : "")
        : ""),
    [mandal, village?.placeId],
  );

  // Auto-dismiss non-dialog status toasts cleanly after 2.6s (never stuck over bottom nav)
  useEffect(() => {
    if (!message || panel === "verify") return;
    const timer = window.setTimeout(() => notify(""), 2600);
    return () => window.clearTimeout(timer);
  }, [message, panel]);

  // Helper navigation — atomic category / unread / viral updates (fixes BUG-09 & BUG-20 & BUG-30!)
  function go(next: Page, opts?: GoOpts) {
    if (next !== page) {
      prevPage.current = page;
      if (next === "home") {
        navStackRef.current = ["home"];
      } else if (navStackRef.current[navStackRef.current.length - 1] !== next) {
        navStackRef.current.push(next);
        if (navStackRef.current.length > 20) navStackRef.current.shift();
      }
      try {
        window.history.pushState({ rnPage: next, rnDepth: navStackRef.current.length - 1 }, "");
      } catch {
        // Ignore history restrictions
      }
    }
    if (next === "all" || next === "local" || next === "ap" || next === "ts" || next === "india") {
      lastReaderPage.current = next;
    }
    show(null);
    setControls(true);

    const nextCategory = opts?.category !== undefined ? opts.category : next === page ? category : "";
    const nextUnread = opts?.unread !== undefined ? opts.unread : false;
    const nextViral = opts?.viral !== undefined ? opts.viral : false;

    filter(nextCategory);
    setUnreadOnly(nextUnread);
    setViralOnly(nextViral);
    if (nextUnread) {
      setUnreadSnapshot(new Set(readIds));
    } else {
      setUnreadSnapshot(null);
    }

    if (next === "saved") selectSaved(stored("marks", []));
    if (next !== "search") {
      type("");
      submit("");
    }

    // Restore saved reading position when returning to a reader feed without changing filter
    const isFilterChange = opts?.category !== undefined || opts?.unread !== undefined || opts?.viral !== undefined;
    if (!isFilterChange && (next === "all" || next === "local" || next === "ap" || next === "ts" || next === "india")) {
      const targetKey = keyFor(next) + (nextCategory && nextCategory !== "press" ? "&category=" + nextCategory : "");
      const saved = savedPositions.current.get(targetKey);
      if (saved) {
        setPosition(saved.index);
        anchor.current = { key: targetKey, id: saved.id };
      } else {
        setPosition(0);
        anchor.current = null;
      }
    } else {
      setPosition(0);
      anchor.current = null;
    }

    navigate(next);
  }

  function openStory(item: Article) {
    if (item.slug.startsWith("press:") && item.sourceUrl) {
      window.open(item.sourceUrl, "_blank", "noopener,noreferrer");
      return;
    }
    open(item.slug);
    show(null);
    setControls(true);
    setPosition(0);
    anchor.current = null;
    navigate("story");
  }

  // Fixed poll=true flags prevent hook teardown & full refetch when switching Home / News / Reels / Back!
  const latest = useFeed(ready ? "edition=all" : "", refresh, true, lang);
  const localFeed = useFeed(ready ? keyFor("local") : "", refresh, true, lang);
  const apFeed = useFeed(ready ? "edition=ap" : "", refresh, true, lang);
  const tsFeed = useFeed(ready ? "edition=ts" : "", refresh, true, lang);
  const indiaFeed = useFeed(ready ? "edition=india" : "", refresh, true, lang);

  // Zero-delay live photo-rich Telugu RSS feed (60s server cache, 5-min client + focus refresh)
  useEffect(() => {
    if (!ready) return;
    const c = new AbortController();
    async function loadLiveRss() {
      if (document.hidden || c.signal.aborted) return;
      try {
        const res = await request("/api/news?state=all&limit=24", undefined, c.signal);
        if (!c.signal.aborted && Array.isArray(res?.articles)) {
          setLiveRss(res.articles as LiveNewsArticle[]);
          setLiveUpdatedAt(Date.now());
        }
      } catch {
        // Keep previously loaded live stories on transient failure
      }
    }
    void loadLiveRss();
    const timer = window.setInterval(loadLiveRss, 300_000);
    document.addEventListener("visibilitychange", loadLiveRss);
    return () => {
      c.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", loadLiveRss);
    };
  }, [ready, refresh]);

  // Live reels/videos synced on same 5-minute cadence (visibility-aware — fixes BUG-25!)
  useEffect(() => {
    if (!ready) return;
    const c = new AbortController();
    async function loadVideos() {
      if (document.hidden || c.signal.aborted) return;
      setVideosLoading(true);
      try {
        const res = await request("/api/videos?limit=16", undefined, c.signal);
        if (!c.signal.aborted && Array.isArray(res?.items)) setLiveVideos(res.items as VideoFeedItem[]);
      } catch {
        // Keep previously loaded clips on transient failure
      } finally {
        if (!c.signal.aborted) setVideosLoading(false);
      }
    }
    void loadVideos();
    const timer = window.setInterval(loadVideos, 300_000);
    document.addEventListener("visibilitychange", loadVideos);
    return () => {
      c.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", loadVideos);
    };
  }, [ready, refresh]);

  // Markapur external press links (refreshed every 5 min)
  useEffect(() => {
    if (!ready) return;
    const c = new AbortController();
    async function loadLinks() {
      if (document.hidden || c.signal.aborted) return;
      checkingPress(true);
      try {
        const res = await request("/api/district-links", undefined, c.signal);
        if (!c.signal.aborted) {
          setPress(res.items || []);
          setCheckedAt(res.checkedAt ?? Date.now());
          failPress(Boolean(res.partial));
        }
      } catch {
        if (!c.signal.aborted) failPress(true);
      } finally {
        if (!c.signal.aborted) checkingPress(false);
      }
    }
    void loadLinks();
    const timer = window.setInterval(loadLinks, 300_000);
    return () => {
      c.abort();
      window.clearInterval(timer);
    };
  }, [ready, refresh]);

  const links = useMemo(
    () =>
      press
        .filter((x) => !village && (mandal === "all" || x.mandal === mandal))
        .map((x) => ({
          ...x,
          headline: te ? districtHeadline(x.headline) || x.headline : x.headline,
          outlet: te ? teluguName(x.outlet) : x.outlet,
        })),
    [press, village, mandal, te],
  );

  const pressSlides: Article[] = useMemo(
    () =>
      links
        .filter((item) => Boolean(item.imageUrl && /^https:\/\//i.test(item.imageUrl)))
        .map((item) => {
          const m = MARKAPUR_MANDALS.find((x) => x.id === item.mandal);
          const outletTe = teluguName(item.outlet);
          return {
            id: "press-" + item.url,
            slug: "press:" + item.url,
            scope: "local" as const,
            districtId: "markapur",
            mandalId: item.mandal,
            mandalNameEn: m?.nameEn || "Markapuram",
            mandalNameTe: m?.nameTe || "మార్కాపురం",
            category: "Civic",
            titleEn: item.headline,
            titleTe: item.headline,
            summaryEn: `Local report published by ${item.outlet}. Open to read the full story at the source.`,
            summaryTe: `${outletTe} ద్వారా ప్రచురితమైన స్థానిక వార్త. పూర్తి కథనం కోసం మూలాన్ని తెరవండి.`,
            sourceType: "partner_rss" as const,
            sourceName: item.outlet,
            sourceUrl: item.url,
            imageUrl: item.imageUrl!,
            authorId: "",
            authorName: item.outlet,
            authorRole: "partner",
            authorVerified: false,
            sensitivityFlag: "normal" as const,
            status: "published" as const,
            views: 0,
            likes: 0,
            shares: 0,
            publishedAt: item.published,
            publishedISO: item.published,
          };
        }),
    [links],
  );

  // Active reader feed key
  const feedKey =
    !ready || !isReader
      ? ""
      : page === "story"
        ? "story=" + encodeURIComponent(slug)
        : page === "saved"
          ? savedIds.length
            ? "ids=" + savedIds.join(",")
            : ""
          : page === "search"
            ? term
              ? "q=" + encodeURIComponent(term)
              : ""
            : keyFor(page as Edition) + (category && category !== "press" ? "&category=" + category : "");

  const feed = useFeed(feedKey, refresh, false, lang);

  const liveRssSlides: Article[] = useMemo(
    () =>
      liveRss
        .filter((item) => Boolean(item.image && /^https:\/\//i.test(item.image)))
        .map((item) => {
          const isTs = item.state === "telangana";
          const isAp = item.state === "andhra";
          return {
            id: "live-" + item.id,
            slug: "press:" + item.url,
            scope: (isTs || isAp ? "state" : "national") as "state" | "national",
            districtId: isTs ? "hyderabad" : isAp ? "markapur" : "",
            stateId: isTs ? "ts" : isAp ? "ap" : undefined,
            mandalId: null,
            mandalNameEn: isTs ? "Telangana" : isAp ? "Andhra Pradesh" : "Telugu States",
            mandalNameTe: isTs ? "తెలంగాణ" : isAp ? "ఆంధ్రప్రదేశ్" : "తెలుగు రాష్ట్రాలు",
            category: "Civic",
            titleEn: item.title,
            titleTe: item.title,
            summaryEn: item.summary,
            summaryTe: item.summary,
            sourceType: "partner_rss" as const,
            sourceName: item.source,
            sourceUrl: item.url,
            imageUrl: item.image!,
            authorId: "",
            authorName: item.source,
            authorRole: "partner",
            authorVerified: false,
            sensitivityFlag: "normal" as const,
            status: "published" as const,
            views: 0,
            likes: 0,
            shares: 0,
            publishedAt: item.publishedAt,
            publishedISO: item.publishedAt,
          };
        }),
    [liveRss],
  );

  const rawMergedLatest: Article[] = useMemo(() => {
    // Always keep the EXACT SAME merged story set & order in both Telugu and English — language is strictly a translation layer.
    const seenUrls = new Set(latest.items.map((x) => x.sourceUrl).filter(Boolean));
    const seenTitles = new Set(latest.items.map((x) => (x.titleTe || x.titleEn).trim().toLowerCase()));
    const fresh = liveRssSlides.filter(
      (x) => !seenUrls.has(x.sourceUrl) && !seenTitles.has((x.titleTe || x.titleEn).trim().toLowerCase()),
    );
    return [...fresh, ...latest.items].sort(
      (x, y) => Date.parse(y.publishedISO || "") - Date.parse(x.publishedISO || ""),
    );
  }, [latest.items, liveRssSlides]);

  const rawRows: Article[] = useMemo(() => {
    if (!feedKey) return [];
    let list: Article[] = [...feed.items];
    if (page === "local") {
      const base = category === "press" ? [] : list;
      const seenUrls = new Set(base.map((x) => x.sourceUrl).filter(Boolean));
      list = [
        ...base,
        ...(!category || category === "press" ? pressSlides.filter((x) => !seenUrls.has(x.sourceUrl)) : []),
      ].sort((a, b) => Date.parse(b.publishedISO || "") - Date.parse(a.publishedISO || ""));
    } else if (!category && !viralOnly && (page === "all" || page === "ap" || page === "ts")) {
      const seenUrls = new Set(list.map((x) => x.sourceUrl).filter(Boolean));
      const seenTitles = new Set(list.map((x) => (x.titleTe || x.titleEn).trim().toLowerCase()));
      const matchingLive = liveRssSlides.filter((x) => {
        if (seenUrls.has(x.sourceUrl) || seenTitles.has((x.titleTe || x.titleEn).trim().toLowerCase())) return false;
        if (page === "ap") return x.stateId === "ap";
        if (page === "ts") return x.stateId === "ts";
        return true;
      });
      list = [...matchingLive, ...list].sort(
        (a, b) => Date.parse(b.publishedISO || "") - Date.parse(a.publishedISO || ""),
      );
    }
    // Defensive regional guard: never allow Telangana-only items in AP or AP-only items in TS (BUG-06!)
    if (page === "ap") {
      list = list.filter((x) => x.stateId !== "ts");
    } else if (page === "ts") {
      list = list.filter((x) => x.stateId !== "ap");
    }
    if (viralOnly && page === "all") {
      list.sort((a, b) => b.shares + b.likes - (a.shares + a.likes));
    }
    if (unreadOnly && page === "all") {
      // Snapshot read IDs at session start (including press: RSS items) so active article never vanishes mid-read
      const snapshot = unreadSnapshot || new Set(readIds);
      return filterUnreadStories(list, snapshot);
    }
    return list;
  }, [feedKey, feed.items, page, category, pressSlides, liveRssSlides, viralOnly, unreadOnly, unreadSnapshot, readIds]);

  const rawActiveIndex = position < rawRows.length ? position : 0;

  // Queue visible & upcoming stories that lack text in the selected language for cached server translation
  const pendingTranslations: TranslatableInput[] = useMemo(() => {
    const out: TranslatableInput[] = [];
    const seenIds = new Set<string>();
    const add = (x: Article | undefined) => {
      if (!x || seenIds.has(x.id) || !needsTranslation(x, lang)) return;
      seenIds.add(x.id);
      const srcTitle = lang === "en" ? x.titleEn || x.titleTe : x.titleTe || x.titleEn;
      const srcSummary =
        lang === "en"
          ? /[\u0C00-\u0C7F]/.test(x.summaryEn || "")
            ? x.summaryEn
            : ""
          : /[\u0C05-\u0C39\u0C58-\u0C61]/.test(x.summaryTe || "")
            ? ""
            : x.summaryEn || "";
      if (srcTitle.trim().length >= 2) {
        out.push({ id: x.id, title: srcTitle.trim(), summary: srcSummary.trim() });
      }
    };
    if (isReader) {
      for (let i = rawActiveIndex; i < Math.min(rawRows.length, rawActiveIndex + 12); i++) add(rawRows[i]);
    }
    for (const item of rawMergedLatest.slice(0, 10)) add(item);
    return out;
  }, [isReader, rawActiveIndex, rawRows, rawMergedLatest, lang]);

  const { translations, translating } = useAutoTranslate(lang, pendingTranslations);

  const mergedLatest: Article[] = useMemo(
    () => rawMergedLatest.map((x) => applyTranslationOverlay(x, lang, translations)),
    [rawMergedLatest, lang, translations],
  );

  const rows: Article[] = useMemo(
    () => rawRows.map((x) => applyTranslationOverlay(x, lang, translations)),
    [rawRows, lang, translations],
  );

  // Safe current index
  const index = position < rows.length ? position : 0;
  const a = rows[index];
  const [newer, setNewer] = useState(0);

  // Reconcile anchor ONLY when the feed itself refreshes (never overriding intentional swipes — fixes BUG-01 & BUG-04!)
  useEffect(() => {
    if (!feedKey || feed.loading || rows.length === 0) return;
    const prev = lastRowsRef.current;
    const feedChanged = prev.key === feedKey && prev.firstId !== "" && prev.firstId !== rows[0]?.id;
    lastRowsRef.current = { key: feedKey, firstId: rows[0]?.id || "", len: rows.length };

    if (feedChanged && anchor.current?.key === feedKey) {
      const foundIdx = rows.findIndex((r) => r.id === anchor.current!.id);
      if (foundIdx > 0) {
        setPosition(foundIdx);
        setNewer(foundIdx);
      }
    }
  }, [feedKey, feed.loading, rows]);

  // Shared helper: marks any story (internal DB or live RSS press:) read immediately & deduplicated
  const markStoryRead = useCallback((story: Article | undefined) => {
    if (!story) return;
    if (!seen.current.has(story.id)) {
      seen.current.add(story.id);
      setReadIds((old) => {
        if (old.includes(story.id)) return old;
        const next = [story.id, ...old].slice(0, 400);
        save("read.ids", next);
        return next;
      });
      // Update daily reading streak strictly in localStorage (₹0, zero server cost)
      const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
      const yDate = new Date(Date.now() - 86400000).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
      setStreak((prev) => {
        const next =
          prev.date === today
            ? { date: today, count: prev.count + 1, days: Math.max(1, prev.days) }
            : prev.date === yDate
              ? { date: today, count: 1, days: prev.days + 1 }
              : { date: today, count: 1, days: 1 };
        save("at_streak", next);
        return next;
      });
      // Send DB view metric ONLY for internal Supabase articles (never fake views for external RSS URLs)
      if (!story.slug.startsWith("press:")) {
        void request("/api/articles/react", { articleId: story.id, kind: "view" }).catch(() => {});
      }
    }
  }, []);

  // Intentional user navigation — marks the outgoing story read LIVE (25 → 24 → 23) and updates position + anchor!
  const goToIndex = useCallback(
    (nextIdx: number) => {
      const clamped = Math.max(0, Math.min(rows.length - 1, nextIdx));
      if (clamped !== index && rows[index]) {
        markStoryRead(rows[index]);
      }
      setPosition(clamped);
      if (clamped === 0) setNewer(0);
      const target = rows[clamped];
      if (target && feedKey) {
        anchor.current = { key: feedKey, id: target.id };
        savedPositions.current.set(feedKey, { index: clamped, id: target.id });
      }
    },
    [rows, index, feedKey, markStoryRead],
  );

  // Infinite pagination — preload next batch when within 4 articles of the end (fixes BUG-05!)
  useEffect(() => {
    if (!isReader || !feed.more || feed.loading || unreadOnly || rows.length === 0) return;
    if (index >= rows.length - 4) {
      feed.loadMore();
    }
  }, [isReader, index, rows.length, feed.more, feed.loading, unreadOnly, feed]);

  // Dwell-based read/view tracking (1.2s) for the currently visible story even if the user doesn't swipe away yet
  useEffect(() => {
    if (!a || !isReader || panel) return;
    const timer = window.setTimeout(() => markStoryRead(a), 1200);
    return () => window.clearTimeout(timer);
  }, [a?.id, a?.slug, isReader, panel, markStoryRead]);

  // Count unread live across the active feed pool (deduped mergedLatest + rows) so every swipe drops the count!
  const realUnreadCount = useMemo(() => {
    const byId = new Map<string, { id: string }>();
    for (const item of mergedLatest) byId.set(item.id, item);
    if (isReader) {
      for (const item of rows) byId.set(item.id, item);
    }
    return countUnreadStories(Array.from(byId.values()), readIds);
  }, [mergedLatest, isReader, rows, readIds]);

  // Real 6 primary Home covers in EXACT reference order:
  // 1. News | 2. Local (Markapuram) | 3. News Reels | 4. Telugu Calendar | 5. Viral | 6. Local Jobs
  const topNewsImg = mergedLatest.find((x) => x.imageUrl && x.sensitivityFlag === "normal")?.imageUrl;
  const topLocalImg =
    localFeed.items.find((x) => x.imageUrl && x.sensitivityFlag === "normal")?.imageUrl ||
    pressSlides[0]?.imageUrl;
  const topReelImg = liveVideos[0]?.thumbnail || undefined;
  const topViralImg =
    [...mergedLatest]
      .sort((x, y) => y.shares + y.likes - (x.shares + x.likes))
      .find((x) => x.imageUrl && x.sensitivityFlag === "normal" && x.imageUrl !== topNewsImg && x.imageUrl !== topLocalImg)
      ?.imageUrl ||
    mergedLatest.find((x) => x.imageUrl && x.sensitivityFlag === "normal" && x.imageUrl !== topNewsImg)?.imageUrl;

  // Unlock audio permission synchronously inside the user's tap when entering Reels
  function openReels(idx = 0) {
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        const ctx = new AC();
        if (ctx.state === "suspended") void ctx.resume().catch(() => {});
        void ctx.close().catch(() => {});
      }
    } catch {
      // Ignore browsers without AudioContext
    }
    setReelIndex(idx);
    setReelSoundOn(true);
    go("reels");
  }

  const homeCovers: HomeCoverItem[] = [
    {
      id: "news",
      num: 1,
      label: t("News", "న్యూస్"),
      caption: t("News", "న్యూస్"),
      countLabel: mergedLatest.length ? `${mergedLatest.length}${latest.more ? "+" : ""}` : t("of 6", "6 లో"),
      cta: t("For latest news...", "న్యూస్ కొరకు..."),
      img: topNewsImg,
      onClick: () => go("all", { category: "", unread: false, viral: false }),
    },
    {
      id: "local",
      num: 2,
      label: place,
      caption: t("Local News", "స్థానిక వార్తలు"),
      countLabel: t("of 6", "6 లో"),
      cta: t("For your town...", "మీ ఊరి వార్తలకోసం..."),
      img: topLocalImg,
      onClick: () => go("local"),
    },
    {
      id: "reels",
      num: 3,
      label: t("Reels", "రీల్స్"),
      caption: t("News Reels", "న్యూస్ రీల్స్"),
      countLabel: liveVideos.length ? `${liveVideos.length} ${t("clips", "వీడియోలు")}` : t("of 6", "6 లో"),
      cta: t("Watch videos...", "వీడియోలు చూడండి..."),
      img: topReelImg,
      onClick: () => openReels(0),
    },
    {
      id: "calendar",
      num: 4,
      label: t("Calendar", "క్యాలెండర్"),
      caption: t("Telugu Calendar", "తెలుగు క్యాలెండర్"),
      countLabel: t("Panchangam", "పంచాంగం"),
      cta: t("Today's panchangam...", "ఈరోజు పంచాంగం..."),
      variant: "calendar",
      onClick: () => {
        setDeskTab(1);
        go("desk");
      },
    },
    {
      id: "viral",
      num: 5,
      label: t("Viral", "వైరల్"),
      caption: t("Viral", "వైరల్"),
      countLabel: t("Trending", "ట్రెండింగ్"),
      cta: t("Most shared...", "ఎక్కువ షేర్ అయినవి..."),
      img: topViralImg,
      onClick: () => go("all", { category: "", unread: false, viral: true }),
    },
    {
      id: "jobs",
      num: 6,
      label: t("Jobs", "జాబ్స్"),
      caption: t("Local Jobs", "లోకల్ జాబ్స్"),
      countLabel: t("Verified", "ధృవీకరించబడినవి"),
      cta: t("Nearby openings...", "మీ దగ్గర్లో జాబ్స్..."),
      variant: "jobs",
      onClick: () => {
        setDeskTab(0);
        go("desk");
      },
    },
  ];

  function toggleBookmark() {
    if (!a || a.slug.startsWith("press:")) return;
    const ids = marks.includes(a.id) ? marks.filter((id) => id !== a.id) : [a.id, ...marks];
    if (save("marks", ids)) {
      bookmark(ids);
      if (page === "saved") {
        selectSaved(ids);
        setPosition(0);
      }
    } else {
      notify(t("Unable to save on this device", "సేవ్ కాలేదు"));
    }
  }

  function update() {
    if (reloading) return;
    setReloading(true);
    clearFrontCache();
    // Refresh unread snapshot when explicitly reloading the Unread tab so read stories clear immediately
    if (unreadOnly) setUnreadSnapshot(new Set(readIds));
    setRefresh((n) => n + 1);
    window.setTimeout(() => {
      setReloading(false);
      notify(t("Updated just now", "తాజా వార్తలు లోడ్ అయ్యాయి"));
    }, 760);
  }

  const closePanel = () => show(null);
  const showBottomTabs = page === "home" || page === "desk" || page === "post" || page === "settings";

  return (
    <main className={"rn-shell" + (te ? " font-te" : "") + (dark ? " dark" : "")} lang={lang}>
      {/* Brief crisp white splash showcasing exact HD 3D AT@NewsLo logo (Option A) */}
      {!splashDone && (
        <div className={"rn-splash" + (ready ? " hide" : "")} aria-hidden={ready}>
          <img
            src="/brand/wordmark-navy-transparent.png"
            alt="AT@NewsLo — Voice of the Local"
            className="rn-splash-logo"
          />
        </div>
      )}

      {/* Inert background surface while any modal/drawer/sheet is open (fixes BUG-18!) */}
      <div className="rn-main-surface" inert={Boolean(panel)}>
        {offline && (
          <div className="rn-offline-bar" role="status">
            {t("Offline — showing cached news", "ఆఫ్‌లైన్ — సేవ్ చేసిన వార్తలు చూపిస్తున్నాం")}
          </div>
        )}
        {/* === 02. HOME === */}
        {page === "home" && (
          <div key="view-home" className="rn-view-stage">
            <HomeView
              lang={lang}
              lite={lite}
              place={place}
              covers={homeCovers}
              reels={liveVideos}
              fallbackPhotos={mergedLatest.filter((x) => Boolean(x.imageUrl) && x.sensitivityFlag === "normal")}
              latestItems={mergedLatest}
              updatedAt={liveUpdatedAt}
              apImg={apFeed.items[0]?.imageUrl}
              tsImg={tsFeed.items[0]?.imageUrl}
              indiaImg={indiaFeed.items[0]?.imageUrl}
              onOpenAccount={() => show("account")}
              onOpenPost={() => go("post")}
              onOpenStory={openStory}
              onOpenReel={(idx) => openReels(idx)}
              onOpenEdition={(ed) => go(ed)}
              onOpenArchive={() => show("archive")}
              onOpenCricket={() => {
                setDeskTab(2);
                go("desk");
              }}
              onOpenDeskInfo={() => {
                setDeskTab(2);
                go("desk");
              }}
              streak={streak}
              onRefresh={update}
              refreshing={reloading}
            />
          </div>
        )}

        {/* === 06. REELS PLAYER === */}
        {page === "reels" && (
          <div key="view-reels" className="rn-view-stage is-reel-enter">
            <ReelsPlayer
              videos={liveVideos}
              initialIndex={reelIndex}
              initialUnmuted={reelSoundOn}
              lang={lang}
              loading={videosLoading}
              onBack={() => go("home")}
              onOpenCategories={() => show("categories")}
              onRetry={update}
              onShare={(vid) => {
                const url = vid.playType === "youtube" ? vid.watchUrl : vid.mediaUrl;
                window.open(`https://wa.me/?text=${encodeURIComponent(`${vid.title}\n${url}`)}`, "_blank", "noopener,noreferrer");
              }}
            />
          </div>
        )}

        {/* === 08. POST & HELP === */}
        {page === "post" && (
          <div key="view-post" className="rn-view-stage">
            <PostAndHelp
              lang={lang}
              signedIn={signedIn}
              photoReporter={topLocalImg}
              photoAdvertise={topNewsImg}
              onHome={() => go("home")}
            />
          </div>
        )}

        {/* === LOCAL DESK (Jobs / Calendar / Events) === */}
        {page === "desk" && (
          <div key="view-desk" className="rn-home-wrap rn-view-stage">
            <header className="rn-black-mast">
              <button type="button" className="rn-mast-icon" onClick={() => show("account")} aria-label={t("Menu", "మెనూ")}>
                <span className="rn-mast-badge is-profile">
                  <UserRound size={20} strokeWidth={2.5} />
                </span>
              </button>
              <strong className="rn-mast-title">{place} · {t("Local", "స్థానికం")}</strong>
              <button type="button" className="rn-mast-plus" onClick={() => go("home")} aria-label={t("Home", "హోమ్")}>
                <span className="rn-mast-badge is-post">
                  <Home size={20} strokeWidth={2.4} />
                </span>
              </button>
            </header>
            <LocalDesk
              lang={lang}
              mandal={mandal}
              place={place}
              refresh={refresh}
              retry={update}
              pick={() => show("location")}
              news={() => go("local")}
              videos={() => openReels(0)}
              initialTab={deskTab}
            />
          </div>
        )}

        {/* === SETTINGS PAGE (with Dark Mode restored — fixes BUG-23!) === */}
        {page === "settings" && (
          <div key="view-settings" className="rn-home-wrap rn-view-stage">
            <header className="rn-black-mast">
              <button type="button" className="rn-mast-icon" onClick={() => {
                if (navStackRef.current.length > 1) window.history.back();
                else go("home");
              }} aria-label={t("Back", "వెనక్కి")}>
                <span className="rn-mast-badge is-profile">
                  <ArrowLeft size={20} strokeWidth={2.6} />
                </span>
              </button>
              <strong className="rn-mast-title">{t("Settings", "సెట్టింగ్‌లు")}</strong>
              <button type="button" className="rn-mast-plus" onClick={() => go("all")} aria-label={t("News", "న్యూస్")}>
                <span className="rn-mast-badge is-post">
                  <Newspaper size={20} strokeWidth={2.3} />
                </span>
              </button>
            </header>
            <section className="rn-home-scroll no-scrollbar" style={{ padding: 14 }}>
              <div className="rn-faq-card" style={{ margin: 0 }}>
                <div className="rn-faq-row">
                  <button type="button" onClick={() => language(te ? "en" : "te")}>
                    <span>{t("Language", "భాష")}</span>
                    <strong style={{ color: "#06a8e4" }}>{te ? "తెలుగు → EN" : "English → తెలుగు"}</strong>
                  </button>
                </div>
                <div className="rn-faq-row">
                  <button type="button" onClick={() => setDark((d) => !d)}>
                    <span>{t("Dark mode", "డార్క్ మోడ్")}</span>
                    <strong style={{ color: "#06a8e4" }}>{dark ? t("On", "ఆన్") : t("Off", "ఆఫ్")}</strong>
                  </button>
                </div>
                <div className="rn-faq-row">
                  <button type="button" onClick={() => show("location")}>
                    <span>{t("Location", "ప్రాంతం")}</span>
                    <span>{place} <ChevronRight size={15} style={{ display: "inline" }} /></span>
                  </button>
                </div>
                <div className="rn-faq-row">
                  <button
                    type="button"
                    onClick={() => {
                      const next = !large;
                      enlarge(next);
                      save("large", next);
                    }}
                  >
                    <span>{t("Large text", "పెద్ద అక్షరాలు")}</span>
                    <strong>{large ? t("On", "ఆన్") : t("Off", "ఆఫ్")}</strong>
                  </button>
                </div>
                <div className="rn-faq-row">
                  <button
                    type="button"
                    onClick={() => {
                      const next = !lite;
                      limitData(next);
                      save("lite", next);
                    }}
                  >
                    <span>{t("Hide Home thumbnails", "చిన్న చిత్రాలు దాచండి")}</span>
                    <strong>{lite ? t("On", "ఆన్") : t("Off", "ఆఫ్")}</strong>
                  </button>
                </div>
              </div>
              <div style={{ marginTop: 12 }}>
                <BrowserAlerts mandal={mandal} place={place} te={te} />
              </div>
              <div className="rn-faq-card" style={{ margin: "12px 0 0" }}>
                {[
                  ["/privacy", t("Privacy policy", "గోప్యతా విధానం")],
                  ["/terms", t("Terms of use", "నిబంధనలు")],
                  ["/editorial-policy", t("Editorial policy", "సంపాదకీయ విధానం")],
                  ["/grievance", t("Help & complaints", "సహాయం, ఫిర్యాదులు")],
                  ["/delete-account", t("Delete account", "ఖాతా తొలగించండి")],
                  ["/login", signedIn ? t("Manage account", "ఖాతా నిర్వహణ") : t("Sign in", "లాగిన్")],
                ].map(([href, text]) => (
                  <div key={href} className="rn-faq-row">
                    <a
                      href={href}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        minHeight: 48,
                        padding: "0 14px",
                        fontSize: 13.5,
                        color: "inherit",
                        textDecoration: "none",
                      }}
                    >
                      <span>{text}</span>
                      <ChevronRight size={16} />
                    </a>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* === 01 & 07. FULL-SCREEN READER === */}
        {isReader && (
          <div key={`view-reader-${page}`} className="rn-reader-wrap rn-view-stage is-page-turn">
            {page === "search" && (
              <div style={{ padding: "8px 12px", background: dark ? "#111827" : "#fff", borderBottom: "1px solid rgba(128,128,128,0.2)" }}>
                <input
                  type="search"
                  value={query}
                  onChange={(e) => {
                    type(e.target.value);
                    submit(e.target.value.trim());
                  }}
                  placeholder={t("Search news and places...", "వార్తలు వెతకండి...")}
                  style={{ width: "100%", minHeight: 44, fontSize: 16, borderRadius: 8, border: "1px solid #d1d5db", padding: "0 12px", background: dark ? "#1e293b" : "#fff", color: dark ? "#f1f5f9" : "#111827" }}
                />
              </div>
            )}

            {newer > 0 && !controls && (
              <button type="button" className="rn-latest-chip" onClick={() => goToIndex(0)}>
                {newer} {t("new stories", "కొత్త వార్తలు")} ↑
              </button>
            )}

            {/* Controls Mode — Unified Navy & Gold broadcast top bar matching Home */}
            <div className={"rn-ctrl-top" + (controls ? "" : " hidden")} inert={!controls}>
              <button
                type="button"
                className="rn-ctrl-icon"
                onClick={() => show("account")}
                aria-label={t("Account and menu", "ఖాతా మరియు మెనూ")}
              >
                <span className="rn-mast-badge is-profile">
                  <UserRound size={20} strokeWidth={2.5} />
                </span>
              </button>

              <div className="rn-seg-pill" role="tablist">
                {page === "local" ? (
                  <>
                    <button type="button" aria-pressed="false" onClick={() => go("all")}>
                      {t("News", "న్యూస్")}
                    </button>
                    <button type="button" aria-pressed="true" onClick={() => show("archive")}>
                      {localNavLabel}
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      aria-pressed={!unreadOnly}
                      onClick={() => go("all", { category: "", unread: false, viral: false })}
                    >
                      {t("News", "న్యూస్")}
                    </button>
                    <button
                      type="button"
                      aria-pressed={unreadOnly}
                      onClick={() => go("all", { category: "", unread: true, viral: false })}
                    >
                      {t("Unread", "చదవనివి")}
                      {realUnreadCount > 0 && <span className="rn-unread-badge">{realUnreadCount}</span>}
                    </button>
                  </>
                )}
              </div>

              <button
                type="button"
                className="rn-ctrl-icon rn-ctrl-plus"
                onClick={() => go("post")}
                aria-label={t("Post news", "వార్త పంపండి")}
              >
                <span className="rn-mast-badge is-post">
                  <Plus size={22} strokeWidth={3.1} />
                </span>
              </button>
            </div>

            {translating && isReader && rawRows[rawActiveIndex] && needsTranslation(rawRows[rawActiveIndex], lang) && !translations[`${lang}:${rawRows[rawActiveIndex].id}`] && (
              <div className="rn-fallback-bar" role="status">
                <span>{t("Translating this story to English…", "ఈ వార్తను తెలుగులోకి అనువదిస్తున్నాం…")}</span>
              </div>
            )}

            {a ? (
              <FlipDeck
                items={rows}
                activeIndex={index}
                onIndexChange={goToIndex}
                paused={Boolean(panel)}
                onRefresh={update}
                refreshing={reloading}
                pullLabel={reloading ? t("Refreshing...", "తాజా చేస్తోంది...") : t("Pull to refresh", "రిఫ్రెష్ చేయండి")}
                onBackgroundTap={() => setControls((v) => !v)}
                renderCard={(item, i) => (
                  <Story
                    a={item}
                    active={i === index && !panel}
                    lang={lang}
                    large={large}
                    bookmark={marks.includes(item.id)}
                    toggle={toggleBookmark}
                    open={(action: Action) => show(action)}
                    pageIndex={i}
                    totalCount={rows.length}
                    hasMore={feed.more}
                    controlsOpen={controls}
                  />
                )}
              />
            ) : (
              <div
                style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, padding: 24, textAlign: "center" }}
                onClick={() => setControls((v) => !v)}
              >
                {feed.loading || (page === "local" && checking) ? (
                  <div className="rn-skeleton-story" role="status" aria-label={t("Loading stories", "వార్తలు లోడ్ అవుతున్నాయి")}>
                    <div className="rn-skel-block rn-skel-media" />
                    <div style={{ padding: "14px 13px", display: "flex", flexDirection: "column", gap: 10 }}>
                      <div className="rn-skel-block" style={{ height: 22, width: "92%" }} />
                      <div className="rn-skel-block" style={{ height: 22, width: "70%" }} />
                      <div className="rn-skel-block" style={{ height: 15, width: "96%", marginTop: 8 }} />
                      <div className="rn-skel-block" style={{ height: 15, width: "88%" }} />
                      <div className="rn-skel-block" style={{ height: 15, width: "62%" }} />
                    </div>
                  </div>
                ) : (
                  <>
                    <BookOpen size={34} color="#6b7280" aria-hidden />
                    <p style={{ margin: 0, fontSize: 14 }}>
                      {page === "saved" && !feed.error
                        ? t("No saved stories yet. Bookmark articles to read them anytime.", "సేవ్ చేసిన వార్తలు లేవు. వార్తలను బుక్‌మార్క్ చేసి ఇక్కడ చూడండి.")
                        : unreadOnly
                          ? t("You’re all caught up on unread stories.", "చదవని వార్తలు లేవు.")
                          : feed.error
                            ? t("Couldn’t load stories. Check connection and try again.", "వార్తలు లోడ్ కాలేదు. మళ్ళీ ప్రయత్నించండి.")
                            : t("No stories in this section yet.", "ఈ విభాగంలో వార్తలు లేవు.")}
                    </p>
                    {unreadOnly && streak.days > 0 && (
                      <span className="rn-streak-pill">
                        {te
                          ? `🔥 ${streak.days} రోజుల రీడింగ్ స్ట్రీక్ · ఈరోజు ${streak.count} వార్తలు`
                          : `🔥 ${streak.days}-day reading streak · ${streak.count} today`}
                      </span>
                    )}
                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center" }}>
                      {page === "saved" && !feed.error ? (
                        <>
                          <button
                            type="button"
                            onClick={() => go("home")}
                            style={{ background: "#062356", color: "#ffd000", border: 0, borderRadius: 10, padding: "10px 18px", minHeight: 44, fontWeight: 700 }}
                          >
                            {t("Home", "హోమ్")}
                          </button>
                          <button
                            type="button"
                            onClick={() => go("all")}
                            style={{ background: "transparent", color: dark ? "#f1f5f9" : "#062356", border: "1px solid #94a3b8", borderRadius: 10, padding: "10px 18px", minHeight: 44, fontWeight: 700 }}
                          >
                            {t("Browse News", "వార్తలు చూడండి")}
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => (unreadOnly ? go("all", { unread: false }) : update())}
                            style={{ background: "#062356", color: "#ffd000", border: 0, borderRadius: 10, padding: "10px 18px", minHeight: 44, fontWeight: 700 }}
                          >
                            {unreadOnly ? t("Show all news", "అన్ని వార్తలు చూడండి") : t("Retry", "మళ్ళీ ప్రయత్నించండి")}
                          </button>
                          <button
                            type="button"
                            onClick={() => go("home")}
                            style={{ background: "transparent", color: dark ? "#f1f5f9" : "#062356", border: "1px solid #94a3b8", borderRadius: 10, padding: "10px 18px", minHeight: 44, fontWeight: 700 }}
                          >
                            {t("Home", "హోమ్")}
                          </button>
                        </>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Controls Mode — Translucent dark bottom bar */}
            <div className={"rn-ctrl-bot" + (controls ? "" : " hidden")} inert={!controls}>
              <button type="button" className="rn-ctrl-bot-btn" onClick={() => go("home")}>
                <ArrowLeft size={20} />
                <span>{t("Home", "హోమ్")}</span>
              </button>
              <button type="button" className="rn-ctrl-section-pill" onClick={() => show("categories")}>
                <span>
                  {viralOnly
                    ? t("Viral", "వైరల్")
                    : unreadOnly
                      ? t("Unread", "చదవనివి")
                      : page === "local"
                        ? localNavLabel
                        : category
                          ? te
                            ? newsTopics[category] || category
                            : category
                          : label(page as Edition)}
                </span>
                <ChevronUp size={15} />
              </button>
              <button
                type="button"
                className="rn-ctrl-bot-btn"
                onClick={() => update()}
                disabled={reloading}
                aria-busy={reloading}
                aria-label={t("Reload news", "వార్తలు రీలోడ్ చేయండి")}
              >
                <RotateCw size={19} className={reloading ? "rn-spin" : ""} />
                <span>{reloading ? t("Loading", "లోడింగ్") : t("Reload", "రీలోడ్")}</span>
              </button>
            </div>
          </div>
        )}

        {/* === FIXED BLACK 5-TAB BOTTOM BAR (Home, Desk, Post, Settings ONLY) === */}
        {showBottomTabs && (
          <nav className="rn-bottom-nav" aria-label={t("Primary navigation", "ప్రధాన నావిగేషన్")}>
            <button type="button" aria-current={page === "home" ? "page" : undefined} onClick={() => go("home")}>
              <Home size={20} />
              <span>{t("Home", "హోమ్")}</span>
            </button>
            <button type="button" onClick={() => go("all")}>
              <Newspaper size={20} />
              <span>{t("News", "న్యూస్")}</span>
            </button>
            <button type="button" className="rn-nav-center-btn" onClick={() => show("categories")}>
              <span className="rn-nav-grid-pill">
                <LayoutGrid size={20} />
              </span>
              <span>{t("Categories", "కేటగిరీలు")}</span>
            </button>
            <button type="button" onClick={() => openReels(0)}>
              <Clapperboard size={20} />
              <span>{t("Reels", "రీల్స్")}</span>
            </button>
            <button type="button" onClick={() => go("local")}>
              <MapPin size={20} />
              <span style={{ maxWidth: 68, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {localNavLabel}
              </span>
            </button>
          </nav>
        )}
      </div>

      {/* === 03. LEFT ACCOUNT DRAWER === */}
      <AccountDrawer
        open={panel === "account"}
        lang={lang}
        signedIn={signedIn}
        place={place}
        onClose={closePanel}
        onReturnToNews={() => go(lastReaderPage.current)}
        onOpenSettings={() => go("settings")}
        onOpenSearch={() => show("categories")}
        onOpenLocation={() => show("location")}
        onOpenCategory={(cat) => go("all", { category: cat, unread: false, viral: false })}
        onOpenVerify={() => show("verify")}
        onOpenSaved={() => go("saved")}
        onOpenReels={() => openReels(0)}
        onToggleLang={() => language(te ? "en" : "te")}
      />

      {/* === 05. CATEGORIES BOTTOM SHEET === */}
      <CategoriesSheet
        open={panel === "categories"}
        lang={lang}
        place={place}
        villageLabel={village ? (te ? village.villageTe : village.villageEn) : undefined}
        unreadCount={realUnreadCount}
        covers={homeCovers}
        localImg={topLocalImg}
        stories={latest.items}
        onClose={closePanel}
        onOpenLocation={() => show("location")}
        onSelectMandal={(id) => {
          locate(id);
          choose(undefined);
          save("selectedPlace", null);
          go("local");
        }}
        onOpenAllNews={() => go("all", { category: "", unread: false, viral: false })}
        onOpenUnread={() => go("all", { category: "", unread: true, viral: false })}
        onOpenCategory={(cat) => go("all", { category: cat, unread: false, viral: false })}
        onOpenEdition={(ed) => go(ed)}
        onOpenLocalNews={() => go("local")}
        onOpenJobs={() => {
          setDeskTab(0);
          go("desk");
        }}
        onOpenStory={openStory}
      />

      {/* === 07. 7-DAY MARKAPURAM ARCHIVE SHEET === */}
      {panel === "archive" && (
        <Dialog label={t(`${place} 7-Day Archive`, `${place} 7 రోజుల ఆర్కైవ్`)} close={closePanel}>
          <DistrictWeek
            lang={lang}
            place={place}
            lite={lite}
            items={localFeed.items}
            links={links}
            busy={checking || localFeed.loading}
            checkedAt={checkedAt}
            error={pressError || localFeed.error}
            retry={update}
            pick={() => show("location")}
            open={openStory}
            loadMore={localFeed.more ? localFeed.loadMore : undefined}
          />
        </Dialog>
      )}

      {/* === LOCATION PICKER (distance-checked GPS + outside-district edition switch!) === */}
      {panel === "location" && (
        <LocationPickerModal
          lang={lang}
          currentMandalId={mandal}
          onClose={closePanel}
          onSwitchEdition={(ed) => go(ed)}
          onSelectMandal={(m, _, v) => {
            locate(m);
            choose(v?.placeId ? v : undefined);
            save("selectedPlace", v?.placeId ? v : null);
            setPosition(0);
            anchor.current = null;
          }}
        />
      )}

      {/* === FACT CHECK / VERIFY CODE === */}
      {panel === "verify" && (
        <Dialog label={t("Fact Check / Verify code", "వార్త కోడ్ తనిఖీ")} close={closePanel}>
          <form
            className="feedback"
            onSubmit={async (e) => {
              e.preventDefault();
              notify("");
              try {
                const r = await request(
                  "/api/articles?shortCode=" + encodeURIComponent(code.trim()) + "&lang=" + lang,
                );
                if (r.article) openStory(r.article);
                else notify(t("No published match", "వార్త కనబడలేదు"));
              } catch {
                notify(t("Lookup unavailable", "తనిఖీ అందుబాటులో లేదు"));
              }
            }}
          >
            <input
              className="search"
              placeholder={t("Enter short code (e.g. abc123)", "కోడ్ నమోదు చేయండి")}
              required
              pattern="[a-zA-Z0-9]{3,16}"
              value={code}
              onChange={(e) => check(e.target.value)}
            />
            <button className="gold">{t("Check", "తనిఖీ")}</button>
          </form>
          {message && <p role="status">{message}</p>}
        </Dialog>
      )}

      {/* === SHARE CARD MODAL === */}
      {a && panel === "share" && (
        <ShareCardModal
          article={a.sensitivityFlag === "normal" ? a : { ...a, imageUrl: "" }}
          lang={lang}
          onClose={closePanel}
          onShared={() => {
            void request("/api/articles/react", { articleId: a.id, kind: "share" }).catch(() => {});
          }}
        />
      )}

      {/* === FULL PHOTO LIGHTBOX === */}
      {a && panel === "photo" && (
        <div className="lightbox" role="dialog" aria-label={t("Full photo", "పూర్తి చిత్రం")} onClick={closePanel}>
          <button type="button" aria-label={t("Close", "మూసివేయండి")}>
            <X />
          </button>
          <img src={a.imageUrl} alt={title(a, lang)} />
        </div>
      )}

      {/* === FULL READ DIALOG === */}
      {a && panel === "read" && (
        <Dialog label={te ? a.mandalNameTe : a.mandalNameEn} close={closePanel}>
          <div className={"longread" + (large ? " large" : "")}>
            <h1>{title(a, lang)}</h1>
            <p>{summary(a, lang)}</p>
            <small>
              {te ? teluguName(a.authorName) : a.authorName} · {time(a, lang)}{" "}
              {a.shortCode && " · #" + a.shortCode}
            </small>
            {a.sourceUrl ? (
              <a className="row" href={a.sourceUrl} target="_blank" rel="noopener noreferrer">
                {te ? teluguName(a.sourceName) : a.sourceName}
                <ArrowUpRight />
              </a>
            ) : (
              <p>{te ? teluguName(a.sourceName) : a.sourceName}</p>
            )}
          </div>
        </Dialog>
      )}

      {/* === COMMENTS & REPORT === */}
      {a && (panel === "comments" || panel === "report") && (
        <Dialog
          label={panel === "report" ? t("Report error", "ఫిర్యాదు") : t("Comments", "వ్యాఖ్యలు")}
          close={closePanel}
        >
          <Feedback a={a} lang={lang} report={panel === "report"} />
        </Dialog>
      )}

      {message && panel !== "verify" && (
        <div className="notice" role="status">
          {message}
        </div>
      )}

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        placeholder={t("Jump to screen, toggle theme or language…", "స్క్రీన్, థీమ్ లేదా భాషను ఎంచుకోండి…")}
        items={[
          { id: "home", label: t("Home", "హోమ్"), hint: "G H", run: () => go("home") },
          { id: "news", label: t("Latest News", "తాజా వార్తలు"), run: () => go("all", { category: "", unread: false, viral: false }) },
          { id: "unread", label: `${t("Unread News", "చదవని వార్తలు")}${realUnreadCount > 0 ? ` (${realUnreadCount})` : ""}`, run: () => go("all", { unread: true }) },
          { id: "local", label: `${place} · ${t("Local News", "స్థానిక వార్తలు")}`, run: () => go("local") },
          { id: "ap", label: t("Andhra Pradesh", "ఆంధ్రప్రదేశ్"), run: () => go("ap") },
          { id: "ts", label: t("Telangana", "తెలంగాణ"), run: () => go("ts") },
          { id: "india", label: t("India", "జాతీయం"), run: () => go("india") },
          { id: "reels", label: t("News Reels", "న్యూస్ రీల్స్"), run: () => openReels(0) },
          { id: "desk", label: t("Local Desk · Weather · Helplines", "స్థానిక డెస్క్ · వాతావరణం · హెల్ప్‌లైన్"), run: () => go("desk") },
          { id: "saved", label: t("Saved Stories", "సేవ్ చేసిన వార్తలు"), run: () => go("saved") },
          { id: "search", label: t("Search News", "వార్తలు వెతకండి"), run: () => go("search") },
          { id: "post", label: t("Post Local News", "స్థానిక వార్త పంపండి"), run: () => go("post") },
          { id: "settings", label: t("Settings", "సెట్టింగ్‌లు"), run: () => go("settings") },
          { id: "theme", label: dark ? t("Switch to Light Mode", "లైట్ మోడ్‌కి మారండి") : t("Switch to Dark Mode", "డార్క్ మోడ్‌కి మారండి"), run: () => setDark((d) => !d) },
          { id: "lang", label: te ? "Switch to English" : "తెలుగులోకి మారండి", run: () => language(te ? "en" : "te") },
        ]}
      />
    </main>
  );
}
