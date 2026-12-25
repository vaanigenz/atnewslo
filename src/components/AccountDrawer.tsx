"use client";
import React, { useEffect } from "react";
import {
  ArrowRight,
  Bookmark,
  Briefcase,
  ChevronRight,
  Clapperboard,
  Landmark,
  MapPin,
  MessageSquare,
  Newspaper,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Trophy,
  UserRound,
} from "lucide-react";
import type { Lang } from "@/lib/types";

export function AccountDrawer({
  open,
  lang,
  signedIn,
  place,
  onClose,
  onReturnToNews,
  onOpenSettings,
  onOpenSearch,
  onOpenLocation,
  onOpenCategory,
  onOpenVerify,
  onOpenSaved,
  onOpenReels,
  onToggleLang,
}: {
  open: boolean;
  lang: Lang;
  signedIn: boolean;
  place: string;
  onClose: () => void;
  onReturnToNews: () => void;
  onOpenSettings: () => void;
  onOpenSearch: () => void;
  onOpenLocation: () => void;
  onOpenCategory: (cat: string) => void;
  onOpenVerify: () => void;
  onOpenSaved: () => void;
  onOpenReels: () => void;
  onToggleLang: () => void;
}) {
  const te = lang === "te";
  const t = (en: string, tel: string) => (te ? tel : en);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const quickCats = [
    { key: "", label: t("For you", "మీకోసం"), icon: Sparkles, active: true },
    { key: "Civic", label: t("News", "వార్తలు"), icon: Newspaper, active: false },
    { key: "Politics", label: t("Politics", "రాజకీయాలు"), icon: Landmark, active: false },
    { key: "Business", label: t("Business", "వ్యాపారం"), icon: TrendingUp, active: false },
    { key: "Sports", label: t("Sports", "క్రీడలు"), icon: Trophy, active: false },
    { key: "Entertainment", label: t("Cinema", "సినిమా"), icon: Clapperboard, active: false },
  ];

  return (
    <div className="rn-drawer-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={t("Account and menu", "ఖాతా మరియు మెనూ")}>
      <aside className="rn-drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="rn-drawer-head">
          <div className="rn-drawer-head-left">
            <button type="button" onClick={onOpenSettings} aria-label={t("Settings", "సెట్టింగ్‌లు")}>
              <Settings size={21} />
            </button>
            <button type="button" onClick={onOpenSearch} aria-label={t("Search", "శోధన")}>
              <Search size={21} />
            </button>
          </div>
          <button type="button" className="rn-drawer-news-btn" onClick={onReturnToNews}>
            {t("News", "న్యూస్")} <ChevronRight size={17} />
          </button>
        </div>

        <div className="rn-drawer-scroll no-scrollbar">
          {/* Identity & language quick row */}
          <div className="rn-drawer-identity">
            <div className="rn-drawer-avatar">
              <UserRound size={20} />
            </div>
            <div className="rn-drawer-id-copy">
              <strong>{signedIn ? t("Signed-in reader", "సైన్-ఇన్ పాఠకులు") : t("Guest reader", "అతిథి పాఠకులు")}</strong>
              <small>{te ? "AT@Newslo · మార్కాపురం, AP/TS" : "AT@Newslo · Markapuram, AP/TS"}</small>
            </div>
            <button type="button" className="rn-lang-chip" onClick={onToggleLang}>
              {te ? "EN" : "తెలుగు"}
            </button>
          </div>

          {/* Selected locality row */}
          <button type="button" className="rn-drawer-location" onClick={onOpenLocation}>
            <MapPin size={20} className="rn-loc-icon" />
            <span>
              <small>{t("Your selected location", "మీరు ఎంచుకున్న స్థానం")}</small>
              <strong>
                {place} <em>({t("Change", "మార్చండి")})</em>
              </strong>
            </span>
            <span className="rn-circle-arrow">
              <ArrowRight size={16} />
            </span>
          </button>

          {/* Horizontal category icons */}
          <div className="rn-drawer-cats-block">
            <h3>{t("Categories", "విభాగాలు")}</h3>
            <div className="rn-drawer-cat-rail no-scrollbar" data-hscroll>
              {quickCats.map((c) => {
                const Icon = c.icon;
                return (
                  <button key={c.label} type="button" onClick={() => onOpenCategory(c.key)}>
                    <span className={`rn-cat-icon-circle ${c.active ? "active" : ""}`}>
                      <Icon size={20} />
                    </span>
                    <small>{c.label}</small>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Real backed rows */}
          <div className="rn-drawer-rows">
            <button type="button" onClick={onOpenVerify}>
              <ShieldCheck size={19} className="rn-row-ic" />
              <span>{t("Fact Check", "ఫ్యాక్ట్ చెక్")}</span>
              <em className="rn-row-cta">{t("CHECK NOW", "తనిఖీ చేయండి")}</em>
            </button>
            <button type="button" onClick={onOpenReels}>
              <Clapperboard size={19} className="rn-row-ic" />
              <span>{t("News Reels", "న్యూస్ రీల్స్")}</span>
              <ChevronRight size={17} />
            </button>
            <button type="button" onClick={onOpenSaved}>
              <Bookmark size={19} className="rn-row-ic" />
              <span>{t("Saved Stories", "సేవ్ చేసిన వార్తలు")}</span>
              <ChevronRight size={17} />
            </button>
            <a href="/reporter">
              <Briefcase size={19} className="rn-row-ic" />
              <span>{t("Submit Local News", "స్థానిక వార్త పంపండి")}</span>
              <ChevronRight size={17} />
            </a>
            <button type="button" onClick={onOpenSettings}>
              <Settings size={19} className="rn-row-ic" />
              <span>{t("Settings", "సెట్టింగ్‌లు")}</span>
              <ChevronRight size={17} />
            </button>
            <a href="/grievance">
              <MessageSquare size={19} className="rn-row-ic" />
              <span>{t("Feedback & Complaints", "మీ స్పందన & ఫిర్యాదులు")}</span>
              <ChevronRight size={17} />
            </a>
            <a href="/editorial-policy">
              <Newspaper size={19} className="rn-row-ic" />
              <span>{t("Editorial Policy & Contact", "సంప్రదించండి & విధానం")}</span>
              <ChevronRight size={17} />
            </a>
          </div>
        </div>
      </aside>
    </div>
  );
}
