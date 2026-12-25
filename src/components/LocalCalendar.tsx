"use client";
import { Body, EclipticGeoMoon, MoonPhase, Observer, SearchRiseSet } from "astronomy-engine";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { MARKAPUR_MANDALS } from "@/lib/markapur-data";

const day = 86400000;
const ist = 19800000;
const today = () => Math.floor((Date.now() + ist) / day);
const phases = [
  "పాడ్యమి విదియ తదియ చవితి పంచమి షష్ఠి సప్తమి అష్టమి నవమి దశమి ఏకాదశి ద్వాదశి త్రయోదశి చతుర్దశి పౌర్ణమి",
  "Pratipada Dwitiya Tritiya Chaturthi Panchami Shashthi Saptami Ashtami Navami Dashami Ekadashi Dwadashi Trayodashi Chaturdashi Purnima",
];
const signs = [
  "మేషం వృషభం మిథునం కర్కాటకం సింహం కన్య తుల వృశ్చికం ధనుస్సు మకరం కుంభం మీనం",
  "Aries Taurus Gemini Cancer Leo Virgo Libra Scorpio Sagittarius Capricorn Aquarius Pisces",
];
const stars = [
  "అశ్విని భరణి కృత్తిక రోహిణి మృగశిర ఆరుద్ర పునర్వసు పుష్యమి ఆశ్లేష మఖ పుబ్బ ఉత్తర హస్త చిత్త స్వాతి విశాఖ అనూరాధ జ్యేష్ఠ మూల పూర్వాషాఢ ఉత్తరాషాఢ శ్రవణం ధనిష్ఠ శతభిషం పూర్వాభాద్ర ఉత్తరాభాద్ర రేవతి",
  "Ashwini Bharani Krittika Rohini Mrigashira Ardra Punarvasu Pushya Ashlesha Magha Purva-Phalguni Uttara-Phalguni Hasta Chitra Swati Vishakha Anuradha Jyeshtha Mula Purva-Ashadha Uttara-Ashadha Shravana Dhanishtha Shatabhisha Purva-Bhadrapada Uttara-Bhadrapada Revati",
];

export default function LocalCalendar({ te, mandal }: { te: boolean; mandal: string }) {
  const [base, reset] = useState(today);
  const [offset, shift] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => reset(today()), 60000);
    return () => clearInterval(timer);
  }, []);
  const loc = MARKAPUR_MANDALS.find((m) => m.id === mandal) ?? MARKAPUR_MANDALS[0];
  const observer = new Observer(loc.lat, loc.lng, 0);
  const midnight = new Date((base + offset) * day - ist);
  const rise = SearchRiseSet(Body.Sun, observer, 1, midnight, 1);
  const sunset = SearchRiseSet(Body.Sun, observer, -1, midnight, 1);
  if (!rise || !sunset) return <p>{te ? "గణన అందుబాటులో లేదు" : "Calculation unavailable"}</p>;
  const lang = te ? 0 : 1;
  const locale = te ? "te-IN" : "en-IN";
  const zone = "Asia/Kolkata";
  const format = (date: Date) =>
    date.toLocaleTimeString(locale, { timeZone: zone, hour: "numeric", minute: "2-digit", hour12: true });
  const tithi = Math.floor(MoonPhase(rise) / 12);
  // Approximate Lahiri precession from J2000, in degrees. Values are for local sunrise.
  const ayanamsa = 23.8571 + ((rise.tt / 365.2425) * 50.29) / 3600;
  const longitude = (360 + EclipticGeoMoon(rise).lon - ayanamsa) % 360;
  const phase = tithi === 29 ? (te ? "అమావాస్య" : "Amavasya") : phases[lang].split(" ")[tithi % 15];
  const half = tithi < 15 ? (te ? "శుక్ల" : "Shukla") : te ? "కృష్ణ" : "Krishna";
  return (
    <div className="almanac">
      <div className="calendar-date">
        <button
          aria-label={te ? "ముందు రోజు" : "Previous day"}
          disabled={offset <= -365}
          onClick={() => shift(offset - 1)}
        >
          <ChevronLeft />
        </button>
        <strong>{rise.date.toLocaleDateString(locale, { dateStyle: "full", timeZone: zone })}</strong>
        <button
          aria-label={te ? "తర్వాతి రోజు" : "Next day"}
          disabled={offset >= 365}
          onClick={() => shift(offset + 1)}
        >
          <ChevronRight />
        </button>
      </div>
      <button className="row" onClick={() => shift(0)}>
        {te ? loc.nameTe : loc.nameEn} · {te ? "భారత కాలమానం" : "IST"} <b>{te ? "ఈరోజు" : "Today"}</b>
      </button>
      <div className="pref-list">
        {[
          [te ? "సూర్యోదయం" : "Sunrise", format(rise.date)],
          [te ? "సూర్యాస్తమయం" : "Sunset", format(sunset.date)],
          [te ? "తిథి" : "Tithi", half + " " + phase],
          [te ? "నక్షత్రం" : "Nakshatra", stars[lang].split(" ")[Math.floor((longitude * 27) / 360)]],
          [te ? "చంద్ర రాశి" : "Moon sign", signs[lang].split(" ")[Math.floor(longitude / 30)]],
        ].map(([label, value]) => (
          <div className="row" key={label}>
            {label}
            <b>{value}</b>
          </div>
        ))}
      </div>
      <small>
        {te
          ? "సూర్యోదయ సమయానికి ఖగోళ గణన. రాశి, నక్షత్రానికి సుమారు లాహిరి అయనాంశం ఉపయోగించాం."
          : "Calculated at sunrise using Astronomy Engine. Moon sign and nakshatra use an approximate Lahiri offset."}
      </small>
    </div>
  );
}
