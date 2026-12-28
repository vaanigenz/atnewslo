"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, BadgeCheck, CheckCircle2, Eye, EyeOff, UserRound } from "lucide-react";
import { BrandLogo } from "@/components/Brand";
import { MARKAPUR_MANDALS } from "@/lib/markapur-data";
import {
  initialSignupRole,
  isValidReporterIdCode,
  normalizeIndianPhone,
} from "@/lib/editorial-guards";
import { getSupabaseBrowser } from "@/lib/supabase";

const PENDING_APP_KEY = "at_pending_reporter_app";

function getSafeNext(fallback = "/"): string {
  if (typeof window === "undefined") return fallback;
  const nextUrl = new URLSearchParams(window.location.search).get("next");
  return nextUrl && nextUrl.startsWith("/") && !nextUrl.startsWith("//") ? nextUrl : fallback;
}

export default function LoginPage() {
  const [lang, setLang] = useState<"en" | "te">("en");
  const te = lang === "te";
  const t = (en: string, tel: string) => (te ? tel : en);

  const [mode, setMode] = useState<"login" | "register">("login");
  const [accountType, setAccountType] = useState<"citizen" | "reporter">("citizen");

  // Core fields
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);

  // Reporter verification fields (shown ONLY when accountType === "reporter")
  const [reporterIdCode, setReporterIdCode] = useState("");
  const [organization, setOrganization] = useState("");
  const [mandalId, setMandalId] = useState("markapuram");
  const [phone, setPhone] = useState("");
  const [details, setDetails] = useState("");
  const [dpdpConsent, setDpdpConsent] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("at_lang");
      if (saved === "te" || saved === "en") setLang(saved);
      const qMode = new URLSearchParams(window.location.search).get("mode");
      if (qMode === "register") setMode("register");
      const qType = new URLSearchParams(window.location.search).get("apply");
      if (qType === "reporter") {
        setMode("register");
        setAccountType("reporter");
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  async function submitReporterApplication(accessToken: string, payload: {
    fullName: string;
    reporterIdCode: string;
    organization: string;
    mandalId: string;
    phone: string;
    details: string;
  }) {
    const res = await fetch("/api/reporter-applications", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(payload),
    });
    return res.ok;
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg(t("Enter a valid email address.", "చెల్లుబాటు అయ్యే ఇమెయిల్ నమోదు చేయండి."));
      return;
    }
    if (password.length < 8) {
      setErrorMsg(
        t(
          "Password must be at least 8 characters.",
          "పాస్‌వర్డ్ కనీసం 8 అక్షరాలు ఉండాలి.",
        ),
      );
      return;
    }

    const sb = getSupabaseBrowser();
    if (!sb) {
      setErrorMsg(t("Sign-in unavailable. Please try again later.", "లాగిన్ అందుబాటులో లేదు. మళ్ళీ ప్రయత్నించండి."));
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await sb.auth.signInWithPassword({ email: cleanEmail, password });
      if (error || !data.session) {
        // Always return one generic error to prevent email/account enumeration.
        setErrorMsg(t("Invalid email or password.", "ఇమెయిల్ లేదా పాస్‌వర్డ్ తప్పు."));
        return;
      }

      // If user previously registered as a Reporter while email confirmation was pending, finish submitting now
      let redirectTarget = getSafeNext("/");
      try {
        const rawPending = localStorage.getItem(PENDING_APP_KEY);
        if (rawPending) {
          const pending = JSON.parse(rawPending);
          if (pending?.reporterIdCode && (await submitReporterApplication(data.session.access_token, pending))) {
            localStorage.removeItem(PENDING_APP_KEY);
            redirectTarget = "/reporter";
          }
        }
      } catch {
        // ignore storage errors
      }

      window.location.href = redirectTarget;
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const cleanName = fullName.trim();
    const cleanEmail = email.trim();
    if (cleanName.length < 2) {
      setErrorMsg(t("Enter your full name.", "మీ పూర్తి పేరు నమోదు చేయండి."));
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg(t("Enter a valid email address.", "చెల్లుబాటు అయ్యే ఇమెయిల్ నమోదు చేయండి."));
      return;
    }
    if (password.length < 8) {
      setErrorMsg(
        t(
          "Password must be at least 8 characters.",
          "పాస్‌వర్డ్ కనీసం 8 అక్షరాలు ఉండాలి.",
        ),
      );
      return;
    }
    if (!dpdpConsent) {
      setErrorMsg(
        t(
          "Please confirm you are 18+ and agree to the Privacy Notice.",
          "మీ వయస్సు 18+ అని మరియు గోప్యతా నోటీసుకు అంగీకరిస్తున్నారని నిర్ధారించండి.",
        ),
      );
      return;
    }

    let normalizedPhone = "";
    if (accountType === "reporter") {
      if (!isValidReporterIdCode(reporterIdCode)) {
        setErrorMsg(
          t(
            "Enter a valid Reporter ID / Press Card number (e.g., AP-PRK-2026-104).",
            "చెల్లుబాటు అయ్యే రిపోర్టర్ ఐడి / ప్రెస్ కార్డ్ నంబర్ నమోదు చేయండి.",
          ),
        );
        return;
      }
      const p = normalizeIndianPhone(phone);
      if (!p) {
        setErrorMsg(
          t(
            "Enter a valid 10-digit Indian mobile number.",
            "చెల్లుబాటు అయ్యే 10 అంకెల భారత మొబైల్ నంబర్ నమోదు చేయండి.",
          ),
        );
        return;
      }
      normalizedPhone = p;
    }

    const sb = getSupabaseBrowser();
    if (!sb) {
      setErrorMsg(t("Registration unavailable. Please try again later.", "రిజిస్ట్రేషన్ అందుబాటులో లేదు."));
      return;
    }

    setLoading(true);
    try {
      // Security invariant: self-service signup ALWAYS initializes as "reader".
      // Reporter role is granted ONLY after explicit Admin approval.
      const baseRole = initialSignupRole(accountType);
      const nextTarget = accountType === "reporter" ? "/reporter" : getSafeNext("/");

      const { data, error } = await sb.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: {
            full_name: cleanName,
            requested_role: baseRole,
          },
          emailRedirectTo: `${window.location.origin}${nextTarget}`,
        },
      });

      if (error) {
        setErrorMsg(
          t(
            "Could not create account. Please check your details or try signing in.",
            "ఖాతా సృష్టించలేకపోయాం. మీ వివరాలను తనిఖీ చేయండి లేదా లాగిన్ అవ్వండి.",
          ),
        );
        return;
      }

      if (accountType === "reporter") {
        const appPayload = {
          fullName: cleanName,
          reporterIdCode: reporterIdCode.trim().toUpperCase(),
          organization: organization.trim(),
          mandalId,
          phone: normalizedPhone,
          details: details.trim(),
        };

        if (data.session?.access_token) {
          const saved = await submitReporterApplication(data.session.access_token, appPayload);
          if (!saved) {
            try {
              localStorage.setItem(PENDING_APP_KEY, JSON.stringify(appPayload));
            } catch {
              // ignore
            }
          }
          window.location.href = "/reporter";
          return;
        }

        // Email confirmation enabled: hold application safely until first confirmed sign-in
        try {
          localStorage.setItem(PENDING_APP_KEY, JSON.stringify(appPayload));
        } catch {
          // ignore
        }
        setInfoMsg(
          t(
            "Account created! Check your email to confirm, then sign in. Your Reporter ID details will be submitted for team verification.",
            "ఖాతా సృష్టించబడింది! మీ ఇమెయిల్‌లోని లింక్‌ను నిర్ధారించి లాగిన్ అవ్వండి. మీ రిపోర్టర్ ఐడి వివరాలు మా బృందం పరిశీలనకు వెళ్తాయి.",
          ),
        );
        return;
      }

      if (data.session) {
        window.location.href = nextTarget;
        return;
      }

      setInfoMsg(
        t(
          "Account created! Check your email to confirm your account, then sign in.",
          "ఖాతా సృష్టించబడింది! మీ ఇమెయిల్‌లోని నిర్ధారణ లింక్‌ను క్లిక్ చేసి ఆ తర్వాత లాగిన్ అవ్వండి.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotPassword() {
    setErrorMsg(null);
    setInfoMsg(null);
    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg(t("Enter your email address first, then tap Forgot password.", "ముందుగా మీ ఇమెయిల్ నమోదు చేసి, పాస్‌వర్డ్ మర్చిపోయారా నొక్కండి."));
      return;
    }
    const sb = getSupabaseBrowser();
    if (!sb) return;
    setLoading(true);
    try {
      const { error } = await sb.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: `${window.location.origin}/login`,
      });
      if (error) {
        setErrorMsg(
          t(
            "Could not send reset link right now. Please try again shortly.",
            "రీసెట్ లింక్ పంపలేకపోయాం. కొద్దిసేపటి తర్వాత ప్రయత్నించండి.",
          ),
        );
      } else
        setInfoMsg(
          t(
            "Password reset link sent! Check your email inbox.",
            "పాస్‌వర్డ్ రీసెట్ లింక్ పంపబడింది! మీ ఇమెయిల్ చూడండి.",
          ),
        );
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogle() {
    setErrorMsg(null);
    const sb = getSupabaseBrowser();
    if (!sb) {
      setErrorMsg(t("Google sign-in is unavailable.", "గూగుల్ లాగిన్ అందుబాటులో లేదు."));
      return;
    }
    const { error } = await sb.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}${getSafeNext("/")}` },
    });
    if (error) {
      setErrorMsg(
        t(
          "Could not start Google sign-in. Please try again.",
          "గూగుల్ లాగిన్ ప్రారంభించలేకపోయాం. మళ్ళీ ప్రయత్నించండి.",
        ),
      );
    }
  }

  return (
    <div className="min-h-dvh bg-[#EDF2F9] text-[#10203A] flex flex-col pb-[calc(env(safe-area-inset-bottom)+24px)]">
      {/* Clean top bar */}
      <header className="sticky top-0 z-20 min-h-[calc(56px+env(safe-area-inset-top))] pt-[calc(env(safe-area-inset-top)+10px)] pb-3 bg-white border-b-2 border-[#FFD000] px-4 flex items-center justify-between">
        <Link
          href="/"
          aria-label={t("Back to home", "హోమ్‌కు తిరిగి వెళ్ళండి")}
          className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-[#062356] hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-[#062356]"
        >
          <ArrowLeft className="w-5 h-5" aria-hidden />
        </Link>
        <BrandLogo compact />
        <button
          type="button"
          onClick={() => {
            const next = te ? "en" : "te";
            setLang(next);
            try {
              localStorage.setItem("at_lang", next);
            } catch {
              // ignore
            }
          }}
          className="min-h-[36px] px-3 rounded-full bg-[#062356] text-[#FFD000] text-xs font-extrabold"
        >
          {te ? "EN" : "తెలుగు"}
        </button>
      </header>

      {/* Single Option A centered card */}
      <main className="flex-1 flex items-center justify-center p-4 py-8">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-sm p-6 space-y-5">
          <div className="text-center space-y-1">
            <h1 className="font-display font-extrabold text-2xl text-[#062356]">
              {mode === "login"
                ? t("Sign In to AT@NewsLo", "AT@NewsLo లో లాగిన్ అవ్వండి")
                : t("Create Your Account", "కొత్త ఖాతా సృష్టించండి")}
            </h1>
            <p className="text-xs text-slate-500">
              {mode === "login"
                ? t("Simple email & password login — free forever.", "సులభమైన ఇమెయిల్ & పాస్‌వర్డ్ లాగిన్.")
                : t("Free citizen login or apply with your Reporter ID.", "ఉచితంగా నమోదు చేసుకోండి లేదా రిపోర్టర్‌గా దరఖాస్తు చేయండి.")}
            </p>
          </div>

          {/* Clean Login / Register switch */}
          <div className="grid grid-cols-2 bg-[#F8F7F3] border border-slate-200 p-1 rounded-xl text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              className={`py-2.5 rounded-lg transition ${
                mode === "login" ? "bg-[#062356] text-[#FFD000] shadow-xs" : "text-slate-600"
              }`}
            >
              {t("Login", "లాగిన్")}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              className={`py-2.5 rounded-lg transition ${
                mode === "register" ? "bg-[#062356] text-[#FFD000] shadow-xs" : "text-slate-600"
              }`}
            >
              {t("Register", "రిజిస్టర్")}
            </button>
          </div>

          {errorMsg && (
            <div role="alert" className="bg-red-50 border border-red-200 text-red-700 text-xs font-semibold rounded-xl px-3.5 py-2.5">
              {errorMsg}
            </div>
          )}

          {infoMsg && (
            <div role="status" className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold rounded-xl px-3.5 py-2.5 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              <span>{infoMsg}</span>
            </div>
          )}

          {mode === "login" ? (
            <form onSubmit={handleLogin} noValidate className="space-y-3.5">
              <div>
                <label htmlFor="login-email" className="block text-xs font-bold text-[#062356] mb-1">
                  {t("Email", "ఇమెయిల్")}
                </label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-slate-300 text-sm bg-[#F8F7F3] focus:bg-white focus:border-[#062356]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="login-password" className="text-xs font-bold text-[#062356]">
                    {t("Password", "పాస్‌వర్డ్")}
                  </label>
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    className="text-[11px] font-bold text-[#06A8E4] hover:underline"
                  >
                    {t("Forgot password?", "పాస్‌వర్డ్ మర్చిపోయారా?")}
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPw ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full pl-3.5 pr-11 py-2.5 min-h-[44px] rounded-xl border border-slate-300 text-sm bg-[#F8F7F3] focus:bg-white focus:border-[#062356]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    aria-label={showPw ? t("Hide password", "పాస్‌వర్డ్ దాచండి") : t("Show password", "పాస్‌వర్డ్ చూపండి")}
                    className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200/60"
                  >
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[46px] rounded-xl bg-[#062356] text-[#FFD000] text-sm font-extrabold hover:opacity-95 disabled:opacity-60"
              >
                {loading ? t("Signing in...", "లాగిన్ అవుతోంది...") : t("Sign In", "లాగిన్")}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} noValidate className="space-y-3.5">
              <div>
                <label htmlFor="reg-name" className="block text-xs font-bold text-[#062356] mb-1">
                  {t("Full Name *", "పూర్తి పేరు *")}
                </label>
                <input
                  id="reg-name"
                  type="text"
                  autoComplete="name"
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={t("e.g., Ramesh Kumar", "ఉదా: రమేష్ కుమార్")}
                  className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-slate-300 text-sm bg-[#F8F7F3] focus:bg-white focus:border-[#062356]"
                />
              </div>

              <div>
                <label htmlFor="reg-email" className="block text-xs font-bold text-[#062356] mb-1">
                  {t("Email *", "ఇమెయిల్ *")}
                </label>
                <input
                  id="reg-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-slate-300 text-sm bg-[#F8F7F3] focus:bg-white focus:border-[#062356]"
                />
              </div>

              <div>
                <label htmlFor="reg-password" className="block text-xs font-bold text-[#062356] mb-1">
                  {t("Password * (min 6 characters)", "పాస్‌వర్డ్ * (కనీసం 6 అక్షరాలు)")}
                </label>
                <div className="relative">
                  <input
                    id="reg-password"
                    type={showPw ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full pl-3.5 pr-11 py-2.5 min-h-[44px] rounded-xl border border-slate-300 text-sm bg-[#F8F7F3] focus:bg-white focus:border-[#062356]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    aria-label={showPw ? t("Hide password", "పాస్‌వర్డ్ దాచండి") : t("Show password", "పాస్‌వర్డ్ చూపండి")}
                    className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200/60"
                  >
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Account Type Selector: Normal Person vs Reporter */}
              <div className="space-y-1.5">
                <span className="block text-xs font-bold text-[#062356]">
                  {t("Account Type *", "ఖాతా రకం *")}
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    aria-pressed={accountType === "citizen"}
                    onClick={() => setAccountType("citizen")}
                    className={`p-3 rounded-xl border-2 text-left transition space-y-1 ${
                      accountType === "citizen"
                        ? "border-[#062356] bg-[#062356]/5"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <UserRound className={`w-5 h-5 ${accountType === "citizen" ? "text-[#062356]" : "text-slate-400"}`} />
                    <div className="text-xs font-extrabold text-[#062356]">
                      {t("Normal Person", "సాధారణ పౌరుడు")}
                    </div>
                    <div className="text-[10.5px] text-slate-500 leading-snug">
                      {t("Direct login & read/submit", "నేరుగా లాగిన్ & వార్తలు")}
                    </div>
                  </button>

                  <button
                    type="button"
                    aria-pressed={accountType === "reporter"}
                    onClick={() => setAccountType("reporter")}
                    className={`p-3 rounded-xl border-2 text-left transition space-y-1 ${
                      accountType === "reporter"
                        ? "border-[#062356] bg-[#FFD000]/15"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <BadgeCheck className={`w-5 h-5 ${accountType === "reporter" ? "text-[#062356]" : "text-slate-400"}`} />
                    <div className="text-xs font-extrabold text-[#062356]">
                      {t("Reporter", "రిపోర్టర్")}
                    </div>
                    <div className="text-[10.5px] text-slate-500 leading-snug">
                      {t("Team verifies Reporter ID", "టీమ్ ధృవీకరణ తర్వాత")}
                    </div>
                  </button>
                </div>
              </div>

              {/* Conditional Reporter Verification Details */}
              {accountType === "reporter" && (
                <div className="bg-[#F8F7F3] border border-[#062356]/20 rounded-xl p-3.5 space-y-3">
                  <p className="text-[11px] font-semibold text-[#062356]">
                    {t(
                      "Our editorial team will verify your Reporter ID and approve your account.",
                      "మా సంపాదకీయ బృందం మీ రిపోర్టర్ ఐడి వివరాలను పరిశీలించి ఆమోదిస్తుంది.",
                    )}
                  </p>

                  <div>
                    <label htmlFor="rep-id" className="block text-[11px] font-bold text-[#062356] mb-1">
                      {t("Reporter ID / Press Card Number *", "రిపోర్టర్ ఐడి / ప్రెస్ కార్డ్ నంబర్ *")}
                    </label>
                    <input
                      id="rep-id"
                      type="text"
                      required
                      value={reporterIdCode}
                      onChange={(e) => setReporterIdCode(e.target.value)}
                      placeholder="AP-PRK-2026-104"
                      className="w-full px-3 py-2 min-h-[42px] rounded-lg border border-slate-300 bg-white text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="rep-org" className="block text-[11px] font-bold text-[#062356] mb-1">
                      {t("Channel / Organization (optional)", "ఛానల్ / సంస్థ పేరు (ఐచ్ఛికం)")}
                    </label>
                    <input
                      id="rep-org"
                      type="text"
                      value={organization}
                      onChange={(e) => setOrganization(e.target.value)}
                      placeholder={t("e.g., Local Press Club", "ఉదా: స్థానిక ప్రెస్ క్లబ్")}
                      className="w-full px-3 py-2 min-h-[42px] rounded-lg border border-slate-300 bg-white text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="rep-mandal" className="block text-[11px] font-bold text-[#062356] mb-1">
                        {t("Mandal / Area *", "మండలం / ప్రాంతం *")}
                      </label>
                      <select
                        id="rep-mandal"
                        value={mandalId}
                        onChange={(e) => setMandalId(e.target.value)}
                        className="w-full px-3 py-2 min-h-[42px] rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                      >
                        {MARKAPUR_MANDALS.map((m) => (
                          <option key={m.id} value={m.id}>
                            {te ? m.nameTe : m.nameEn}
                          </option>
                        ))}
                        <option value="other">{t("Other District (AP / TS)", "ఇతర జిల్లా (AP / TS)")}</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="rep-phone" className="block text-[11px] font-bold text-[#062356] mb-1">
                        {t("Mobile / WhatsApp *", "మొబైల్ / వాట్సాప్ *")}
                      </label>
                      <input
                        id="rep-phone"
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="9876543210"
                        className="w-full px-3 py-2 min-h-[42px] rounded-lg border border-slate-300 bg-white text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="rep-details" className="block text-[11px] font-bold text-[#062356] mb-1">
                      {t("Details / Experience (optional)", "అదనపు వివరాలు / అనుభవం (ఐచ్ఛికం)")}
                    </label>
                    <textarea
                      id="rep-details"
                      rows={2}
                      value={details}
                      onChange={(e) => setDetails(e.target.value)}
                      placeholder={t("Coverage area, press office, years of reporting...", "మీ ప్రాంతం, ప్రెస్ ఆఫీస్ వివరాలు...")}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                    />
                  </div>
                </div>
              )}

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                <p className="text-[11px] leading-relaxed text-slate-600 m-0">
                  {t(
                    "Data notice: We use your name, email and password to create and secure your account. For Reporter requests, your ID, mandal and phone are used only for team verification.",
                    "డేటా నోటీసు: మీ పేరు, ఇమెయిల్, పాస్‌వర్డ్ మీ ఖాతా కోసం మాత్రమే వాడతాము. రిపోర్టర్ అభ్యర్థనల కోసం మీ ఐడి, మండలం, ఫోన్ నంబర్ బృందం పరిశీలనకు మాత్రమే వాడతాము.",
                  )}
                </p>
                <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={dpdpConsent}
                    onChange={(e) => setDpdpConsent(e.target.checked)}
                    required
                    className="mt-0.5 h-4 w-4 accent-[#062356]"
                  />
                  <span>
                    {t("I confirm I am 18+ and agree to the ", "నా వయస్సు 18+ అని, నేను ")}
                    <Link href="/privacy" className="font-bold text-[#062356] underline">
                      {t("Privacy Notice", "గోప్యతా నోటీసు")}
                    </Link>
                    {t(".", "కు అంగీకరిస్తున్నాను.")}
                  </span>
                </label>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[46px] rounded-xl bg-[#062356] text-[#FFD000] text-sm font-extrabold hover:opacity-95 disabled:opacity-60"
              >
                {loading
                  ? t("Creating account...", "ఖాతా సృష్టిస్తున్నాం...")
                  : accountType === "reporter"
                    ? t("Submit Reporter Registration", "రిపోర్టర్ రిజిస్ట్రేషన్ పంపండి")
                    : t("Create Account", "ఖాతా సృష్టించండి")}
              </button>
            </form>
          )}

          <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-400">
            <div className="flex-1 h-px bg-slate-200" />
            <span>{t("OR", "లేదా")}</span>
            <div className="flex-1 h-px bg-slate-200" />
          </div>

          <button
            type="button"
            onClick={handleGoogle}
            className="w-full min-h-[44px] rounded-xl bg-white border border-slate-300 text-sm font-bold text-[#062356] hover:bg-slate-50"
          >
            {t("Continue with Google", "గూగుల్‌తో కొనసాగండి")}
          </button>

          <p className="text-center text-xs text-slate-600">
            {mode === "login" ? (
              <>
                {t("New here?", "కొత్తగా వచ్చారా?")}{" "}
                <button
                  type="button"
                  onClick={() => {
                    setMode("register");
                    setErrorMsg(null);
                    setInfoMsg(null);
                  }}
                  className="font-extrabold text-[#062356] underline"
                >
                  {t("Create an account", "ఖాతా సృష్టించండి")}
                </button>
              </>
            ) : (
              <>
                {t("Already have an account?", "ఇప్పటికే ఖాతా ఉందా?")}{" "}
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setErrorMsg(null);
                    setInfoMsg(null);
                  }}
                  className="font-extrabold text-[#062356] underline"
                >
                  {t("Sign In", "లాగిన్ అవ్వండి")}
                </button>
              </>
            )}
          </p>

          <div className="pt-3 border-t border-slate-100 flex justify-center gap-4 text-[11px] text-slate-500">
            <Link href="/privacy" className="hover:underline">{t("Privacy", "గోప్యత")}</Link>
            <Link href="/terms" className="hover:underline">{t("Terms", "నిబంధనలు")}</Link>
            <Link href="/grievance" className="hover:underline">{t("Help", "సహాయం")}</Link>
          </div>
        </div>
      </main>
    </div>
  );
}
