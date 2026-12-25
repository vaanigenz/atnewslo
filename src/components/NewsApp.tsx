"use client";
import React, { useEffect, useState, useRef } from "react";
import {
  MapPin,
  Search,
  Bookmark,
  Newspaper,
  House,
  Settings,
  Menu,
  ChevronRight,
  UserRound,
  LayoutGrid,
  ListFilter,
  CirclePlus,
  RefreshCw,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  Compass,
  Landmark,
  Map as MapIcon,
  BookOpen,
  WifiOff,
  ArrowRight,
  Play,
  X,
} from "lucide-react";
import { BrandLogo } from "./Brand";
import { LocationPickerModal } from "./LocationPickerModal";
import { ShareCardModal } from "./ShareCardCanvas";
import { FlipDeck } from "./FlipDeck";
import { BrowserAlerts } from "./BrowserAlerts";
import { LocalDesk } from "./LocalDesk";
import { LiveStateNews } from "./LiveStateNews";
import { Story, Dialog, Feedback, type Action } from "./StoryTools";
import {
  regions,
  title,
  summary,
  time,
  useFeed,
  labels,
  request,
  stored,
  save,
  type Edition,
} from "./reader-data";
import { MARKAPUR_MANDALS } from "@/lib/markapur-data";
import { getSupabaseBrowser } from "@/lib/supabase";
import { districtHeadline, teluguName, newsTopics } from "@/lib/telugu";
import type { DistrictLink } from "@/lib/rss-parser";
import type { VideoFeedItem } from "@/lib/video-feeds";
import type { Article, Lang, PincodeEntry } from "@/lib/types";

const icons = { local: MapPin, ap: MapIcon, ts: Landmark, india: Compass };
type Page = "home" | Edition;
type Panel = Action | "menu" | "topics" | "location" | "verify" | null;

export function NewsApp() {
  const [lang, language] = useState<Lang>("te");
  const [ready, init] = useState(false);
  const [dark, night] = useState(false);
  const [large, enlarge] = useState(false);
  const [lite, limitData] = useState(false);
  const [village, choose] = useState<PincodeEntry>();
  const [mandal, locate] = useState("all");
  const [marks, bookmark] = useState<string[]>([]);
  const [page, setPage] = useState<Page>("home");
  const [panel, show] = useState<Panel>(null);
  const [position, setPosition] = useState(0);
  const anchor = useRef<{ key: string; id: string } | null>(null);
  function turn(n: number) {
    anchor.current = null;
    setPosition(n);
  }
  const [refresh, reload] = useState(0);
  const [slug, link] = useState("");
  const [query, search] = useState("");
  const [term, submit] = useState("");
  const [code, check] = useState("");
  const [message, notify] = useState("");
  const [slide, setSlide] = useState(0);
  const rail = useRef<HTMLDivElement>(null);
  const [category, filter] = useState("");
  const te = lang === "te";
  const t = (en: string, tel: string) => (te ? tel : en);
  const home = page === "home";
  const fullPage = page === "desk" || page === "settings";
  const [alerts, setAlerts] = useState(false);
  const [connected, setConnected] = useState<boolean>();
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    if (page !== "settings") return;
    const auth = getSupabaseBrowser()?.auth;
    const listener = auth?.onAuthStateChange((_, session) => setSignedIn(Boolean(session)));
    const controller = new AbortController();
    const check = () =>
      request("/api/modules", undefined, controller.signal)
        .then(() => setConnected(true))
        .catch(() => {
          if (!controller.signal.aborted) setConnected(false);
        });
    setConnected(undefined);
    void check();
    window.addEventListener("online", check);
    window.addEventListener("offline", check);
    return () => {
      controller.abort();
      listener?.data.subscription.unsubscribe();
      window.removeEventListener("online", check);
      window.removeEventListener("offline", check);
    };
  }, [page, refresh]);
  const label = (key: Edition) => labels[key][te ? 1 : 0];
  const location = MARKAPUR_MANDALS.find((m) => m.id === mandal);
  const place = village
    ? te
      ? village.villageTe
      : village.villageEn
    : location
      ? te
        ? location.nameTe
        : location.nameEn
      : t("All mandals", "అన్ని మండలాలు");
  const [savedIds, selectSaved] = useState<string[]>([]);
  useEffect(() => {
    try {
      const m = localStorage.getItem("at_mandal");
      if (m && MARKAPUR_MANDALS.some((x) => x.id === m)) locate(m);
      language(localStorage.getItem("at_lang") === "en" ? "en" : "te");
    } catch {}
    const v = stored<PincodeEntry | undefined>("selectedPlace", undefined);
    if (v?.placeId && /^[a-f0-9-]{36}$/.test(v.placeId)) {
      locate(v.mandalId);
      choose(v);
    }
    setAlerts(stored("inAppAlerts", false));
    night(stored("night", false));
    enlarge(stored("large", false));
    limitData(stored("lite", false));
    const storedMarks = () => {
      const ids = stored<unknown>("at_bookmarks", []);
      return Array.isArray(ids)
        ? ids.filter((id) => typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id))
        : [];
    };
    bookmark(storedMarks());
    function restorePage() {
      const params = new URLSearchParams(window.location.search);
      const shared = params.get("story");
      const edition = params.get("edition");
      const next = shared
        ? "story"
        : edition && edition !== "story" && Object.hasOwn(labels, edition)
          ? (edition as Edition)
          : "home";
      if (next === "saved") selectSaved(storedMarks());
      link(shared || "");
      filter("");
      show(null);
      setPage(next);
      turn(0);
      notify("");
    }
    restorePage();
    init(true);
    window.addEventListener("popstate", restorePage);
    return () => window.removeEventListener("popstate", restorePage);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.classList.toggle("dark", dark);
    if (ready)
      try {
        localStorage.setItem("at_lang", lang);
        localStorage.setItem("at_mandal", mandal);
      } catch {}
  }, [ready, lang, mandal, dark]);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => notify(""), 3200);
    return () => clearTimeout(timer);
  }, [message]);
  useEffect(() => {
    if (page !== "search") return;
    const timer = setTimeout(() => {
      turn(0);
      submit(query.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [page, query]);
  const keyFor = (e: string) =>
    "edition=" +
    e +
    (e === "local"
      ? "&mandal=" + encodeURIComponent(mandal) + (village?.placeId ? "&place=" + village.placeId : "")
      : "");
  const preview = (e: string) => (ready && home ? keyFor(e) : "");
  const local = useFeed(preview("local"), refresh, home, lang);
  const ap = useFeed(preview("ap"), refresh, home, lang);
  const ts = useFeed(preview("ts"), refresh, home, lang);
  const india = useFeed(preview("india"), refresh, home, lang);
  const front = { local, ap, ts, india };
  const breaking = useFeed(ready && (home || alerts) ? keyFor("breaking") : "", refresh, true, lang, home);
  const [alertStory, setAlertStory] = useState<Article>();
  useEffect(() => {
    if (!alerts) {
      setAlertStory(undefined);
      return;
    }
    const item = breaking.items[0];
    if (!item || breaking.error || breaking.loading || !item.publishedISO) return;
    const now = Date.now();
    const stamp = Date.parse(item.publishedISO);
    if (!Number.isFinite(stamp) || stamp > now || now - stamp > 3600000) return;
    const day = new Date(now + 19800000).toISOString();
    const hour = Number(day.slice(11, 13));
    if (hour < 7 || hour >= 22) return;
    const key = "breaking.alert";
    const previous = stored(key, { day: "", count: 0, id: "" });
    const count = previous.day === day.slice(0, 10) ? previous.count : 0;
    if (previous.id === item.id || count >= 4) return;
    save(key, { day: day.slice(0, 10), count: count + 1, id: item.id });
    setAlertStory(item);
  }, [alerts, breaking.items[0]?.id, breaking.loading, breaking.error, lang]);
  useEffect(() => {
    setAlertStory(undefined);
  }, [lang]);
  useEffect(() => {
    if (!alertStory) return;
    const timer = setTimeout(() => setAlertStory(undefined), 8000);
    return () => clearTimeout(timer);
  }, [alertStory]);
  const latest = useFeed(
    ready && (home || (page === "search" && !term)) ? keyFor("all") : "",
    refresh,
    true,
    lang,
    home,
  );
  const clips = useFeed(preview("video"), refresh, true, lang, home);
  const gallery = clips.items.length
    ? clips.items
    : lite
      ? []
      : latest.items.filter((x) => x.imageUrl && x.sensitivityFlag === "normal").slice(0, 6);
  const [press, setPress] = useState<DistrictLink[]>([]);
  const [liveVideos, setLiveVideos] = useState<VideoFeedItem[]>([]);
  const [activeVideoIdx, setActiveVideoIdx] = useState<number | null>(null);
  const activeVideo =
    activeVideoIdx !== null && liveVideos[activeVideoIdx] ? liveVideos[activeVideoIdx] : null;
  const [checking, checkingPress] = useState(true);
  const [pressError, failPress] = useState(false);
  useEffect(() => {
    if (!ready || !home) return;
    const controller = new AbortController();
    request("/api/videos?limit=12", undefined, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted && Array.isArray(res?.items)) {
          setLiveVideos(res.items as VideoFeedItem[]);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [ready, home, refresh]);
  useEffect(() => {
    if (!ready || (!home && page !== "local")) return;
    const controller = new AbortController();
    let busy = false;
    async function refreshLinks() {
      if (document.hidden || busy || controller.signal.aborted) return;
      busy = true;
      checkingPress(true);
      try {
        const response = await request("/api/district-links", undefined, controller.signal);
        if (!controller.signal.aborted) {
          setPress(response.items);
          failPress(Boolean(response.partial));
        }
      } catch {
        if (!controller.signal.aborted) failPress(true);
      } finally {
        busy = false;
        if (!controller.signal.aborted) checkingPress(false);
      }
    }
    void refreshLinks();
    const timer = setInterval(refreshLinks, 300000);
    document.addEventListener("visibilitychange", refreshLinks);
    window.addEventListener("online", refreshLinks);
    return () => {
      document.removeEventListener("visibilitychange", refreshLinks);
      window.removeEventListener("online", refreshLinks);
      controller.abort();
      clearInterval(timer);
    };
  }, [ready, home, page, refresh]);
  const links = press
    .filter((x) => !village && (mandal === "all" || x.mandal === mandal))
    .flatMap((x) => {
      if (!te) return [x];
      const headline = districtHeadline(x.headline);
      return headline ? [{ ...x, headline, outlet: teluguName(x.outlet) }] : [];
    })
    .sort((a, b) => (te ? 0 : Number(/[ఀ-౿]/.test(a.headline)) - Number(/[ఀ-౿]/.test(b.headline))));
  const pressTitle = t("Markapur in the press", "ఇతర పత్రికల్లో మార్కాపురం");
  function pressList(limit: number) {
    return (
      <>
        <h2>{pressTitle}</h2>
        <p className="press-info">
          {t(
            "External headlines via Google News. Open a headline to read at the publisher.",
            "గూగుల్ న్యూస్ ద్వారా ఇతర పత్రికల శీర్షికలు. పూర్తి కథనం కోసం శీర్షికను నొక్కండి.",
          )}
        </p>
        {links.slice(0, limit).map((item) => (
          <a className="headline" key={item.url} href={item.url} target="_blank" rel="noopener noreferrer">
            {item.imageUrl && !lite && (
              <img
                alt=""
                referrerPolicy="no-referrer"
                src={item.imageUrl}
                loading="lazy"
                onError={(e) => (e.currentTarget.hidden = true)}
              />
            )}
            <span>
              <small>
                {item.outlet} ·{" "}
                {new Date(item.published).toLocaleDateString(te ? "te-IN" : "en-IN", {
                  month: "short",
                  day: "numeric",
                  timeZone: "Asia/Kolkata",
                })}
              </small>
              <b lang={/[ఀ-౿]/.test(item.headline) ? "te" : "en"}>{item.headline}</b>
            </span>
            <ArrowUpRight size={19} className="shrink-0" />
          </a>
        ))}
      </>
    );
  }
  const hero = latest.items[0] || local.items[0] || ap.items[0] || ts.items[0] || india.items[0];
  const top = breaking.items[0] || hero;
  const covers = { all: latest, ...front };
  const editions = ["all", ...regions] as const;
  const feedKey =
    !ready || home || fullPage
      ? ""
      : page === "story"
        ? "story=" + encodeURIComponent(slug)
        : page === "saved"
          ? savedIds.length
            ? "ids=" + savedIds.join(",")
            : ""
          : page === "search"
            ? term
              ? "q=" + encodeURIComponent(term)
              : ""
            : keyFor(page) + (category && category !== "press" ? "&category=" + category : "");
  const pressSlides: Article[] = links
    .filter((item) => Boolean(item.imageUrl && /^https:\/\//i.test(item.imageUrl)))
    .map((item) => {
      const m = MARKAPUR_MANDALS.find((x) => x.id === item.mandal);
      const outletTe = teluguName(item.outlet);
      return {
        id: "press-" + item.url,
        slug: "press:" + item.url,
        scope: "local",
        districtId: "markapur",
        mandalId: item.mandal,
        mandalNameEn: m?.nameEn || "Markapur",
        mandalNameTe: m?.nameTe || "మార్కాపురం",
        category: "Civic",
        titleEn: item.headline,
        titleTe: item.headline,
        summaryEn: `Local report published by ${item.outlet}. Open to read the full article at the source.`,
        summaryTe: `${outletTe} ద్వారా ప్రచురితమైన స్థానిక వార్త. పూర్తి కథనాన్ని పత్రికలో చదవండి.`,
        sourceType: "partner_rss",
        sourceName: item.outlet,
        sourceUrl: item.url,
        imageUrl: item.imageUrl!,
        authorId: "",
        authorName: item.outlet,
        authorRole: "partner",
        authorVerified: false,
        sensitivityFlag: "normal",
        status: "published",
        views: 0,
        likes: 0,
        shares: 0,
        publishedAt: item.published,
        publishedISO: item.published,
      };
    });
  const feed = useFeed(feedKey, refresh, false, lang);
  const localCombined =
    page === "local"
      ? (() => {
          const base = category === "press" ? [] : feed.items;
          const seenUrls = new Set(base.map((x) => x.sourceUrl).filter(Boolean));
          const merged = [
            ...base,
            ...(!category || category === "press"
              ? pressSlides.filter((x) => !seenUrls.has(x.sourceUrl))
              : []),
          ];
          return merged.sort(
            (x, y) => Date.parse(y.publishedISO || "") - Date.parse(x.publishedISO || ""),
          );
        })()
      : feed.items;
  const rows = feedKey ? localCombined : [];
  const [newer, setNewer] = useState(0);
  const previous = anchor.current;
  const found =
    previous && previous.key === feedKey && !feed.loading
      ? rows.findIndex((row) => row.id === previous.id)
      : -1;
  const index = found >= 0 ? found : position < rows.length ? position : 0;
  const a = rows[index];
  React.useLayoutEffect(() => {
    if (found > position && position === 0) setNewer(found);
    if (index !== position) setPosition(index);
    if (!a || index === 0) setNewer(0);
    anchor.current = a ? { key: feedKey, id: a.id } : null;
  });
  const pending = !!feedKey && feed.loading;
  const [readIds, read] = useState<string[]>([]);
  useEffect(() => {
    const ids = stored<string[]>("read.ids", []);
    if (Array.isArray(ids)) read(ids);
  }, []);
  useEffect(() => {
    if (readIds.length) save("read.ids", readIds);
  }, [readIds]);
  const seen = useRef(new Set<string>());
  useEffect(() => {
    if (!a || feed.error) return;
    const timer = setTimeout(() => {
      if (seen.current.has(a.id)) return;
      seen.current.add(a.id);
      read((old) => [a.id, ...old.filter((id) => id !== a.id)].slice(0, 500));
      void request("/api/articles/react", { kind: "view", articleId: a.id }).catch(() => {});
    }, 1000);
    return () => clearTimeout(timer);
  }, [a?.id, feed.error]);
  useEffect(() => {
    if ((a || page === "saved") && index >= rows.length - 4 && feed.more && !pending && !feed.error)
      feed.loadMore();
  }, [a, index, pending, feed.more, feed.error, rows.length]);
  function go(p: Page, storySlug = "") {
    // Keep one reader entry over Home so the Android Back button returns to the front page.
    if (p === "home" && history.state?.fromFront) {
      history.back();
      return;
    }
    const url =
      p === "home" ? "/" : p === "story" ? "/?story=" + encodeURIComponent(storySlug) : "/?edition=" + p;
    if (home && p !== "home") history.pushState({ fromFront: true }, "", url);
    else history.replaceState({ fromFront: history.state?.fromFront === true }, "", url);
    link(storySlug);
    if (p === "saved") selectSaved(marks);
    filter("");
    show(null);
    setPage(p);
    turn(0);
    notify("");
  }
  function openStory(story: Article) {
    go("story", story.slug);
  }
  function update() {
    turn(0);
    reload((n) => n + 1);
  }
  function toggle() {
    const ids = marks.includes(a.id) ? marks.filter((id) => id !== a.id) : [a.id, ...marks];
    if (save("at_bookmarks", ids)) {
      bookmark(ids);
      if (page === "saved") {
        selectSaved(ids);
        turn(0);
      }
    } else notify(t("Unable to save on this device", "సేవ్ కాలేదు"));
  }
  const close = () => show(null);
  const retry = (
    <button className="retry" onClick={update}>
      <RefreshCw size={16} />
      {t("Try again", "మళ్ళీ ప్రయత్నించండి")}
    </button>
  );
  const stale = home ? latest : feed;
  const nav = [
    ["home", House, t("Home", "హోమ్")],
    ["all", Newspaper, t("News", "వార్తలు")],
    ["desk", LayoutGrid, t("Local", "స్థానికం")],
    ["search", Search, label("search")],
    ["settings", UserRound, t("Me", "మీరు")],
  ] as const;
  const empty =
    page === "search" && !term
      ? t("Search by headline, place or code", "శీర్షిక, ప్రాంతం లేదా కోడ్ నమోదు చేయండి")
      : page === "saved"
        ? t("No saved stories available", "సేవ్ చేసిన వార్తలు లేవు")
        : page === "story"
          ? t("Story unavailable or withdrawn", "ఈ వార్త ప్రస్తుతం తెలుగులో అందుబాటులో లేదు")
          : t("No updates in this section yet", "ఇంకా కొత్త వార్తలు లేవు");
  return (
    <main className={"reader " + (home ? "front " : "") + (te ? "font-te" : "")} lang={lang}>
      {fullPage ? (
        <header className="pagebar">
          <button aria-label={t("Menu", "మెనూ")} onClick={() => show("menu")}>
            <Menu />
          </button>
          <a href="/reporter" aria-label={t("Submit news", "వార్త పంపండి")}>
            <CirclePlus />
          </a>
          <button
            className="blue-gear"
            aria-label={t("Settings", "సెట్టింగ్‌లు")}
            onClick={() =>
              page === "settings" ? document.querySelector(".profile-page")?.scrollTo(0, 0) : go("settings")
            }
          >
            <Settings />
          </button>
        </header>
      ) : (
        <header
          className={
            "mast" +
            (home ? " mast-home" : "") +
            (a && a.imageUrl && !a.videoUrl && page !== "search" && !stale.error ? " floating" : "")
          }
        >
          {home ? (
            <>
              <div className="mast-side mast-left">
                <button aria-label={t("Account and settings", "ఖాతా మరియు సెట్టింగ్‌లు")} onClick={() => go("settings")}>
                  <UserRound size={22} />
                </button>
              </div>
              <button
                className="mast-brand-center"
                aria-label="AT@Newslo"
                onClick={() => document.querySelector(".home")?.scrollTo({ top: 0, behavior: "smooth" })}
              >
                <BrandLogo inverted showTagline />
              </button>
              <div className="mast-side mast-right">
                <button className="language" onClick={() => language(te ? "en" : "te")}>
                  {te ? "EN" : "తె"}
                </button>
                <a
                  href="/reporter"
                  aria-label={t("Submit news", "వార్త పంపండి")}
                  className="p-2 text-yellow-400"
                >
                  <CirclePlus size={22} />
                </a>
              </div>
            </>
          ) : (
            <>
              <button aria-label={t("Home", "హోమ్")} onClick={() => go("home")}>
                <House />
              </button>
              {(["all", "local", "ap", "ts", "india"] as Page[]).includes(page) ? (
                <>
                  <div className="switcher">
                    <button aria-pressed={page !== "local"} onClick={() => go("all")}>
                      {page === "local" || page === "all" ? t("News", "వార్తలు") : label(page)}
                      {!!rows.length && page !== "local" && (
                        <b>
                          {rows.length}
                          {feed.more ? "+" : ""}
                        </b>
                      )}
                    </button>
                    <button aria-pressed={page === "local"} onClick={() => go("local")}>
                      {label("local")}
                      {!!rows.length && page === "local" && (
                        <b>
                          {rows.length}
                          {feed.more ? "+" : ""}
                        </b>
                      )}
                    </button>
                  </div>
                  <button aria-label={t("Topics and filters", "విభాగాలు")} onClick={() => show("topics")}>
                    <ListFilter />
                  </button>
                </>
              ) : (
                <strong className="flex-1">{label(page)}</strong>
              )}
            </>
          )}
          <button aria-label={t("Settings", "సెట్టింగ్‌లు")} onClick={() => go("settings")}>
            <Settings />
          </button>
        </header>
      )}
      {stale.error && stale.items.length > 0 && (
        <div className="offline">
          <WifiOff size={16} />
          {t("Last updated", "చివరి అప్‌డేట్")}{" "}
          {new Date(stale.updated).toLocaleTimeString(te ? "te-IN" : "en-IN", { hour12: !te })} {retry}
        </div>
      )}
      {page === "desk" ? (
        <LocalDesk
          lang={lang}
          mandal={mandal}
          refresh={refresh}
          retry={update}
          place={place}
          pick={() => show("location")}
          news={() => go("local")}
          videos={() => go("video")}
        />
      ) : page === "settings" ? (
        <section className="profile-page no-scrollbar">
          <div className="profile-title">
            <h1>{t("Me & settings", "మీరు & సెట్టింగ్స్")}</h1>
            <button
              className="connection"
              data-live={connected}
              onClick={update}
              aria-label={t("Refresh connection", "కనెక్షన్ తనిఖీ")}
            >
              {connected === undefined
                ? "…"
                : connected
                  ? t("Live DB", "లైవ్ డీబీ")
                  : t("Retry", "మళ్లీ ప్రయత్నించండి")}
            </button>
          </div>
          <a className="studio" href="/reporter">
            <span>
              <small>{t("NEWSROOM", "న్యూస్‌రూమ్")}</small>
              <strong>{t("Citizen reporter studio", "సిటిజన్ రిపోర్టర్ స్టూడియో")}</strong>
              <span>{t("Send local news for review", "ధృవీకరణకు స్థానిక వార్తలు పంపండి")}</span>
            </span>
            <ChevronRight />
          </a>
          <h2>{t("Reading preferences", "చదువుకునే సెట్టింగ్స్")}</h2>
          <div className="pref-list">
            {(
              [
                [dark, night, "night", t("Dark mode", "డార్క్ మోడ్")],
                [large, enlarge, "large", t("Large text", "పెద్ద అక్షరాలు")],
                [alerts, setAlerts, "inAppAlerts", t("Breaking alerts", "ముఖ్య వార్తల అలర్ట్‌లు")],
              ] as const
            ).map(([v, fn, k, name]) => (
              <button
                className="row"
                key={k}
                role="switch"
                aria-checked={v}
                onClick={() => {
                  fn(!v);
                  if (!save(k, !v)) notify(t("Could not save setting", "సెట్టింగ్ సేవ్ కాలేదు"));
                }}
              >
                <span>
                  {name}
                  {k === "inAppAlerts" && (
                    <small>
                      {t(
                        "In app · Up to 4/day · 7 AM–10 PM IST",
                        "యాప్‌లో · రోజుకు 4 వరకు · ఉదయం 7–రాత్రి 10",
                      )}
                    </small>
                  )}
                </span>
                <span className="toggle" />
              </button>
            ))}
            <BrowserAlerts mandal={mandal} place={place} te={te} />
            <button className="row" onClick={() => language(te ? "en" : "te")}>
              {t("Language", "భాష")}
              <b>{te ? "తెలుగు" : "English"}</b>
            </button>
          </div>
          <h2>
            {t("Saved stories", "సేవ్ చేసిన వార్తలు")} ({marks.length})
          </h2>
          <div className="pref-list">
            <button className="row" onClick={() => go("saved")}>
              {marks.length
                ? label("saved")
                : t(
                    "Tap the bookmark on a story to keep it here.",
                    "వార్తను ఇక్కడ ఉంచడానికి బుక్‌మార్క్ గుర్తును నొక్కండి.",
                  )}
              <Bookmark size={18} />
            </button>
          </div>
          <h2>{t("Trust & legal", "నమ్మకం, చట్టపరమైన సమాచారం")}</h2>
          <div className="pref-list">
            {[
              ["privacy", "Privacy policy", "గోప్యతా విధానం"],
              ["terms", "Terms of use", "నిబంధనలు"],
              ["editorial-policy", "Editorial policy", "సంపాదకీయ విధానం"],
              ["grievance", "Help & complaints", "సహాయం, ఫిర్యాదులు"],
              ["delete-account", "Delete account", "ఖాతా తొలగించండి"],
            ].map(([url, en, tel]) => (
              <a className="row" key={url} href={"/" + url}>
                {t(en, tel)}
                <ChevronRight size={17} />
              </a>
            ))}
            <button className="row" onClick={() => show("verify")}>
              {t("Verify a story code", "వార్త కోడ్ తనిఖీ")}
              <ChevronRight size={17} />
            </button>
          </div>
          <h2>{t("More options", "మరిన్ని ఎంపికలు")}</h2>
          <div className="pref-list">
            <button className="row" onClick={() => show("location")}>
              {place}
              <MapPin size={18} />
            </button>
            <button
              className="row"
              role="switch"
              aria-checked={lite}
              onClick={() => {
                limitData(!lite);
                save("lite", !lite);
              }}
            >
              {t("Hide list thumbnails", "చిన్న చిత్రాలు దాచండి")}
              <span className="toggle" />
            </button>
            <button className="row" onClick={() => go("video")}>
              {label("video")}
              <Clapperboard size={18} />
            </button>
            <a href="/advertise" className="row">
              {t("Advertise locally", "స్థానిక ప్రకటన ఇవ్వండి")}
              <ChevronRight size={17} />
            </a>
            <a href="/admin" className="row">
              {t("Newsroom", "న్యూస్‌రూమ్")}
              <ChevronRight size={17} />
            </a>
            {signedIn ? (
              <button
                className="row"
                onClick={async () => {
                  const r = await getSupabaseBrowser()?.auth.signOut();
                  if (r?.error) notify(t("Sign out failed", "లాగౌట్ కాలేదు"));
                }}
              >
                {t("Sign out", "లాగౌట్")}
              </button>
            ) : (
              <a className="row" href="/login">
                {t("Sign in", "లాగిన్")}
                <ChevronRight size={17} />
              </a>
            )}
          </div>
        </section>
      ) : home ? (
        <div className="home no-scrollbar">
          <div className="dateline">
            <button onClick={() => show("location")}>
              <MapPin size={16} />
              {place}
              <ChevronDown size={15} />
            </button>
            <button aria-label={t("Refresh", "రిఫ్రెష్ చేయండి")} onClick={update}>
              {ready &&
                new Date().toLocaleDateString(te ? "te-IN" : "en-IN", {
                  day: "numeric",
                  month: "short",
                  weekday: "short",
                })}
              <RefreshCw size={14} className={local.loading ? "animate-spin" : ""} />
            </button>
          </div>
          <div className="cover-strip">
            <div
              ref={rail}
              className="cover-rail no-scrollbar"
              onScroll={(e) => {
                const el = e.currentTarget;
                setSlide(Math.round(el.scrollLeft / ((el.firstElementChild?.clientWidth || 1) + 12)));
              }}
            >
              {editions.map((r, i) => {
                const batch = covers[r];
                const item =
                  batch.items.find((x) => x.sensitivityFlag === "normal" && x.imageUrl) ??
                  (r === "local" ? links.find((x) => x.imageUrl) : undefined);
                const Icon = r === "all" ? Newspaper : icons[r];
                const count = batch.items.length;
                const name = r === "all" ? t("News", "వార్తలు") : label(r);
                const unread = batch.items.filter((x) => !readIds.includes(x.id)).length;
                return (
                  <button key={r} className="cover" onClick={() => go(r)}>
                    {item && !lite && (
                      <img alt="" src={item.imageUrl} onError={(e) => (e.currentTarget.hidden = true)} />
                    )}
                    <Icon className="cover-icon" size={100} />
                    <span className="cover-head">
                      <b>{i + 1}</b>
                      <span>
                        {name}
                        <small>
                          {count
                            ? count + (batch.more ? "+ " : " ") + t("stories", "వార్తలు")
                            : r === "local" && links.length
                              ? t("In the press", "పత్రికల్లో")
                              : batch.loading
                                ? "…"
                                : t("Browse", "చూడండి")}
                        </small>
                      </span>
                      <ArrowUpRight />
                    </span>
                    <strong>{name}</strong>
                    <span className="cover-link">
                      {unread ? unread + " " + t("unread", "కొత్తవి") : t("Open edition", "వార్తలు చూడండి")}{" "}
                      <ArrowRight size={18} />
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="dots">
              {editions.map((r, i) => (
                <button
                  key={r}
                  aria-label={label(r)}
                  aria-current={slide === i ? "true" : undefined}
                  onClick={() =>
                    rail.current?.children[i]?.scrollIntoView({ block: "nearest", inline: "start" })
                  }
                />
              ))}
            </div>
          </div>
          {top && (
            <button className="flash" onClick={() => openStory(top)}>
              <b>{breaking.items.length ? label("breaking") : t("Latest", "తాజా")}</b>
              <span>{title(top, lang)}</span>
              <ArrowUpRight size={18} />
            </button>
          )}
          {liveVideos.length > 0 ? (
            <>
              <div className="section-rule">
                <span>{t("NEWS REELS", "న్యూస్ రీల్స్")}</span>
              </div>
              <div className="clip-row no-scrollbar">
                {liveVideos.map((vid, idx) => (
                  <button key={vid.id} onClick={() => setActiveVideoIdx(idx)}>
                    {!lite && (
                      <img
                        src={vid.thumbnail}
                        alt=""
                        loading="lazy"
                        onError={(e) => (e.currentTarget.hidden = true)}
                      />
                    )}
                    <span className="clip-meta">
                      <Play size={14} fill="currentColor" />
                      <small>{te ? vid.channelTe : vid.channel}</small>
                    </span>
                    <strong>{vid.title}</strong>
                  </button>
                ))}
              </div>
            </>
          ) : (
            !!gallery.length && (
              <>
                <h2>
                  {clips.items.length
                    ? t("News reels", "వార్తల వీడియోలు")
                    : t("Photo stories", "చిత్ర వార్తలు")}
                </h2>
                <div className="clip-row no-scrollbar">
                  {gallery.map((item) => (
                    <button key={item.id} onClick={() => openStory(item)}>
                      {item.imageUrl && !lite && item.sensitivityFlag === "normal" && (
                        <img
                          src={item.imageUrl}
                          alt=""
                          loading="lazy"
                          onError={(e) => (e.currentTarget.hidden = true)}
                        />
                      )}
                      {item.videoUrl ? <Clapperboard /> : <ArrowUpRight />}
                      <strong>{title(item, lang)}</strong>
                    </button>
                  ))}
                </div>
              </>
            )
          )}
          {latest.items.some((item) => !gallery.includes(item)) && <h2>{label("all")}</h2>}
          {latest.items
            .filter((item) => !gallery.includes(item))
            .slice(0, 4)
            .map((item) => (
              <button className="headline" key={item.id} onClick={() => openStory(item)}>
                {!lite && item.imageUrl && item.sensitivityFlag === "normal" && (
                  <img
                    src={item.imageUrl}
                    alt=""
                    loading="lazy"
                    onError={(e) => (e.currentTarget.hidden = true)}
                  />
                )}
                <span>
                  <small>{time(item, lang)}</small>
                  <b>{title(item, lang)}</b>
                </span>
              </button>
            ))}
          {!latest.items.length && (latest.loading ? <div className="skeleton h-24" /> : retry)}
          <div className="my-4">
            <LiveStateNews te={te} lite={lite} limit={8} />
          </div>
          {local.items.length > 1 && (
            <>
              <h2>{t("More from Markapur", "మరిన్ని స్థానిక వార్తలు")}</h2>
              {local.items.slice(1, 5).map((item) => (
                <button
                  className="headline"
                  key={item.id}
                  onClick={() => {
                    openStory(item);
                  }}
                >
                  <span>
                    <b>{title(item, lang)}</b>
                    <small>
                      {te ? item.mandalNameTe : item.mandalNameEn} · {time(item, lang)}
                    </small>
                  </span>
                  {!lite && item.imageUrl && item.sensitivityFlag === "normal" && (
                    <img
                      alt=""
                      src={item.imageUrl}
                      loading="lazy"
                      onError={(e) => (e.currentTarget.hidden = true)}
                    />
                  )}
                </button>
              ))}
            </>
          )}
          {links.length > 0 && (
            <section>
              {pressList(3)}
              {links.length > 3 && (
                <button
                  className="row"
                  onClick={() => {
                    go("local");
                    filter("press");
                  }}
                >
                  {t("All district headlines", "అన్ని జిల్లా శీర్షికలు")} <ArrowRight size={16} />
                </button>
              )}
            </section>
          )}
        </div>
      ) : (
        <>
          {page === "search" && (
            <input
              className="search"
              autoFocus
              maxLength={80}
              value={query}
              aria-label={t("Search stories", "వార్తలు వెతకండి")}
              placeholder={t("Search news and places", "వార్తలు వెతకండి")}
              onChange={(e) => search(e.target.value)}
            />
          )}
          {panel === "topics" && (
            <Dialog label={t("Topics and filters", "విభాగాలు")} close={close}>
              <button className="row" onClick={() => show("location")}>
                <MapPin /> {place}
              </button>
              <button
                className="row"
                onClick={() => {
                  update();
                  close();
                }}
              >
                <RefreshCw /> {t("Refresh", "రిఫ్రెష్ చేయండి")}
              </button>
              {page === "local" && !!links.length && (
                <button
                  className="row"
                  onClick={() => {
                    turn(0);
                    filter("press");
                    close();
                  }}
                >
                  {t("In the press", "పత్రికల్లో")}
                </button>
              )}
              <div className="topics flex-wrap gap-2">
                {["", ...Object.keys(newsTopics)].map((c) => (
                  <button
                    key={c}
                    aria-pressed={category === c}
                    onClick={() => {
                      turn(0);
                      filter(c);
                      close();
                    }}
                  >
                    {te ? newsTopics[c] || "అన్నీ" : c || "All"}
                  </button>
                ))}
              </div>
            </Dialog>
          )}
          {page === "search" && !term ? (
            <section className="home discovery no-scrollbar">
              <h2>{t("Explore mandals", "మండలాలు")}</h2>
              <div className="topics no-scrollbar">
                {MARKAPUR_MANDALS.map((m) => (
                  <button key={m.id} onClick={() => search(te ? m.nameTe : m.nameEn)}>
                    {te ? m.nameTe : m.nameEn}
                  </button>
                ))}
              </div>
              <button className="row" onClick={() => show("verify")}>
                {t("Verify a story code", "వార్త కోడ్ తనిఖీ")} <ArrowUpRight />
              </button>
              <h2>{label("all")}</h2>
              {latest.items.map((item) => (
                <button className="headline" key={item.id} onClick={() => openStory(item)}>
                  {!lite && item.imageUrl && item.sensitivityFlag === "normal" && (
                    <img
                      src={item.imageUrl}
                      alt=""
                      loading="lazy"
                      onError={(e) => (e.currentTarget.hidden = true)}
                    />
                  )}
                  <span>
                    <small>{time(item, lang)}</small>
                    <b>{title(item, lang)}</b>
                  </span>
                </button>
              ))}
            </section>
          ) : a ? (
            <>
              <FlipDeck
                items={rows}
                activeIndex={index}
                onIndexChange={turn}
                paused={!!panel}
                onRefresh={update}
                pullLabel={t("Pull to refresh", "రిఫ్రెష్ చేయండి")}
                renderCard={(item, i) => (
                  <Story
                    a={item}
                    active={i === index && !panel}
                    lang={lang}
                    large={large}
                    bookmark={marks.includes(item.id)}
                    toggle={toggle}
                    open={show}
                  />
                )}
              />
              <div className="pager">
                {newer > 0 && (
                  <button className="new-headlines" onClick={() => turn(0)}>
                    {t("Latest", "తాజా")} ↑
                  </button>
                )}
                <button
                  aria-label={t("Previous story", "మునుపటి వార్త")}
                  disabled={!index}
                  onClick={() => turn(index - 1)}
                >
                  <ChevronUp />
                </button>
                <span aria-live="polite">
                  {index + 1} / {rows.length}
                  {feed.more ? "+" : ""}
                </span>
                <small>
                  {pending
                    ? "…"
                    : index + 1 === rows.length && !feed.more
                      ? t("Up to date", "ఇంతే")
                      : t("Swipe up", "పైకి స్వైప్ చేయండి")}
                </small>
                <button
                  aria-label={t("Next story", "తదుపరి వార్త")}
                  disabled={index === rows.length - 1}
                  onClick={() => turn(index + 1)}
                >
                  <ChevronDown />
                </button>
              </div>
            </>
          ) : (
            <div className="empty">
              {pending || (page === "local" && checking) ? (
                <RefreshCw className="animate-spin" />
              ) : (
                <>
                  <BookOpen size={34} />
                  <p>
                    {(feed.error && feedKey) || (page === "local" && pressError && !category)
                      ? t("Can’t load stories", "వార్తలు లోడ్ కాలేదు")
                      : empty}
                  </p>
                  {feedKey && (feed.error || (page === "local" && pressError && !category)) ? (
                    retry
                  ) : (
                    <button className="gold" onClick={() => go("home")}>
                      {t("Home", "హోమ్")}
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </>
      )}
      <nav>
        {nav.map(([key, Icon, text]) => (
          <button
            key={key}
            aria-current={
              page === key || (key === "all" && !home && !fullPage && page !== "search") ? "page" : undefined
            }
            onClick={() => go(key)}
          >
            <Icon />
            {text}
          </button>
        ))}
      </nav>
      {panel === "menu" && (
        <Dialog label={t("Menu", "మెనూ")} close={close}>
          <button className="row" onClick={() => show("location")}>
            <MapPin /> {place}
          </button>
          {(["all", "local", "ap", "ts", "india", "video", "saved", "breaking"] as Edition[]).map((e) => (
            <button key={e} className="row" onClick={() => go(e)}>
              {label(e)}
              <ChevronRight size={16} />
            </button>
          ))}
          <button
            className="row"
            onClick={() => {
              update();
              close();
            }}
          >
            {t("Refresh", "రిఫ్రెష్ చేయండి")} <RefreshCw size={16} />
          </button>
        </Dialog>
      )}
      {alertStory && !panel && (
        <button
          className="notice"
          onClick={() => {
            openStory(alertStory);
            setAlertStory(undefined);
          }}
        >
          {title(alertStory, lang)}
        </button>
      )}
      {message && (
        <div className="notice" role="status">
          {message}
        </div>
      )}
      {panel === "location" && (
        <LocationPickerModal
          lang={lang}
          currentMandalId={mandal}
          onClose={close}
          onSelectMandal={(m, _, v) => {
            locate(m);
            choose(v?.placeId ? v : undefined);
            save("selectedPlace", v?.placeId ? v : null);
            turn(0);
          }}
        />
      )}
      {panel === "verify" && (
        <Dialog label={t("Verify story", "వార్త తనిఖీ")} close={close}>
          <form
            className="feedback"
            onSubmit={async (e) => {
              e.preventDefault();
              notify("");
              try {
                const r = await request(
                  "/api/articles?shortCode=" + encodeURIComponent(code.trim()) + "&lang=" + lang,
                );
                if (r.article) openStory(r.article);
                else notify(t("No published match", "వార్త కనబడలేదు"));
              } catch {
                notify(t("Lookup unavailable", "తనిఖీ అందుబాటులో లేదు"));
              }
            }}
          >
            <input
              className="search"
              placeholder={t("Code", "కోడ్")}
              required
              pattern="[a-zA-Z0-9]{3,16}"
              value={code}
              onChange={(e) => check(e.target.value)}
            />
            <button className="gold">{t("Check", "తనిఖీ")}</button>
          </form>
          <p role="status">{message}</p>
        </Dialog>
      )}
      {a && panel === "share" && (
        <ShareCardModal
          article={a.sensitivityFlag === "normal" ? a : { ...a, imageUrl: "" }}
          lang={lang}
          onClose={close}
          onShared={() => {
            void request("/api/articles/react", { articleId: a.id, kind: "share" }).catch(() => {});
          }}
        />
      )}
      {(a || hero) && panel === "photo" && (
        <div className="lightbox" role="dialog" aria-label={t("Full photo", "పూర్తి చిత్రం")} onClick={close}>
          <button aria-label={t("Close", "మూసివేయండి")}>
            <X />
          </button>
          <img src={(a || hero).imageUrl} alt={title(a || hero, lang)} />
        </div>
      )}
      {a && panel === "read" && (
        <Dialog label={te ? a.mandalNameTe : a.mandalNameEn} close={close}>
          <div className={"longread" + (large ? " large" : "")}>
            <h1>{title(a, lang)}</h1>
            <p>{summary(a, lang)}</p>
            <small>
              {te ? teluguName(a.authorName) : a.authorName} · {time(a, lang)}{" "}
              {a.shortCode && " · #" + a.shortCode}
            </small>
            {a.sourceUrl ? (
              <a className="row" href={a.sourceUrl} target="_blank" rel="noopener noreferrer">
                {te ? teluguName(a.sourceName) : a.sourceName}
                <ArrowUpRight />
              </a>
            ) : (
              <p>{te ? teluguName(a.sourceName) : a.sourceName}</p>
            )}
          </div>
        </Dialog>
      )}
      {activeVideo && activeVideoIdx !== null && (
        <Dialog
          label={te ? activeVideo.channelTe : activeVideo.channel}
          close={() => setActiveVideoIdx(null)}
        >
          <div className="video-player">
            {activeVideo.playType === "direct_mp4" ? (
              <video
                key={activeVideo.id}
                src={activeVideo.mediaUrl}
                poster={activeVideo.thumbnail || undefined}
                controls
                autoPlay
                playsInline
                style={{ width: "100%", height: "100%", objectFit: "contain" }}
              />
            ) : (
              <iframe
                key={activeVideo.id}
                src={`${activeVideo.embedUrl}&autoplay=1`}
                title={activeVideo.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            )}
          </div>
          <p className="video-title">{activeVideo.title}</p>
          <p style={{ fontSize: 12, opacity: 0.72, marginBottom: 8 }}>
            {activeVideo.sourceKind === "own"
              ? t("AT@NewsLo Original Video", "AT@NewsLo ఒరిజినల్ వీడియో")
              : t(
                  `External broadcaster (${activeVideo.channel}) · Plays inside YouTube player`,
                  `${activeVideo.channelTe} · అధికారిక యూట్యూబ్ ప్లేయర్`
                )}
          </p>
          <div className="video-controls">
            <button
              disabled={activeVideoIdx <= 0}
              onClick={() => setActiveVideoIdx((i) => (i !== null && i > 0 ? i - 1 : i))}
            >
              ← {t("Previous", "మునుపటి")}
            </button>
            {activeVideo.playType === "youtube" && (
              <a href={activeVideo.watchUrl} target="_blank" rel="noopener noreferrer">
                {t("Watch on YouTube", "యూట్యూబ్‌లో చూడండి")} <ArrowUpRight size={14} />
              </a>
            )}
            <button
              disabled={activeVideoIdx >= liveVideos.length - 1}
              onClick={() =>
                setActiveVideoIdx((i) => (i !== null && i < liveVideos.length - 1 ? i + 1 : i))
              }
            >
              {t("Next", "తదుపరి")} →
            </button>
          </div>
        </Dialog>
      )}
      {a && (panel === "report" || panel === "comments") && (
        <Dialog
          label={panel === "report" ? t("Report story", "ఫిర్యాదు") : t("Comments", "వ్యాఖ్యలు")}
          close={close}
        >
          <Feedback a={a} lang={lang} report={panel === "report"} />
        </Dialog>
      )}
    </main>
  );
}
