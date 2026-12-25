"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Briefcase,
  ChevronRight,
  Clapperboard,
  EyeOff,
  Landmark,
  MapPin,
  Newspaper,
  Pencil,
  Plus,
  Search,
  TrendingUp,
  Trophy,
  X,
} from "lucide-react";
import { MARKAPUR_MANDALS } from "@/lib/markapur-data";
import { title } from "./reader-data";
import type { Article, Lang } from "@/lib/types";
import type { HomeCoverItem } from "./HomeView";

export function CategoriesSheet({
  open,
  lang,
  place,
  villageLabel,
  unreadCount,
  covers,
  localImg,
  jobsImg,
  stories,
  onClose,
  onOpenLocation,
  onSelectMandal,
  onOpenAllNews,
  onOpenUnread,
  onOpenCategory,
  onOpenEdition,
  onOpenLocalNews,
  onOpenJobs,
  onOpenStory,
}: {
  open: boolean;
  lang: Lang;
  place: string;
  villageLabel?: string;
  unreadCount: number;
  covers: HomeCoverItem[];
  localImg?: string;
  jobsImg?: string;
  stories: Article[];
  onClose: () => void;
  onOpenLocation: () => void;
  onSelectMandal: (mandalId: string) => void;
  onOpenAllNews: () => void;
  onOpenUnread: () => void;
  onOpenCategory: (cat: string) => void;
  onOpenEdition: (ed: "ap" | "ts" | "india") => void;
  onOpenLocalNews: () => void;
  onOpenJobs: () => void;
  onOpenStory: (a: Article) => void;
}) {
  const te = lang === "te";
  const t = (en: string, tel: string) => (te ? tel : en);
  const [query, setQuery] = useState("");
  const sheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const q = query.trim().toLowerCase();
  const matchedMandals = useMemo(() => {
    if (!q) return [];
    return MARKAPUR_MANDALS.filter(
      (m) => m.nameEn.toLowerCase().includes(q) || m.nameTe.toLowerCase().includes(q),
    ).slice(0, 8);
  }, [q]);

  const matchedStories = useMemo(() => {
    if (!q) return [];
    return stories
      .filter((s) => (s.titleTe + " " + s.titleEn + " " + s.category).toLowerCase().includes(q))
      .slice(0, 6);
  }, [q, stories]);

  if (!open) return null;

  // Swipe-down to dismiss directly via transform (zero React re-renders during drag)
  let dragStartY = 0;
  let dragging = false;
  let lastDragY = 0;
  const onHandleDown = (e: React.PointerEvent) => {
    dragging = true;
    dragStartY = lastDragY = e.clientY;
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events
    }
    if (sheetRef.current) sheetRef.current.style.transition = "none";
  };
  const onHandleMove = (e: React.PointerEvent) => {
    if (!dragging || !sheetRef.current) return;
    lastDragY = e.clientY;
    const dy = Math.max(0, e.clientY - dragStartY);
    sheetRef.current.style.transform = `translate3d(0,${dy}px,0)`;
  };
  const onHandleUp = () => {
    if (!dragging || !sheetRef.current) return;
    dragging = false;
    const dy = Math.max(0, lastDragY - dragStartY);
    sheetRef.current.style.transition = "transform 220ms cubic-bezier(0.32, 0.72, 0, 1)";
    if (dy > 110) {
      sheetRef.current.style.transform = "translate3d(0,100%,0)";
      window.setTimeout(onClose, 180);
    } else {
      sheetRef.current.style.transform = "translate3d(0,0,0)";
    }
  };

  const newsRows = [
    { key: "all", icon: Newspaper, label: t("All News", "ఆల్ న్యూస్"), count: 0, onClick: onOpenAllNews },
    { key: "unread", icon: EyeOff, label: t("Unread", "చదవనివి"), count: unreadCount, onClick: onOpenUnread },
    { key: "Politics", icon: Landmark, label: t("Politics", "రాజకీయాలు"), count: 0, onClick: () => onOpenCategory("Politics") },
    { key: "Entertainment", icon: Clapperboard, label: t("Cinema", "సినిమాలు"), count: 0, onClick: () => onOpenCategory("Entertainment") },
    { key: "Sports", icon: Trophy, label: t("Sports", "క్రీడలు"), count: 0, onClick: () => onOpenCategory("Sports") },
    { key: "Business", icon: TrendingUp, label: t("Business", "వ్యాపారం"), count: 0, onClick: () => onOpenCategory("Business") },
  ];

  return (
    <div className="rn-sheet-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={t("Categories", "కేటగిరీలు")}>
      <div className="rn-sheet-wrap" ref={sheetRef} onClick={(e) => e.stopPropagation()}>
        {/* Floating centered circular close button directly above sheet (matching 00:43–00:53) */}
        <button
          type="button"
          className="rn-sheet-floating-close"
          onClick={onClose}
          aria-label={t("Close categories", "మూసివేయండి")}
        >
          <X size={20} />
        </button>

        <div className="rn-sheet">
          <div
            className="rn-sheet-drag-zone"
            onPointerDown={onHandleDown}
            onPointerMove={onHandleMove}
            onPointerUp={onHandleUp}
            onPointerCancel={onHandleUp}
          >
            <div className="rn-sheet-handle" />
          </div>

          <div className="rn-sheet-search">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("Search locations, categories, stories...", "సెర్చ్ చేయండి..")}
              aria-label={t("Search categories and places", "విభాగాలు మరియు ప్రాంతాలు వెతకండి")}
            />
            <Search size={19} className="rn-sheet-search-ic" />
          </div>

          <div className="rn-sheet-body no-scrollbar">
            {q ? (
              <div className="rn-sheet-results">
                {matchedMandals.length > 0 && (
                  <>
                    <h4>{t("Locations", "ప్రాంతాలు")}</h4>
                    {matchedMandals.map((m) => (
                      <button key={m.id} type="button" className="rn-search-row" onClick={() => onSelectMandal(m.id)}>
                        <MapPin size={16} />
                        <span>{te ? m.nameTe : m.nameEn}</span>
                        <ChevronRight size={16} />
                      </button>
                    ))}
                  </>
                )}
                {matchedStories.length > 0 && (
                  <>
                    <h4>{t("Stories", "వార్తలు")}</h4>
                    {matchedStories.map((s) => (
                      <button key={s.id} type="button" className="rn-search-row" onClick={() => onOpenStory(s)}>
                        <Newspaper size={16} />
                        <span>{title(s, lang)}</span>
                        <ChevronRight size={16} />
                      </button>
                    ))}
                  </>
                )}
                {!matchedMandals.length && !matchedStories.length && (
                  <p className="rn-sheet-empty">{t("No matching results", "ఫలితాలు లేవు")}</p>
                )}
              </div>
            ) : (
              <>
                <div className="rn-section-rule">
                  <span>{t("LOCAL CATEGORIES", "లోకల్ కేటగిరీలు")}</span>
                </div>
                <div className="rn-cat-rail no-scrollbar" data-hscroll>
                  {/* Dark Favorite Locations Card */}
                  <div className="rn-fav-card">
                    <h4>{t("Favorite Locations", "ఎంచుకున్న ప్రాంతం")}</h4>
                    <button type="button" className="rn-fav-item" onClick={onOpenLocation}>
                      <span className="rn-fav-pin">
                        <MapPin size={15} />
                      </span>
                      <span className="rn-fav-copy">
                        <strong>{villageLabel || place}</strong>
                        <small>{place}, {te ? "మార్కాపురం" : "Markapuram"}</small>
                      </span>
                      <Pencil size={14} className="rn-fav-edit" />
                    </button>
                    <button type="button" className="rn-fav-add" onClick={onOpenLocation}>
                      <Plus size={16} /> {t("Add Location", "ప్రాంతం మార్చండి")}
                    </button>
                  </div>

                  {/* #2 Local News */}
                  <button type="button" className="rn-cat-photo-card" onClick={onOpenLocalNews}>
                    {localImg && <img src={localImg} alt="" loading="lazy" />}
                    <div className="rn-cover-scrim" />
                    <div className="rn-cover-top">
                      <b className="rn-cover-num">2</b>
                      <span className="rn-cover-meta">
                        <strong>{place}</strong>
                        <small>{t("of 3", "3 లో")}</small>
                      </span>
                    </div>
                    <div className="rn-cover-bottom">
                      <h3>{t("Local News", "స్థానిక వార్తలు")}</h3>
                      <span className="rn-cover-cta">
                        {t("For your town...", "మీ ఊరి వార్తలకోసం...")} <ChevronRight size={13} />
                      </span>
                    </div>
                  </button>

                  {/* #3 Local Jobs */}
                  <button type="button" className="rn-cat-photo-card" onClick={onOpenJobs}>
                    {jobsImg && <img src={jobsImg} alt="" loading="lazy" />}
                    <div className="rn-cover-scrim" />
                    <div className="rn-cover-top">
                      <b className="rn-cover-num">3</b>
                      <span className="rn-cover-meta">
                        <strong>{t("Local Jobs", "లోకల్ జాబ్స్")}</strong>
                        <small>{t("of 3", "3 లో")}</small>
                      </span>
                    </div>
                    <div className="rn-cover-bottom">
                      <h3>
                        <Briefcase size={16} style={{ display: "inline", marginRight: 5 }} />
                        {t("Local Jobs", "లోకల్ జాబ్స్")}
                      </h3>
                      <span className="rn-cover-cta">
                        {t("Nearby openings...", "మీ దగ్గర్లో జాబ్స్...")} <ChevronRight size={13} />
                      </span>
                    </div>
                  </button>
                </div>

                <div className="rn-section-rule">
                  <span>{t("NEWS CATEGORIES", "న్యూస్ కేటగిరీలు")}</span>
                </div>
                <div className="rn-cat-rail no-scrollbar" data-hscroll>
                  {/* Dark 6-row News Categories Menu */}
                  <div className="rn-menu-card">
                    {newsRows.map(({ key, icon: Icon, label, count, onClick }) => (
                      <button key={key} type="button" onClick={onClick}>
                        <span className="rn-menu-ic-wrap">
                          <Icon size={17} />
                          {count > 0 && <b className="rn-unread-dot">{count > 99 ? "99+" : count}</b>}
                        </span>
                        <span className="rn-menu-label">{label}</span>
                        <ChevronRight size={15} opacity={0.7} />
                      </button>
                    ))}
                  </div>

                  {/* Edition covers + 6 primary feature covers */}
                  {covers.map((c) => (
                    <button key={c.id} type="button" className="rn-cat-photo-card" onClick={c.onClick}>
                      {c.img && <img src={c.img} alt="" loading="lazy" />}
                      <div className="rn-cover-scrim" />
                      <div className="rn-cover-top">
                        <b className="rn-cover-num">{c.num}</b>
                        <span className="rn-cover-meta">
                          <strong>{c.label}</strong>
                          <small>{c.countLabel}</small>
                        </span>
                      </div>
                      <div className="rn-cover-bottom">
                        <h3>{c.caption}</h3>
                        <span className="rn-cover-cta">
                          {c.cta} <ChevronRight size={13} />
                        </span>
                      </div>
                    </button>
                  ))}

                  {/* Accessible AP / TS / India shortcuts */}
                  {(
                    [
                      ["ap", t("Andhra Pradesh", "ఆంధ్రప్రదేశ్")],
                      ["ts", t("Telangana", "తెలంగాణ")],
                      ["india", t("India", "జాతీయం")],
                    ] as const
                  ).map(([key, label]) => (
                    <button key={key} type="button" className="rn-cat-photo-card rn-cat-solid" onClick={() => onOpenEdition(key)}>
                      <div className="rn-cover-bottom">
                        <h3>{label}</h3>
                        <span className="rn-cover-cta">
                          {t("Open edition", "చూడండి")} <ChevronRight size={13} />
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
