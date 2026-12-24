"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import {
  Camera, CheckCircle2, MapPin, Mic, MicOff, Send, Wallet, ArrowLeft, ShieldCheck
} from "lucide-react";
import { BrandLogo } from "@/components/Brand";
import { MARKAPUR_MANDALS } from "@/lib/markapur-data";

interface SpeechRec {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export default function ReporterPortalPage() {
  const [tab, setTab] = useState<"submit" | "earnings" | "card">("submit");
  const [mandalId, setMandalId] = useState("markapuram");
  const [category, setCategory] = useState("Civic");
  const [sensitivity, setSensitivity] = useState("normal");
  const [headline, setHeadline] = useState("");
  const [summary, setSummary] = useState("");
  const [dictLang, setDictLang] = useState<"te-IN" | "en-IN">("te-IN");
  const [listening, setListening] = useState(false);
  const [gps, setGps] = useState<string | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<Array<{ id: string; title: string; status: string; mandal: string }>>([
    { id: "r1", title: "Ward 14 drinking water pipeline repaired", status: "Published · 4.2K views · ₹50", mandal: "Markapuram" },
    { id: "r2", title: "Festival traffic diversion near main junction", status: "L2 Senior Review", mandal: "Giddalur" },
    { id: "r3", title: "Primary school digital library inaugurated", status: "L1 Verified · Approved ₹50", mandal: "Kanigiri" }
  ]);
  const [msg, setMsg] = useState<string | null>(null);
  const recRef = useRef<SpeechRec | null>(null);

  const toggleVoice = () => {
    if (typeof window === "undefined") return;
    const SR = (window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRec }).webkitSpeechRecognition;
    if (!SR) {
      setMsg("Voice-to-text works best in Google Chrome or Edge (Android/Desktop).");
      return;
    }
    if (listening && recRef.current) {
      recRef.current.stop();
      setListening(false);
      return;
    }
    const rec = new SR();
    rec.lang = dictLang;
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (e) => {
      const last = e.results[e.results.length - 1][0].transcript;
      setSummary((prev) => `${prev ? prev + " " : ""}${last}`);
    };
    rec.onend = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    rec.start();
  };

  const captureGps = () => {
    if (!navigator.geolocation) {
      setMsg("GPS not supported on this device.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGps(`${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)} (${new Date().toLocaleTimeString()})`);
      },
      () => setMsg("Allow location permission to auto-watermark your report.")
    );
  };

  const handlePhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!headline.trim() || !summary.trim()) {
      setMsg("Enter both headline and 60-word summary.");
      return;
    }
    const mName = MARKAPUR_MANDALS.find((m) => m.id === mandalId)?.nameEn || mandalId;
    try {
      const res = await fetch("/api/articles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titleEn: headline.trim(),
          titleTe: headline.trim(),
          summaryEn: summary.trim(),
          summaryTe: summary.trim(),
          scope: "local",
          mandalId,
          category,
          sensitivityFlag: sensitivity,
          authorName: "Citizen Reporter"
        })
      });
      const data = await res.json();
      setSubmitted((prev) => [
        {
          id: data?.article?.id || String(Date.now()),
          title: headline,
          status: data?.storedInDb
            ? `Saved in Supabase (${data.article?.shortCode || "live"}) → L1 Queue`
            : sensitivity === "normal"
              ? "Submitted → L1 Queue"
              : "Flagged Sensitive → L2+L3 Required",
          mandal: mName
        },
        ...prev
      ]);
      setHeadline("");
      setSummary("");
      setPhotoPreview(null);
      setMsg(data?.storedInDb ? "Saved directly to Supabase — awaiting L1 editor verification." : "Submitted locally. Sent to L1 Sub-Editor queue.");
    } catch {
      setMsg("Could not reach server. Please retry.");
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#0B1220]">
      <header className="bg-[#062356] text-white px-4 h-14 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/" className="p-1 rounded-lg hover:bg-white/10"><ArrowLeft className="w-5 h-5" /></Link>
          <BrandLogo inverted />
        </div>
        <span className="text-[11px] font-bold bg-[#15803D] px-2.5 py-1 rounded-full inline-flex items-center gap-1">
          <CheckCircle2 className="w-3 h-3" /> Reporter Studio
        </span>
      </header>

      <main className="max-w-2xl mx-auto p-4 space-y-4">
        {/* Sub-nav */}
        <div className="grid grid-cols-3 bg-white border border-slate-200 p-1 rounded-xl text-xs font-bold">
          <button onClick={() => setTab("submit")} className={`py-2 rounded-lg pressable ${tab === "submit" ? "bg-[#062356] text-[#FFD000]" : "text-slate-600"}`}>Submit News</button>
          <button onClick={() => setTab("earnings")} className={`py-2 rounded-lg pressable ${tab === "earnings" ? "bg-[#062356] text-[#FFD000]" : "text-slate-600"}`}>Earnings & Status</button>
          <button onClick={() => setTab("card")} className={`py-2 rounded-lg pressable ${tab === "card" ? "bg-[#062356] text-[#FFD000]" : "text-slate-600"}`}>Press ID Card</button>
        </div>

        {msg && (
          <div className="bg-orange-50 border-l-4 border-[#FF5A1F] px-3 py-2 rounded-lg text-xs font-semibold text-[#0B1220]">
            {msg}
          </div>
        )}

        {tab === "submit" && (
          <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3.5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={captureGps}
                className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200"
              >
                <MapPin className="w-3.5 h-3.5 text-[#FF5A1F]" /> {gps ? gps : "Attach Auto-GPS Watermark"}
              </button>
              <select
                value={mandalId}
                onChange={(e) => setMandalId(e.target.value)}
                className="text-xs font-semibold px-3 py-1.5 rounded-xl border border-slate-300"
              >
                {MARKAPUR_MANDALS.map((m) => (
                  <option key={m.id} value={m.id}>{m.nameEn} ({m.nameTe})</option>
                ))}
              </select>
            </div>

            {/* Photo Upload Box */}
            <label className="block border-2 border-dashed border-slate-300 rounded-xl p-4 text-center cursor-pointer hover:border-[#FF5A1F]">
              <input type="file" accept="image/*,video/*" onChange={handlePhoto} className="hidden" />
              {photoPreview ? (
                <div className="relative">
                  <img src={photoPreview} alt="preview" className="w-full h-44 object-cover rounded-lg" />
                  <span className="absolute bottom-2 right-2 bg-[#0B1220]/85 text-white text-[10px] font-bold px-2 py-0.5 rounded">
                    ATNewslo Watermark Applied
                  </span>
                </div>
              ) : (
                <div className="text-slate-500 text-xs font-semibold space-y-1">
                  <Camera className="w-7 h-7 mx-auto text-slate-400" />
                  <div>Tap to upload HD photo / short clip (compressed to WebP → R2)</div>
                </div>
              )}
            </label>

            <input
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="Clear factual headline (no clickbait)..."
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold"
            />

            {/* Voice-to-Text Box (#7) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-600">60-Word Summary (Type or Dictate)</label>
                <div className="flex items-center gap-1.5">
                  <select
                    value={dictLang}
                    onChange={(e) => setDictLang(e.target.value as "te-IN" | "en-IN")}
                    className="text-[11px] font-bold border border-slate-300 rounded-lg px-2 py-1"
                  >
                    <option value="te-IN">తెలుగు Voice</option>
                    <option value="en-IN">English Voice</option>
                  </select>
                  <button
                    type="button"
                    onClick={toggleVoice}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                      listening ? "bg-red-600 text-white animate-pulse" : "bg-[#FF5A1F] text-white"
                    }`}
                  >
                    {listening ? <><MicOff className="w-3.5 h-3.5" /> Stop</> : <><Mic className="w-3.5 h-3.5" /> Dictate</>}
                  </button>
                </div>
              </div>
              <textarea
                rows={4}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Speak in Telugu or English, or type verified facts..."
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold">
                {["Civic", "Politics", "Crime", "Weather", "Agri", "Jobs", "Education", "Health", "Festivals", "Sports"].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <select value={sensitivity} onChange={(e) => setSensitivity(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold">
                <option value="normal">Flag: Normal</option>
                <option value="sensitive_blur">Flag: Sensitive Photo (Blur)</option>
                <option value="politics_election">Flag: Politics / Election</option>
                <option value="crime_legal">Flag: Crime / Legal</option>
                <option value="pocso_restricted">Flag: Minor / POCSO</option>
              </select>
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#15803D] text-white font-bold text-sm inline-flex items-center justify-center gap-2 hover:opacity-90"
            >
              <Send className="w-4 h-4" /> Submit for 3-Level Review
            </button>
          </form>
        )}

        {tab === "earnings" && (
          <div className="space-y-3">
            <div className="bg-[#0B1220] text-white rounded-2xl p-5 flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-300">Sample Reporter Wallet (KYC Verified)</div>
                <div className="text-3xl font-display font-extrabold mt-1">₹2,450</div>
                <div className="text-[11px] text-slate-400">Paid via manual GPay / PhonePe / UPI weekly</div>
              </div>
              <button
                onClick={() => setMsg("UPI payout request logged (connect Supabase payouts table in production).")}
                className="px-4 py-2.5 rounded-xl bg-[#FF5A1F] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Wallet className="w-4 h-4" /> UPI Withdraw
              </button>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
              {submitted.map((s) => (
                <div key={s.id} className="p-3.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-bold text-sm">{s.title}</div>
                    <div className="text-xs text-slate-500">{s.mandal}</div>
                  </div>
                  <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-[#15803D] shrink-0">
                    {s.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "card" && (
          <div className="max-w-xs mx-auto bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-lg text-center">
            <div className="bg-[#0B1220] text-white p-5">
              <BrandLogo inverted showTagline />
            </div>
            <div className="p-5 space-y-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#15803D] bg-emerald-50 px-3 py-1 rounded-full">
                <ShieldCheck className="w-3.5 h-3.5" /> PRESS · VERIFIED
              </span>
              <h3 className="font-display font-extrabold text-lg">Ramesh Reddy</h3>
              <p className="text-xs text-slate-500">Citizen Reporter · Markapuram Mandal</p>
              <p className="text-[11px] font-mono text-slate-400">ID: ATN-MKP-001 (Sample)</p>
              <p className="text-[10px] text-slate-400 pt-2 border-t">Valid only while KYC active in ATNewslo CMS.</p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
