"use client";
import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Copy,
  LayoutGrid,
  Play,
  RefreshCw,
  Share2,
  Volume2,
  VolumeX,
} from "lucide-react";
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
  const [embedActive, setEmbedActive] = useState(false);
  const [copied, setCopied] = useState(false);
  const [startY, setStartY] = useState<number | null>(null);
  const videoRef = React.useRef<HTMLVideoElement>(null);

  useEffect(() => {
    setIdx(Math.max(0, Math.min(videos.length - 1, initialIndex)));
    setPaused(false);
    setEmbedActive(false);
  }, [initialIndex, videos.length]);

  useEffect(() => {
    setEmbedActive(false);
  }, [idx]);

  useEffect(() => {
    const onVis = () => setDocHidden(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (paused || docHidden) v.pause();
    else void v.play().catch(() => {});
  }, [paused, docHidden, idx]);

  const vid = videos[idx];

  const onSwipeStart = (e: React.PointerEvent) => {
    if ((e.target as Element).closest("a,button,iframe")) return;
    setStartY(e.clientY);
  };
  const onSwipeEnd = (e: React.PointerEvent) => {
    if (startY === null) return;
    const dy = e.clientY - startY;
    setStartY(null);
    if (Math.abs(dy) < 50) return;
    if (dy < 0 && idx < videos.length - 1) setIdx((n) => n + 1);
    else if (dy > 0 && idx > 0) setIdx((n) => n - 1);
  };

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
        <p>{t("No reels available right now.", "ప్రస్తుతం రీల్స్ అందుబాటులో లేవు.")}</p>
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

  const pct = videos.length > 0 ? ((idx + 1) / videos.length) * 100 : 0;
  const shareUrl = vid.playType === "youtube" ? vid.watchUrl : vid.mediaUrl;

  return (
    <section
      className="rn-reels-player"
      onPointerDown={onSwipeStart}
      onPointerUp={onSwipeEnd}
      aria-label={t("News Reels Player", "న్యూస్ రీల్స్ ప్లేయర్")}
    >
      <div className="rn-reel-stage">
        {/* Crisp full-bleed thumbnail poster + facade so Reels NEVER render a black screen */}
        {vid.thumbnail && (
          <img
            src={vid.thumbnail}
            alt={vid.title}
            className="rn-reel-poster-bg"
          />
        )}
        <div className="rn-reel-facade-scrim" aria-hidden />

        {vid.playType === "direct_mp4" ? (
          <video
            key={vid.id}
            ref={videoRef}
            src={vid.mediaUrl}
            poster={vid.thumbnail || undefined}
            playsInline
            muted={muted}
            loop
            autoPlay={!docHidden && !paused}
            onClick={() => setPaused((p) => !p)}
            className="rn-reel-video"
          />
        ) : embedActive && !docHidden ? (
          <iframe
            key={vid.id}
            src={`${vid.embedUrl}&autoplay=1&mute=${muted ? 1 : 0}`}
            title={vid.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="rn-reel-iframe"
          />
        ) : (
          <button
            type="button"
            className="rn-reel-play-center"
            onClick={() => setEmbedActive(true)}
            aria-label={t("Play video", "వీడియో ప్లే చేయండి")}
          >
            <span className="rn-reel-play-circle">
              <Play size={30} fill="currentColor" style={{ marginLeft: 3 }} />
            </span>
            <span>{t("Tap to play", "ప్లే చేయడానికి నొక్కండి")}</span>
          </button>
        )}

        {/* Top right brand badge */}
        <div className="rn-reel-top-brand">
          <span style={{ color: "#FF3939" }}>AT</span>
          <span style={{ color: "#FFD000" }}>@</span>
          <span style={{ color: "#06A8E4" }}>Newslo</span>
        </div>

        {/* Side vertical controls for reliable switching even over YouTube iframes */}
        <div className="rn-reel-side-nav">
          <button
            type="button"
            disabled={idx <= 0}
            onClick={() => setIdx((n) => Math.max(0, n - 1))}
            aria-label={t("Previous reel", "మునుపటి వీడియో")}
          >
            <ChevronUp size={20} />
          </button>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? t("Unmute", "సౌండ్ ఆన్") : t("Mute", "మ్యూట్")}
          >
            {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
          {vid.playType === "direct_mp4" && (
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? t("Play", "ప్లే") : t("Pause", "పాజ్")}
            >
              <Play size={17} fill={paused ? "currentColor" : "none"} />
            </button>
          )}
          <button
            type="button"
            disabled={idx >= videos.length - 1}
            onClick={() => setIdx((n) => Math.min(videos.length - 1, n + 1))}
            aria-label={t("Next reel", "తదుపరి వీడియో")}
          >
            <ChevronDown size={20} />
          </button>
        </div>

        {/* Lower meta strip — collapse text while YouTube iframe plays so YouTube chrome never overlaps */}
        {!(embedActive && vid.playType === "youtube") ? (
          <div className="rn-reel-bottom-meta">
            <div className="rn-reel-meta-row">
              <span className="rn-reel-channel">{te ? vid.channelTe : vid.channel}</span>
              <span className="rn-reel-pos">
                {idx + 1} {t("of", "/")} {videos.length}
              </span>
            </div>
            <p className="rn-reel-title-text">{vid.title}</p>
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

      {/* Fixed black bottom action bar — ONLY real working actions */}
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

        <button type="button" className="rn-reel-grid-btn" onClick={onOpenCategories} aria-label={t("Categories", "కేటగిరీలు")}>
          <LayoutGrid size={21} />
        </button>

        <a
          href={shareUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t("Open original video", "యూట్యూబ్‌లో చూడండి")}
        >
          <ArrowUpRight size={20} />
        </a>

        <button type="button" className="rn-reel-share-btn" onClick={() => onShare(vid)} aria-label={t("Share reel", "పంచుకోండి")}>
          <Share2 size={20} />
        </button>
      </div>
    </section>
  );
}
