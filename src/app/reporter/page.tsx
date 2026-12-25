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
} from "lucide-react";
import { BrandLogo } from "@/components/Brand";
import { MARKAPUR_MANDALS } from "@/lib/markapur-data";
import { getSupabaseBrowser } from "@/lib/supabase";

interface SpeechRec {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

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
  const [authChecked, setAuthChecked] = useState(false);
  const [mandalId, setMandalId] = useState("markapuram");
  const [category, setCategory] = useState("Civic");
  const [sensitivity, setSensitivity] = useState("normal");
  const [headline, setHeadline] = useState("");
  const [headlineTe, setHeadlineTe] = useState("");
  const [summary, setSummary] = useState("");
  const [summaryTe, setSummaryTe] = useState("");
  const [dictLang, setDictLang] = useState<"te-IN" | "en-IN">("te-IN");
  const [listening, setListening] = useState(false);
  const [gps, setGps] = useState<string | null>(null);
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

  const toggleVoice = () => {
    if (typeof window === "undefined") return;
    const SR =
      (
        window as unknown as {
          SpeechRecognition?: new () => SpeechRec;
          webkitSpeechRecognition?: new () => SpeechRec;
        }
      ).SpeechRecognition ||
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
      if (dictLang === "te-IN") {
        setSummaryTe((prev) => `${prev ? prev + " " : ""}${last}`);
      } else {
        setSummary((prev) => `${prev ? prev + " " : ""}${last}`);
      }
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
        setGps(
          `${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)} (${new Date().toLocaleTimeString()})`,
        );
      },
      () => setMsg("Allow location permission to auto-watermark your report."),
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
    if (!headline.trim() || !summary.trim()) {
      setMsg("Enter both English headline and 60-word summary.");
      return;
    }
    setUploading(true);
    setMsg(null);

    try {
      let imageUrl = "";
      if (photoFile) {
        setMsg("Uploading media to Cloudflare R2...");
        const up = await uploadToR2(photoFile);
        if (!up.ok) {
          setMsg(up.error || "Photo upload failed.");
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
          titleEn: headline.trim(),
          titleTe: headlineTe.trim() || undefined,
          summaryEn: summary.trim(),
          summaryTe: summaryTe.trim() || undefined,
          scope: edition === "india" ? "national" : edition === "local" ? "local" : "state",
          stateId: edition === "ts" ? "ts" : "ap",
          place: edition === "local" && place ? place : undefined,
          mandalId,
          category,
          sensitivityFlag: sensitivity,
          ...(photoFile && isVideoFile(photoFile.type) ? { videoUrl: imageUrl } : { imageUrl }),
          authorName: "Citizen Reporter",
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
          title: headline.trim(),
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
      setMsg(
        data.similar
          ? "Submitted. A similar headline exists. Please check with the desk."
          : "Submitted for editorial review.",
      );
    } catch {
      setMsg("Could not reach server. Please retry.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#111827]">
      <header className="bg-[#062356] text-white px-4 h-14 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/" className="p-1 rounded-lg hover:bg-white/10">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <BrandLogo inverted />
        </div>
        <span className="text-[11px] font-bold bg-[#15803D] px-2.5 py-1 rounded-full inline-flex items-center gap-1">
          <CheckCircle2 className="w-3 h-3" /> Reporter Studio
        </span>
      </header>

      <main className="max-w-2xl mx-auto p-4 space-y-4">
        <div className="grid grid-cols-3 bg-white border border-slate-200 p-1 rounded-xl text-xs font-bold">
          <button
            onClick={() => setTab("submit")}
            className={`py-2 rounded-lg pressable ${tab === "submit" ? "bg-[#062356] text-[#FFD000]" : "text-slate-600"}`}
          >
            Submit News
          </button>
          <button
            onClick={() => setTab("history")}
            className={`py-2 rounded-lg pressable ${tab === "history" ? "bg-[#062356] text-[#FFD000]" : "text-slate-600"}`}
          >
            My stories
          </button>
          <button
            onClick={() => setTab("card")}
            className={`py-2 rounded-lg pressable ${tab === "card" ? "bg-[#062356] text-[#FFD000]" : "text-slate-600"}`}
          >
            My profile
          </button>
        </div>

        {authChecked && !identity && (
          <div className="bg-[#062356] text-white rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 border border-[#FFD000]/30">
            <div className="space-y-0.5">
              <strong className="block text-sm text-[#FFD000]">Sign in to submit news or reels</strong>
              <span className="block text-xs text-slate-200">
                Free ₹0 registration via Google or Email link — open to citizens &amp; reporters.
              </span>
            </div>
            <Link
              href="/login?next=/reporter"
              className="px-4 py-2 rounded-xl bg-[#FFD000] text-[#062356] text-xs font-extrabold whitespace-nowrap"
            >
              Sign in / Register
            </Link>
          </div>
        )}

        {msg && (
          <div className="bg-amber-50 border-l-4 border-[#FFD000] px-3 py-2 rounded-lg text-xs font-semibold text-[#111827]">
            {msg}
          </div>
        )}

        {tab === "submit" && (
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3.5 shadow-xs"
          >
            <label className="block text-sm font-semibold">
              News edition
              <select
                className="w-full border p-2 rounded-lg"
                value={edition}
                onChange={(e) => setEdition(e.target.value)}
              >
                <option value="local">Markapur</option>
                <option value="ap">Andhra Pradesh</option>
                <option value="ts">Telangana</option>
                <option value="india">India</option>
              </select>
            </label>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={captureGps}
                className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200"
              >
                <MapPin className="w-3.5 h-3.5 text-[#062356]" />{" "}
                {gps ? gps : "Attach GPS location (device only)"}
              </button>
              <select
                disabled={edition !== "local"}
                value={mandalId}
                onChange={(e) => {
                  choose("");
                  setMandalId(e.target.value);
                }}
                className="text-xs font-semibold px-3 py-1.5 rounded-xl border border-slate-300"
              >
                {MARKAPUR_MANDALS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nameEn} ({m.nameTe})
                  </option>
                ))}
              </select>
            </div>

            {edition === "local" && (
              <select
                className="w-full border rounded-lg p-2"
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
            <label className="block border-2 border-dashed border-slate-300 rounded-xl p-4 text-center cursor-pointer hover:border-[#062356]">
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"
                onChange={handlePhoto}
                className="hidden"
              />
              {photoPreview ? (
                <div className="relative">
                  {photoFile && isVideoFile(photoFile.type) ? (
                    <video className="w-full h-44 bg-black rounded-lg" src={photoPreview} controls playsInline />
                  ) : (
                    <img src={photoPreview} alt="preview" className="w-full h-44 object-contain rounded-lg" />
                  )}
                  <span className="absolute bottom-2 right-2 bg-[#062356]/90 text-[#FFD000] text-[10px] font-bold px-2 py-0.5 rounded">
                    Uploads to Cloudflare R2 on Submit
                  </span>
                </div>
              ) : (
                <div className="text-slate-500 text-xs font-semibold space-y-1">
                  <Camera className="w-7 h-7 mx-auto text-slate-400" />
                  <div>Tap to upload a Photo (≤8 MB) or Short Reel / Video (MP4, MOV, WebM ≤30 MB)</div>
                </div>
              )}
            </label>

            {photoPreview && (
              <button
                type="button"
                onClick={() => {
                  setPhotoFile(null);
                  setPhotoPreview(null);
                }}
              >
                Remove media
              </button>
            )}
            <input
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="Headline (English) - clear and factual"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold"
            />

            <input
              value={headlineTe}
              onChange={(e) => setHeadlineTe(e.target.value)}
              placeholder="శీర్షిక (తెలుగు - ఐచ్ఛికం లేదా AI ద్వారా)"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
            />

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-600">60-Word Summary (English)</label>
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
                      listening ? "bg-red-600 text-white animate-pulse" : "bg-[#062356] text-[#FFD000]"
                    }`}
                  >
                    {listening ? (
                      <>
                        <MicOff className="w-3.5 h-3.5" /> Stop
                      </>
                    ) : (
                      <>
                        <Mic className="w-3.5 h-3.5" /> Dictate
                      </>
                    )}
                  </button>
                </div>
              </div>
              <textarea
                rows={3}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Verified English facts (who, what, where, when)..."
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-600">
                60-Word Summary (Telugu, optional or AI-drafted)
              </label>
              <textarea
                rows={3}
                value={summaryTe}
                onChange={(e) => setSummaryTe(e.target.value)}
                placeholder="తెలుగు సారాంశం..."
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
            <div className="bg-[#062356] text-white p-5">
              <BrandLogo inverted showTagline />
            </div>
            <div className="p-5 space-y-2">
              {identity ? (
                <>
                  <h3>{identity.name || identity.role}</h3>
                  <p>
                    {identity.role} · {identity.ref}
                  </p>
                  <p>{identity.verified ? "Identity verified" : "Identity not verified"}</p>
                </>
              ) : (
                <Link href="/login">Sign in with a newsroom account</Link>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
