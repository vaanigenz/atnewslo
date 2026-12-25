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

function sendYtCommand(iframe: HTMLIFrameElement | null, func: string) {
  try {
    iframe?.contentWindow?.postMessage(
      JSON.stringify({ event: "command", func, args: [] }),
      "*",
    );
  } catch {
    // Ignore cross-origin messaging errors before iframe finishes booting
  }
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
  // Request sound ON when user opened Reels via a tap; initial iframe URL still boots muted=1 so
  // autoplay never freezes on iOS Safari, then postMessage immediately sends unMute + playVideo!
  const [muted, setMuted] = useState(!initialUnmuted);
  const [paused, setPaused] = useState(false);
  const [docHidden, setDocHidden] = useState(false);
  const [copied, setCopied] = useState(false);
  const activeIframeRef = useRef<HTMLIFrameElement | null>(null);
  const activeVideoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    setMuted(!initialUnmuted);
  }, [initialUnmuted]);

  useEffect(() => {
    setIdx(Math.max(0, Math.min(Math.max(0, videos.length - 1), initialIndex)));
    setPaused(false);
  }, [initialIndex, videos.length]);

  // Every swipe resets pause so the next Short autoplays immediately
  useEffect(() => {
    setPaused(false);
  }, [idx]);

  useEffect(() => {
    const onVis = () => setDocHidden(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  // Sync mute state instantly via YouTube JS postMessage (no iframe reload / flicker!)
  useEffect(() => {
    if (activeIframeRef.current) {
      sendYtCommand(activeIframeRef.current, muted ? "mute" : "unMute");
    }
    if (activeVideoRef.current) {
      activeVideoRef.current.muted = muted;
    }
  }, [muted, idx]);

  // Sync play/pause state instantly
  useEffect(() => {
    const shouldPause = paused || docHidden;
    if (activeIframeRef.current) {
      sendYtCommand(activeIframeRef.current, shouldPause ? "pauseVideo" : "playVideo");
    }
    if (activeVideoRef.current) {
      if (shouldPause) activeVideoRef.current.pause();
      else void activeVideoRef.current.play().catch(() => {});
    }
  }, [paused, docHidden, idx]);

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

  return (
    <section
      className="rn-reels-player"
      aria-label={t("News Shorts Player", "న్యూస్ షార్ట్స్ ప్లేయర్")}
    >
      {/* Shared FlipDeck vertical swipe engine — autoplays active Short, swipes cleanly on top! */}
      <FlipDeck
        items={videos}
        activeIndex={idx}
        onIndexChange={setIdx}
        onRefresh={() => onRetry?.()}
        pullLabel={t("Pull to refresh Shorts", "షార్ట్స్ రిఫ్రెష్ చేయండి")}
        onBackgroundTap={() => setPaused((p) => !p)}
        className="rn-reel-deck"
        renderCard={(item, i) => {
          const isCurrent = i === idx;
          const pct = videos.length > 0 ? ((i + 1) / videos.length) * 100 : 0;
          const ytSrc =
            item.playType === "youtube"
              ? `${item.embedUrl}${item.embedUrl.includes("?") ? "&" : "?"}autoplay=1&mute=1&controls=0`
              : "";

          return (
            <div className="rn-reel-stage">
              {/* Instant crisp poster behind video so swipe transitions NEVER flash black */}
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
                  ref={(el) => {
                    activeIframeRef.current = el;
                  }}
                  src={ytSrc}
                  title={item.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="rn-reel-iframe"
                  onLoad={(e) => {
                    const frame = e.currentTarget;
                    const sync = () => {
                      sendYtCommand(frame, muted ? "mute" : "unMute");
                      if (!paused) sendYtCommand(frame, "playVideo");
                    };
                    sync();
                    // YouTube JS API attaches ~100–250ms after iframe load; pulse once more cleanly
                    window.setTimeout(sync, 180);
                    window.setTimeout(sync, 520);
                  }}
                />
              ) : null}

              {/* Transparent swipe & tap layer over iframe so vertical swiping ALWAYS works! */}
              <div className="rn-reel-gesture-layer" aria-hidden />

              {/* Subtle center indicator ONLY while user explicitly paused */}
              {isCurrent && paused && (
                <div className="rn-reel-paused-badge" aria-hidden>
                  <Play size={30} fill="currentColor" style={{ marginLeft: 3 }} />
                </div>
              )}

              {/* Top-left Mute pill (1 tap turns sound ON/OFF with zero reload) */}
              <button
                type="button"
                className={"rn-reel-mute-pill" + (muted ? " is-muted" : "")}
                onClick={() => {
                  const next = !muted;
                  setMuted(next);
                  if (activeIframeRef.current) {
                    sendYtCommand(activeIframeRef.current, next ? "mute" : "unMute");
                    if (!paused) sendYtCommand(activeIframeRef.current, "playVideo");
                  }
                }}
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

              {/* Clean bottom meta + progress bar */}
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
            </div>
          );
        }}
      />

      {/* Fixed black bottom action bar */}
      <div className="rn-reel-actions">
        <button type="button" onClick={onBack} aria-label={t("Back", "వెనక్కి")}>
          <ArrowLeft size={21} />
        </button>

        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? t("Play", "ప్లే") : t("Pause", "పాజ్")}
        >
          {paused ? <Play size={20} /> : <Pause size={20} />}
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
