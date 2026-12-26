"use client";
import { teluguName } from "@/lib/telugu";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Clock,
  Flag,
  MessageCircle,
  MoreVertical,
  Share2,
  ThumbsDown,
  ThumbsUp,
  Bookmark,
  Expand,
  Square,
  Volume2,
  X,
  EyeOff,
} from "lucide-react";
import type { Article, Lang } from "@/lib/types";
import { toYouTubeEmbedUrl } from "@/lib/video-feeds";
import { title, summary, time, request, stored, save } from "./reader-data";

export type Action = "photo" | "read" | "share" | "report" | "comments";
export function Photo({
  a,
  lang,
  open,
  active = true,
  small = false,
}: {
  a: Article;
  lang: Lang;
  open: () => void;
  active?: boolean;
  small?: boolean;
}) {
  const [bad, setBad] = useState(false);
  const [shown, reveal] = useState(false);
  const te = lang === "te";
  if (a.sensitivityFlag === "pocso_restricted") return null;
  if (!shown && a.sensitivityFlag === "sensitive_blur" && (a.imageUrl || a.videoUrl))
    return small ? null : (
      <button className="reader-photo" onClick={() => reveal(true)}>
        <EyeOff />
        {te ? "సున్నితమైన చిత్రం · చూడండి" : "Sensitive media · Reveal"}
      </button>
    );
  if (bad) return null;
  if (a.videoUrl && !small) {
    const ytEmbed = toYouTubeEmbedUrl(a.videoUrl, false);
    if (ytEmbed) {
      return (
        <div className="reader-photo">
          <iframe
            src={ytEmbed}
            title={title(a, lang)}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            loading="lazy"
            style={{ width: "100%", height: "100%", border: 0 }}
          />
        </div>
      );
    }
    return (
      <div className="reader-photo">
        <video
          controls
          playsInline
          preload="metadata"
          ref={(el) => {
            if (!active) el?.pause();
          }}
          src={a.videoUrl}
          poster={a.imageUrl || undefined}
          onError={() => setBad(true)}
        />
      </div>
    );
  }
  if (!a.imageUrl) return null;
  return (
    <button
      className={small ? "thumb" : "reader-photo"}
      data-photo-tap={small ? undefined : "true"}
      onClick={open}
      aria-label={te ? "పూర్తి చిత్రం" : "View full photo"}
    >
      {!small && (
        <img
          className="photo-fill"
          src={a.imageUrl}
          referrerPolicy={a.slug.startsWith("press:") ? "no-referrer" : undefined}
          draggable={false}
          alt=""
          aria-hidden
        />
      )}
      <img
        src={a.imageUrl}
        alt={title(a, lang)}
        referrerPolicy={a.slug.startsWith("press:") ? "no-referrer" : undefined}
        draggable={false}
        fetchPriority={active ? "high" : "low"}
        onError={() => setBad(true)}
      />
      {!small && (
        <span>
          <Expand size={16} />
        </span>
      )}
    </button>
  );
}
type StoryProps = {
  a: Article;
  active: boolean;
  lang: Lang;
  bookmark: boolean;
  toggle: () => void;
  open: (action: Action) => void;
  large: boolean;
  pageIndex?: number;
  totalCount?: number;
  hasMore?: boolean;
  controlsOpen?: boolean;
};

function WhatsAppGlyph({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.85 9.85 0 0 0 12.04 2Zm0 18.17h-.01a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.24 8.24 0 0 1-1.26-4.4c0-4.54 3.7-8.24 8.25-8.24 2.2 0 4.27.86 5.83 2.42a8.2 8.2 0 0 1 2.41 5.83c0 4.55-3.7 8.25-8.24 8.25Zm4.52-6.18c-.25-.12-1.47-.72-1.69-.8-.23-.08-.39-.12-.56.12-.16.25-.64.8-.79.97-.14.16-.29.18-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.13-.15.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.13-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.23.25-.87.85-.87 2.07s.89 2.4 1.01 2.57c.12.16 1.75 2.67 4.24 3.75.59.26 1.06.41 1.42.52.6.19 1.14.16 1.57.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.15-1.18-.06-.1-.23-.16-.48-.28Z" />
    </svg>
  );
}

export function Story({
  a,
  active,
  lang,
  bookmark,
  toggle,
  open,
  large,
  pageIndex = 0,
  totalCount = 1,
  hasMore = false,
  controlsOpen = false,
}: StoryProps) {
  const te = lang === "te";
  const [reaction, setReaction] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [canSpeak, setCanSpeak] = useState(false);
  const [commentCount, setCommentCount] = useState<number | null>(null);

  useEffect(() => {
    const win = window as unknown as { ATNativeTTS?: { speak: (t: string, l: string) => boolean; stop: () => void } };
    setCanSpeak(Boolean(win.ATNativeTTS) || "speechSynthesis" in window);
  }, []);

  const stopAudio = () => {
    const win = window as unknown as { ATNativeTTS?: { stop: () => void } };
    try {
      win.ATNativeTTS?.stop();
    } catch {
      // Ignore native bridge error
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  };

  // Stop audio readout automatically when leaving card or changing language
  useEffect(() => {
    if (!active && speaking) {
      stopAudio();
      setSpeaking(false);
    }
  }, [active, speaking]);
  useEffect(() => {
    const onDone = () => setSpeaking(false);
    window.addEventListener("at-tts-done", onDone);
    return () => {
      window.removeEventListener("at-tts-done", onDone);
      stopAudio();
    };
  }, []);

  function toggleSpeak() {
    if (typeof window === "undefined") return;
    const win = window as unknown as { ATNativeTTS?: { speak: (t: string, l: string) => boolean; stop: () => void } };
    if (speaking) {
      stopAudio();
      setSpeaking(false);
      return;
    }
    const text = `${title(a, lang)}. ${summary(a, lang)}`.trim();
    const langTag = te ? "te-IN" : "en-IN";
    // 1. Prefer native Android TTS bridge inside Capacitor APK (Android WebView omits window.speechSynthesis)
    if (win.ATNativeTTS) {
      try {
        const started = win.ATNativeTTS.speak(text, langTag);
        if (started) {
          setSpeaking(true);
          return;
        }
      } catch {
        // Fall through to browser speechSynthesis
      }
    }
    // 2. Fallback to browser Web Speech Synthesis (Chrome / iOS Safari)
    if (!("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = langTag;
      utter.rate = 0.96;
      utter.onend = () => setSpeaking(false);
      utter.onerror = () => setSpeaking(false);
      setSpeaking(true);
      window.speechSynthesis.speak(utter);
    } catch {
      setSpeaking(false);
    }
  }
  const [counts, setCounts] = useState({ like: a.likes, dislike: a.dislikes || 0 });
  const isExternal = a.slug.startsWith("press:") && Boolean(a.sourceUrl);
  const isLocal = a.scope === "local" && !isExternal;
  const byline = a.sourceType === "local_reporter" ? a.authorName : a.sourceName;
  const key = "reaction." + a.id;

  useEffect(() => {
    setReaction(stored(key, ""));
    setMoreOpen(false);
  }, [key]);

  useEffect(() => {
    if (!active || isExternal) return;
    const c = new AbortController();
    request("/api/comments?articleId=" + a.id, undefined, c.signal)
      .then((d) => {
        if (!c.signal.aborted && Array.isArray(d?.items)) setCommentCount(d.items.length);
      })
      .catch(() => {});
    return () => c.abort();
  }, [a.id, active, isExternal]);

  async function react(kind: "like" | "dislike") {
    if (busy || isExternal) return;
    setBusy(true);
    setError(false);
    try {
      if (reaction) {
        const { counts: c } = await request("/api/articles/react", { articleId: a.id, kind: "un" + reaction });
        setCounts({ like: c.likes_count, dislike: c.dislikes_count });
        setReaction("");
        save(key, "");
      }
      if (kind !== reaction) {
        const { counts: c } = await request("/api/articles/react", { articleId: a.id, kind });
        setCounts({ like: c.likes_count, dislike: c.dislikes_count });
        setReaction(kind);
        save(key, kind);
      }
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  function handleWhatsApp() {
    const headline = title(a, lang);
    const link = isExternal && a.sourceUrl ? a.sourceUrl : `${window.location.origin}/s/${encodeURIComponent(a.slug)}`;
    const text = `${headline}\n\n${link}\n— AT@NewsLo`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
    if (!isExternal) {
      void request("/api/articles/react", { articleId: a.id, kind: "share" }).catch(() => {});
    }
  }

  const pageLabel = `${pageIndex + 1} ${te ? "/" : "of"} ${totalCount}${hasMore ? "+" : ""}${te ? " పేజీలు" : " Pages"}`;
  const reporterInitial = (byline || "A").trim().charAt(0).toUpperCase();
  const hasPhoto = Boolean(a.imageUrl && a.sensitivityFlag !== "pocso_restricted");

  return (
    <article className={"rn-story" + (large ? " large" : "")}>
      {/* Square-cornered top photo zone (~296px at 384×832) */}
      <div className="rn-story-media">
        <Photo a={a} lang={lang} open={() => open("photo")} active={active} />
        {!hasPhoto && !a.videoUrl && (
          <div className="rn-story-no-media" aria-hidden>
            <span className="rn-wm-row">
              <span className="rn-wm-at">AT</span>
              <span className="rn-wm-amp">@</span>
              <span className="rn-wm-news">News</span>
              <span className="rn-wm-lo">Lo</span>
            </span>
          </div>
        )}

        {/* Bottom photo overlay: AT@Newslo strip OR Local reporter + short link */}
        {!a.videoUrl && (
          <div className={"rn-story-media-bar" + (isLocal ? " local" : "")}>
            {isLocal ? (
              <>
                <div className="rn-reporter-chip">
                  <span className="rn-rep-avatar">{reporterInitial}</span>
                  <span>
                    <strong>{te ? teluguName(byline) : byline}</strong>
                    <small>
                      {a.sourceType === "local_reporter"
                        ? te ? "రిపోర్టర్" : "Reporter"
                        : te ? "ప్రచురణ" : "Source"}
                      {a.mandalNameTe ? `, ${te ? a.mandalNameTe : a.mandalNameEn}` : ""}
                    </small>
                  </span>
                </div>
                <div className="rn-local-right">
                  {a.shortCode && <span className="rn-short-pill">atn.co/{a.shortCode}</span>}
                  <small>{te ? "మార్కాపురం జిల్లా" : "Markapuram (D)"}</small>
                </div>
              </>
            ) : (
              <>
                <span className="rn-brand-chip">
                  <span style={{ color: "#FF3939" }}>AT</span>
                  <span style={{ color: "#FFD000" }}>@</span>
                  <span style={{ color: "#06A8E4" }}>News</span>
                  <span style={{ color: "#FFFFFF" }}>Lo</span>
                </span>
                {a.isBreaking && (
                  <span className="rn-live-chip">
                    {te ? "బ్రేకింగ్" : "BREAKING"}
                  </span>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* White-paper body directly below photograph */}
      <div className="rn-story-body" data-scrollable>
        <h2 className="rn-story-headline">{title(a, lang)}</h2>
        {summary(a, lang) && <p className="rn-story-copy">{summary(a, lang)}</p>}
        {isExternal ? (
          <a
            href={a.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rn-read-source-link"
          >
            {te ? teluguName(byline) : byline} · {te ? "పత్రికలో చదవండి" : "Read at source"} <ArrowUpRight size={14} />
          </a>
        ) : (
          <button type="button" className="rn-read-source-link" onClick={() => open("read")}>
            {te ? teluguName(byline) : byline} · {te ? "పూర్తి వివరాలు" : "Read full story"} <ArrowUpRight size={14} />
          </button>
        )}
      </div>

      {/* Meta footer row: clock + time | Listen audio button | page / total */}
      <div className="rn-story-meta">
        <span>
          <Clock size={12} /> {time(a, lang)}
        </span>
        {canSpeak && (
          <button
            type="button"
            className={"rn-listen-btn" + (speaking ? " is-playing" : "")}
            onClick={toggleSpeak}
            aria-label={speaking ? (te ? "ఆపండి" : "Stop reading") : te ? "వార్త వినండి" : "Listen to story"}
          >
            {speaking ? <Square size={11} fill="currentColor" /> : <Volume2 size={13} />}
            <span>{speaking ? (te ? "ఆపండి" : "Stop") : te ? "వినండి" : "Listen"}</span>
          </button>
        )}
        <span className="tabular">{pageLabel}</span>
      </div>

      {error && (
        <small className="rn-story-err" role="alert">
          {te ? "మళ్ళీ ప్రయత్నించండి" : "Couldn’t save. Try again."}
        </small>
      )}

      {/* White bottom action bar — mathematically centered green WhatsApp button */}
      <div
        className={"rn-story-actions" + (controlsOpen ? " has-bar" : "")}
        data-control
      >
        <div className="rn-act-group left">
          {isExternal ? (
            <a
              href={a.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rn-act-link-pill"
            >
              <ArrowUpRight size={15} />
              <span>{te ? "మూలం" : "Source"}</span>
            </a>
          ) : (
            <>
              <button
                type="button"
                className="rn-act"
                aria-label={te ? "ఇష్టం" : "Like"}
                aria-pressed={reaction === "like"}
                disabled={busy}
                onClick={() => react("like")}
              >
                <ThumbsUp size={19} strokeWidth={1.8} />
                <span>{counts.like || 0}</span>
              </button>
              <button
                type="button"
                className="rn-act"
                aria-label={te ? "ఇష్టం లేదు" : "Dislike"}
                aria-pressed={reaction === "dislike"}
                disabled={busy}
                onClick={() => react("dislike")}
              >
                <ThumbsDown size={19} strokeWidth={1.8} />
                <span>{counts.dislike || 0}</span>
              </button>
            </>
          )}
        </div>

        <button
          type="button"
          className="rn-act-wa"
          onClick={handleWhatsApp}
          aria-label={te ? "వాట్సాప్‌లో షేర్ చేయండి" : "Share on WhatsApp"}
        >
          <span className="rn-wa-circle">
            <WhatsAppGlyph size={22} />
          </span>
          <small>{te ? "షేర్" : "SHARE"}</small>
        </button>

        <div className="rn-act-group right">
          {!isExternal && (
            <button
              type="button"
              className="rn-act"
              aria-label={te ? "వ్యాఖ్యలు" : "Comments"}
              onClick={() => open("comments")}
            >
              <MessageCircle size={19} strokeWidth={1.8} />
              <span>{commentCount ?? 0}</span>
            </button>
          )}
          <div className="rn-more-wrap">
            <button
              type="button"
              className="rn-act"
              aria-label={te ? "మరిన్ని ఎంపికలు" : "More options"}
              aria-expanded={moreOpen}
              onClick={() => setMoreOpen((v) => !v)}
            >
              <MoreVertical size={19} strokeWidth={1.9} />
            </button>
            {moreOpen && (
              <div className="rn-more-menu" onClick={() => setMoreOpen(false)}>
                {!isExternal && (
                  <button type="button" onClick={toggle}>
                    <Bookmark size={15} fill={bookmark ? "currentColor" : "none"} />
                    {bookmark ? (te ? "సేవ్ తీసివేయండి" : "Remove bookmark") : te ? "సేవ్ చేయండి" : "Bookmark"}
                  </button>
                )}
                {!isExternal && (
                  <button type="button" onClick={() => open("report")}>
                    <Flag size={15} /> {te ? "ఫిర్యాదు" : "Report error"}
                  </button>
                )}
                {a.sourceUrl ? (
                  <a href={a.sourceUrl} target="_blank" rel="noopener noreferrer">
                    <ArrowUpRight size={15} /> {te ? "మూల కథనం" : "Original source"}
                  </a>
                ) : (
                  <button type="button" onClick={() => open("read")}>
                    <ArrowUpRight size={15} /> {te ? "పూర్తి కథనం" : "Full details"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const url =
                      isExternal && a.sourceUrl
                        ? a.sourceUrl
                        : `${window.location.origin}/?story=${encodeURIComponent(a.slug)}`;
                    navigator.clipboard?.writeText(url).catch(() => {});
                  }}
                >
                  <Share2 size={15} /> {te ? "లింక్ కాపీ చేయండి" : "Copy link"}
                </button>
              </div>
            )}
          </div>
          <button
            type="button"
            className="rn-act rn-act-share"
            aria-label={te ? "షేర్ కార్డ్" : "Share"}
            onClick={() => open("share")}
          >
            <Share2 size={20} strokeWidth={2} />
          </button>
        </div>
      </div>
    </article>
  );
}
export function Dialog({
  label,
  close,
  children,
}: {
  label: string;
  close: () => void;
  children: React.ReactNode;
}) {
  return (
    <dialog
      className="sheet"
      aria-label={label}
      ref={(el) => {
        if (el && !el.open) el.showModal();
      }}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div>
        <div className="sheet-head">
          <strong>{label}</strong>
          <button aria-label={/[ఀ-౿]/.test(label) ? "మూసివేయండి" : "Close"} onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
type Comment = {
  id: string;
  body: string;
  author_name: string;
  created_at: string;
  parent_id?: string | null;
  likes_count?: number;
};
export function Feedback({ a, lang, report }: { a: Article; lang: Lang; report: boolean }) {
  const [list, set] = useState<Comment[]>([]);
  const [body, change] = useState("");
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const [error, fail] = useState(false);
  const [busy, send] = useState(false);
  const [receipt, done] = useState("");
  const [reload, retry] = useState(0);
  const te = lang === "te";
  useEffect(() => {
    if (report) return;
    const c = new AbortController();
    request("/api/comments?articleId=" + a.id, undefined, c.signal)
      .then((d) => set(d.items))
      .catch(() => {
        if (!c.signal.aborted) fail(true);
      });
    return () => c.abort();
  }, [a.id, report, reload]);
  if (receipt)
    return (
      <p role="status">
        {te ? "ఫిర్యాదు అందింది" : "Report received"} · {receipt}
      </p>
    );
  const topLevel = list.filter((c) => !c.parent_id);
  const repliesByParent = new Map<string, Comment[]>();
  for (const c of list) {
    if (!c.parent_id) continue;
    const arr = repliesByParent.get(c.parent_id) || [];
    arr.push(c);
    repliesByParent.set(c.parent_id, arr);
  }
  return (
    <>
      {!report && replyTo && (
        <div className="reply-banner">
          <small>
            {te ? "సమాధానం:" : "Replying to"}{" "}
            <b>{te && replyTo.author_name === "Reader" ? "పాఠకుడు" : replyTo.author_name}</b>
          </small>
          <button type="button" onClick={() => setReplyTo(null)}>
            <X size={14} />
          </button>
        </div>
      )}
      <form
        className="feedback"
        onSubmit={async (e) => {
          e.preventDefault();
          send(true);
          fail(false);
          try {
            const r = await request(report ? "/api/reports" : "/api/comments", {
              articleId: a.id,
              ...(report
                ? { reason: body.trim() }
                : {
                    body: body.trim(),
                    ...(replyTo ? { parentId: replyTo.id } : {})
                  }),
            });
            if (report) done(r.id);
            else {
              set((old) => [r.item, ...old]);
              change("");
              setReplyTo(null);
            }
          } catch {
            fail(true);
          } finally {
            send(false);
          }
        }}
      >
        <textarea
          required
          aria-label={te ? (report ? "కారణం" : "వ్యాఖ్య") : report ? "Reason" : "Comment"}
          minLength={report ? 3 : 1}
          maxLength={report ? 200 : 600}
          value={body}
          onChange={(e) => change(e.target.value)}
          placeholder={
            report
              ? te
                ? "ఏమి తప్పుగా ఉంది?"
                : "What needs correcting?"
              : replyTo
                ? te
                  ? "మీ సమాధానం రాయండి"
                  : "Write a reply"
                : te
                  ? "మీ అభిప్రాయం"
                  : "Write a comment"
          }
        />
        <button className="gold" disabled={busy || body.trim().length < (report ? 3 : 1)}>
          {te ? "పంపండి" : "Send"}
        </button>
      </form>
      {error && (
        <p role="alert">
          {te ? "కనెక్షన్ తనిఖీ చేయండి" : "Couldn’t connect. Your text is still here."}{" "}
          {!report && (
            <button
              onClick={() => {
                fail(false);
                retry((n) => n + 1);
              }}
            >
              {te ? "మళ్ళీ ప్రయత్నించండి" : "Retry"}
            </button>
          )}
        </p>
      )}
      {topLevel.map((c) => {
        const replies = repliesByParent.get(c.id) || [];
        return (
          <div className="listing" key={c.id}>
            <small>
              {te && c.author_name === "Reader" ? "పాఠకుడు" : c.author_name} ·{" "}
              {new Date(c.created_at).toLocaleDateString(te ? "te-IN" : "en-IN")}
            </small>
            <p>{c.body}</p>
            {!report && (
              <button type="button" className="reply-btn" onClick={() => setReplyTo(c)}>
                {te ? "సమాధానం" : "Reply"}
              </button>
            )}
            {replies.length > 0 && (
              <div className="reply-thread">
                {replies.map((r) => (
                  <div className="reply-item" key={r.id}>
                    <small>
                      {te && r.author_name === "Reader" ? "పాఠకుడు" : r.author_name} ·{" "}
                      {new Date(r.created_at).toLocaleDateString(te ? "te-IN" : "en-IN")}
                    </small>
                    <p>{r.body}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}
