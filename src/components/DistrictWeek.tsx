"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, MapPin, RefreshCw } from "lucide-react";
import type { Article, Lang } from "@/lib/types";
import type { DistrictLink } from "@/lib/rss-parser";
import { title } from "./reader-data";

const day = 86400000,
  ist = 19800000;
const dateKey = (ms: number) => Math.floor((ms + ist) / day);

type Props = {
  lang: Lang;
  place: string;
  lite: boolean;
  items: Article[];
  links: DistrictLink[];
  busy: boolean;
  checkedAt: number;
  error: boolean;
  retry: () => void;
  pick: () => void;
  open: (story: Article) => void;
  loadMore?: () => void;
};
type Row = {
  id: string;
  timestamp: number;
  headline: string;
  photo?: string;
  source: string;
  url?: string;
  story?: Article;
};

export function DistrictWeek({
  lang,
  place,
  lite,
  items,
  links,
  busy,
  checkedAt,
  error,
  retry,
  pick,
  open,
  loadMore,
}: Props) {
  const [today, setToday] = useState(() => dateKey(Date.now()));
  const [selected, choose] = useState<number>();
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const update = () => setToday(dateKey(Date.now()));
    const timer = setInterval(update, 60000);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  const te = lang === "te";
  const t = (en: string, tel: string) => (te ? tel : en);
  const locale = te ? "te-IN" : "en-IN";
  const clock = (ms: number) =>
    new Date(ms).toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
  const date = (key: number) =>
    new Date(key * day).toLocaleDateString(locale, {
      day: "numeric",
      month: "short",
      timeZone: "Asia/Kolkata",
    });
  const days = Array.from({ length: 7 }, (_, i) => today - i);
  const active = selected !== undefined && days.includes(selected) ? selected : undefined;
  const rows: Row[] = [
    ...items.map((story) => ({
      id: story.id,
      timestamp: Date.parse(story.publishedISO || ""),
      headline: title(story, lang),
      photo: story.sensitivityFlag === "normal" ? story.imageUrl : undefined,
      source: "AT@NewsLo",
      story,
    })),
    ...links.map((x) => ({
      id: x.url,
      timestamp: Date.parse(x.published),
      headline: x.headline,
      photo: x.imageUrl,
      source: x.outlet,
      url: x.url,
    })),
  ];
  const groups = days
    .filter((d) => active === undefined || d === active)
    .map((d) => ({
      d,
      list: rows
        .filter((x) => dateKey(x.timestamp) === d && x.timestamp <= Date.now())
        .sort((a, b) => b.timestamp - a.timestamp),
    }))
    .filter((g) => g.list.length);
  const select = (key?: number) => {
    choose(key);
    scroller.current?.scrollTo(0, 0);
  };
  return (
    <section className="district-week">
      <div className="week-bar">
        <button onClick={pick}>
          <MapPin size={15} />
          {place}
        </button>
        <button
          onClick={retry}
          disabled={busy}
          aria-label={t("Refresh local news", "స్థానిక వార్తలు నవీకరించండి")}
        >
          {checkedAt > 0 ? t("Checked ", "తనిఖీ ") + clock(checkedAt) : t("Refresh", "రిఫ్రెష్")}{" "}
          <RefreshCw size={15} className={busy ? "animate-spin" : ""} />
        </button>
      </div>
      <div className="topics no-scrollbar">
        <button aria-pressed={active === undefined} onClick={() => select()}>
          {t("Last 7 days", "గత 7 రోజులు")}
        </button>
        {days.map((key, i) => (
          <button key={key} aria-pressed={active === key} onClick={() => select(key)}>
            {i === 0 ? t("Today", "ఈరోజు") : date(key)}
          </button>
        ))}
      </div>
      <div ref={scroller} className="home no-scrollbar">
        {error && (
          <p className="press-info" role="status">
            {t(
              "Some sources could not refresh. Retry above.",
              "కొన్ని వార్తలు నవీకరించలేకపోయాం. పైన మళ్లీ ప్రయత్నించండి.",
            )}
          </p>
        )}
        {!groups.length && (
          <div className="no-jobs" role="status">
            {busy
              ? t("Checking local news…", "స్థానిక వార్తలు వెతుకుతున్నాం…")
              : error
                ? t("News unavailable", "వార్తలు అందుబాటులో లేవు")
                : t("No local reports for these dates", "ఈ తేదీల్లో స్థానిక వార్తలు లేవు")}
            {active !== undefined && (
              <button onClick={() => select()}>{t("Show all 7 days", "గత 7 రోజుల వార్తలు")}</button>
            )}
          </div>
        )}
        {groups.map(({ d, list }) => (
          <section key={d} className="week-group">
            <h2>
              {date(d)} ·{" "}
              {new Date(d * day).toLocaleDateString(locale, { weekday: "long", timeZone: "Asia/Kolkata" })}
            </h2>
            {list.map((row) => {
              const content = (
                <>
                  {row.photo && !lite && (
                    <img
                      alt=""
                      src={row.photo}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      onError={(e) => (e.currentTarget.hidden = true)}
                    />
                  )}
                  <span>
                    <small>
                      {row.source} ·{" "}
                      <time dateTime={new Date(row.timestamp).toISOString()}>{clock(row.timestamp)}</time>
                    </small>
                    <strong>{row.headline}</strong>
                    {row.url && (
                      <em>
                        {t("Read at publisher", "పత్రికలో చదవండి")} <ArrowUpRight size={15} />
                      </em>
                    )}
                  </span>
                </>
              );
              const story = row.story;
              return story ? (
                <button className="district-card" key={row.id} onClick={() => open(story)}>
                  {content}
                </button>
              ) : (
                <a
                  className="district-card"
                  key={row.id}
                  href={row.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {content}
                </a>
              );
            })}
          </section>
        ))}
        {loadMore && (
          <button className="row" disabled={busy} onClick={loadMore}>
            {t("Load more local reports", "మరిన్ని స్థానిక వార్తలు")}
          </button>
        )}
      </div>
    </section>
  );
}
