"use client";

import React, { useEffect, useRef, useState } from "react";
import { Revision } from "@/components/Revision";
import type { Article } from "@/lib/types";
import Link from "next/link";
import {
  Camera,
  CheckCircle2,
  MapPin,
  Mic,
  MicOff,
  Send,
  Sparkles,
  ArrowLeft,
  Upload,
  Video,
} from "lucide-react";
import { BrandLogo } from "@/components/Brand";
import {
  MARKAPUR_MANDALS,
  findNearestMarkapurMandal,
  suggestOutsideRegion,
} from "@/lib/markapur-data";
import { getSupabaseBrowser } from "@/lib/supabase";

interface SpeechRecResultEvent {
  resultIndex: number;
  results: ArrayLike<{ isFinal?: boolean; 0: { transcript: string } }>;
}

interface SpeechRec {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechRecResultEvent) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type VoiceField = "headline" | "summary" | null;

interface QueueRow {
  article?: Article;
  note?: string;
  id: string;
  title: string;
  status: string;
  mandal: string;
}

async function getSessionAuthHeader(): Promise<Record<string, string>> {
  const sb = getSupabaseBrowser();
  if (!sb) return {};
  try {
    const { data } = await sb.auth.getSession();
    const token = data.session?.access_token;
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

export default function ReporterPortalPage() {
  const [tab, setTab] = useState<"submit" | "history" | "card">("submit");
  const [place, choose] = useState("");
  const [places, setPlaces] = useState<import("@/lib/types").PincodeEntry[]>([]);
  useEffect(() => {
    fetch("/api/places")
      .then((r) => r.json())
      .then((d) => {
        if (d.ok) setPlaces(d.items);
      })
      .catch(() => {});
  }, []);
  const [edition, setEdition] = useState("local");
  const [identity, profile] = useState<{ name: string; ref: string; verified: boolean; role: string }>();
  const [repApp, setRepApp] = useState<{
    status: "pending" | "approved" | "rejected";
    reporter_id_code: string;
    review_note?: string | null;
  } | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [mandalId, setMandalId] = useState("markapuram");
  const [category, setCategory] = useState("Civic");
  const [sensitivity, setSensitivity] = useState("normal");
  const [headline, setHeadline] = useState("");
  const [headlineTe, setHeadlineTe] = useState("");
  const [summary, setSummary] = useState("");
  const [summaryTe, setSummaryTe] = useState("");
  const [lang, setLang] = useState<"en" | "te">("en");
  const te = lang === "te";
  const t = (en: string, tel: string) => (te ? tel : en);
  const [dictLang, setDictLang] = useState<"te-IN" | "en-IN">("te-IN");
  useEffect(() => {
    try {
      const saved = localStorage.getItem("at_lang");
      if (saved === "te" || saved === "en") {
        setLang(saved);
        setDictLang(saved === "te" ? "te-IN" : "en-IN");
      }
    } catch {
      // ignore
    }
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const [listeningField, setListeningField] = useState<VoiceField>(null);
  const [interimText, setInterimText] = useState("");
  const [gps, setGps] = useState<string | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [areaText, setAreaText] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [isLiveHistory, setIsLiveHistory] = useState(false);
  const [submitted, setSubmitted] = useState<QueueRow[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const recRef = useRef<SpeechRec | null>(null);

  useEffect(() => {
    getSessionAuthHeader()
      .then((headers) => fetch("/api/newsroom", { headers }))
      .then((r) => r.json())
      .then((d) => {
        if (d.ok) profile(d);
      })
      .catch(() => {})
      .finally(() => setAuthChecked(true));
    getSessionAuthHeader()
      .then((headers) => (headers.Authorization ? fetch("/api/reporter-applications?mine=1", { headers }) : null))
      .then((r) => (r && r.ok ? r.json() : null))
      .then((d) => {
        if (d?.ok && d.application) setRepApp(d.application);
      })
      .catch(() => {});
    getSessionAuthHeader()
      .then((headers) => fetch("/api/articles?status=mine&limit=50", { headers }))
      .then((r) => r.json())
      .then((d) => {
        if (d?.ok && Array.isArray(d.items)) {
          setIsLiveHistory(d.source === "supabase");
          setSubmitted(
            d.items.map((a: Article) => ({
              article: a,
              id: a.id,
              note: a.reviewNote,
              title: a.titleEn,
              status: a.status.replace("_", " ").toUpperCase(),
              mandal: a.mandalNameEn || "Markapur",
            })),
          );
        }
      })
      .catch(() => {});
  }, []);

  const stopVoice = () => {
    try {
      recRef.current?.stop();
    } catch {
      // ignore if already stopped
    }
    recRef.current = null;
    setListeningField(null);
    setInterimText("");
  };

  useEffect(() => () => stopVoice(), []);

  const toggleVoice = (target: Exclude<VoiceField, null>) => {
    if (typeof window === "undefined") return;
    if (listeningField === target) {
      stopVoice();
      return;
    }
    stopVoice();
    const SR =
      (
        window as unknown as {
          SpeechRecognition?: new () => SpeechRec;
          webkitSpeechRecognition?: new () => SpeechRec;
        }
      ).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRec }).webkitSpeechRecognition;
    if (!SR) {
      setMsg("Voice-to-text requires Chrome, Edge, or Safari with Speech Recognition enabled.");
      return;
    }
    const rec = new SR();
    rec.lang = dictLang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e) => {
      let interim = "";
      let finalChunk = "";
      for (let i = e.resultIndex; i < e.results.length; i += 1) {
        const res = e.results[i];
        const txt = res[0]?.transcript || "";
        if (res.isFinal) {
          finalChunk += txt;
        } else {
          interim += txt;
        }
      }
      setInterimText(interim.trim());
      const clean = finalChunk.trim();
      if (!clean) return;
      if (target === "headline") {
        if (dictLang === "te-IN") {
          setHeadlineTe((prev) => `${prev ? prev + " " : ""}${clean}`);
        } else {
          setHeadline((prev) => `${prev ? prev + " " : ""}${clean}`);
        }
      } else {
        if (dictLang === "te-IN") {
          setSummaryTe((prev) => `${prev ? prev + " " : ""}${clean}`);
        } else {
          setSummary((prev) => `${prev ? prev + " " : ""}${clean}`);
        }
      }
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        setMsg("Allow microphone permission to use Telugu / English voice typing.");
      } else if (e.error === "no-speech") {
        setMsg("No speech detected — tap the mic again and speak clearly.");
      }
      setListeningField(null);
      setInterimText("");
    };
    rec.onend = () => {
      setListeningField(null);
      setInterimText("");
    };
    recRef.current = rec;
    setListeningField(target);
    setMsg(null);
    try {
      rec.start();
    } catch {
      setListeningField(null);
      setMsg("Could not start microphone. Please try again.");
    }
  };

  const captureGps = () => {
    if (!navigator.geolocation) {
      setMsg("GPS not supported on this device. Please enter your village/town below.");
      return;
    }
    setGpsLoading(true);
    setMsg(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        const coordText = `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
        const near = findNearestMarkapurMandal(latitude, longitude);
        if (near) {
          setEdition("local");
          setMandalId(near.mandal.id);
          setAreaText((prev) => prev || `${near.mandal.nameEn} (${near.mandal.nameTe})`);
          setGps(`${near.mandal.nameEn} · ${coordText}`);
        } else {
          const region = suggestOutsideRegion(latitude, longitude);
          setEdition(region);
          setGps(
            `${region === "ts" ? "Telangana" : region === "ap" ? "Andhra Pradesh" : "India"} · ${coordText}`,
          );
        }
        setGpsLoading(false);
      },
      () => {
        setGpsLoading(false);
        setMsg("Allow location permission — location is required to submit local news.");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  useEffect(
    () => () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
    },
    [photoPreview],
  );
  const isVideoFile = (type: string) => ["video/mp4", "video/webm", "video/quicktime"].includes(type);
  const handlePhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isPhoto = ["image/jpeg", "image/png", "image/webp"].includes(file.type);
    const isVid = isVideoFile(file.type);
    if ((!isPhoto && !isVid) || file.size > (isVid ? 30 : 8) * 1024 * 1024) {
      setMsg("Use JPG, PNG or WebP up to 8 MB, or MP4/MOV/WebM Reel video up to 30 MB.");
      setPhotoFile(null);
      setPhotoPreview(null);
      return;
    }
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const uploadToR2 = async (file: File): Promise<{ ok: boolean; publicUrl?: string; error?: string }> => {
    const allowed = ["image/webp", "image/jpeg", "image/png", "video/mp4", "video/webm", "video/quicktime"];
    const contentType = allowed.includes(file.type) ? file.type : "image/jpeg";
    const authHeaders = await getSessionAuthHeader();

    const presignRes = await fetch("/api/upload-url", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders },
      body: JSON.stringify({ bytes: file.size, contentType }),
    });
    const presign = await presignRes.json();
    if (!presignRes.ok || !presign?.uploadUrl || !presign?.publicUrl) {
      return {
        ok: false,
        error: presign?.error || "Could not prepare R2 upload (sign in if auth lock is enabled).",
      };
    }

    const putRes = await fetch(presign.uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": contentType },
      body: file,
    });
    if (!putRes.ok) {
      return { ok: false, error: `R2 upload failed (HTTP ${putRes.status}). Check bucket CORS settings.` };
    }
    return { ok: true, publicUrl: presign.publicUrl };
  };

  const generateTeluguDraft = async () => {
    const rawText = [headline.trim(), summary.trim(), headlineTe.trim(), summaryTe.trim()]
      .filter(Boolean)
      .join(". ");
    if (rawText.length < 20) {
      setMsg("Enter at least 20 characters of notes first, then click Generate Telugu Draft.");
      return;
    }
    setDrafting(true);
    setMsg(null);
    try {
      const authHeaders = await getSessionAuthHeader();
      const res = await fetch("/api/ai/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({ rawText, sourceName: "Reporter Studio" }),
      });
      const data = await res.json();
      if (res.status === 401 || res.status === 403) {
        setMsg("Please sign in at /login (Reporter / Editor tab) first to use AI Draft.");
        return;
      }
      if (!res.ok || !data?.draft) {
        setMsg(data?.error || "AI draft unavailable right now. Check GEMINI_API_KEY in Vercel.");
        return;
      }
      if (data.draft.title_en) setHeadline(data.draft.title_en);
      if (data.draft.title_te) setHeadlineTe(data.draft.title_te);
      if (data.draft.summary_en) setSummary(data.draft.summary_en);
      if (data.draft.summary_te) setSummaryTe(data.draft.summary_te);
      if (data.draft.safety_ticks?.requires_human_l2_l3) setSensitivity("politics_election");
      setMsg("AI drafted English + Telugu copy. Review carefully before submitting.");
    } catch {
      setMsg("Network error calling AI draft.");
    } finally {
      setDrafting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identity) {
      setMsg("Please sign in / register first to submit news.");
      return;
    }
    const hasLocation = Boolean(gps || areaText.trim().length >= 3 || place);
    if (!hasLocation) {
      setMsg("Location is required — tap 'Use Current GPS' or enter your village/town/landmark.");
      return;
    }
    const finalHeadlineEn = headline.trim() || headlineTe.trim();
    const finalSummaryEn = summary.trim() || summaryTe.trim();
    if (!finalHeadlineEn || finalHeadlineEn.length < 5 || !finalSummaryEn || finalSummaryEn.length < 10) {
      setMsg("Enter or dictate a headline (min 5 chars) and story summary (min 10 chars).");
      return;
    }
    const locationTag = [gps, areaText.trim()].filter(Boolean).join(" · ");
    const hasEnglishSummary = summary.trim().length >= 10;
    const summaryWithLoc =
      hasEnglishSummary && locationTag && !finalSummaryEn.includes(locationTag)
        ? `${finalSummaryEn} [Location: ${locationTag}]`.slice(0, 900)
        : finalSummaryEn;
    const summaryTeClean = summaryTe.trim();
    const finalSummaryTe =
      summaryTeClean && locationTag && !summaryTeClean.includes(locationTag)
        ? `${summaryTeClean} [ప్రాంతం: ${locationTag}]`.slice(0, 1200)
        : summaryTeClean || undefined;
    setUploading(true);
    setMsg(null);

    try {
      let imageUrl = "";
      if (photoFile) {
        setMsg("Uploading media to Cloudflare R2...");
        const up = await uploadToR2(photoFile);
        if (!up.ok) {
          setMsg(up.error || "Photo/video upload failed.");
          setUploading(false);
          return;
        }
        imageUrl = up.publicUrl || "";
      }

      const authHeaders = await getSessionAuthHeader();
      const mName = MARKAPUR_MANDALS.find((m) => m.id === mandalId)?.nameEn || mandalId;
      const res = await fetch("/api/articles", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({
          titleEn: finalHeadlineEn,
          titleTe: headlineTe.trim() || undefined,
          summaryEn: summaryWithLoc,
          summaryTe: finalSummaryTe,
          scope: edition === "india" ? "national" : edition === "local" ? "local" : "state",
          stateId: edition === "ts" ? "ts" : "ap",
          place: edition === "local" && place ? place : undefined,
          mandalId,
          category,
          sensitivityFlag: sensitivity,
          ...(photoFile && isVideoFile(photoFile.type) ? { videoUrl: imageUrl } : { imageUrl }),
          authorName: identity.name || "Citizen Reporter",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.storedInDb) {
        setMsg(data?.error || "Submission failed. Please retry.");
        return;
      }

      setSubmitted((prev) => [
        {
          id: data.article.id,
          title: finalHeadlineEn,
          status: "SUBMITTED",
          mandal: data.article.mandalNameEn || mName,
        },
        ...prev,
      ]);
      setHeadline("");
      setHeadlineTe("");
      setSummary("");
      setSummaryTe("");
      setPhotoFile(null);
      setPhotoPreview(null);
      stopVoice();
      setMsg(
        data.similar
          ? "Submitted. A similar headline exists. Please check with the desk."
          : "Submitted with location for editorial review.",
      );
    } catch {
      setMsg("Could not reach server. Please retry.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#EDF2F9] text-[#111827] pb-[calc(env(safe-area-inset-bottom)+28px)]">
      <header className="sticky top-0 z-20 bg-[#062356] text-white border-b-2 border-[#FFD000] px-4 pt-[calc(env(safe-area-inset-top)+10px)] pb-3 min-h-[calc(56px+env(safe-area-inset-top))] flex items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            aria-label="Back to home"
            title="Back to home"
            className="p-2 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#FFD000]"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden />
          </Link>
          <BrandLogo inverted />
        </div>
        <span className="text-[11px] font-bold bg-[#15803D] px-2.5 py-1 rounded-full inline-flex items-center gap-1">
          <CheckCircle2 className="w-3 h-3" /> {t("Reporter Studio", "రిపోర్టర్ స్టూడియో")}
        </span>
      </header>

      <main className="max-w-2xl mx-auto p-4 space-y-4">
        <div className="grid grid-cols-3 bg-white border border-slate-200 p-1 rounded-xl text-xs font-bold">
          <button
            onClick={() => setTab("submit")}
            className={`py-2 rounded-lg pressable ${tab === "submit" ? "bg-[#062356] text-[#FFD000]" : "text-slate-600"}`}
          >
            {t("Submit News", "వార్త పంపండి")}
          </button>
          <button
            onClick={() => setTab("history")}
            className={`py-2 rounded-lg pressable ${tab === "history" ? "bg-[#062356] text-[#FFD000]" : "text-slate-600"}`}
          >
            {t("My stories", "నా వార్తలు")}
          </button>
          <button
            onClick={() => setTab("card")}
            className={`py-2 rounded-lg pressable ${tab === "card" ? "bg-[#062356] text-[#FFD000]" : "text-slate-600"}`}
          >
            {t("My profile", "నా ప్రొఫైల్")}
          </button>
        </div>

        {msg && (
          <div className="bg-amber-50 border-l-4 border-[#FFD000] px-3 py-2 rounded-lg text-xs font-semibold text-[#111827]">
            {msg}
          </div>
        )}

        {tab === "submit" && !authChecked && (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 text-center text-xs font-semibold text-slate-500">
            Checking your account...
          </div>
        )}

        {tab === "submit" && authChecked && !identity && (
          <div className="bg-white text-[#062356] rounded-2xl p-6 text-center space-y-3 border border-[#062356]/15 shadow-sm">
            <img
              src="/brand/reporter-mic.png"
              alt="AT@NewsLo Reporter Microphone"
              className="h-36 w-auto mx-auto object-contain"
            />
            <h2 className="text-lg font-extrabold text-[#062356]">Register or Sign In to Submit News</h2>
            <p className="text-xs text-slate-600 max-w-sm mx-auto leading-relaxed">
              Every local photo, video Reel, and news report requires a verified citizen or reporter account (free ₹0 via Google or Email link) and GPS / area location.
            </p>
            <ul className="text-[11px] text-slate-700 inline-grid text-left gap-1.5 py-1">
              <li className="inline-flex items-center gap-1.5"><Camera className="w-3.5 h-3.5 text-[#062356]" /> Capture photo or record video directly</li>
              <li className="inline-flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-red-600" /> Auto-attach GPS / mandal location</li>
              <li className="inline-flex items-center gap-1.5"><Mic className="w-3.5 h-3.5 text-[#15803D]" /> Speak in Telugu or English (mic to text)</li>
            </ul>
            <div>
              <Link
                href="/login?next=/reporter"
                className="inline-flex items-center justify-center px-6 py-2.5 rounded-xl bg-[#062356] text-[#FFD000] text-sm font-extrabold hover:opacity-95"
              >
                Sign in / Register Free →
              </Link>
            </div>
          </div>
        )}

        {tab === "submit" && authChecked && identity && (
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4 shadow-xs"
          >
            {/* 1. Mandatory Location Block */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[#062356] inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-red-600" /> Location (Required *)
                </span>
                <button
                  type="button"
                  onClick={captureGps}
                  disabled={gpsLoading}
                  className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full ${
                    gps
                      ? "bg-[#15803D] text-white"
                      : "bg-[#062356] text-[#FFD000] hover:opacity-90"
                  } disabled:opacity-60`}
                >
                  <MapPin className="w-3.5 h-3.5" />
                  {gpsLoading ? "Finding GPS..." : gps ? `GPS Attached: ${gps}` : "Use Current GPS"}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  aria-label="News edition"
                  className="w-full border border-slate-300 bg-white p-2 rounded-lg text-xs font-semibold"
                  value={edition}
                  onChange={(e) => setEdition(e.target.value)}
                >
                  <option value="local">Markapuram District</option>
                  <option value="ap">Andhra Pradesh</option>
                  <option value="ts">Telangana</option>
                  <option value="india">India</option>
                </select>
                {edition === "local" ? (
                  <select
                    aria-label="Mandal"
                    value={mandalId}
                    onChange={(e) => {
                      choose("");
                      setMandalId(e.target.value);
                    }}
                    className="w-full text-xs font-semibold px-3 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    {MARKAPUR_MANDALS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nameEn} ({m.nameTe})
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="text-[11px] text-slate-500 flex items-center px-2">
                    Attach GPS or type city / town below
                  </div>
                )}
              </div>
              <input
                aria-label="Village, town, or landmark"
                value={areaText}
                onChange={(e) => setAreaText(e.target.value)}
                placeholder="Village / Town / Landmark * (e.g. Markapur Bus Stand / మార్కాపురం)"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium"
              />
              {edition === "local" && places.filter((p) => p.mandalId === mandalId).length > 0 && (
                <select
                  className="w-full border border-slate-300 bg-white rounded-lg p-2 text-xs"
                  value={place}
                  aria-label="Village or ward"
                  onChange={(e) => choose(e.target.value)}
                >
                  <option value="">Entire mandal</option>
                  {places
                    .filter((p) => p.mandalId === mandalId)
                    .map((p) => (
                      <option key={p.placeId} value={p.placeId}>
                        {p.villageEn} · {p.villageTe}
                      </option>
                    ))}
                </select>
              )}
            </div>

            {/* 2. Direct Camera Photo / Record Video / Gallery Upload */}
            <div className="space-y-2">
              <div className="text-xs font-extrabold text-[#062356]">Photo or Short Reel Video</div>
              {photoPreview ? (
                <div className="relative border border-slate-200 rounded-xl overflow-hidden bg-slate-900">
                  {photoFile && isVideoFile(photoFile.type) ? (
                    <video className="w-full max-h-64 bg-black" src={photoPreview} controls playsInline />
                  ) : (
                    <img src={photoPreview} alt="preview" className="w-full max-h-64 object-contain" />
                  )}
                  <div className="flex items-center justify-between gap-2 bg-[#062356] text-white px-3 py-2 text-[11px]">
                    <span className="truncate font-semibold">
                      {photoFile?.name} ({photoFile ? `${(photoFile.size / (1024 * 1024)).toFixed(1)} MB` : ""})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setPhotoFile(null);
                        setPhotoPreview(null);
                      }}
                      className="text-[#FFD000] font-bold shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  <label className="flex flex-col items-center justify-center gap-1.5 py-4 px-2 rounded-xl border-2 border-dashed border-[#062356]/30 bg-slate-50 hover:border-[#062356] focus-within:ring-2 focus-within:ring-[#062356] cursor-pointer text-center">
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      capture="environment"
                      onChange={handlePhoto}
                      className="sr-only"
                    />
                    <Camera className="w-6 h-6 text-[#062356]" />
                    <span className="text-[11px] font-bold text-[#062356]">Take Photo</span>
                  </label>
                  <label className="flex flex-col items-center justify-center gap-1.5 py-4 px-2 rounded-xl border-2 border-dashed border-red-300 bg-red-50/50 hover:border-red-500 focus-within:ring-2 focus-within:ring-red-500 cursor-pointer text-center">
                    <input
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime"
                      capture="environment"
                      onChange={handlePhoto}
                      className="sr-only"
                    />
                    <Video className="w-6 h-6 text-red-600" />
                    <span className="text-[11px] font-bold text-red-700">Record Video</span>
                  </label>
                  <label className="flex flex-col items-center justify-center gap-1.5 py-4 px-2 rounded-xl border-2 border-dashed border-slate-300 bg-white hover:border-[#06A8E4] focus-within:ring-2 focus-within:ring-[#06A8E4] cursor-pointer text-center">
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"
                      onChange={handlePhoto}
                      className="sr-only"
                    />
                    <Upload className="w-6 h-6 text-[#06A8E4]" />
                    <span className="text-[11px] font-bold text-slate-700">Upload File</span>
                  </label>
                </div>
              )}
              <p className="text-[11px] text-slate-500">
                Photo JPG/PNG/WebP ≤8 MB · Video/Reel MP4/MOV/WebM ≤30 MB · Uploads securely to Cloudflare R2
              </p>
            </div>

            {/* 3. Voice-to-Text Language Bar (Telugu / English) */}
            <div className="bg-[#062356]/5 border border-[#062356]/15 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#062356] inline-flex items-center gap-1.5">
                <Mic className="w-3.5 h-3.5 text-[#06A8E4]" /> Voice-to-Text Language
              </span>
              <div className="inline-flex rounded-lg bg-white border border-slate-200 p-0.5 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => {
                    stopVoice();
                    setDictLang("te-IN");
                  }}
                  className={`px-2.5 py-1 rounded-md ${
                    dictLang === "te-IN" ? "bg-[#062356] text-[#FFD000]" : "text-slate-600"
                  }`}
                >
                  తెలుగు (TE)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopVoice();
                    setDictLang("en-IN");
                  }}
                  className={`px-2.5 py-1 rounded-md ${
                    dictLang === "en-IN" ? "bg-[#062356] text-[#FFD000]" : "text-slate-600"
                  }`}
                >
                  English (EN)
                </button>
              </div>
              {listeningField && (
                <div className="w-full text-[11px] font-semibold text-red-700 bg-red-50 rounded-lg px-2.5 py-1">
                  Listening ({dictLang === "te-IN" ? "తెలుగు" : "English"}) →{" "}
                  <strong>{listeningField === "headline" ? "Headline" : "Summary"}</strong>
                  {interimText ? `: “${interimText}…”` : " — speak now"}
                </div>
              )}
            </div>

            {/* 4. Headline fields with Mic button */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="rep-headline" className="text-xs font-bold text-slate-600">
                  {t("Headline", "శీర్షిక")} ({dictLang === "te-IN" ? "తెలుగు / English" : "English / తెలుగు"})
                </label>
                <button
                  type="button"
                  onClick={() => toggleVoice("headline")}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                    listeningField === "headline"
                      ? "bg-red-600 text-white animate-pulse"
                      : "bg-[#062356] text-[#FFD000]"
                  }`}
                >
                  {listeningField === "headline" ? (
                    <>
                      <MicOff className="w-3.5 h-3.5" /> Stop
                    </>
                  ) : (
                    <>
                      <Mic className="w-3.5 h-3.5" /> Mic ({dictLang === "te-IN" ? "TE" : "EN"})
                    </>
                  )}
                </button>
              </div>
              <input
                id="rep-headline"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="Headline (English) - clear and factual"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold"
              />
              <input
                aria-label="Telugu headline"
                value={headlineTe}
                onChange={(e) => setHeadlineTe(e.target.value)}
                placeholder="శీర్షిక (తెలుగు - మైక్ నొక్కి మాట్లాడండి లేదా టైప్ చేయండి)"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            {/* 5. Summary fields with Mic button */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="rep-summary" className="text-xs font-bold text-slate-600">{t("60-Word Summary", "60-పదాల సారాంశం")}</label>
                <button
                  type="button"
                  onClick={() => toggleVoice("summary")}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                    listeningField === "summary"
                      ? "bg-red-600 text-white animate-pulse"
                      : "bg-[#062356] text-[#FFD000]"
                  }`}
                >
                  {listeningField === "summary" ? (
                    <>
                      <MicOff className="w-3.5 h-3.5" /> Stop
                    </>
                  ) : (
                    <>
                      <Mic className="w-3.5 h-3.5" /> Mic ({dictLang === "te-IN" ? "TE" : "EN"})
                    </>
                  )}
                </button>
              </div>
              <textarea
                id="rep-summary"
                rows={3}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Verified English facts (who, what, where, when)..."
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
              <textarea
                aria-label="Telugu summary"
                rows={3}
                value={summaryTe}
                onChange={(e) => setSummaryTe(e.target.value)}
                placeholder="తెలుగు సారాంశం (మైక్ నొక్కి తెలుగులో మాట్లాడండి)..."
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
              <button
                type="button"
                onClick={generateTeluguDraft}
                disabled={drafting}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#062356] text-[#062356] text-xs font-bold hover:bg-slate-50 disabled:opacity-60"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {drafting ? "Drafting Telugu + English..." : "Generate Telugu + English Draft (AI)"}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
              >
                {[
                  "Civic",
                  "Politics",
                  "Crime",
                  "Weather",
                  "Agri",
                  "Jobs",
                  "Education",
                  "Health",
                  "Festivals",
                  "Sports",
                ].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <select
                value={sensitivity}
                onChange={(e) => setSensitivity(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
              >
                <option value="normal">Flag: Normal</option>
                <option value="sensitive_blur">Flag: Sensitive Photo (Blur)</option>
                <option value="politics_election">Flag: Politics / Election</option>
                <option value="crime_legal">Flag: Crime / Legal</option>
                <option value="pocso_restricted">Flag: Minor / POCSO</option>
              </select>
            </div>

            <details className="text-sm rounded-xl border p-3">
              <summary>Preview story</summary>
              <h2 className="font-semibold text-xl">{headlineTe || headline}</h2>
              <p>{summaryTe || summary}</p>
              <hr />
              <h2>{headline}</h2>
              <p>{summary}</p>
            </details>
            <button
              type="submit"
              disabled={uploading}
              className="w-full py-3 rounded-xl bg-[#15803D] text-white font-bold text-sm inline-flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-60"
            >
              <Send className="w-4 h-4" /> {uploading ? "Submitting..." : "Submit for 3-Level Review"}
            </button>
          </form>
        )}

        {tab === "history" && (
          <div className="space-y-3">
            <div className="bg-white border border-slate-200 rounded-xl p-3 text-xs text-slate-600">
              {isLiveHistory
                ? "Your latest submissions and editor feedback."
                : "Sign in to see your submissions."}
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
              {submitted.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">No submissions in queue yet.</div>
              ) : (
                submitted.map((s) => (
                  <div key={s.id} className="p-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-bold text-sm truncate">{s.title}</div>
                      <div className="text-xs text-slate-500">{s.mandal}</div>
                      {s.article?.status === "rejected" && (
                        <Revision
                          story={s.article}
                          done={() =>
                            setSubmitted((old) =>
                              old.map((row) =>
                                row.id === s.id
                                  ? { ...row, article: undefined, status: "SUBMITTED", note: undefined }
                                  : row,
                              ),
                            )
                          }
                        />
                      )}
                      {s.note && <p className="text-sm">{s.note}</p>}
                    </div>
                    <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-[#15803D] shrink-0">
                      {s.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {tab === "card" && (
          <div className="max-w-xs mx-auto bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-lg text-center">
            <div className="bg-white border-b-4 border-[#FFD000] p-5 flex flex-col items-center gap-2">
              <BrandLogo showTagline />
              <img
                src="/brand/reporter-mic.png"
                alt="AT@NewsLo Press Mic"
                className="h-28 w-auto object-contain"
              />
            </div>
            <div className="p-5 space-y-2.5">
              {identity ? (
                <>
                  <h3 className="font-bold text-base text-[#062356]">{identity.name || identity.role}</h3>
                  <p className="text-xs text-slate-500">
                    {identity.role} · {identity.ref}
                  </p>
                  {repApp?.status === "approved" || identity.verified ? (
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-bold text-emerald-800">
                      Verified Reporter ✓{repApp?.reporter_id_code ? ` · ${repApp.reporter_id_code}` : ""}
                    </div>
                  ) : repApp?.status === "pending" ? (
                    <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-semibold text-amber-900">
                      Reporter ID under verification ({repApp.reporter_id_code}) — our team will review and approve soon.
                    </div>
                  ) : repApp?.status === "rejected" ? (
                    <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-800 space-y-1">
                      <div className="font-bold">Verification declined</div>
                      {repApp.review_note && <div>{repApp.review_note}</div>}
                      <Link href="/login?mode=register&apply=reporter" className="inline-block underline font-bold">
                        Resubmit details →
                      </Link>
                    </div>
                  ) : (
                    <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-700 space-y-1">
                      <div className="font-bold text-[#062356]">Citizen Member</div>
                      <Link href="/login?mode=register&apply=reporter" className="inline-block text-[#06A8E4] font-bold hover:underline">
                        Apply to become a Verified Reporter →
                      </Link>
                    </div>
                  )}
                </>
              ) : (
                <Link href="/login?next=/reporter" className="text-sm font-bold text-[#062356] underline">
                  Sign in or register
                </Link>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
