"use client";
import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Copy,
  LayoutGrid,
  Pause,
  Play,
  RefreshCw,
  Share2,
  Volume2,
  VolumeX,
} from "lucide-react";
import { FlipDeck } from "./FlipDeck";
import type { Lang } from "@/lib/types";
import type { VideoFeedItem } from "@/lib/video-feeds";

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
  const activeVideoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    setIdx(Math.max(0, Math.min(Math.max(0, videos.length - 1), initialIndex)));
    setPaused(false);
  }, [initialIndex, videos.length]);

  useEffect(() => {
    setPaused(false);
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
      {/* Generous swipeable Deep Navy top bar — dragging here ALWAYS switches Reels! */}
      <div className="rn-reel-top-bar">
        <button type="button" className="rn-reel-top-back" onClick={onBack} aria-label={t("Back", "వెనక్కి")}>
          <ArrowLeft size={19} />
        </button>
        <span className="rn-reel-top-title">
          {t("NEWS SHORTS", "న్యూస్ షార్ట్స్")} · {idx + 1}/{videos.length}
        </span>
        <span className="rn-reel-top-brand inline">
          <span style={{ color: "#FF3939" }}>AT</span>
          <span style={{ color: "#FFD000" }}>@</span>
          <span style={{ color: "#06A8E4" }}>News</span>
          <span style={{ color: "#FFFFFF" }}>Lo</span>
        </span>
      </div>

      {/* FlipDeck wraps the framed video + large bottom swipe card so thumbs NEVER get trapped in YouTube's iframe */}
      <FlipDeck
        items={videos}
        activeIndex={idx}
        onIndexChange={setIdx}
        onRefresh={() => onRetry?.()}
        pullLabel={t("Pull to refresh Shorts", "షార్ట్స్ రిఫ్రెష్ చేయండి")}
        onBackgroundTap={() => {
          if (vid.playType === "direct_mp4") setPaused((p) => !p);
        }}
        className="rn-reel-deck"
        renderCard={(item, i) => {
          const isCurrent = i === idx;
          const isMp4 = item.playType === "direct_mp4";
          const ytSrc = !isMp4
            ? `${item.embedUrl}${item.embedUrl.includes("?") ? "&" : "?"}autoplay=1&mute=1&controls=1`
            : "";

          return (
            <div className="rn-reel-stage">
              {/* Inset rounded player card — side gutters & top/bottom stay swipeable! */}
              <div className="rn-reel-card-wrap">
                <div className="rn-reel-media-box">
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
                      playsInline
                      muted={muted}
                      loop
                      autoPlay={isCurrent && !docHidden && !paused}
                      ref={(el) => {
                        if (isCurrent) activeVideoRef.current = el;
                        if (!el) return;
                        if (!isCurrent || paused || docHidden) el.pause();
                        else void el.play().catch(() => {});
                      }}
                      className="rn-reel-video"
                    />
                  ) : isCurrent && !docHidden ? (
                    <iframe
                      key={item.id}
                      src={ytSrc}
                      title={item.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                      allowFullScreen
                      className="rn-reel-iframe"
                    />
                  ) : null}

                  {isMp4 && <div className="rn-reel-gesture-layer" aria-hidden />}

                  {isMp4 && (
                    <button
                      type="button"
                      className="rn-reel-mute-pill"
                      onClick={() => setMuted((m) => !m)}
                      aria-label={muted ? t("Unmute", "సౌండ్ ఆన్") : t("Mute", "మ్యూట్")}
                    >
                      {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
                    </button>
                  )}
                </div>
              </div>

              {/* Tall thumb-friendly swipe card BELOW iframe (NOT inside YouTube!) */}
              <div className="rn-reel-swipe-card">
                <div className="rn-reel-swipe-meta">
                  <span className="rn-reel-channel">{te ? item.channelTe : item.channel}</span>
                  <span className="rn-reel-swipe-hint">
                    {t("Swipe here ↑↓", "ఇక్కడ పైకి/కిందికి స్వైప్")}
                  </span>
                </div>
                <p className="rn-reel-card-title">{item.title}</p>
                <div className="rn-reel-card-nav">
                  <button
                    type="button"
                    disabled={i <= 0}
                    onClick={() => setIdx((n) => Math.max(0, n - 1))}
                  >
                    <ChevronLeft size={16} /> {t("Prev", "మునుపటి")}
                  </button>
                  <span className="tabular">{i + 1} / {videos.length}</span>
                  <button
                    type="button"
                    disabled={i >= videos.length - 1}
                    onClick={() => setIdx((n) => Math.min(videos.length - 1, n + 1))}
                  >
                    {t("Next", "తదుపరి")} <ChevronRight size={16} />
                  </button>
                </div>
              </div>

              <div className="rn-reel-progress" style={{ marginInline: 0 }}>
                <span style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        }}
      />

      {/* Deep Navy bottom action bar */}
      <div className="rn-reel-actions">
        <button type="button" onClick={onBack} aria-label={t("Back", "వెనక్కి")}>
          <ArrowLeft size={21} />
        </button>

        {vid.playType === "direct_mp4" && (
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? t("Play", "ప్లే") : t("Pause", "పాజ్")}
          >
            {paused ? <Play size={20} /> : <Pause size={20} />}
          </button>
        )}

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
          onClick={() => {
            if (shareUrl) {
              navigator.clipboard?.writeText(shareUrl).catch(() => {});
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1600);
            }
          }}
          aria-label={copied ? t("Link copied", "లింక్ కాపీ అయింది") : t("Copy link", "లింక్ కాపీ")}
        >
          <Copy size={19} />
        </button>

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
