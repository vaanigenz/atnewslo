"use client";
import React, { useState } from "react";
import { ChevronDown, ChevronRight, Home, UserRound } from "lucide-react";
import type { Lang } from "@/lib/types";

const FAQS = [
  {
    qEn: "How do I submit a local news report?",
    qTe: "AT@NewsLo కు స్థానిక వార్తలను ఎలా పంపాలి?",
    aEn: "Tap Submit News above, sign in, attach a clear photo and write a factual headline and short summary. Our editorial desk checks every submission before publication.",
    aTe: "పైన 'వార్త పంపండి' నొక్కి సైన్ ఇన్ చేసి, స్పష్టమైన ఫోటోతో సరైన శీర్షిక మరియు సంక్షిప్త సమాచారాన్ని పంపండి. ప్రతి వార్తను మా ఎడిటోరియల్ డెస్క్ పరిశీలించిన తర్వాత ప్రచురిస్తుంది.",
  },
  {
    qEn: "How long does editorial review take?",
    qTe: "వార్త ప్రచురితమవడానికి ఎంత సమయం పడుతుంది?",
    aEn: "Regular local news is reviewed through our L1/L2/L3 verification desk. Sensitive, crime, political or health reports require senior verification before going live.",
    aTe: "సాధారణ స్థానిక వార్తలు L1/L2/L3 ధృవీకరణ తర్వాత ప్రచురించబడతాయి. సున్నితమైన, నేర, రాజకీయ లేదా ఆరోగ్య వార్తలకు సీనియర్ ఎడిటర్ ధృవీకరణ తప్పనిసరి.",
  },
  {
    qEn: "Can I change my district, mandal or language?",
    qTe: "జిల్లా, మండలం మరియు భాషను మార్చుకునే అవకాశం ఉందా?",
    aEn: "Yes. Open the Categories sheet or Account menu anytime to switch between Telugu and English and pick any Markapuram district mandal or village.",
    aTe: "అవును. కేటగిరీలు లేదా ఖాతా మెనూ ద్వారా ఎప్పుడైనా తెలుగు / ఇంగ్లీష్ భాషను మరియు మార్కాపురం జిల్లాలోని మీ మండలం లేదా గ్రామాన్ని మార్చుకోవచ్చు.",
  },
  {
    qEn: "How can local businesses advertise on AT@NewsLo?",
    qTe: "స్థానిక వ్యాపారాలు ప్రకటనలు ఎలా ఇవ్వగలవు?",
    aEn: "Tap the Local Advertising card above to send your business name, mandal, and preferred dates. Our team will follow up directly with available slots.",
    aTe: "పైన ఉన్న 'స్థానిక ప్రకటనలు' కార్డును నొక్కి మీ వ్యాపార పేరు, మండలం మరియు తేదీలను పంపండి. మా బృందం అందుబాటులో ఉన్న స్లాట్‌లతో సంప్రదిస్తుంది.",
  },
  {
    qEn: "How do I report a factual error or raise a complaint?",
    qTe: "వార్తలోని తప్పును లేదా ఫిర్యాదును ఎలా తెలియజేయాలి?",
    aEn: "Use the Report option inside any story menu, or visit our Grievance & Help page. All complaints are handled under India IT Rules 2021.",
    aTe: "ఏదైనా వార్తలోని మెనూలో 'ఫిర్యాదు' ఎంచుకోండి లేదా సహాయం & ఫిర్యాదుల పేజీని తెరవండి. అన్ని ఫిర్యాదులు భారత IT నియమాలు 2021 ప్రకారం పరిష్కరించబడతాయి.",
  },
  {
    qEn: "How do I delete my account or saved data?",
    qTe: "నా ఖాతాను లేదా సేవ్ చేసిన డేటాను ఎలా తొలగించాలి?",
    aEn: "Open Account → Settings → Delete account to submit a permanent deletion request anytime.",
    aTe: "ఖాతా → సెట్టింగ్‌లు → ఖాతా తొలగించండి ద్వారా ఎప్పుడైనా మీ ఖాతాను శాశ్వతంగా తొలగించడానికి అభ్యర్థించవచ్చు.",
  },
];

export function PostAndHelp({
  lang,
  signedIn,
  photoReporter,
  photoAdvertise,
  onHome,
}: {
  lang: Lang;
  signedIn: boolean;
  photoReporter?: string;
  photoAdvertise?: string;
  onHome: () => void;
}) {
  const te = lang === "te";
  const t = (en: string, tel: string) => (te ? tel : en);
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <section className="rn-post-page no-scrollbar">
      <div className="rn-post-header">
        <div className="rn-post-avatar rn-mast-badge is-profile">
          <UserRound size={20} strokeWidth={2.5} />
        </div>
        <div className="rn-post-user">
          <strong>{t("Welcome", "స్వాగతం")}</strong>
          <small>{signedIn ? t("Verified Account", "సైన్-ఇన్ ఖాతా") : t("Guest User", "అతిథి పాఠకులు")}</small>
        </div>
        <button type="button" className="rn-post-home-btn rn-mast-badge is-post" onClick={onHome} aria-label={t("Home", "హోమ్")}>
          <Home size={20} strokeWidth={2.4} />
        </button>
      </div>

      {/* Two equal grayscale photo tiles side-by-side matching 01:08.5–01:15.6 */}
      <div className="rn-post-tiles">
        <a href="/reporter" className="rn-post-tile">
          {photoReporter && <img src={photoReporter} alt="" loading="lazy" />}
          <div className="rn-post-tile-scrim" />
          <div className="rn-post-tile-body">
            <span className="rn-post-num">1</span>
            <div>
              <strong>{t("Post Reel, Video or Photo", "రీల్, వీడియో లేదా ఫోటో పోస్ట్ చేయండి")}</strong>
              <p>{t("Share verified local news, photos or short clips for review.", "ధృవీకరణ కోసం ఫోటోలు, వీడియోలు లేదా రీల్స్ పంపండి.")}</p>
            </div>
          </div>
          <span className="rn-post-cta">
            {t("Submit news", "న్యూస్ పోస్ట్ చేయండి")} <ChevronRight size={14} />
          </span>
        </a>

        <a href="/advertise" className="rn-post-tile">
          {photoAdvertise && <img src={photoAdvertise} alt="" loading="lazy" />}
          <div className="rn-post-tile-scrim" />
          <div className="rn-post-tile-body">
            <span className="rn-post-num">2</span>
            <div>
              <strong>{t("Local advertising", "స్థానిక ప్రకటనలు")}</strong>
              <p>{t("Reach readers across Markapur & AP/TS.", "మార్కాపురం & AP/TS పాఠకులకు చేరండి.")}</p>
            </div>
          </div>
          <span className="rn-post-cta">
            {t("Learn more", "ఎలాగో తెలుసుకోండి")} <ChevronRight size={14} />
          </span>
        </a>
      </div>

      <h2 className="rn-faq-heading">{t("Frequently asked questions", "తరచుగా అడుగు ప్రశ్నలు")}</h2>
      <div className="rn-faq-card">
        {FAQS.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div key={idx} className="rn-faq-row">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenIdx(isOpen ? null : idx)}
              >
                <span>{te ? item.qTe : item.qEn}</span>
                {isOpen ? <ChevronDown size={17} /> : <ChevronRight size={17} />}
              </button>
              {isOpen && <p>{te ? item.aTe : item.aEn}</p>}
            </div>
          );
        })}
      </div>

      <div className="rn-post-links">
        <a href="/editorial-policy">{t("Editorial Policy", "సంపాదకీయ విధానం")}</a>
        <a href="/privacy">{t("Privacy Policy", "గోప్యతా విధానం")}</a>
        <a href="/grievance">{t("Grievance Officer", "ఫిర్యాదు అధికారి")}</a>
      </div>
    </section>
  );
}
