"use client";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  BriefcaseBusiness,
  Search,
  ShieldAlert,
  Phone,
  CloudSun,
  MessageCircle,
  MapPin,
  RefreshCw,
  ChevronRight,
} from "lucide-react";
import dynamic from "next/dynamic";
import { isTelugu } from "@/lib/telugu";
import { MARKAPUR_MANDALS } from "@/lib/markapur-data";
import type { Lang } from "@/lib/types";
import { request, stored, save } from "./reader-data";

const Calendar = dynamic(() => import("./LocalCalendar"), { ssr: false });
const categories = {
  All: "అన్నీ",
  Govt: "ప్రభుత్వం",
  Sales: "సేల్స్",
  Automobile: "ఆటోమొబైల్",
  Medical: "వైద్యం",
  Pharmacy: "ఫార్మసీ",
};
type Entry = { id: string; title_en: string; title_te: string; mandal_id?: string };
type Data = {
  jobs: (Entry & {
    category: keyof typeof categories;
    created_at: string;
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
type CricketMatch = {
  id: string;
  name: string;
  matchType: string;
  status: string;
  summary: string;
  isLive: boolean;
};
type WeatherData = {
  mandal: string;
  temperature_c: number;
  wind_kmh?: number | null;
  humidity_pct?: number | null;
  max_c?: number | null;
  min_c?: number | null;
  rain_chance_pct?: number | null;
  condition_en?: string;
  condition_te?: string;
  alert_en?: string | null;
  alert_te?: string | null;
};

const VERIFIED_HELPLINES: Array<{ num: string; en: string; te: string }> = [
  { num: "112", en: "All Emergency", te: "జాతీయ అత్యవసర" },
  { num: "108", en: "Ambulance", te: "అంబులెన్స్" },
  { num: "100", en: "Police", te: "పోలీస్" },
  { num: "101", en: "Fire Service", te: "అగ్నిమాపక" },
  { num: "1912", en: "Power / Electricity", te: "విద్యుత్ ఫిర్యాదు" },
  { num: "104", en: "Health Helpline", te: "ఆరోగ్య సహాయం" },
  { num: "181", en: "Women Helpline", te: "మహిళా సహాయం" },
  { num: "1098", en: "Child Helpline", te: "బాలల సహాయం" },
  { num: "1930", en: "Cyber Crime", te: "సైబర్ క్రైమ్" },
];
function https(url?: string) {
  try {
    return url && new URL(url).protocol === "https:" ? url : undefined;
  } catch {
    return;
  }
}
export function LocalDesk({
  lang,
  mandal,
  refresh,
  place,
  pick,
  news,
  videos,
  retry,
  initialTab = 0,
}: {
  lang: Lang;
  mandal: string;
  refresh: number;
  place: string;
  pick: () => void;
  news: () => void;
  videos: () => void;
  retry: () => void;
  initialTab?: number;
}) {
  const [tab, select] = useState(initialTab);
  useEffect(() => {
    select(initialTab);
  }, [initialTab]);
  const [category, filter] = useState("All");
  const [loading, pending] = useState(true);
  const [offline, fail] = useState(false);
  const te = lang === "te";
  const [data, set] = useState<Data>();
  const [weather, weatherSet] = useState<WeatherData>();
  const [score, setScore] = useState("");
  const [matches, setMatches] = useState<CricketMatch[]>([]);
  const [liveLoading, setLiveLoading] = useState(false);
  const [livePulse, setLivePulse] = useState(0);
  const [voted, vote] = useState<Record<string, string>>({});
  const [error, failed] = useState(false);
  const [sending, send] = useState(false);
  useEffect(() => {
    const c = new AbortController();
    fail(false);
    pending(true);
    vote(stored("deskVotes", {}));
    const load = () => {
      if (document.hidden) return;
      request("/api/modules", undefined, c.signal)
        .then((d) => {
          if (!c.signal.aborted) {
            set(d);
            fail(false);
          }
        })
        .catch(() => {
          if (!c.signal.aborted) {
            set(undefined);
            fail(true);
          }
        })
        .finally(() => {
          if (!c.signal.aborted) pending(false);
        });
    };
    load();
    document.addEventListener("visibilitychange", load);
    const timer = setInterval(load, 300000);
    return () => {
      document.removeEventListener("visibilitychange", load);
      clearInterval(timer);
      c.abort();
    };
  }, [refresh]);
  const hasLiveCricketRef = useRef(false);
  hasLiveCricketRef.current = matches.some((m) => m.isLive);
  const lastLiveFetchRef = useRef(0);
  useEffect(() => {
    if (tab !== 2) return;
    const c = new AbortController();
    const load = () => {
      if (document.hidden) return;
      lastLiveFetchRef.current = Date.now();
      setLiveLoading(true);
      Promise.allSettled([
        request("/api/cricket", undefined, c.signal).then((d) => {
          if (c.signal.aborted) return;
          setScore(d.live ? (te ? d.tickerTe : d.tickerEn) : "");
          setMatches(Array.isArray(d.matches) ? (d.matches as CricketMatch[]) : []);
          setLivePulse((n) => n + 1);
        }),
        request("/api/weather?mandal=" + (mandal === "all" ? "markapuram" : mandal), undefined, c.signal).then(
          (w) => {
            if (!c.signal.aborted) weatherSet(w as WeatherData);
          },
        ),
      ]).finally(() => {
        if (!c.signal.aborted) setLiveLoading(false);
      });
    };
    load();
    document.addEventListener("visibilitychange", load);
    const timer = setInterval(() => {
      const waitMs = hasLiveCricketRef.current ? 60_000 : 180_000;
      if (Date.now() - lastLiveFetchRef.current >= waitMs) load();
    }, 30_000);
    return () => {
      document.removeEventListener("visibilitychange", load);
      clearInterval(timer);
      c.abort();
    };
  }, [mandal, refresh, te, tab]);
  const near = (e: Entry) => mandal === "all" || !e.mandal_id || e.mandal_id === mandal;
  const [keyword, setKeyword] = useState("");
  const jobs =
    data?.jobs.filter(
      (j) =>
        near(j) &&
        !/\b(sample|demo)\b/i.test([j.org_name, j.title_en, j.title_te].join(" ")) &&
        (!te || isTelugu(j.title_te)) &&
        (!j.last_date || Date.parse(j.last_date + "T23:59:59+05:30") > Date.now()),
    ) || [];
  const filteredJobs = jobs.filter(
    (j) =>
      (category === "All" || j.category === category) &&
      [
        j.title_en,
        j.title_te,
        j.org_name,
        j.location,
        j.qualification,
        MARKAPUR_MANDALS.find((m) => m.nameEn.toLowerCase() === j.location.toLowerCase())?.nameTe,
      ]
        .join(" ")
        .toLowerCase()
        .includes(keyword.trim().toLowerCase()),
  );
  const events =
    data?.events.filter(
      (e) => (!te || isTelugu(e.title_te)) && near(e) && Date.parse(e.event_date) > Date.now(),
    ) || [];
  const prices = data?.mandiPrices.filter((p) => Date.now() - Date.parse(p.updated_at) < 86400000) || [];
  const banner = data?.banners.find(
    (b) => near(b) && (!te || (isTelugu(b.title_te) && (!b.subtitle_te || isTelugu(b.subtitle_te)))),
  );
  const cfg = data?.config;
  const ticker = score || (te ? cfg?.live_cricket_te : cfg?.live_cricket_en);
  const cricket = te && !isTelugu(ticker) ? "" : ticker;
  const stream = cfg?.is_stream_live && https(cfg.live_stream_url);
  const poll = data?.polls.find(
    (p) => !te || (isTelugu(p.question_te) && p.options.every((o) => isTelugu(o.label_te))),
  );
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
  }, [banner?.id, tab]);
  const tabs = te
    ? ["ఉద్యోగాలు", "పంచాంగం & రాశి", "లైవ్ & వేడుకలు"]
    : ["Jobs", "Calendar & Rasi", "Live & Events"];
  return (
    <section className="desk">
      <div className="desk-tabs">
        {tabs.map((text, i) => (
          <button key={i} aria-pressed={i === tab} onClick={() => select(i)}>
            {text}
          </button>
        ))}
      </div>
      <div className="desk-content no-scrollbar" key={tab}>
        {tab === 0 && (
          <>
            <label className="job-search">
              <Search size={19} />
              <input
                type="search"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                maxLength={90}
                placeholder={te ? "ఉద్యోగం, సంస్థ లేదా మండలం వెతకండి" : "Role, company or mandal"}
                aria-label={te ? "ఉద్యోగాల శోధన" : "Search jobs"}
              />
            </label>
            <div className="job-filter no-scrollbar">
              {Object.entries(categories).map(([key, tel]) => (
                <button key={key} aria-pressed={category === key} onClick={() => filter(key)}>
                  {te ? tel : key}
                </button>
              ))}
            </div>
            <p className="job-warning">
              <ShieldAlert size={19} />
              {te
                ? "ఉద్యోగం కోసం డబ్బు చెల్లించవద్దు. వెళ్లే ముందు యజమానిని నేరుగా సంప్రదించండి."
                : "Never pay money for jobs. Verify directly with the employer before visiting."}
            </p>
            {!filteredJobs.length && !offline && (
              <div className="no-jobs" role="status">
                <BriefcaseBusiness size={26} />
                <strong>
                  {loading
                    ? te
                      ? "ఉద్యోగాలు వెతుకుతున్నాం…"
                      : "Checking active listings…"
                    : jobs.length
                      ? te
                        ? "ఫలితాలు లేవు"
                        : "No matching jobs"
                      : te
                        ? "ప్రస్తుతం కొత్త ఉద్యోగ ప్రకటనలు లేవు"
                        : "No active job listings right now"}
                </strong>
                {loading ? (
                  <RefreshCw size={17} className="animate-spin" />
                ) : jobs.length > 0 ? (
                  <button
                    onClick={() => {
                      filter("All");
                      setKeyword("");
                    }}
                  >
                    {te ? "అన్ని ఉద్యోగాలు" : "Clear filters"}
                  </button>
                ) : (
                  <button onClick={retry}>
                    <RefreshCw size={15} /> {te ? "మళ్లీ తనిఖీ చేయండి" : "Check again"}
                  </button>
                )}
              </div>
            )}
            {filteredJobs.map((j) => {
              const digits = (j.phone || "").replace(/\D/g, "");
              const mobile = /^(91)?[6-9]\d{9}$/.test(digits);
              const phone = mobile
                ? "+91" + digits.slice(-10)
                : /^\+?[\d ()-]+$/.test(j.phone) && digits.length >= 8 && digits.length <= 15
                  ? j.phone.replace(/[^+0-9]/g, "")
                  : "";
              return (
                <article className="job" key={j.id}>
                  <div className="job-main">
                    <b>{j.org_name.slice(0, 2).toUpperCase()}</b>
                    <div>
                      <small>
                        {te ? categories[j.category] || "ఉద్యోగాలు" : j.category} ·{" "}
                        {new Date(j.created_at).toLocaleDateString(te ? "te-IN" : "en-IN", {
                          day: "numeric",
                          month: "short",
                          timeZone: "Asia/Kolkata",
                        })}
                      </small>
                      <h3>{te ? j.title_te : j.title_en}</h3>
                      <p>
                        {j.org_name} · {j.location}
                      </p>
                      {j.qualification && <p>{j.qualification}</p>}
                      <strong>{j.salary}</strong>
                    </div>
                  </div>
                  {phone && (
                    <div className="job-links">
                      <a href={"tel:" + phone}>
                        <Phone size={18} /> {te ? "కాల్ చేయండి" : "Call now"}
                      </a>
                      {mobile && (
                        <a
                          aria-label={te ? "వాట్సాప్" : "WhatsApp"}
                          target="_blank"
                          rel="noopener noreferrer"
                          href={"https://wa.me/" + phone.slice(1)}
                        >
                          <MessageCircle size={21} />
                        </a>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
            <h2>{te ? "అధికారిక ఉద్యోగ వెబ్‌సైట్లు" : "Official job portals"}</h2>
            <div className="pref-list">
              <a className="row" href="https://www.ncs.gov.in/" target="_blank" rel="noopener noreferrer">
                {te ? "జాతీయ కెరీర్ సేవ" : "National Career Service"}
                <ArrowUpRight size={17} />
              </a>
              <a className="row" href="https://psc.ap.gov.in/" target="_blank" rel="noopener noreferrer">
                {te ? "ఆంధ్రప్రదేశ్ పబ్లిక్ సర్వీస్ కమిషన్" : "Andhra Pradesh Public Service Commission"}
                <ArrowUpRight size={17} />
              </a>
            </div>
          </>
        )}
        {tab === 1 && <Calendar te={te} mandal={mandal} />}
        {offline && tab !== 1 && (
          <button className="row" onClick={retry}>
            {te ? "సమాచారం అందలేదు. మళ్లీ ప్రయత్నించండి" : "Listings unavailable. Retry"}
            <RefreshCw size={16} />
          </button>
        )}
        {tab === 2 && (
          <>
            <div className="pref-list">
              <button className="row" onClick={news}>
                {te ? "మార్కాపురం వార్తలు" : "Markapur news"}
                <ChevronRight size={17} />
              </button>
              <button className="row" onClick={videos}>
                {te ? "వీడియోలు" : "Videos"}
                <ChevronRight size={17} />
              </button>
              {weather && (
                <div className="rn-weather-card">
                  <div className="rn-weather-left">
                    <span className="rn-weather-ic" aria-hidden>
                      <CloudSun size={24} />
                    </span>
                    <div>
                      <small>
                        {te
                          ? MARKAPUR_MANDALS.find((m) => m.nameEn === weather.mandal)?.nameTe || "మార్కాపురం"
                          : weather.mandal}
                      </small>
                      <strong>
                        {Math.round(weather.temperature_c)}
                        {te ? "°సె." : "°C"}
                      </strong>
                      {(weather.condition_te || weather.condition_en) && (
                        <small style={{ display: "block", fontSize: 11, opacity: 0.85 }}>
                          {te ? weather.condition_te : weather.condition_en}
                        </small>
                      )}
                    </div>
                  </div>
                  <div className="rn-weather-right">
                    {typeof weather.max_c === "number" && typeof weather.min_c === "number" && (
                      <span>
                        {Math.round(weather.min_c)}°–{Math.round(weather.max_c)}°
                      </span>
                    )}
                    {typeof weather.rain_chance_pct === "number" && (
                      <span>
                        {te ? "వర్షం" : "Rain"} {weather.rain_chance_pct}%
                      </span>
                    )}
                    {typeof weather.humidity_pct === "number" && (
                      <span>
                        {te ? "తేమ" : "Humidity"} {Math.round(weather.humidity_pct)}%
                      </span>
                    )}
                    {typeof weather.wind_kmh === "number" && (
                      <span>
                        {te ? "గాలి" : "Wind"} {Math.round(weather.wind_kmh)} km/h
                      </span>
                    )}
                    <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">
                      {te ? "ఓపెన్ మెటియో" : "Open-Meteo"}
                    </a>
                  </div>
                </div>
              )}
              {weather && (weather.alert_en || weather.alert_te) && (
                <div className="rn-weather-alert" role="status">
                  {te ? weather.alert_te : weather.alert_en}
                </div>
              )}
              {prices.map((p) => (
                <div className="row" key={p.id}>
                  {te ? p.crop_te : p.crop_en} · {p.price_label}
                  <small>
                    {new Date(p.updated_at).toLocaleTimeString(te ? "te-IN" : "en-IN", {
                      hour12: !te,
                      timeZone: "Asia/Kolkata",
                      timeStyle: "short",
                    })}{" "}
                    {te ? "భారత కాలమానం" : "IST"}
                  </small>
                </div>
              ))}
            </div>
            <h2>{te ? "రాబోయే కార్యక్రమాలు" : "Upcoming events"}</h2>
            {loading && <p role="status">{te ? "సమాచారం పొందుతున్నాం…" : "Checking events…"}</p>}
            {!loading && !events.length && data && (
              <p className="listing">
                {te ? "ప్రస్తుతానికి కార్యక్రమాల సమాచారం లేదు" : "No upcoming events listed"}
              </p>
            )}
            {events.map((e) => (
              <div className="listing" key={e.id}>
                <strong>{te ? e.title_te : e.title_en}</strong>
                <p>
                  {e.venue} ·{" "}
                  {new Date(e.event_date).toLocaleString(te ? "te-IN" : "en-IN", {
                    hour12: !te,
                    dateStyle: "medium",
                    timeStyle: "short",
                    timeZone: "Asia/Kolkata",
                  })}{" "}
                  {te ? "భారత కాలమానం" : "IST"}
                </p>
              </div>
            ))}
            {(liveLoading || matches.length > 0 || cricket) && (
              <div className="rn-cricket-board" key={livePulse}>
                <div className="rn-cric-head">
                  <span className="rn-cric-badge">
                    <i className={matches.some((m) => m.isLive) ? "live-dot" : "result-dot"} aria-hidden />
                    {matches.some((m) => m.isLive)
                      ? te ? "లైవ్ క్రికెట్" : "LIVE CRICKET"
                      : te ? "క్రికెట్ స్కోర్" : "CRICKET"}
                  </span>
                  <button
                    type="button"
                    className="rn-cric-refresh"
                    onClick={retry}
                    aria-label={te ? "స్కోర్ రిఫ్రెష్" : "Refresh scores"}
                  >
                    <RefreshCw size={14} className={liveLoading ? "animate-spin" : ""} />
                  </button>
                </div>

                {liveLoading && matches.length === 0 && !cricket ? (
                  <div className="rn-cric-skel">
                    <div />
                    <div className="short" />
                  </div>
                ) : matches.length > 0 ? (
                  <div className="rn-cric-list">
                    {matches.slice(0, 3).map((m) => (
                      <div key={m.id} className="rn-cric-match">
                        <div className="rn-cric-top">
                          <strong>{m.name}</strong>
                          <span className={m.isLive ? "rn-cric-pill live" : "rn-cric-pill"}>
                            {m.matchType || (m.isLive ? "LIVE" : "DONE")}
                          </span>
                        </div>
                        {m.summary && (
                          <div className="rn-cric-scores">
                            {m.summary.split(" · ").map((part, idx) => (
                              <span key={idx} className="rn-cric-inning">
                                {part}
                              </span>
                            ))}
                          </div>
                        )}
                        {m.status && <small className="rn-cric-status">{m.status}</small>}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="rn-cric-fallback">{cricket}</p>
                )}
              </div>
            )}
            {stream && (
              <a className="row" href={stream} target="_blank" rel="noopener noreferrer">
                {te && !isTelugu(cfg.live_stream_title) ? "ప్రత్యక్ష ప్రసారం" : cfg.live_stream_title}
                <ArrowUpRight />
              </a>
            )}
            <h2>{te ? "అత్యవసర సహాయ నంబర్లు (టోల్-ఫ్రీ)" : "Emergency Helplines (Toll-Free)"}</h2>
            <div className="rn-helpline-grid">
              {VERIFIED_HELPLINES.map((h) => (
                <a key={h.num} href={`tel:${h.num}`} className="rn-helpline-chip">
                  <Phone size={14} aria-hidden />
                  <span>
                    <strong>{h.num}</strong>
                    <small>{te ? h.te : h.en}</small>
                  </span>
                </a>
              ))}
            </div>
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
                      void request("/api/banners/metric", { bannerId: banner.id, kind: "click" }).catch(
                        () => {},
                      )
                    }
                  >
                    {te ? "వివరాలు" : "Details"}
                    <ArrowUpRight />
                  </a>
                )}
              </aside>
            )}
          </>
        )}
        <button className="row" onClick={pick}>
          <MapPin size={17} />
          {place}
          <ChevronRight size={17} />
        </button>
      </div>
    </section>
  );
}
