"use client";
import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, Briefcase, CalendarDays, ChevronRight, Compass, Landmark, Map as MapIcon, Play, Plus, RefreshCw, UserRound } from "lucide-react";
import { LiveStateNews } from "./LiveStateNews";
import { title, time } from "./reader-data";
import type { Article, Lang } from "@/lib/types";
import type { VideoFeedItem } from "@/lib/video-feeds";

// Persist horizontal rail scroll positions across view switches within the session
const savedScroll = { primary: 0, reels: 0 };

export interface HomeCoverItem {
  id: string;
  num: number;
  label: string;
  caption: string;
  countLabel: string;
  cta: string;
  img?: string;
  variant?: "photo" | "calendar" | "jobs";
  onClick: () => void;
}

export function HomeView({
  lang,
  lite,
  place,
  covers,
  reels,
  fallbackPhotos,
  latestItems,
  updatedAt = 0,
  apImg,
  tsImg,
  indiaImg,
  onOpenAccount,
  onOpenPost,
  onOpenStory,
  onOpenReel,
  onOpenEdition,
  onOpenArchive,
  onOpenCricket,
  onRefresh,
  refreshing = false,
}: {
  lang: Lang;
  lite: boolean;
  place: string;
  covers: HomeCoverItem[];
  reels: VideoFeedItem[];
  fallbackPhotos: Article[];
  latestItems: Article[];
  updatedAt?: number;
  apImg?: string;
  tsImg?: string;
  indiaImg?: string;
  onOpenAccount: () => void;
  onOpenPost: () => void;
  onOpenStory: (a: Article) => void;
  onOpenReel: (idx: number) => void;
  onOpenEdition: (ed: "ap" | "ts" | "india") => void;
  onOpenArchive: () => void;
  onOpenCricket?: () => void;
  onRefresh?: () => void;
  refreshing?: boolean;
}) {
  const te = lang === "te";
  const t = (en: string, tel: string) => (te ? tel : en);
  const primaryRef = useRef<HTMLDivElement>(null);
  const reelsRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [slide, setSlide] = useState(0);
  const [pullPx, setPullPx] = useState(0);
  const [pullBusy, setPullBusy] = useState(false);
  const [liveCricket, setLiveCricket] = useState<
    Array<{ id: string; name: string; summary: string; status: string; matchType: string; isLive: boolean }>
  >([]);
  const [cricketUpdatedAt, setCricketUpdatedAt] = useState<string>("");
  const lastCricketUpdatedRef = useRef<number>(0);
  const [, setClockTick] = useState(0);

  // Home Pull-to-Refresh (smooth finger-following resistance + 720ms visible spin)
  const pullStartY = useRef<number | null>(null);
  const onHomeTouchStart = (e: React.TouchEvent) => {
    const el = scrollRef.current;
    if (!el || el.scrollTop > 2 || e.touches.length !== 1 || pullBusy) return;
    if ((e.target as Element | null)?.closest("[data-hscroll]")) return;
    pullStartY.current = e.touches[0].clientY;
  };
  const onHomeTouchMove = (e: React.TouchEvent) => {
    if (pullStartY.current === null || !scrollRef.current || scrollRef.current.scrollTop > 2) return;
    const dy = e.touches[0].clientY - pullStartY.current;
    if (dy <= 0) {
      setPullPx(0);
      return;
    }
    setPullPx(Math.min(84, dy * 0.42));
  };
  const onHomeTouchEnd = () => {
    if (pullStartY.current === null) return;
    pullStartY.current = null;
    if (pullPx >= 52 && onRefresh) {
      setPullBusy(true);
      setPullPx(56);
      onRefresh();
      window.setTimeout(() => {
        setPullBusy(false);
        setPullPx(0);
      }, 760);
    } else {
      setPullPx(0);
    }
  };

  // Fetch live cricket scores (adaptive polling: 2 min while a match is LIVE, 5 min idle)
  const hasLiveCricket = liveCricket.length > 0;
  const hasLiveRef = useRef(false);
  hasLiveRef.current = hasLiveCricket;
  const lastCricketFetchRef = useRef(0);
  useEffect(() => {
    const c = new AbortController();
    const load = () => {
      if (document.hidden) return;
      lastCricketFetchRef.current = Date.now();
      fetch("/api/cricket", { cache: "no-store", signal: c.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (c.signal.aborted || !d) return;
          const active = Array.isArray(d.matches)
            ? d.matches.filter((m: { isLive?: boolean }) => m.isLive === true)
            : [];
          if (typeof d.updatedAt === "string") {
            const ts = Date.parse(d.updatedAt);
            if (Number.isFinite(ts) && ts < lastCricketUpdatedRef.current) return;
            if (Number.isFinite(ts)) lastCricketUpdatedRef.current = ts;
            setCricketUpdatedAt(d.updatedAt);
          }
          setLiveCricket(d.live && active.length > 0 ? active : []);
        })
        .catch(() => {});
    };
    load();
    document.addEventListener("visibilitychange", load);
    const timer = setInterval(() => {
      const waitMs = hasLiveRef.current ? 60_000 : 180_000;
      if (Date.now() - lastCricketFetchRef.current >= waitMs) load();
    }, 30_000);
    return () => {
      document.removeEventListener("visibilitychange", load);
      clearInterval(timer);
      c.abort();
    };
  }, [updatedAt]);

  // Keep "(Xm ago)" label accurate while a match is live
  useEffect(() => {
    if (!hasLiveCricket) return;
    const tId = setInterval(() => setClockTick((n) => n + 1), 30_000);
    return () => clearInterval(tId);
  }, [hasLiveCricket]);

  const cricketAgeLabel = (() => {
    if (!cricketUpdatedAt) return "";
    const mins = Math.max(0, Math.floor((Date.now() - Date.parse(cricketUpdatedAt)) / 60000));
    if (mins < 1) return t("Just now", "ఇప్పుడే");
    return te ? `${mins} ని. క్రితం` : `${mins}m ago`;
  })();

  // Restore saved horizontal scroll offsets on return
  useEffect(() => {
    if (primaryRef.current && savedScroll.primary > 0) {
      primaryRef.current.scrollLeft = savedScroll.primary;
      const w = (primaryRef.current.firstElementChild as HTMLElement | null)?.clientWidth || 212;
      setSlide(Math.max(0, Math.min(covers.length - 1, Math.round(savedScroll.primary / (w + 8)))));
    }
    if (reelsRef.current && savedScroll.reels > 0) {
      reelsRef.current.scrollLeft = savedScroll.reels;
    }
  }, [covers.length]);

  const secondaryEditions = [
    { key: "ap" as const, label: t("Andhra Pradesh", "ఆంధ్రప్రదేశ్"), img: apImg, Icon: MapIcon },
    { key: "ts" as const, label: t("Telangana", "తెలంగాణ"), img: tsImg, Icon: Landmark },
    { key: "india" as const, label: t("India", "జాతీయం"), img: indiaImg, Icon: Compass },
  ];

  return (
    <div className="rn-home-wrap">
      {/* Broadcast Navy Masthead: Gold-trimmed Profile left | Elevated HD AT@NewsLo pill center | Bright Blue + right */}
      <header className="rn-black-mast rn-home-mast">
        <button
          type="button"
          className="rn-mast-icon"
          onClick={onOpenAccount}
          aria-label={t("Account and menu", "ఖాతా మరియు మెనూ")}
        >
          <span className="rn-mast-badge is-profile">
            <UserRound size={20} strokeWidth={2.5} />
          </span>
        </button>

        <button
          type="button"
          className="rn-mast-wordmark"
          onClick={() => document.querySelector(".rn-home-scroll")?.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="AT@NewsLo"
        >
          <h1 className="sr-only">AT@NewsLo — Voice of the Local</h1>
          <img
            src="/brand/wordmark-transparent.png"
            alt="AT@NewsLo — Voice of the Local"
            className="rn-mast-logo-img"
            decoding="async"
          />
        </button>

        <button
          type="button"
          className="rn-mast-plus"
          onClick={onOpenPost}
          aria-label={t("Post local news", "వార్త పంపండి")}
        >
          <span className="rn-mast-badge is-post">
            <Plus size={22} strokeWidth={3.1} />
          </span>
        </button>
      </header>

      {/* Live Cricket Scrolling Ticker — rendered ONLY when at least one match is actively in progress */}
      {liveCricket.length > 0 && (
        <button
          type="button"
          className="rn-home-cric-ticker"
          onClick={onOpenCricket}
          aria-label={t("Open live cricket scores", "లైవ్ క్రికెట్ స్కోర్లు చూడండి")}
        >
          <span className="rn-home-cric-pill">
            <i className="rn-home-cric-dot" aria-hidden />
            {t("LIVE · CRICKET", "లైవ్ · క్రికెట్")}
          </span>
          <span className="rn-home-cric-viewport">
            <span className="rn-home-cric-track">
              {[...liveCricket, ...liveCricket].map((m, idx) => (
                <span key={`${m.id}-${idx}`} className="rn-home-cric-item">
                  {m.matchType && m.matchType !== "LIVE" && <b>{m.matchType}</b>}
                  <span>{m.summary || m.name}</span>
                  {m.status && m.status !== "Live" && <em>· {m.status}</em>}
                  {cricketAgeLabel && <small className="rn-cric-age">({cricketAgeLabel})</small>}
                </span>
              ))}
            </span>
          </span>
          <ChevronRight size={14} aria-hidden />
        </button>
      )}

      <div
        ref={scrollRef}
        className="rn-home-scroll no-scrollbar"
        onTouchStart={onHomeTouchStart}
        onTouchMove={onHomeTouchMove}
        onTouchEnd={onHomeTouchEnd}
        onTouchCancel={onHomeTouchEnd}
      >
        {/* Smooth finger-following pull-to-refresh indicator */}
        <div
          className={"rn-home-ptr" + (pullBusy || refreshing ? " is-busy" : "")}
          style={{
            height: pullPx > 0 || refreshing ? Math.max(pullPx, refreshing ? 52 : 0) : 0,
            opacity: pullPx > 6 || refreshing ? Math.min(1, Math.max(pullPx / 46, refreshing ? 1 : 0)) : 0,
          }}
          aria-hidden
        >
          <span className="rn-home-ptr-pill">
            <RefreshCw size={14} className={pullBusy || refreshing ? "rn-spin" : ""} />
            {pullBusy || refreshing
              ? t("Refreshing...", "తాజా చేస్తోంది...")
              : pullPx >= 52
                ? t("Release to refresh", "రిఫ్రెష్ చేయడానికి వదలండి")
                : t("Pull to refresh", "రిఫ్రెష్ చేయడానికి లాగండి")}
          </span>
        </div>
        {/* 6 Primary Numbered Covers: 212×282px (~55% width), 8px gaps, grayscale photo + gold ordinal */}
        <div
          ref={primaryRef}
          className="rn-cover-rail no-scrollbar"
          data-hscroll
          onScroll={(e) => {
            const el = e.currentTarget;
            savedScroll.primary = el.scrollLeft;
            const maxScroll = Math.max(1, el.scrollWidth - el.clientWidth);
            if (el.scrollLeft >= maxScroll - 10) {
              if (slide !== covers.length - 1) setSlide(covers.length - 1);
              return;
            }
            const w = (el.firstElementChild as HTMLElement | null)?.clientWidth || 212;
            const next = Math.max(0, Math.min(covers.length - 1, Math.round(el.scrollLeft / (w + 8))));
            if (next !== slide) setSlide(next);
          }}
        >
          {covers.map((c) => (
            <button
              key={c.id}
              type="button"
              className={"rn-cover-card" + (c.variant === "calendar" ? " is-cal" : c.variant === "jobs" ? " is-jobs" : "")}
              onClick={c.onClick}
            >
              {c.img && !lite && !c.variant && (
                <img
                  src={c.img}
                  alt=""
                  loading="eager"
                  referrerPolicy={c.img.includes("hmtvlive") ? "no-referrer" : undefined}
                  onError={(e) => (e.currentTarget.hidden = true)}
                />
              )}
              {c.variant === "calendar" && <CalendarDays className="rn-cover-motif" size={88} aria-hidden />}
              {c.variant === "jobs" && <Briefcase className="rn-cover-motif" size={88} aria-hidden />}
              <div className="rn-cover-scrim" />
              <div className="rn-cover-top">
                <b className="rn-cover-num">{c.num}</b>
                <span className="rn-cover-meta">
                  <strong>{c.label}</strong>
                  <small>{c.countLabel}</small>
                </span>
                <span className="rn-cover-arrow" aria-hidden>
                  <ChevronRight size={15} />
                </span>
              </div>
              <div className="rn-cover-bottom">
                <h3>{c.caption}</h3>
                <span className="rn-cover-cta">
                  {c.cta} <ChevronRight size={14} />
                </span>
              </div>
            </button>
          ))}
        </div>

        {/* Dots indicator with short black active capsule */}
        <div className="rn-dots" role="tablist" aria-label={t("Home covers", "ప్రధాన విభాగాలు")}>
          {covers.map((c, i) => (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={slide === i}
              aria-label={c.label}
              className={slide === i ? "active" : ""}
              onClick={() => {
                const rail = primaryRef.current;
                const child = rail?.children[i] as HTMLElement | undefined;
                child?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "start" });
              }}
            />
          ))}
        </div>

        {/* Centered NEWS REELS section header between thin horizontal rules */}
        <div className="rn-section-rule">
          <span>{t("NEWS REELS", "న్యూస్ రీల్స్")}</span>
        </div>

        {/* Second independent horizontal rail: 160×236px full-color portrait reels */}
        <div
          ref={reelsRef}
          className="rn-reels-rail no-scrollbar"
          data-hscroll
          onScroll={(e) => {
            savedScroll.reels = e.currentTarget.scrollLeft;
          }}
        >
          {reels.length > 0
            ? reels.map((vid, idx) => (
                <button key={vid.id} type="button" className="rn-reel-card" onClick={() => onOpenReel(idx)}>
                  {!lite && vid.thumbnail && (
                    <img
                      src={vid.thumbnail}
                      alt=""
                      loading="lazy"
                      onError={(e) => (e.currentTarget.hidden = true)}
                    />
                  )}
                  <div className="rn-reel-scrim" />
                  <span className="rn-reel-brand">
                    <span style={{ color: "#FF3939" }}>AT</span>
                    <span style={{ color: "#FFD000" }}>@</span>
                  </span>
                  <span className="rn-reel-play" aria-hidden>
                    <Play size={14} fill="currentColor" />
                  </span>
                  <span className="rn-reel-caption">
                    <small>{te ? vid.channelTe : vid.channel}</small>
                    <strong>{vid.title}</strong>
                  </span>
                </button>
              ))
            : fallbackPhotos.slice(0, 6).map((item) => (
                <button key={item.id} type="button" className="rn-reel-card" onClick={() => onOpenStory(item)}>
                  {!lite && item.imageUrl && (
                    <img
                      src={item.imageUrl}
                      alt=""
                      loading="lazy"
                      onError={(e) => (e.currentTarget.hidden = true)}
                    />
                  )}
                  <div className="rn-reel-scrim" />
                  <span className="rn-reel-brand">
                    <span style={{ color: "#FF3939" }}>AT</span>
                    <span style={{ color: "#FFD000" }}>@</span>
                  </span>
                  <span className="rn-reel-caption">
                    <small>{time(item, lang)}</small>
                    <strong>{title(item, lang)}</strong>
                  </span>
                </button>
              ))}
        </div>

        {/* Below-the-fold: State & National Editions (kept out of first 6 covers per video!) */}
        <div className="rn-section-rule">
          <span>{t("STATE & INDIA", "రాష్ట్రాలు & జాతీయం")}</span>
        </div>
        <div className="rn-secondary-rail no-scrollbar" data-hscroll>
          {secondaryEditions.map(({ key, label, img, Icon }) => (
            <button key={key} type="button" className="rn-sec-card" onClick={() => onOpenEdition(key)}>
              {img && !lite && <img src={img} alt="" loading="lazy" onError={(e) => (e.currentTarget.hidden = true)} />}
              <div className="rn-cover-scrim" />
              <Icon size={18} className="rn-sec-icon" />
              <strong>{label}</strong>
              <small>
                {t("Open", "చూడండి")} <ArrowRight size={12} />
              </small>
            </button>
          ))}
        </div>

        {/* Direct route to 7-day Markapur archive */}
        <button type="button" className="rn-archive-banner" onClick={onOpenArchive}>
          <span>
            <strong>{t(`${place} 7-Day Archive`, `${place} 7 రోజుల ఆర్కైవ్`)}</strong>
            <small>{t("Browse district news & press links by date", "తేదీ వారీగా జిల్లా వార్తలు & పత్రికా శీర్షికలు")}</small>
          </span>
          <ChevronRight size={18} />
        </button>

        {/* Live photo-rich Telugu State News desk */}
        <div className="rn-home-live">
          <LiveStateNews te={te} lite={lite} limit={6} />
        </div>

        {/* Recent headlines list */}
        {latestItems.length > 0 && (
          <div className="rn-home-recent">
            <div className="rn-section-rule">
              <span>{t("LATEST STORIES", "తాజా వార్తలు")}</span>
            </div>
            {updatedAt > 0 && (
              <p className="rn-fresh-stamp">
                <span className="rn-fresh-dot" aria-hidden />
                {t(
                  `Live updated ${new Date(updatedAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" })} IST · Auto-refresh 5m`,
                  `లైవ్ అప్‌డేట్ ${new Date(updatedAt).toLocaleTimeString("te-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" })} · ప్రతి 5 ని.కు రిఫ్రెష్`,
                )}
              </p>
            )}
            {latestItems.slice(0, 5).map((item) => (
              <button key={item.id} type="button" className="rn-recent-row" onClick={() => onOpenStory(item)}>
                {!lite && item.imageUrl && item.sensitivityFlag === "normal" && (
                  <img src={item.imageUrl} alt="" loading="lazy" onError={(e) => (e.currentTarget.hidden = true)} />
                )}
                <span>
                  <small>{time(item, lang)}</small>
                  <strong>{title(item, lang)}</strong>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
