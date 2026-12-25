"use client";
import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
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
      {/* Shared FlipDeck vertical swipe engine — unblocked YouTube iframe for iOS Safari autoplay! */}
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
          // Highest iOS Safari autoplay compatibility: controls=1 + mute=1 + playsinline=1 + NO blocking overlay!
          const ytSrc = !isMp4
            ? `${item.embedUrl}${item.embedUrl.includes("?") ? "&" : "?"}autoplay=1&mute=1&controls=1`
            : "";

          return (
            <div className="rn-reel-stage">
              <div style={{ position: "relative", flex: 1, minHeight: 0, width: "100%" }}>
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
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="rn-reel-iframe"
                  />
                ) : null}

                {/* Only direct MP4 clips use the full-screen transparent swipe layer; YouTube iframes stay tappable on iOS Safari */}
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

                {/* Top-right AT@NewsLo badge */}
                <div className="rn-reel-top-brand">
                  <span style={{ color: "#FF3939" }}>AT</span>
                  <span style={{ color: "#FFD000" }}>@</span>
                  <span style={{ color: "#06A8E4" }}>News</span>
                  <span style={{ color: "#FFFFFF" }}>Lo</span>
                </div>
              </div>

              {/* Dedicated non-overlapping swipe handle zone BELOW the iframe — swipe up/down cleanly anytime! */}
              <div className="rn-reel-swipe-rail">
                <span style={{ fontWeight: 700, color: "#FFD000", flex: "none" }}>
                  {te ? item.channelTe : item.channel}
                </span>
                <span>{item.title}</span>
                <span style={{ flex: "none", opacity: 0.85 }}>
                  {i + 1}/{videos.length}
                </span>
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
