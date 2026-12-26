"use client";

import React, { useMemo, useState } from "react";
import { CheckCircle2, LocateFixed, MapPin, Search, X } from "lucide-react";
import {
  findMandalsByPincode,
  findNearestMarkapurMandal,
  haversineKm,
  isValidIndianPincode,
  MANDAL_PINCODES,
  MARKAPUR_MANDALS,
  suggestOutsideRegion,
} from "@/lib/markapur-data";
import type { Lang, PincodeEntry } from "@/lib/types";

const SPELLING_ALIASES: Record<string, string[]> = {
  markapuram: ["markapur", "మార్కాపురం"],
  cumbum: ["kambham", "kambam", "కంభం"],
  giddalur: ["giddaluru", "గిద్దలూరు"],
  bestavaripeta: ["besthavaripeta", "బేస్తవారిపేట"],
  kanigiri: ["kanigir", "కనిగిరి"],
  podili: ["పొదిలి"],
  dornala: ["దొర్నాల", "దోర్నాల"],
};

function matchesPlace(hay: string, q: string, mandalId?: string): boolean {
  if (hay.includes(q)) return true;
  if (!mandalId) return false;
  const aliases = SPELLING_ALIASES[mandalId];
  return Boolean(aliases && aliases.some((a) => a.includes(q) || q.includes(a)));
}

/**
 * Location Picker Modal (Village / Mandal / 6-digit Pincode + Distance-Checked GPS + Confirm Dialog)
 */
export function LocationPickerModal({
  lang,
  currentMandalId,
  onSelectMandal,
  onSwitchEdition,
  onClose
}: {
  lang: Lang;
  currentMandalId: string;
  onSelectMandal: (mandalId: string, label?: string, selection?: PincodeEntry) => void;
  onSwitchEdition?: (edition: "ap" | "ts" | "india") => void;
  onClose: () => void;
}) {
  const [directory, places] = useState<PincodeEntry[]>([]);
  React.useEffect(() => {
    fetch("/api/places")
      .then((r) => r.json())
      .then((d) => {
        if (d.ok && Array.isArray(d.items)) places(d.items);
      })
      .catch(() => {});
  }, []);
  const [query, setQuery] = useState("");
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [outsideRegion, setOutsideRegion] = useState<"ap" | "ts" | "india" | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PincodeEntry | null>(null);

  const pincodeMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return directory.slice(0, 6);
    return directory.filter((p) => {
      const hay = `${p.pincode} ${p.villageEn} ${p.mandalEn} ${p.villageTe} ${p.mandalTe}`.toLowerCase();
      return matchesPlace(hay, q, p.mandalId);
    });
  }, [query, directory]);

  const mandalMatches = useMemo(() => {
    const q = query.trim().normalize("NFC").replace(/\s+/g, " ").toLowerCase();
    if (!q) return MARKAPUR_MANDALS;
    if (/^\d+$/.test(q.replace(/\s/g, ""))) {
      return findMandalsByPincode(q);
    }
    return MARKAPUR_MANDALS.filter((m) =>
      matchesPlace(`${m.nameEn} ${m.nameTe} ${(MANDAL_PINCODES[m.id] || []).join(" ")}`.toLowerCase(), q, m.id)
    );
  }, [query]);

  const pinHint = useMemo(() => {
    const digits = query.trim().replace(/\s/g, "");
    if (!/^\d+$/.test(digits)) return null;
    if (digits.length >= 6 && !isValidIndianPincode(digits)) {
      return lang === "te"
        ? "చెల్లుబాటు అయ్యే 6 అంకెల భారత పిన్‌కోడ్ నమోదు చేయండి (ఉదా: 523333 లేదా 523316)."
        : "Enter a valid 6-digit Indian PIN code (e.g. 523333 or 523316).";
    }
    if (digits.length === 6 && mandalMatches.length === 0 && pincodeMatches.length === 0) {
      return lang === "te"
        ? `పిన్‌కోడ్ ${digits} మార్కాపురం జిల్లాలో లేదు. రాష్ట్ర/జాతీయ వార్తలు ఎంచుకోండి లేదా మండలం పేరు వెతకండి.`
        : `PIN code ${digits} is outside Markapuram district. Browse AP/TS/India news or search a mandal by name.`;
    }
    return null;
  }, [query, mandalMatches.length, pincodeMatches.length, lang]);

  const tryGps = () => {
    setOutsideRegion(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsStatus(
        lang === "te"
          ? "మీ పరికరంలో స్థాన సేవలు అందుబాటులో లేవు. గ్రామం లేదా మండలం వెతకండి."
          : "GPS is not supported on this device. Search by village or mandal instead."
      );
      return;
    }
    setGpsStatus(lang === "te" ? "సమీప మండలాన్ని గుర్తిస్తున్నాం…" : "Checking your location...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        const nearest = findNearestMarkapurMandal(latitude, longitude, 55);
        if (!nearest) {
          const distMarkapur = Math.round(haversineKm(latitude, longitude, 15.7351, 79.2704));
          const region = suggestOutsideRegion(latitude, longitude);
          setOutsideRegion(region);
          const regTe = region === "ts" ? "తెలంగాణ" : region === "ap" ? "ఆంధ్రప్రదేశ్" : "జాతీయం (భారతదేశం)";
          const regEn = region === "ts" ? "Telangana" : region === "ap" ? "Andhra Pradesh" : "India";
          setGpsStatus(
            lang === "te"
              ? `మీరు మార్కాపురం జిల్లాకు బయట ఉన్నారు (సుమారు ${distMarkapur} కి.మీ దూరం). ${regTe} వార్తలు చూడండి లేదా కింద నుండి మండలం ఎంచుకోండి.`
              : `You appear to be outside Markapuram district (~${distMarkapur} km away). Switch to ${regEn} news or pick a mandal manually.`
          );
          return;
        }
        setGpsStatus(null);
        setOutsideRegion(null);
        setPendingConfirm({
          pincode: "GPS",
          villageEn: nearest.mandal.nameEn,
          villageTe: nearest.mandal.nameTe,
          mandalId: nearest.mandal.id,
          mandalEn: nearest.mandal.nameEn,
          mandalTe: nearest.mandal.nameTe,
          districtEn: "Markapuram"
        });
      },
      () => {
        setGpsStatus(
          lang === "te"
            ? "మీ స్థానాన్ని గుర్తించలేకపోయాం. గ్రామం పేరు లేదా మండలం ఎంచుకోండి."
            : "Could not access GPS. Please select your mandal manually."
        );
      },
      { timeout: 6000 }
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/65 flex items-end sm:items-center justify-center p-0 sm:p-4" data-no-flip>
      <div className="w-full max-w-sm max-h-[88dvh] bg-[var(--surface)] text-[var(--ink)] rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl animate-sheet-up pb-safe">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div>
            <h3 className="font-display font-extrabold text-base">
              {lang === "te" ? "మీ ప్రాంతాన్ని ఎంచుకోండి" : "Select Your Location"}
            </h3>
            <p className="text-[11px] text-slate-500">{lang==="te"?"మార్కాపురం జిల్లా · 21 మండలాలు":"Markapur District · 21 Mandals"}</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-full hover-tint pressable" aria-label={lang==="te"?"మూసివేయండి":"Close"}>
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto scroll-contain flex-1">
          {/* Search by Village / Mandal / 6-digit Pincode */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={lang === "te" ? "గ్రామం / మండలం / పిన్‌కోడ్ (ఉదా: 523333)" : "Village, mandal or pincode (e.g. 523333)"}
              className="w-full pl-9 pr-3 py-2.5 min-h-[44px] rounded-xl text-[16px] bg-[var(--paper)] border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-[#062356]"
            />
          </div>

          <button
            type="button"
            onClick={tryGps}
            className="w-full py-2.5 px-3 rounded-xl bg-[#062356] text-[#FFD000] text-xs font-extrabold inline-flex items-center justify-center gap-2 pressable"
          >
            <LocateFixed className="w-4 h-4" />
            {lang === "te" ? "ప్రస్తుత స్థానాన్ని ఉపయోగించండి" : "Allow GPS Location"}
          </button>

          {gpsStatus && (
            <div className="text-[12px] font-semibold px-3 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800 space-y-2">
              <p className="m-0">{gpsStatus}</p>
              {outsideRegion && onSwitchEdition && (
                <button
                  type="button"
                  onClick={() => {
                    onSwitchEdition(outsideRegion);
                    onClose();
                  }}
                  className="w-full min-h-[40px] rounded-lg bg-[#062356] text-[#FFD000] font-bold text-xs"
                >
                  {outsideRegion === "ts"
                    ? lang === "te" ? "తెలంగాణ వార్తలు చూడండి" : "Switch to Telangana news"
                    : outsideRegion === "ap"
                      ? lang === "te" ? "ఆంధ్రప్రదేశ్ వార్తలు చూడండి" : "Switch to Andhra Pradesh news"
                      : lang === "te" ? "జాతీయ వార్తలు చూడండి" : "Switch to India news"}
                </button>
              )}
            </div>
          )}

          {/* All 21 Mandals shortcut */}
          <button
            type="button"
            onClick={() => { onSelectMandal("all", "All 21 Mandals"); onClose(); }}
            className={`w-full p-2.5 rounded-xl border text-left text-xs font-bold flex items-center justify-between pressable ${
              currentMandalId === "all"
                ? "bg-[#062356] text-[#FFD000] border-[#062356]"
                : "border-slate-200 dark:border-slate-800 hover-tint"
            }`}
          >
            <span>{lang==="te"?"మార్కాపురంలోని అన్ని 21 మండలాలు":"All 21 Markapur Mandals"}</span>
            {currentMandalId === "all" && <CheckCircle2 className="w-4 h-4" />}
          </button>

          {/* Pincode / Village results */}
          {pincodeMatches.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                {lang==="te"?"గ్రామాలు, వార్డులు":"Villages and wards"}
              </div>
              {pincodeMatches.map((p) => (
                <button
                  key={p.placeId}
                  type="button"
                  onClick={() => setPendingConfirm(p)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-left flex items-center justify-between hover-tint pressable"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">
                      {lang === "te" ? p.villageTe : p.villageEn}, {lang === "te" ? p.mandalTe : p.mandalEn}
                    </div>
                    <div className="text-[10px] text-slate-500">{lang==="te"?"మార్కాపురం జిల్లా":p.districtEn+" District"}</div>
                  </div>
                  <span className="font-mono text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[#062356] dark:text-[#FFD000] shrink-0 ml-2">
                    {p.pincode}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Full Mandal Grid */}
          <div className="space-y-1.5">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              {lang==="te"?"మండలాలు":"Mandals"} ({mandalMatches.length})
            </div>
            {pinHint && (
              <p className="text-[11.5px] font-semibold px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800">
                {pinHint}
              </p>
            )}
            <div className="grid grid-cols-2 gap-1.5">
              {mandalMatches.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() =>
                    setPendingConfirm({
                      pincode: (MANDAL_PINCODES[m.id] || ["Mandal"])[0],
                      villageEn: m.nameEn,
                      villageTe: m.nameTe,
                      mandalId: m.id,
                      mandalEn: m.nameEn,
                      mandalTe: m.nameTe,
                      districtEn: "Markapur"
                    })
                  }
                  className={`px-2.5 py-2 rounded-xl border text-left text-[11.5px] font-semibold truncate pressable ${
                    currentMandalId === m.id
                      ? "bg-[#062356] text-[#FFD000] border-[#062356]"
                      : "border-slate-200 dark:border-slate-800 hover-tint"
                  }`}
                >
                  <MapPin className="w-3 h-3 inline mr-1 opacity-70" />
                  {lang === "te" ? m.nameTe : m.nameEn}
                  {MANDAL_PINCODES[m.id]?.[0] && (
                    <span className="block text-[9.5px] font-mono opacity-65 pl-4">
                      {MANDAL_PINCODES[m.id][0]}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Confirm Location Popup Dialog */}
      {pendingConfirm && (
        <div className="fixed inset-0 z-[60] bg-black/60 flex items-center justify-center p-5">
          <div className="w-full max-w-xs bg-[var(--surface)] text-[var(--ink)] rounded-3xl p-5 shadow-2xl space-y-4 animate-sheet-up text-center">
            <span className="w-12 h-12 rounded-2xl bg-[#FFD000] text-[#062356] mx-auto flex items-center justify-center">
              <MapPin className="w-6 h-6" />
            </span>
            <div>
              <h4 className="font-display font-extrabold text-base">{lang==="te"?"మీ ప్రాంతాన్ని నిర్ధారించండి":"Confirm your location"}</h4>
              <p className="text-sm font-bold text-[#062356] dark:text-[#FFD000] mt-1">
                {lang==="te"?pendingConfirm.villageTe:pendingConfirm.villageEn}{pendingConfirm.mandalTe!==pendingConfirm.villageTe && (lang==="te"?", "+pendingConfirm.mandalTe+" మండలం":", "+pendingConfirm.mandalEn+" (M)")}
              </p>
              <p className="text-xs text-slate-500">
                {lang==="te"?"మార్కాపురం జిల్లా":pendingConfirm.districtEn+" District"}{ /^\d{6}$/.test(pendingConfirm.pincode) && " · "+pendingConfirm.pincode}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPendingConfirm(null)}
                className="py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold pressable"
              >
                {lang==="te"?"మార్చండి":"Change"}
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectMandal(pendingConfirm.mandalId, pendingConfirm.mandalEn,pendingConfirm);
                  setPendingConfirm(null);
                  onClose();
                }}
                className="py-2.5 rounded-xl bg-[#062356] text-[#FFD000] text-xs font-extrabold pressable"
              >
                {lang==="te"?"నిర్ధారించండి":"Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
