"use client";
import { teluguName } from "@/lib/telugu";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Flag,
  MessageCircle,
  Share2,
  ThumbsDown,
  ThumbsUp,
  Bookmark,
  Expand,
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
};
export function Story({ a, active, lang, bookmark, toggle, open, large }: StoryProps) {
  const te = lang === "te";
  const [reaction, setReaction] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [counts, setCounts] = useState({ like: a.likes, dislike: a.dislikes || 0 });
  const [cardMode, setCardMode] = useState(false);
  const canFull = Boolean(a.imageUrl && !a.videoUrl && a.sensitivityFlag === "normal");
  const isFull = canFull && !cardMode;
  const isExternal = a.slug.startsWith("press:") && Boolean(a.sourceUrl);
  const byline = a.sourceType === "local_reporter" ? a.authorName : a.sourceName;
  const key = "reaction." + a.id;
  useEffect(() => {
    setReaction(stored(key, ""));
  }, [key]);
  async function react(kind: "like" | "dislike") {
    if (busy) return;
    setBusy(true);
    setError(false);
    try {
      if (reaction) {
        const { counts } = await request("/api/articles/react", { articleId: a.id, kind: "un" + reaction });
        setCounts({ like: counts.likes_count, dislike: counts.dislikes_count });
        setReaction("");
        save(key, "");
      }
      if (kind !== reaction) {
        const { counts } = await request("/api/articles/react", { articleId: a.id, kind });
        setCounts({ like: counts.likes_count, dislike: counts.dislikes_count });
        setReaction(kind);
        save(key, kind);
      }
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className={"story" + (large ? " large" : "") + (isFull ? " fullbleed" : "")}>
      <Photo a={a} lang={lang} open={() => open("photo")} active={active} />
      {canFull && (
        <button
          type="button"
          className="view-mode-btn"
          data-control
          onClick={() => setCardMode((v) => !v)}
        >
          {isFull ? (te ? "కార్డ్ వీక్షణ" : "Card view") : te ? "పూర్తి చిత్రం" : "Full photo"}
        </button>
      )}
      {a.shortCode && a.imageUrl && !a.videoUrl && a.sensitivityFlag === "normal" && (
        <div className="story-code">
          AT@NewsLo <b>{a.shortCode}</b>
        </div>
      )}
      {isExternal ? (
        <a
          className="copy"
          href={a.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          style={{ textDecoration: "none" }}
        >
          <span className="kicker">
            {te ? a.mandalNameTe : a.mandalNameEn} · {time(a, lang)}
          </span>
          <strong>{title(a, lang)}</strong>
          <span className="summary">{summary(a, lang)}</span>
        </a>
      ) : (
        <button className="copy" onClick={() => open("read")}>
          <span className="kicker">
            {a.isBreaking && <b>{te ? "బ్రేకింగ్" : "Breaking"}</b>}
            {te ? a.mandalNameTe : a.mandalNameEn} · {time(a, lang)}
          </span>
          <strong>{title(a, lang)}</strong>
          <span className="summary">{summary(a, lang)}</span>
        </button>
      )}
      <div className="source">
        <span>{te ? teluguName(byline) : byline}</span>
        {isExternal ? (
          <a href={a.sourceUrl} target="_blank" rel="noopener noreferrer">
            {te ? "పత్రికలో చదవండి" : "Read in press"} <ArrowUpRight size={15} />
          </a>
        ) : (
          <button onClick={() => open("read")}>
            {te ? "పూర్తి వార్త" : "Read full story"} <ArrowUpRight size={15} />
          </button>
        )}
      </div>
      {error && <small role="alert">{te ? "మళ్ళీ ప్రయత్నించండి" : "Couldn’t save. Try again."}</small>}
      {!isExternal && (
        <div className="actions" data-control>
        <button
          aria-label={te ? "ఇష్టం" : "Like"}
          aria-pressed={reaction === "like"}
          disabled={busy}
          onClick={() => react("like")}
        >
          <ThumbsUp />
          {counts.like || ""}
        </button>
        <button
          aria-label={te ? "ఇష్టం లేదు" : "Dislike"}
          aria-pressed={reaction === "dislike"}
          disabled={busy}
          onClick={() => react("dislike")}
        >
          <ThumbsDown />
          {counts.dislike || ""}
        </button>
        <button aria-label={te ? "వ్యాఖ్యలు" : "Comments"} onClick={() => open("comments")}>
          <MessageCircle />
        </button>
        <button aria-label={te ? "సేవ్" : "Bookmark"} aria-pressed={bookmark} onClick={toggle}>
          <Bookmark fill={bookmark ? "currentColor" : "none"} />
        </button>
        <button aria-label={te ? "ఫిర్యాదు" : "Report"} onClick={() => open("report")}>
          <Flag />
        </button>
        <button className="send" aria-label={te ? "పంచుకోండి" : "Share"} onClick={() => open("share")}>
          <Share2 />
        </button>
        </div>
      )}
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
