"use client";
import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  LayoutGrid,
  MessageCircle,
  MoreVertical,
  Play,
  Share2,
  ThumbsDown,
  ThumbsUp,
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
}: {
  videos: VideoFeedItem[];
  initialIndex?: number;
  lang: Lang;
  loading?: boolean;
  onBack: () => void;
  onOpenCategories: () => void;
  onShare: (vid: VideoFeedItem) => void;
}) {
  const te = lang === "te";
  const t = (en: string, tel: string) => (te ? tel : en);
  const [idx, setIdx] = useState(Math.max(0, Math.min(videos.length - 1, initialIndex)));
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(false);
  const [docHidden, setDocHidden] = useState(false);
  const [showControls, setShowControls] = useState(false);
  const [startY, setStartY] = useState<number | null>(null);
  const videoRef = React.useRef<HTMLVideoElement>(null);

  useEffect(() => {
    setIdx(Math.max(0, Math.min(videos.length - 1, initialIndex)));
    setPaused(false);
  }, [initialIndex, videos.length]);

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

  useEffect(() => {
    if (!showControls) return;
    const timer = window.setTimeout(() => setShowControls(false), 2600);
    return () => window.clearTimeout(timer);
  }, [showControls]);

  const vid = videos[idx];

  const onSwipeStart = (e: React.PointerEvent) => {
    if ((e.target as Element).closest("a,button,iframe")) return;
    setStartY(e.clientY);
  };
  const onSwipeEnd = (e: React.PointerEvent) => {
    if (startY === null) return;
    const dy = e.clientY - startY;
    setStartY(null);
    if (Math.abs(dy) < 55) {
      setShowControls(true);
      if (vid?.playType === "direct_mp4") setPaused((p) => !p);
      return;
    }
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
        <button type="button" onClick={onBack}>
          {t("Back to Home", "హోమ్‌కు వెళ్ళండి")}
        </button>
      </section>
    );
  }

  const pct = videos.length > 0 ? ((idx + 1) / videos.length) * 100 : 0;

  return (
    <section
      className="rn-reels-player"
      onPointerDown={onSwipeStart}
      onPointerUp={onSwipeEnd}
      aria-label={t("News Reels Player", "న్యూస్ రీల్స్ ప్లేయర్")}
    >
      <div className="rn-reel-stage">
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
            className="rn-reel-video"
          />
        ) : (
          <iframe
            key={vid.id}
            src={docHidden ? "" : `${vid.embedUrl}&autoplay=1&mute=${muted ? 1 : 0}`}
            title={vid.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="rn-reel-iframe"
          />
        )}

        {/* Top right brand badge */}
        <div className="rn-reel-top-brand">
          <span style={{ color: "#FF3939" }}>AT</span>
          <span style={{ color: "#FFD000" }}>@</span>
          <span style={{ color: "#06A8E4" }}>Newslo</span>
        </div>

        {/* Transient tap play/mute overlay */}
        {showControls && (
          <div className="rn-reel-transient">
            {vid.playType === "direct_mp4" && (
              <button type="button" onClick={() => setPaused((p) => !p)} aria-label={paused ? "Play" : "Pause"}>
                <Play size={26} fill={paused ? "currentColor" : "none"} />
              </button>
            )}
            <button type="button" onClick={() => setMuted((m) => !m)} aria-label={muted ? "Unmute" : "Mute"}>
              {muted ? <VolumeX size={22} /> : <Volume2 size={22} />}
            </button>
          </div>
        )}

        {/* Lower meta strip */}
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
      </div>

      {/* Fixed black bottom action bar matching 00:54–01:01 */}
      <div className="rn-reel-actions">
        <button type="button" onClick={onBack} aria-label={t("Back", "వెనక్కి")}>
          <ArrowLeft size={21} />
        </button>
        <div className="rn-reel-react-pair">
          <button type="button" disabled aria-label={t("Like", "ఇష్టం")}>
            <ThumbsDown size={19} opacity={0.55} />
          </button>
          <button type="button" disabled aria-label={t("Dislike", "ఇష్టం లేదు")}>
            <ThumbsUp size={19} opacity={0.55} />
          </button>
        </div>
        <button type="button" className="rn-reel-grid-btn" onClick={onOpenCategories} aria-label={t("Categories", "కేటగిరీలు")}>
          <LayoutGrid size={21} />
        </button>
        <button type="button" disabled aria-label={t("Comments", "వ్యాఖ్యలు")}>
          <MessageCircle size={19} opacity={0.55} />
        </button>
        {vid.playType === "youtube" ? (
          <a href={vid.watchUrl} target="_blank" rel="noopener noreferrer" aria-label={t("Watch on YouTube", "యూట్యూబ్‌లో చూడండి")}>
            <ArrowUpRight size={20} />
          </a>
        ) : (
          <button type="button" disabled aria-label={t("More", "మరిన్ని")}>
            <MoreVertical size={19} opacity={0.55} />
          </button>
        )}
        <button type="button" className="rn-reel-share-btn" onClick={() => onShare(vid)} aria-label={t("Share reel", "పంచుకోండి")}>
          <Share2 size={20} />
        </button>
      </div>
    </section>
  );
}
