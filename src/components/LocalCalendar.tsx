"use client";
import { Body, EclipticGeoMoon, MoonPhase, Observer, SearchRiseSet } from "astronomy-engine";
import { useEffect, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Clock, Moon, Sunrise, Sunset } from "lucide-react";
import { MARKAPUR_MANDALS } from "@/lib/markapur-data";

const DAY_MS = 86400000;
const IST_MS = 19800000;
const getTodayIndex = () => Math.floor((Date.now() + IST_MS) / DAY_MS);

const PHASES = [
  "పాడ్యమి విదియ తదియ చవితి పంచమి షష్ఠి సప్తమి అష్టమి నవమి దశమి ఏకాదశి ద్వాదశి త్రయోదశి చతుర్దశి పౌర్ణమి",
  "Pratipada Dwitiya Tritiya Chaturthi Panchami Shashthi Saptami Ashtami Navami Dashami Ekadashi Dwadashi Trayodashi Chaturdashi Purnima",
];
const SIGNS = [
  "మేషం వృషభం మిథునం కర్కాటకం సింహం కన్య తుల వృశ్చికం ధనుస్సు మకరం కుంభం మీనం",
  "Aries Taurus Gemini Cancer Leo Virgo Libra Scorpio Sagittarius Capricorn Aquarius Pisces",
];
const STARS = [
  "అశ్విని భరణి కృత్తిక రోహిణి మృగశిర ఆరుద్ర పునర్వసు పుష్యమి ఆశ్లేష మఖ పుబ్బ ఉత్తర హస్త చిత్త స్వాతి విశాఖ అనూరాధ జ్యేష్ఠ మూల పూర్వాషాఢ ఉత్తరాషాఢ శ్రవణం ధనిష్ఠ శతభిషం పూర్వాభాద్ర ఉత్తరాభాద్ర రేవతి",
  "Ashwini Bharani Krittika Rohini Mrigashira Ardra Punarvasu Pushya Ashlesha Magha Purva-Phalguni Uttara-Phalguni Hasta Chitra Swati Vishakha Anuradha Jyeshtha Mula Purva-Ashadha Uttara-Ashadha Shravana Dhanishtha Shatabhisha Purva-Bhadrapada Uttara-Bhadrapada Revati",
];
const VARAS = [
  ["ఆదివారం", "సోమవారం", "మంగళవారం", "బుధవారం", "గురువారం", "శుక్రవారం", "శనివారం"],
  ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
];

// Standard daytime eighth-segment indices (1..8) by JS weekday (0=Sun .. 6=Sat)
const RAHU_SEG = [8, 2, 7, 5, 6, 4, 3];
const YAMA_SEG = [5, 4, 3, 2, 1, 7, 6];
const GULIKA_SEG = [7, 6, 5, 4, 3, 2, 1];

export default function LocalCalendar({ te, mandal }: { te: boolean; mandal: string }) {
  const [base, setBase] = useState(getTodayIndex);
  const [offset, setOffset] = useState(0);
  const [subTab, setSubTab] = useState<"panchangam" | "timings" | "rasi">("panchangam");

  useEffect(() => {
    const timer = setInterval(() => setBase(getTodayIndex()), 60000);
    return () => clearInterval(timer);
  }, []);

  const loc = MARKAPUR_MANDALS.find((m) => m.id === mandal) ?? MARKAPUR_MANDALS[0];
  const observer = new Observer(loc.lat, loc.lng, 0);
  const midnight = new Date((base + offset) * DAY_MS - IST_MS);
  const rise = SearchRiseSet(Body.Sun, observer, 1, midnight, 1);
  const sunset = SearchRiseSet(Body.Sun, observer, -1, midnight, 1);
  if (!rise || !sunset) {
    return (
      <div className="rn-cal-empty" role="status">
        {te ? "గణన అందుబాటులో లేదు" : "Calculation unavailable"}
      </div>
    );
  }

  const lang = te ? 0 : 1;
  const locale = te ? "te-IN" : "en-IN";
  const zone = "Asia/Kolkata";
  const formatTime = (date: Date) =>
    date.toLocaleTimeString(locale, { timeZone: zone, hour: "numeric", minute: "2-digit", hour12: true });

  const riseMs = rise.date.getTime();
  const setMs = sunset.date.getTime();
  const octantMs = (setMs - riseMs) / 8;
  const istWeekday = new Date(riseMs + IST_MS).getUTCDay();
  const slotRange = (seg: number) =>
    `${formatTime(new Date(riseMs + (seg - 1) * octantMs))} – ${formatTime(new Date(riseMs + seg * octantMs))}`;

  const tithiIdx = Math.floor(MoonPhase(rise) / 12);
  // Approximate Lahiri precession from J2000, evaluated at local sunrise
  const ayanamsa = 23.8571 + ((rise.tt / 365.2425) * 50.29) / 3600;
  const moonLon = (360 + EclipticGeoMoon(rise).lon - ayanamsa) % 360;
  const phase = tithiIdx === 29 ? (te ? "అమావాస్య" : "Amavasya") : PHASES[lang].split(" ")[tithiIdx % 15];
  const paksha = tithiIdx < 15 ? (te ? "శుక్ల పక్షం" : "Shukla Paksha") : te ? "కృష్ణ పక్షం" : "Krishna Paksha";
  const nakshatra = STARS[lang].split(" ")[Math.floor((moonLon * 27) / 360)];
  const rasiList = SIGNS[lang].split(" ");
  const moonRasiIdx = Math.floor(moonLon / 30);
  const moonRasi = rasiList[moonRasiIdx];
  const istDateNum = new Date(riseMs + IST_MS).getUTCDate();
  const monthLabel = rise.date.toLocaleDateString(locale, { month: "long", year: "numeric", timeZone: zone });

  return (
    <div className="rn-cal">
      {/* Navy & Gold Hero Panchangam Header */}
      <div className="rn-cal-hero" key={offset}>
        <div className="rn-cal-nav">
          <button
            type="button"
            className="rn-cal-arrow"
            aria-label={te ? "ముందు రోజు" : "Previous day"}
            disabled={offset <= -365}
            onClick={() => setOffset((n) => n - 1)}
          >
            <ChevronLeft size={20} />
          </button>

          <div className="rn-cal-date-center">
            <span className="rn-cal-day-num">{istDateNum}</span>
            <span className="rn-cal-date-copy">
              <strong>{VARAS[lang][istWeekday]}</strong>
              <small>{monthLabel}</small>
            </span>
          </div>

          <button
            type="button"
            className="rn-cal-arrow"
            aria-label={te ? "తర్వాతి రోజు" : "Next day"}
            disabled={offset >= 365}
            onClick={() => setOffset((n) => n + 1)}
          >
            <ChevronRight size={20} />
          </button>
        </div>

        <div className="rn-cal-meta-bar">
          <span>
            <CalendarDays size={13} /> {te ? loc.nameTe : loc.nameEn} · {paksha}
          </span>
          {offset !== 0 ? (
            <button type="button" className="rn-cal-today-btn" onClick={() => setOffset(0)}>
              {te ? "ఈరోజుకు వెళ్ళండి" : "Back to Today"}
            </button>
          ) : (
            <span className="rn-cal-today-tag">{te ? "ఈరోజు" : "TODAY"}</span>
          )}
        </div>

        <div className="rn-cal-sun-grid">
          <div className="rn-cal-sun-tile">
            <Sunrise size={17} />
            <span>
              <small>{te ? "సూర్యోదయం" : "Sunrise"}</small>
              <strong>{formatTime(rise.date)}</strong>
            </span>
          </div>
          <div className="rn-cal-sun-tile">
            <Sunset size={17} />
            <span>
              <small>{te ? "సూర్యాస్తమయం" : "Sunset"}</small>
              <strong>{formatTime(sunset.date)}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Animated sub-tabs */}
      <div className="rn-cal-tabs" role="tablist">
        {(
          [
            ["panchangam", te ? "పంచాంగం" : "Panchangam"],
            ["timings", te ? "కాలాలు" : "Timings"],
            ["rasi", te ? "చంద్ర రాశి" : "Moon Rasi"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={subTab === id}
            className={subTab === id ? "active" : ""}
            onClick={() => setSubTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tab Body */}
      <div className="rn-cal-panel" key={`${subTab}-${offset}`}>
        {subTab === "panchangam" && (
          <div className="rn-cal-grid">
            <div className="rn-cal-stat">
              <small>{te ? "తిథి" : "Tithi"}</small>
              <strong>{phase}</strong>
              <span>{paksha}</span>
            </div>
            <div className="rn-cal-stat">
              <small>{te ? "నక్షత్రం" : "Nakshatra"}</small>
              <strong>{nakshatra}</strong>
              <span>{te ? "సూర్యోదయ సమయానికి" : "At sunrise"}</span>
            </div>
            <div className="rn-cal-stat">
              <small>{te ? "చంద్ర రాశి" : "Moon Sign"}</small>
              <strong>{moonRasi}</strong>
              <span>{te ? "లాహిరి అయనాంశం" : "Lahiri approx."}</span>
            </div>
            <div className="rn-cal-stat">
              <small>{te ? "పగటి వ్యవధి" : "Daylight"}</small>
              <strong>
                {Math.floor((setMs - riseMs) / 3600000)}
                {te ? " గం. " : "h "}
                {Math.round(((setMs - riseMs) % 3600000) / 60000)}
                {te ? " ని." : "m"}
              </strong>
              <span>{te ? "భారత కాలమానం" : "IST"}</span>
            </div>
          </div>
        )}

        {subTab === "timings" && (
          <div className="rn-cal-timings">
            <div className="rn-cal-time-chip danger">
              <Clock size={16} />
              <span>
                <small>{te ? "రాహు కాలం" : "Rahu Kalam"}</small>
                <strong>{slotRange(RAHU_SEG[istWeekday])}</strong>
              </span>
            </div>
            <div className="rn-cal-time-chip warn">
              <Clock size={16} />
              <span>
                <small>{te ? "యమగండం" : "Yamagandam"}</small>
                <strong>{slotRange(YAMA_SEG[istWeekday])}</strong>
              </span>
            </div>
            <div className="rn-cal-time-chip neutral">
              <Clock size={16} />
              <span>
                <small>{te ? "గుళిక కాలం" : "Gulika Kalam"}</small>
                <strong>{slotRange(GULIKA_SEG[istWeekday])}</strong>
              </span>
            </div>
          </div>
        )}

        {subTab === "rasi" && (
          <div className="rn-rasi-grid">
            {rasiList.map((name, i) => (
              <div
                key={name}
                className={"rn-rasi-pill" + (i === moonRasiIdx ? " active" : "")}
              >
                <Moon size={13} />
                <span>{name}</span>
                {i === moonRasiIdx && <small>{te ? "ఈరోజు" : "Today"}</small>}
              </div>
            ))}
          </div>
        )}
      </div>

      <small className="rn-cal-note">
        {te
          ? "సూర్యోదయ సమయానికి ఖగోళ గణన (Astronomy Engine). రాహు, యమగండ కాలాలు స్థానిక సూర్యోదయ-సూర్యాస్తమయ వ్యవధి ఆధారంగా లెక్కించబడినవి."
          : "Calculated from real astronomical sunrise/sunset (Astronomy Engine). Rahu Kalam, Yamagandam & Gulika Kalam use the standard 1/8th daytime division."}
      </small>
    </div>
  );
}
