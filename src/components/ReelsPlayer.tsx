"use client";
import React, { useEffect, useState } from "react";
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
  lang,
  loading = false,
  onBack,
  onOpenCategories,
  onShare,
  onRetry,
}: {
  videos: VideoFeedItem[];
  initialIndex?: number;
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
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(false);
  const [docHidden, setDocHidden] = useState(false);
  const [activeEmbedId, setActiveEmbedId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setIdx(Math.max(0, Math.min(Math.max(0, videos.length - 1), initialIndex)));
    setPaused(false);
    setActiveEmbedId(null);
  }, [initialIndex, videos.length]);

  useEffect(() => {
    setActiveEmbedId(null);
    setPaused(false);
  }, [idx]);

  useEffect(() => {
    const onVis = () => setDocHidden(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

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
          <button type="button" onClick={onBack} style={{ background: "#1f2937" }}>
            {t("Back to Home", "హోమ్‌కు వెళ్ళండి")}
          </button>
        </div>
      </section>
    );
  }

  const shareUrl = vid.playType === "youtube" ? vid.watchUrl : vid.mediaUrl;
  const isPlayingYoutube = activeEmbedId === vid.id && vid.playType === "youtube";

  return (
    <section
      className="rn-reels-player"
      aria-label={t("News Shorts Player", "న్యూస్ షార్ట్స్ ప్లేయర్")}
    >
      {/* Shared FlipDeck vertical swipe engine — exact same 60fps gesture feel as News */}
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
          const embedOn = isCurrent && activeEmbedId === item.id && item.playType === "youtube" && !docHidden;
          const pct = videos.length > 0 ? ((i + 1) / videos.length) * 100 : 0;

          return (
            <div className="rn-reel-stage">
              {item.thumbnail && (
                <img
                  src={item.thumbnail}
                  alt={item.title}
                  className="rn-reel-poster-bg"
                  draggable={false}
                />
              )}
              <div className="rn-reel-facade-scrim" aria-hidden />

              {item.playType === "direct_mp4" ? (
                <video
                  key={item.id}
                  src={item.mediaUrl}
                  poster={item.thumbnail || undefined}
                  playsInline
                  muted={muted}
                  loop
                  autoPlay={isCurrent && !docHidden && !paused}
                  ref={(el) => {
                    if (!el) return;
                    if (!isCurrent || paused || docHidden) el.pause();
                    else void el.play().catch(() => {});
                  }}
                  className="rn-reel-video"
                />
              ) : embedOn ? (
                <iframe
                  key={item.id}
                  src={`${item.embedUrl}&autoplay=1&mute=${muted ? 1 : 0}`}
                  title={item.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="rn-reel-iframe"
                />
              ) : (
                <button
                  type="button"
                  className="rn-reel-play-center"
                  data-photo-tap="true"
                  onClick={() => setActiveEmbedId(item.id)}
                  aria-label={t("Play Short", "షార్ట్ ప్లే చేయండి")}
                >
                  <span className="rn-reel-play-circle">
                    <Play size={30} fill="currentColor" style={{ marginLeft: 3 }} />
                  </span>
                  <span>{t("Tap to play · Swipe up for next", "ప్లే నొక్కండి · తదుపరి కోసం పైకి స్వైప్")}</span>
                </button>
              )}

              {/* Minimal top-left Mute pill (arrow buttons removed — pure swipe!) */}
              <button
                type="button"
                className="rn-reel-mute-pill"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? t("Unmute", "సౌండ్ ఆన్") : t("Mute", "మ్యూట్")}
              >
                {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
              </button>

              {/* Top-right brand badge */}
              <div className="rn-reel-top-brand">
                <span style={{ color: "#FF3939" }}>AT</span>
                <span style={{ color: "#FFD000" }}>@</span>
                <span style={{ color: "#06A8E4" }}>Newslo</span>
              </div>

              {/* Caption strip collapses cleanly while YouTube iframe plays */}
              {!embedOn ? (
                <div className="rn-reel-bottom-meta">
                  <div className="rn-reel-meta-row">
                    <span className="rn-reel-channel">{te ? item.channelTe : item.channel}</span>
                    <span className="rn-reel-pos">
                      {i + 1} {t("of", "/")} {videos.length}
                    </span>
                  </div>
                  <p className="rn-reel-title-text">{item.title}</p>
                  <div className="rn-reel-progress">
                    <span style={{ width: `${pct}%` }} />
                  </div>
                </div>
              ) : (
                <div className="rn-reel-bottom-meta" style={{ paddingTop: 0, background: "none" }}>
                  <div className="rn-reel-progress">
                    <span style={{ width: `${pct}%` }} />
                  </div>
                </div>
              )}
            </div>
          );
        }}
      />

      {/* Fixed black bottom action bar — clean Controls & instant Close/Next when iframe plays */}
      <div className="rn-reel-actions">
        <button type="button" onClick={onBack} aria-label={t("Back", "వెనక్కి")}>
          <ArrowLeft size={21} />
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

        <button
          type="button"
          className="rn-reel-grid-btn"
          onClick={() => {
            if (isPlayingYoutube) setActiveEmbedId(null);
            else onOpenCategories();
          }}
          aria-label={isPlayingYoutube ? t("Pause & swipe Shorts", "ఆపి స్వైప్ చేయండి") : t("Categories", "కేటగిరీలు")}
        >
          {isPlayingYoutube ? <Pause size={19} /> : <LayoutGrid size={21} />}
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
