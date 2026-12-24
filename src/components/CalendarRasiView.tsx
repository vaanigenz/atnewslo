"use client";

import React, { useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import { SAMPLE_PANCHANGAM_MONTHS, SAMPLE_RASI_LIST } from "@/lib/demo-data";
import type { Lang } from "@/lib/types";

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

export function CalendarRasiView({
  lang,
  onBack
}: {
  lang: Lang;
  onBack: () => void;
}) {
  const [subTab, setSubTab] = useState<"calendar" | "rasi">("calendar");
  const [monthIdx, setMonthIdx] = useState(0); // 0=Dec, 1=Nov, 2=Oct
  const [selectedRasi, setSelectedRasi] = useState(SAMPLE_RASI_LIST[0].id);

  const month = SAMPLE_PANCHANGAM_MONTHS[monthIdx];
  const activeRasi = SAMPLE_RASI_LIST.find((r) => r.id === selectedRasi) || SAMPLE_RASI_LIST[0];

  const cells: (number | null)[] = [
    ...Array.from({ length: month.startWeekday }, () => null),
    ...Array.from({ length: month.daysInMonth }, (_, i) => i + 1)
  ];

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-[var(--paper)]">
      {/* Header */}
      <div className="bg-[#062356] text-white px-3 py-2.5 flex items-center justify-between gap-2 shrink-0">
        <button onClick={onBack} className="inline-flex items-center gap-1 text-xs font-bold pressable">
          <ChevronLeft className="w-4 h-4" /> Home
        </button>
        <div className="text-xs font-display font-extrabold">
          {lang === "te" ? "తెలుగు క్యాలెండర్ & రాశి ఫలాలు" : "Telugu Calendar & Rasi"}
        </div>
        <span className="text-[9.5px] bg-[#FFD000] text-[#062356] px-2 py-0.5 rounded-full font-extrabold">
          SAMPLE
        </span>
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-2 p-2 gap-2 bg-[var(--surface)] border-b border-slate-200 dark:border-slate-800 shrink-0">
        <button
          onClick={() => setSubTab("calendar")}
          className={`py-2 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 pressable ${
            subTab === "calendar" ? "bg-[#062356] text-[#FFD000]" : "bg-[var(--paper)] text-slate-600 dark:text-slate-300"
          }`}
        >
          <CalendarDays className="w-3.5 h-3.5" /> {lang === "te" ? "పంచాంగం" : "Calendar"}
        </button>
        <button
          onClick={() => setSubTab("rasi")}
          className={`py-2 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 pressable ${
            subTab === "rasi" ? "bg-[#062356] text-[#FFD000]" : "bg-[var(--paper)] text-slate-600 dark:text-slate-300"
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" /> {lang === "te" ? "రాశి ఫలాలు" : "Rasi Phalalu"}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto scroll-contain p-3.5 space-y-3">
        {subTab === "calendar" ? (
          <>
            {/* Month Switcher */}
            <div className="bg-[var(--surface)] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
              <div className="bg-[#062356] text-white px-4 py-2.5 flex items-center justify-between">
                <button
                  onClick={() => setMonthIdx((i) => Math.min(SAMPLE_PANCHANGAM_MONTHS.length - 1, i + 1))}
                  disabled={monthIdx === SAMPLE_PANCHANGAM_MONTHS.length - 1}
                  className="p-1 rounded-lg bg-white/10 disabled:opacity-30 pressable"
                  aria-label="Previous month"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="font-display font-extrabold text-sm">
                  {lang === "te" ? month.labelTe : month.labelEn}
                </span>
                <button
                  onClick={() => setMonthIdx((i) => Math.max(0, i - 1))}
                  disabled={monthIdx === 0}
                  className="p-1 rounded-lg bg-white/10 disabled:opacity-30 pressable"
                  aria-label="Next month"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-7 text-center text-[10px] font-extrabold text-slate-400 pt-2.5 px-2">
                {WEEKDAYS.map((d, i) => (
                  <div key={`${d}-${i}`} className={i === 0 ? "text-red-500" : ""}>{d}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-y-1 text-center p-2 text-xs font-bold">
                {cells.map((day, i) => {
                  if (!day) return <div key={`empty-${i}`} />;
                  const isFestival = month.festivals.some((f) => f.day === day);
                  const isHighlight = day === month.highlightDay;
                  return (
                    <div
                      key={day}
                      className={`mx-auto w-8 h-8 rounded-full flex flex-col items-center justify-center relative ${
                        isHighlight
                          ? "bg-[#FFD000] text-[#062356] font-extrabold shadow-xs"
                          : i % 7 === 0
                            ? "text-red-500"
                            : ""
                      }`}
                    >
                      <span>{day}</span>
                      {isFestival && (
                        <span className={`w-1 h-1 rounded-full absolute bottom-1 ${isHighlight ? "bg-[#062356]" : "bg-[#FF5A1F]"}`} />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Auspicious Timings */}
            <div className="bg-[var(--surface)] rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#062356] dark:text-[#FFD000]">
                {lang === "te" ? "శుభ ముహూర్తాలు (నమూనా)" : "Auspicious Timings (Sample)"}
              </div>
              <div className="text-xs font-bold">
                {lang === "te" ? month.tithiTe : month.tithiEn} · {lang === "te" ? month.nakshatramTe : month.nakshatramEn}
              </div>
              <div className="grid grid-cols-1 gap-1.5 text-xs">
                {[
                  ["Abhijit Muhurtham", month.abhijit],
                  ["Amrutha Kalam", month.amrutha],
                  ["Brahma Muhurtham", month.brahma]
                ].map(([label, val]) => (
                  <div key={label} className="flex justify-between px-3 py-2 rounded-xl bg-[var(--paper)]">
                    <span className="text-slate-500 font-semibold">{label}</span>
                    <span className="font-extrabold text-[#15803D]">{val}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Festivals Footer */}
            <div className="bg-[var(--surface)] rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                {lang === "te" ? "ఈ నెల పండుగలు" : "Festivals This Month"}
              </div>
              {month.festivals.map((f) => (
                <div key={f.day} className="flex items-center justify-between text-xs py-1 border-b last:border-b-0 border-slate-100 dark:border-slate-800">
                  <span className="font-bold">{lang === "te" ? f.labelTe : f.labelEn}</span>
                  <span className="px-2 py-0.5 rounded-full bg-[#FFD000]/25 text-[#062356] dark:text-[#FFD000] font-extrabold text-[10px]">
                    {f.day} {month.labelEn.split(" ")[0].slice(0, 3)}
                  </span>
                </div>
              ))}
            </div>
          </>
        ) : (
          <>
            {/* 3x4 Rasi Grid Picker */}
            <div className="grid grid-cols-3 gap-2">
              {SAMPLE_RASI_LIST.map((r) => {
                const active = r.id === selectedRasi;
                return (
                  <button
                    key={r.id}
                    onClick={() => setSelectedRasi(r.id)}
                    className={`rounded-2xl p-2.5 flex flex-col items-center gap-1 border text-center pressable ${
                      active
                        ? "bg-[#062356] text-[#FFD000] border-[#062356] shadow-md"
                        : "bg-[var(--surface)] border-slate-200 dark:border-slate-800"
                    }`}
                  >
                    <span className="text-xl leading-none">{r.symbol}</span>
                    <span className="text-[11px] font-extrabold truncate w-full">
                      {lang === "te" ? r.nameTe : r.nameEn}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Selected Rasi Prediction Card */}
            <div className="rounded-3xl bg-[#062356] text-white p-5 space-y-3 shadow-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="w-11 h-11 rounded-2xl bg-[#FFD000] text-[#062356] text-2xl flex items-center justify-center">
                    {activeRasi.symbol}
                  </span>
                  <div>
                    <h4 className="font-display font-extrabold text-lg">
                      {lang === "te" ? activeRasi.nameTe : activeRasi.nameEn}
                    </h4>
                    <p className="text-[10px] text-[#FFD000] font-bold uppercase tracking-wider">Daily Horoscope · Sample</p>
                  </div>
                </div>
                <div className="text-right text-[10px] text-slate-300">
                  <div>Lucky No: <strong className="text-white">{activeRasi.luckyNo}</strong></div>
                  <div>Color: <strong className="text-white">{activeRasi.luckyColor}</strong></div>
                </div>
              </div>
              <p className="text-sm leading-relaxed text-slate-100">
                {lang === "te" ? activeRasi.predictionTe : activeRasi.predictionEn}
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
