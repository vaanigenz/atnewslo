"use client";
import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Copy,
  Hand,
  LayoutGrid,
  Pause,
  Play,
  RefreshCw,
  Share2,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from "lucide-react";
import { FlipDeck } from "./FlipDeck";
import type { Lang } from "@/lib/types";
import type { VideoFeedItem } from "@/lib/video-feeds";

function formatShortTime(iso: string, te: boolean): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return "";
  return new Date(ts).toLocaleTimeString(te ? "te-IN" : "en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  });
}

export function ReelsPlayer({
  videos,
  initialIndex = 0,
  initialUnmuted = false,
  lang,
  loading = false,
  onBack,
  onOpenCategories,
  onShare,
  onRetry,
}: {
  videos: VideoFeedItem[];
  initialIndex?: number;
  initialUnmuted?: boolean;
  lang: Lang;
  loading?: boolean;
  onBack: () => void;
  onOpenCategories: () => void;
  onShare: (vid: VideoFeedItem) => void;
  onRetry?: () => void;
}) {
  const te = lang === "te";
  const t = (en: string, tel: string) => (te ? tel : en);
  const [idx, setIdx] = useState(Math.max(0, Math.min(videos.length - 1, initialIndex)));
  const [muted, setMuted] = useState(!initialUnmuted);
  const [paused, setPaused] = useState(false);
  const [docHidden, setDocHidden] = useState(false);
  const [copied, setCopied] = useState(false);
  const [loadedIds, setLoadedIds] = useState<Record<string, boolean>>({});
  const [ytInteractiveId, setYtInteractiveId] = useState<string | null>(null);
  const ytPausedRef = useRef(false);
  const [tapBadge, setTapBadge] = useState<"" | "play" | "pause">("");
  const activeVideoRef = useRef<HTMLVideoElement | null>(null);
  const activeFrameRef = useRef<HTMLIFrameElement | null>(null);
  const loadTimersRef = useRef<number[]>([]);
  const badgeTimerRef = useRef<number | null>(null);

  const flashBadge = (kind: "play" | "pause") => {
    setTapBadge(kind);
    if (badgeTimerRef.current) window.clearTimeout(badgeTimerRef.current);
    badgeTimerRef.current = window.setTimeout(() => setTapBadge(""), 650);
  };

  const markMediaReady = (id: string, delayMs = 200) => {
    const tId = window.setTimeout(() => {
      setLoadedIds((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
    }, delayMs);
    loadTimersRef.current.push(tId);
  };

  useEffect(() => {
    return () => {
      for (const tId of loadTimersRef.current) window.clearTimeout(tId);
      loadTimersRef.current = [];
      if (badgeTimerRef.current) window.clearTimeout(badgeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setIdx(Math.max(0, Math.min(Math.max(0, videos.length - 1), initialIndex)));
    setPaused(false);
  }, [initialIndex, videos.length]);

  useEffect(() => {
    setPaused(false);
    ytPausedRef.current = false;
    setYtInteractiveId(null);
  }, [idx]);

  useEffect(() => {
    const onVis = () => setDocHidden(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  useEffect(() => {
    if (!activeVideoRef.current) return;
    activeVideoRef.current.muted = muted;
    if (paused || docHidden) activeVideoRef.current.pause();
    else void activeVideoRef.current.play().catch(() => {});
  }, [muted, paused, docHidden, idx]);

  const vid = videos[idx];

  if (loading && videos.length === 0) {
    return (
      <section className="rn-reels-player">
        <button
          type="button"
          onClick={onBack}
          aria-label={t("Back to Home", "హోమ్‌కు వెళ్ళండి")}
          style={{
            position: "absolute",
            top: "calc(env(safe-area-inset-top) + 12px)",
            left: 12,
            zIndex: 10,
            background: "rgba(4,22,55,0.72)",
            color: "#ffd000",
            border: "1px solid rgba(255,208,0,0.4)",
            borderRadius: 999,
            minWidth: 44,
            minHeight: 44,
            display: "grid",
            placeItems: "center",
          }}
        >
          <ArrowLeft size={20} />
        </button>
        <div className="rn-reel-skel-media" />
        <div className="rn-reel-skel-lines">
          <div />
          <div className="short" />
        </div>
      </section>
    );
  }

  if (!vid) {
    return (
      <section className="rn-reels-player rn-reels-empty">
        <p>{t("No Shorts available right now.", "ప్రస్తుతం షార్ట్స్ అందుబాటులో లేవు.")}</p>
        <div style={{ display: "flex", gap: 10 }}>
          {onRetry && (
            <button type="button" onClick={onRetry}>
              <RefreshCw size={14} style={{ display: "inline", marginRight: 6 }} />
              {t("Retry", "మళ్ళీ ప్రయత్నించండి")}
            </button>
          )}
          <button type="button" onClick={onBack} style={{ background: "#062356" }}>
            {t("Back to Home", "హోమ్‌కు వెళ్ళండి")}
          </button>
        </div>
      </section>
    );
  }

  const shareUrl = vid.playType === "youtube" ? vid.watchUrl : vid.mediaUrl;
  const pct = videos.length > 0 ? ((idx + 1) / videos.length) * 100 : 0;

  return (
    <section
      className="rn-reels-player"
      aria-label={t("News Shorts Player", "న్యూస్ షార్ట్స్ ప్లేయర్")}
    >
      {/* 100% Edge-to-Edge Full-Screen Vertical Reel Deck matching reference */}
      <FlipDeck
        items={videos}
        activeIndex={idx}
        onIndexChange={setIdx}
        onRefresh={() => onRetry?.()}
        pullLabel={t("Pull to refresh Shorts", "షార్ట్స్ రిఫ్రెష్ చేయండి")}
        onBackgroundTap={() => {
          if (vid.playType === "direct_mp4") {
            setPaused((p) => {
              flashBadge(p ? "play" : "pause");
              return !p;
            });
          } else {
            const next = !ytPausedRef.current;
            ytPausedRef.current = next;
            try {
              const targetOrigin = new URL(vid.embedUrl).origin;
              activeFrameRef.current?.contentWindow?.postMessage(
                JSON.stringify({ event: "command", func: next ? "pauseVideo" : "playVideo", args: [] }),
                targetOrigin,
              );
              if (!next) {
                activeFrameRef.current?.contentWindow?.postMessage(
                  JSON.stringify({ event: "command", func: muted ? "mute" : "unMute", args: [] }),
                  targetOrigin,
                );
              }
            } catch {
              // Ignore cross-origin errors
            }
            flashBadge(next ? "pause" : "play");
          }
        }}
        className="rn-reel-deck"
        renderCard={(item, i) => {
          const isCurrent = i === idx;
          const isMp4 = item.playType === "direct_mp4";
          const isMediaReady = Boolean(loadedIds[item.id]);
          // Start muted so mobile Chrome/Safari/WebView never block autoplay; unMute follows user state
          const ytSrc = !isMp4
            ? `${item.embedUrl}${item.embedUrl.includes("?") ? "&" : "?"}autoplay=1&mute=1&controls=1`
            : "";

          return (
            <div className="rn-reel-stage rn-reel-fullscreen">
              {item.thumbnail && (
                <img
                  src={item.thumbnail}
                  alt={item.title}
                  className="rn-reel-poster-bg"
                  draggable={false}
                />
              )}
              <div className="rn-reel-facade-scrim" aria-hidden />

              {isMp4 ? (
                <video
                  key={item.id}
                  src={item.mediaUrl}
                  poster={item.thumbnail || undefined}
                  preload={isCurrent ? "auto" : i === idx + 1 ? "metadata" : "none"}
                  playsInline
                  muted={muted}
                  loop
                  autoPlay={isCurrent && !docHidden && !paused}
                  onPlaying={() => markMediaReady(item.id, 60)}
                  onCanPlay={() => markMediaReady(item.id, 120)}
                  ref={(el) => {
                    if (isCurrent) activeVideoRef.current = el;
                    if (!el) return;
                    if (!isCurrent || paused || docHidden) el.pause();
                    else void el.play().catch(() => {});
                  }}
                  className={"rn-reel-video" + (isMediaReady ? " is-loaded" : "")}
                />
              ) : isCurrent && !docHidden ? (
                <iframe
                  key={item.id}
                  ref={activeFrameRef}
                  src={ytSrc}
                  title={item.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  allowFullScreen
                  className={"rn-reel-iframe" + (isMediaReady ? " is-loaded" : "")}
                  onLoad={(e) => {
                    const frame = e.currentTarget;
                    try {
                      const targetOrigin = new URL(item.embedUrl).origin;
                      frame.contentWindow?.postMessage(JSON.stringify({ event: "command", func: "playVideo", args: [] }), targetOrigin);
                      if (!muted) {
                        frame.contentWindow?.postMessage(JSON.stringify({ event: "command", func: "unMute", args: [] }), targetOrigin);
                      }
                    } catch {
                      // Ignore cross-origin errors
                    }
                    // Wait briefly for the YouTube player frame to paint before dissolving the poster cover
                    markMediaReady(item.id, 320);
                  }}
                />
              ) : null}

              {/* Dark poster cover sits over cross-origin iframe while loading so ZERO 1s white flash appears */}
              {item.thumbnail && (
                <div className={"rn-reel-poster-cover" + (isCurrent && isMediaReady ? " is-hidden" : "")} aria-hidden>
                  <img src={item.thumbnail} alt="" draggable={false} />
                  <div className="rn-reel-poster-dim" />
                  {isCurrent && !isMediaReady && <span className="rn-reel-loading-ring" />}
                </div>
              )}

              {/* Full-screen transparent swipe layer across ENTIRE reel (center + edges!) */}
              {(isMp4 || ytInteractiveId !== item.id) && (
                <div className="rn-reel-gesture-layer" aria-hidden />
              )}

              {/* Transient center Play/Pause badge after tap */}
              {isCurrent && tapBadge && (
                <div className="rn-reel-paused-badge" aria-hidden>
                  {tapBadge === "pause" ? <Pause size={26} fill="currentColor" /> : <Play size={26} fill="currentColor" />}
                </div>
              )}

              {isMp4 ? (
                <button
                  type="button"
                  className="rn-reel-mute-pill"
                  onClick={() => setMuted((m) => !m)}
                  aria-label={muted ? t("Unmute", "సౌండ్ ఆన్") : t("Mute", "మ్యూట్")}
                >
                  {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
                </button>
              ) : (
                <button
                  type="button"
                  className={"rn-reel-mute-pill" + (ytInteractiveId === item.id ? " is-active" : "")}
                  onClick={() => setYtInteractiveId((curr) => (curr === item.id ? null : item.id))}
                  aria-label={
                    ytInteractiveId === item.id
                      ? t("Enable full-screen swipe", "స్వైప్ మోడ్ ఆన్")
                      : t("Player controls", "ప్లేయర్ కంట్రోల్స్")
                  }
                >
                  {ytInteractiveId === item.id ? <Hand size={17} /> : <SlidersHorizontal size={17} />}
                </button>
              )}

              {/* Compact AT@NewsLo top-right badge (matching reference!) */}
              <div className="rn-reel-top-brand">
                <span style={{ color: "#FF3939" }}>AT</span>
                <span style={{ color: "#FFD000" }}>@</span>
                <span style={{ color: "#06A8E4" }}>News</span>
                <span style={{ color: "#FFFFFF" }}>Lo</span>
              </div>

              {/* Reference-matched bottom-left timestamp & bottom-right "1 of 16" pill */}
              <div className="rn-reel-fs-meta">
                <span className="rn-reel-fs-time">
                  {formatShortTime(item.publishedAt, te)}
                </span>
                <span className="rn-reel-fs-count tabular">
                  {i + 1} {t("of", "/")} {videos.length}
                </span>
              </div>

              <div className="rn-reel-progress rn-reel-fs-progress">
                <span style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        }}
      />

      {/* Deep Navy bottom bar matching reference: Back | Prev/Next | Categories | Copy | YouTube | Share */}
      <div className="rn-reel-actions">
        <button type="button" onClick={onBack} aria-label={t("Back", "వెనక్కి")}>
          <ArrowLeft size={21} />
        </button>

        <button
          type="button"
          disabled={idx <= 0}
          onClick={() => setIdx((n) => Math.max(0, n - 1))}
          aria-label={t("Previous Short", "మునుపటి షార్ట్")}
        >
          <ChevronUp size={21} />
        </button>

        <button
          type="button"
          className="rn-reel-grid-btn"
          onClick={onOpenCategories}
          aria-label={t("Categories", "కేటగిరీలు")}
        >
          <LayoutGrid size={21} />
        </button>

        <button
          type="button"
          disabled={idx >= videos.length - 1}
          onClick={() => setIdx((n) => Math.min(videos.length - 1, n + 1))}
          aria-label={t("Next Short", "తదుపరి షార్ట్")}
        >
          <ChevronDown size={21} />
        </button>

        {vid.playType === "direct_mp4" ? (
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? t("Play", "ప్లే") : t("Pause", "పాజ్")}
          >
            {paused ? <Play size={19} /> : <Pause size={19} />}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              if (shareUrl) {
                navigator.clipboard?.writeText(shareUrl).catch(() => {});
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1600);
              }
            }}
            aria-label={copied ? t("Link copied", "లింక్ కాపీ అయింది") : t("Copy link", "లింక్ కాపీ")}
          >
            <Copy size={18} />
          </button>
        )}

        <a
          href={shareUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t("Open original Short", "యూట్యూబ్‌లో చూడండి")}
        >
          <ArrowUpRight size={20} />
        </a>

        <button type="button" className="rn-reel-share-btn" onClick={() => onShare(vid)} aria-label={t("Share Short", "పంచుకోండి")}>
          <Share2 size={20} />
        </button>
      </div>
    </section>
  );
}
