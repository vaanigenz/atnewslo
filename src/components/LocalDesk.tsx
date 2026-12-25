"use client";
import { useEffect, useState } from "react";
import { ArrowUpRight, BriefcaseBusiness, CalendarDays, Phone, CloudSun } from "lucide-react";
import type { Lang } from "@/lib/types";
import { request, stored, save } from "./reader-data";

type Entry = { id: string; title_en: string; title_te: string; mandal_id?: string };
type Data = {
  jobs: (Entry & {
    org_name: string;
    salary: string;
    qualification: string;
    location: string;
    phone: string;
    last_date?: string;
  })[];
  events: (Entry & { event_date: string; venue: string })[];
  banners: (Entry & { sponsor_name: string; subtitle_en: string; subtitle_te: string; cta_url?: string })[];
  polls: {
    id: string;
    question_en: string;
    question_te: string;
    options: { id: string; label_en: string; label_te: string; votes: number }[];
  }[];
  mandiPrices: { id: string; crop_en: string; crop_te: string; price_label: string; updated_at: string }[];
  config?: {
    is_stream_live: boolean;
    live_stream_title: string;
    live_stream_url: string;
    live_cricket_en: string;
    live_cricket_te: string;
  };
};
function https(url?: string) {
  try {
    return url && new URL(url).protocol === "https:" ? url : undefined;
  } catch {
    return;
  }
}
export function LocalDesk({ lang, mandal, refresh }: { lang: Lang; mandal: string; refresh: number }) {
  const te = lang === "te";
  const [data, set] = useState<Data>();
  const [weather, weatherSet] = useState<{ mandal: string; temperature_c: number }>();
  const [score, setScore] = useState("");
  const [voted, vote] = useState<Record<string, string>>({});
  const [error, failed] = useState(false);
  const [sending, send] = useState(false);
  useEffect(() => {
    const c = new AbortController();
    vote(stored("deskVotes", {}));
    const load = () => {
      if (document.hidden) return;
      request("/api/modules", undefined, c.signal)
        .then(set)
        .catch(() => set(undefined));
      request("/api/cricket", undefined, c.signal)
        .then((d) => setScore(d.live ? (te ? d.tickerTe : d.tickerEn) : ""))
        .catch(() => setScore(""));
      request("/api/weather?mandal=" + (mandal === "all" ? "markapuram" : mandal), undefined, c.signal)
        .then(weatherSet)
        .catch(() => weatherSet(undefined));
    };
    load();
    const timer = setInterval(load, 300000);
    return () => {
      clearInterval(timer);
      c.abort();
    };
  }, [mandal, refresh, te]);
  const near = (e: Entry) => mandal === "all" || !e.mandal_id || e.mandal_id === mandal;
  const jobs =
    data?.jobs.filter((j) => !j.last_date || Date.parse(j.last_date + "T23:59:59+05:30") > Date.now()) || [];
  const events = data?.events.filter((e) => near(e) && Date.parse(e.event_date) > Date.now()) || [];
  const prices = data?.mandiPrices.filter((p) => Date.now() - Date.parse(p.updated_at) < 86400000) || [];
  const banner = data?.banners.find(near);
  const cfg = data?.config;
  const cricket = score || (te ? cfg?.live_cricket_te : cfg?.live_cricket_en);
  const stream = cfg?.is_stream_live && https(cfg.live_stream_url);
  const poll = data?.polls[0];
  useEffect(() => {
    if (!banner) return;
    const node = document.getElementById("deskSponsor");
    if (!node) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          obs.disconnect();
          void request("/api/banners/metric", { bannerId: banner.id, kind: "impression" }).catch(() => {});
        }
      },
      { threshold: 0.5 },
    );
    obs.observe(node);
    return () => obs.disconnect();
  }, [banner?.id]);
  if (!weather && !jobs.length && !events.length && !prices.length && !cricket && !stream && !poll && !banner)
    return null;
  return (
    <section className="desk">
      <h2>{te ? "స్థానిక సమాచారం" : "Around Markapur"}</h2>
      {weather && (
        <div className="row">
          <CloudSun size={20} />
          {weather.mandal} · {Math.round(weather.temperature_c)}°C{" "}
          <a href="https://open-meteo.com/" className="ml-auto text-xs">
            Open-Meteo
          </a>
        </div>
      )}
      {prices.map((p) => (
        <div className="row" key={p.id}>
          {te ? p.crop_te : p.crop_en} · {p.price_label}
          <small>
            {new Date(p.updated_at).toLocaleTimeString("en-IN", {
              timeZone: "Asia/Kolkata",
              timeStyle: "short",
            })}{" "}
            IST
          </small>
        </div>
      ))}
      {jobs.length > 0 && (
        <details>
          <summary>
            <BriefcaseBusiness />
            {te ? "ఉద్యోగాలు" : "Local jobs"} ({jobs.length})
          </summary>
          {jobs.map((j) => (
            <div key={j.id} className="listing">
              <strong>{te ? j.title_te : j.title_en}</strong>
              <p>
                {j.org_name} · {j.location}
              </p>
              <p>
                {j.qualification} · {j.salary}
              </p>
              <a href={"tel:" + j.phone.replace(/[^+0-9]/g, "")}>
                <Phone size={14} /> {j.phone}
              </a>
            </div>
          ))}
        </details>
      )}
      {events.length > 0 && (
        <details>
          <summary>
            <CalendarDays />
            {te ? "కార్యక్రమాలు" : "Upcoming events"} ({events.length})
          </summary>
          {events.map((e) => (
            <div className="listing" key={e.id}>
              <strong>{te ? e.title_te : e.title_en}</strong>
              <p>
                {e.venue} ·{" "}
                {new Date(e.event_date).toLocaleString(te ? "te-IN" : "en-IN", {
                  dateStyle: "medium",
                  timeStyle: "short",
                  timeZone: "Asia/Kolkata",
                })}{" "}
                IST
              </p>
            </div>
          ))}
        </details>
      )}
      {cricket && <p className="row">{cricket}</p>}
      {stream && (
        <a className="row" href={stream} target="_blank" rel="noopener noreferrer">
          {cfg.live_stream_title}
          <ArrowUpRight />
        </a>
      )}
      {poll && (
        <div className="listing">
          <strong>{te ? poll.question_te : poll.question_en}</strong>
          {poll.options.map((o) => (
            <button
              className="row w-full"
              key={o.id}
              disabled={sending || !!voted[poll.id]}
              onClick={async () => {
                send(true);
                failed(false);
                try {
                  const r = await request("/api/polls/vote", { pollId: poll.id, optionId: o.id });
                  const next = { ...voted, [poll.id]: o.id };
                  vote(next);
                  save("deskVotes", next);
                  if (data && Array.isArray(r.options))
                    set({ ...data, polls: [{ ...poll, options: r.options }] });
                } catch {
                  failed(true);
                } finally {
                  send(false);
                }
              }}
            >
              {voted[poll.id] === o.id ? "✓ " : ""}
              {te ? o.label_te : o.label_en}
              {voted[poll.id] && <span>{o.votes}</span>}
            </button>
          ))}
          {error && <p role="alert">{te ? "మళ్ళీ ప్రయత్నించండి" : "Vote failed. Try again."}</p>}
        </div>
      )}
      {banner && (
        <aside className="listing" id="deskSponsor">
          <small>
            {te ? "ప్రకటన" : "Sponsored"} · {banner.sponsor_name}
          </small>
          <p>
            <b>{te ? banner.title_te : banner.title_en}</b>
          </p>
          {te ? banner.subtitle_te : banner.subtitle_en}
          {https(banner.cta_url) && (
            <a
              className="row"
              href={banner.cta_url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                void request("/api/banners/metric", { bannerId: banner.id, kind: "click" }).catch(() => {})
              }
            >
              {te ? "వివరాలు" : "Details"}
              <ArrowUpRight />
            </a>
          )}
        </aside>
      )}
    </section>
  );
}
