"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CheckCircle2, ArrowRight } from "lucide-react";
import { BrandLogo } from "@/components/Brand";
import { getSupabaseBrowser } from "@/lib/supabase";

export default function LoginPage() {
  const [roleTab, setRoleTab] = useState<"reader" | "staff">("reader");
  const [authMode, setAuthMode] = useState<"password" | "magic">("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handlePasswordSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    const sb = getSupabaseBrowser();
    if (!sb) {
      setStatusMsg("Sign-in unavailable. Please try again later.");
      return;
    }
    setLoading(true);
    setStatusMsg(null);
    const { error } = await sb.auth.signInWithPassword({
      email: email.trim(),
      password
    });
    setLoading(false);
    if (error) {
      setStatusMsg(error.message);
      return;
    }
    const nextUrl = new URLSearchParams(window.location.search).get("next");
    const safeNext = nextUrl && nextUrl.startsWith("/") && !nextUrl.startsWith("//") ? nextUrl : null;
    window.location.href = safeNext || (roleTab === "staff" ? "/admin" : "/");
  };

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    const sb = getSupabaseBrowser();
    if (!sb) {
      setStatusMsg("Sign-in unavailable. Please try again later.");
      return;
    }
    setLoading(true);
    setStatusMsg(null);
    const nextUrl = new URLSearchParams(window.location.search).get("next");
    const safeNext = nextUrl && nextUrl.startsWith("/") && !nextUrl.startsWith("//") ? nextUrl : null;
    const { error } = await sb.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}${safeNext || (roleTab === "staff" ? "/admin" : "/")}` }
    });
    setLoading(false);
    setStatusMsg(error ? error.message : "Check your email inbox (and spam) for the one-tap sign-in link. There is no OTP code to type here.");
  };

  const handleGoogle = async () => {
    const sb = getSupabaseBrowser();
    if (!sb) {
      setStatusMsg("Google sign-in is unavailable.");
      return;
    }
    const nextUrl = new URLSearchParams(window.location.search).get("next");
    const safeNext = nextUrl && nextUrl.startsWith("/") && !nextUrl.startsWith("//") ? nextUrl : "/";
    const { error } = await sb.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}${safeNext}` }
    });
    if (error) setStatusMsg(error.message);
  };

  return (
    <div className="min-h-screen grid grid-cols-1 md:grid-cols-2">
      {/* Left Brand Panel */}
      <div className="bg-[#062356] text-white p-8 md:p-14 flex flex-col justify-between">
        <Link href="/">
          <BrandLogo inverted showTagline />
        </Link>

        <div className="my-10 space-y-5">
          <h1 className="font-display font-extrabold text-3xl md:text-4xl leading-tight">
            Your town&apos;s verified news, in 60 words.
          </h1>
          <div className="space-y-2.5 text-sm text-slate-200">
            {[
              "Markapur District · 21 Mandals Live",
              "3-Level Editorial Fact-Check",
              "Telugu & English · Zero Clickbait"
            ].map((item) => (
              <div key={item} className="inline-flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-full mr-2">
                <CheckCircle2 className="w-4 h-4 text-[#22C55E]" /> {item}
              </div>
            ))}
          </div>
        </div>

        <p className="text-xs text-slate-400">Andhra Pradesh & Telangana · Trusted Hyperlocal Newsroom</p>
      </div>

      {/* Right Login Surface */}
      <div className="bg-[#FAF9F6] text-[#0B1220] p-8 md:p-14 flex flex-col justify-center">
        <div className="w-full max-w-sm mx-auto space-y-5">
          <div className="grid grid-cols-2 bg-slate-200 p-1 rounded-xl text-xs font-bold">
            <button
              onClick={() => setRoleTab("reader")}
              className={`py-2 rounded-lg transition ${roleTab === "reader" ? "bg-white shadow-xs" : "text-slate-600"}`}
            >
              Reader
            </button>
            <button
              onClick={() => setRoleTab("staff")}
              className={`py-2 rounded-lg transition ${roleTab === "staff" ? "bg-white shadow-xs" : "text-slate-600"}`}
            >
              Reporter / Editor
            </button>
          </div>

          <div>
            <h2 className="font-display font-extrabold text-2xl">
              {roleTab === "reader" ? "Sign in to AT@NewsLo" : "Newsroom Sign In"}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {roleTab === "reader"
                ? "Save bookmarks & follow your mandal. Optional!"
                : "Verified Citizen Reporters & L1/L2/L3 Editors."}
            </p>
          </div>

          {roleTab === "staff" && (
            <div className="flex gap-2 text-xs font-semibold">
              <button
                type="button"
                onClick={() => { setAuthMode("password"); setStatusMsg(null); }}
                className={`flex-1 py-1.5 rounded-lg border ${authMode === "password" ? "bg-[#062356] text-[#FFD000] border-[#062356]" : "bg-white border-slate-300 text-slate-600"}`}
              >
                Password
              </button>
              <button
                type="button"
                onClick={() => { setAuthMode("magic"); setStatusMsg(null); }}
                className={`flex-1 py-1.5 rounded-lg border ${authMode === "magic" ? "bg-[#062356] text-[#FFD000] border-[#062356]" : "bg-white border-slate-300 text-slate-600"}`}
              >
                Email Link
              </button>
            </div>
          )}

          {roleTab === "staff" && authMode === "password" ? (
            <form onSubmit={handlePasswordSignIn} className="space-y-3">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Admin / reporter email"
                autoComplete="email"
                className="w-full px-3.5 py-3 text-sm border border-slate-300 bg-white rounded-xl focus:outline-none focus:border-[#062356]"
                required
              />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                autoComplete="current-password"
                className="w-full px-3.5 py-3 text-sm border border-slate-300 bg-white rounded-xl focus:outline-none focus:border-[#062356]"
                required
              />
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-[#062356] text-[#FFD000] font-semibold text-sm hover:opacity-90 pressable disabled:opacity-60"
              >
                {loading ? "Signing in..." : "Sign in to CMS"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleMagicLink} className="space-y-3">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address for one-tap link"
                className="w-full px-3.5 py-3 text-sm border border-slate-300 bg-white rounded-xl focus:outline-none focus:border-[#062356]"
                required
              />
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-[#062356] text-[#FFD000] font-semibold text-sm hover:opacity-90 pressable disabled:opacity-60"
              >
                {loading ? "Sending link..." : "Send sign-in link"}
              </button>
            </form>
          )}

          {statusMsg && (
            <p className="text-xs font-medium text-[#062356] bg-amber-50 border border-amber-200 rounded-xl p-3">
              {statusMsg}
            </p>
          )}

          <div className="flex items-center gap-3 text-xs text-slate-400">
            <div className="flex-1 h-px bg-slate-200" /> or <div className="flex-1 h-px bg-slate-200" />
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={handleGoogle}
              className="w-full py-2.5 rounded-xl bg-white border border-slate-300 text-sm font-semibold pressable"
            >
              Continue with Google
            </button>
          </div>

          <div className="text-center pt-1">
            {roleTab === "reader" ? (
              <Link href="/" className="inline-flex items-center gap-1 text-xs font-extrabold text-[#FF5A1F] hover:underline">
                Read news without logging in <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            ) : (
              <div className="flex justify-center gap-4 text-xs font-bold text-[#FF5A1F]">
                <Link href="/reporter">Open Reporter Portal →</Link>
                <Link href="/admin">Open CMS →</Link>
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-slate-200 flex justify-center gap-4 text-[11px] text-slate-500">
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
            <Link href="/grievance">Grievance Officer</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
