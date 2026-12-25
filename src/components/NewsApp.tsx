"use client";
import React, { useEffect, useState, useRef } from "react";
import {
  MapPin,
  Search,
  Bookmark,
  Newspaper,
  House,
  Settings2,
  RefreshCw,
  ArrowUpRight,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Bell,
  Clapperboard,
  Check,
  Compass,
  Landmark,
  Map as MapIcon,
  BookOpen,
  WifiOff,
  ArrowRight,
  X,
} from "lucide-react";
import { BrandLogo } from "./Brand";
import { LocationPickerModal } from "./LocationPickerModal";
import { ShareCardModal } from "./ShareCardCanvas";
import { FlipDeck } from "./FlipDeck";
import { BrowserAlerts } from "./BrowserAlerts";
import { LocalDesk } from "./LocalDesk";
import { Story, Photo, Dialog, Feedback, type Action } from "./StoryTools";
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
import type { Article, Lang, PincodeEntry } from "@/lib/types";

const icons = { local: MapPin, ap: MapIcon, ts: Landmark, india: Compass };
type Page = "home" | Edition;
type Panel = Action | "location" | "settings" | "verify" | null;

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
  const [index, turn] = useState(0);
  const [refresh, reload] = useState(0);
  const [slug, link] = useState("");
  const [query, search] = useState("");
  const [term, submit] = useState("");
  const [code, check] = useState("");
  const [message, notify] = useState("");
  const [category, filter] = useState("");
  const te = lang === "te";
  const t = (en: string, tel: string) => (te ? tel : en);
  const home = page === "home";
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
  const breaking = useFeed(preview("breaking"), refresh, home, lang);
  const [press, setPress] = useState<DistrictLink[]>([]);
  const [checking, checkingPress] = useState(true);
  const [pressError, failPress] = useState(false);
  useEffect(() => {
    if (!ready || (!home && page !== "local")) return;
    const controller = new AbortController();
    async function refreshLinks() {
      try {
        const response = await request("/api/district-links", undefined, controller.signal);
        if (!controller.signal.aborted) {
          setPress(response.items);
          failPress(false);
        }
      } catch {
        if (!controller.signal.aborted) failPress(true);
      } finally {
        if (!controller.signal.aborted) checkingPress(false);
      }
    }
    void refreshLinks();
    const timer = setInterval(refreshLinks, 900000);
    return () => {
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
  const regional = [...ap.items, ...ts.items, ...india.items]
    .filter((x) => x.sensitivityFlag === "normal")
    .sort(
      (a, b) =>
        Number(!!b.imageUrl) - Number(!!a.imageUrl) ||
        Number(/[ఀ-౿]/.test(title(b, lang)) === te) - Number(/[ఀ-౿]/.test(title(a, lang)) === te),
    );
  const hero = local.items[0] || (!local.loading ? regional[0] : undefined);
  const top = breaking.items.find((a) => a.id !== hero?.id);
  const feedKey =
    !ready || home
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
  const feed = useFeed(feedKey, refresh, false, lang);
  const pressView =
    page === "local" &&
    (category === "press" || (!category && !feed.items.length && !feed.loading && links.length > 0));
  const rows = feedKey && !pressView ? feed.items : [];
  const a = rows[index];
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
  useEffect(() => {
    if (index >= rows.length && rows.length) turn(0);
  }, [index, rows.length]);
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
  const stale = home ? local : feed;
  const nav = [
    ["home", House, t("Home", "హోమ్")],
    ["all", Newspaper, t("News", "వార్తలు")],
    ["video", Clapperboard, label("video")],
    ["saved", Bookmark, t("Saved", "సేవ్")],
    ["settings", Settings2, t("More", "మరిన్ని")],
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
    <main className={"reader " + (te ? "font-te" : "")} lang={lang}>
      <header className="mast">
        {home ? (
          <>
            <BrandLogo inverted />
            <div className="flex-1" />
            <button className="language" onClick={() => language(te ? "en" : "te")}>
              {te ? "EN" : "తెలుగు"}
            </button>
          </>
        ) : (
          <>
            <button aria-label={t("Home", "హోమ్")} onClick={() => go("home")}>
              <ArrowLeft />
            </button>
            <strong className="flex-1">{label(page)}</strong>
            {page === "local" && (
              <button className="locator" onClick={() => show("location")}>
                <span>{place}</span>
                <ChevronDown size={15} />
              </button>
            )}
            <button aria-label={t("Refresh", "రిఫ్రెష్ చేయండి")} onClick={update}>
              <RefreshCw size={18} className={pending ? "animate-spin" : ""} />
            </button>
          </>
        )}
        <button aria-label={t("Search", "వెతకండి")} onClick={() => go("search")}>
          <Search />
        </button>
        {home && (
          <button
            aria-label={t("Breaking news", "ముఖ్య వార్తలు")}
            className="relative"
            onClick={() => go("breaking")}
          >
            <Bell />
            {!!breaking.items.length && <i />}
          </button>
        )}
      </header>
      {stale.error && stale.items.length > 0 && (
        <div className="offline">
          <WifiOff size={16} />
          {t("Last updated", "చివరి అప్‌డేట్")}{" "}
          {new Date(stale.updated).toLocaleTimeString(te ? "te-IN" : "en-IN", { hour12: !te })} {retry}
        </div>
      )}
      {home ? (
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
          {top && (
            <button className="flash" onClick={() => go("breaking")}>
              <b>{label("breaking")}</b>
              <span>{title(top, lang)}</span>
            </button>
          )}
          <section className="lead">
            {hero ? (
              <>
                <Photo key={hero.id} a={hero} lang={lang} open={() => show("photo")} />
                <button
                  className="lead-title"
                  onClick={() => (local.items[0] ? go("local") : openStory(hero))}
                >
                  <span className="kicker">
                    {hero.isBreaking ? label("breaking") : te ? hero.mandalNameTe : hero.mandalNameEn} ·{" "}
                    {time(hero, lang)}
                  </span>
                  <h1>{title(hero, lang)}</h1>
                </button>
              </>
            ) : local.loading ? (
              <div className="skeleton h-36" />
            ) : (
              <div className="blank-local">
                <BookOpen />
                <div>
                  <b>{label("local")}</b>
                  <p>
                    {local.error
                      ? t("Local news unavailable", "స్థానిక వార్తలు అందుబాటులో లేవు")
                      : t("No new local stories", "స్థానిక వార్తలు ఇంకా లేవు")}
                  </p>
                </div>
                {local.error ? (
                  retry
                ) : (
                  <button onClick={() => go("all")}>
                    <ArrowRight />
                  </button>
                )}
              </div>
            )}
          </section>
          <h2>{t("Editions", "వార్తా విభాగాలు")}</h2>
          <div className="editions">
            {regions.map((r) => {
              const Icon = icons[r],
                batch = front[r],
                item = batch.items[0];
              const unread = batch.items.filter((x) => !readIds.includes(x.id)).length;
              return (
                <button className="edition pressable" key={r} onClick={() => go(r)}>
                  <span>
                    <Icon size={20} />
                    {unread > 0 && !batch.error ? (
                      <em className="text-xs not-italic font-semibold">
                        {unread}
                        {batch.more ? "+" : ""} {t("unread", "కొత్తవి")}
                      </em>
                    ) : (
                      <ArrowUpRight size={16} />
                    )}
                  </span>
                  <strong>{label(r)}</strong>
                  <small>
                    {item
                      ? time(item, lang)
                      : r === "local" && links.length
                        ? t("Publisher headlines", "పత్రికల శీర్షికలు")
                        : batch.loading
                          ? "…"
                          : batch.error
                            ? t("Unavailable", "అందుబాటులో లేదు")
                            : t("No stories yet", "వార్తలు లేవు")}
                  </small>
                </button>
              );
            })}
          </div>
          {local.items.length > 1 && (
            <>
              <h2>{t("More from Markapur", "మరిన్ని స్థానిక వార్తలు")}</h2>
              {local.items.slice(1, 5).map((item, i) => (
                <button
                  className="headline"
                  key={item.id}
                  onClick={() => {
                    go("local");
                    turn(i + 1);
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
          {ready && <LocalDesk lang={lang} mandal={mandal} refresh={refresh} />}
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
          {(["all", "ap", "ts", "local", "india"] as Page[]).includes(page) && (
            <div className="topics no-scrollbar">
              {page === "local" &&
                !!links.length &&
                (category === "press" || !!feed.items.length || !!category) && (
                  <button
                    aria-pressed={category === "press"}
                    onClick={() => {
                      turn(0);
                      filter("press");
                    }}
                  >
                    {t("In the press", "పత్రికల్లో")}
                  </button>
                )}
              {["", ...Object.keys(newsTopics)].map((c) => (
                <button
                  key={c}
                  aria-pressed={category === c}
                  onClick={() => {
                    turn(0);
                    filter(c);
                  }}
                >
                  {te ? newsTopics[c] || "అన్నీ" : c || "All"}
                </button>
              ))}
            </div>
          )}
          {pressView && links.length ? (
            <section className="home no-scrollbar" key={mandal}>
              {pressList(24)}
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
      {(home || !a) && (
        <nav>
          {nav.map(([key, Icon, text]) => (
            <button
              key={key}
              aria-current={page === key ? "page" : undefined}
              onClick={() => (key === "settings" ? show("settings") : go(key))}
            >
              <Icon />
              {text}
            </button>
          ))}
        </nav>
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
      {panel === "settings" && (
        <Dialog label={t("Settings", "సెట్టింగ్‌లు")} close={close}>
          <button className="row" onClick={() => language(te ? "en" : "te")}>
            {te ? "ఇంగ్లీష్" : "తెలుగు"}
          </button>
          {(
            [
              [dark, night, "night", t("Dark mode", "డార్క్ మోడ్")],
              [large, enlarge, "large", t("Large text", "పెద్ద అక్షరాలు")],
              [lite, limitData, "lite", t("Hide list thumbnails", "చిన్న చిత్రాలు దాచండి")],
            ] as const
          ).map(([v, fn, k, name]) => (
            <button
              className="row"
              key={k}
              aria-pressed={v}
              onClick={() => {
                fn(!v);
                save(k, !v);
              }}
            >
              {name}
              {v && <Check />}
            </button>
          ))}
          <BrowserAlerts
            mandal={mandal}
            place={te ? location?.nameTe || place : location?.nameEn || place}
            te={te}
          />
          <button className="row" onClick={() => show("verify")}>
            {t("Verify a story code", "వార్త కోడ్ తనిఖీ")}
          </button>
          {[
            ["login", "Sign in", "లాగిన్"],
            ["reporter", "Submit news", "వార్త పంపండి"],
            ["admin", "Newsroom", "న్యూస్‌రూమ్"],
            ["editorial-policy", "Editorial policy", "సంపాదకీయ విధానం"],
            ["grievance", "Grievances", "ఫిర్యాదులు"],
            ["privacy", "Privacy", "గోప్యత"],
            ["terms", "Terms", "నిబంధనలు"],
            ["delete-account", "Delete account", "ఖాతా తొలగించండి"],
          ].map(([url, en, tel]) => (
            <a key={url} className="row" href={"/" + url}>
              {t(en, tel)}
              <ArrowUpRight size={17} />
            </a>
          ))}
          <button
            className="row"
            onClick={async () => {
              await getSupabaseBrowser()?.auth.signOut();
              close();
            }}
          >
            {t("Sign out", "లాగౌట్")}
          </button>
        </Dialog>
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
