"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Megaphone } from "lucide-react";
import { MARKAPUR_MANDALS } from "@/lib/markapur-data";
import { normalizeIndianPhone } from "@/lib/editorial-guards";

const FORMATS = [
  { id: "card", en: "Feed News Card Ad", te: "న్యూస్ ఫీడ్ కార్డ్ ప్రకటన", price: 499 },
  { id: "full_image", en: "Full-Screen Poster Ad", te: "ఫుల్-స్క్రీన్ పోస్టర్ ప్రకటన", price: 999 },
  { id: "video", en: "Short Video / Reel Ad", te: "చిన్న వీడియో / రీల్ ప్రకటన", price: 1499 }
] as const;

export default function AdvertisePage() {
  const [lang, setLang] = useState<"en" | "te">("en");
  const te = lang === "te";
  const [businessName, setBusinessName] = useState("");
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [mandalId, setMandalId] = useState("all");
  const [adFormat, setAdFormat] = useState<"card" | "full_image" | "video">("card");
  const [headline, setHeadline] = useState("");
  const [details, setDetails] = useState("");
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receiptId, setReceiptId] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("at_lang");
      if (saved === "te" || saved === "en") setLang(saved);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const selectedFormat = FORMATS.find((f) => f.id === adFormat) || FORMATS[0];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const normalizedPhone = normalizeIndianPhone(phone);
    if (!normalizedPhone) {
      setPhoneError(
        te
          ? "చెల్లుబాటు అయ్యే 10 అంకెల భారత మొబైల్ నంబర్ నమోదు చేయండి (ఉదా: 9876543210 లేదా +91 9876543210)."
          : "Enter a valid 10-digit Indian mobile number (e.g., 9876543210 or +91 9876543210).",
      );
      return;
    }
    setPhoneError(null);
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/ads/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName: businessName.trim(),
          contactName: contactName.trim(),
          phone: normalizedPhone,
          mandalId,
          adFormat,
          headline: headline.trim(),
          details: details.trim() || undefined,
          budgetInr: selectedFormat.price
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || (te ? "సమర్పించడం విఫలమైంది" : "Could not submit request."));
        return;
      }
      setReceiptId(data?.request?.id || "submitted");
    } catch {
      setError(te ? "నెట్‌వర్క్ లోపం. మళ్ళీ ప్రయత్నించండి." : "Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto min-h-dvh max-w-xl bg-[var(--paper)] px-4 pt-[calc(env(safe-area-inset-top)+16px)] pb-[calc(env(safe-area-inset-bottom)+28px)] text-[var(--ink)]">
      <header className="mb-6 flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--hairline-strong)] bg-[var(--surface)] px-3 py-1.5 text-sm font-semibold"
        >
          <ArrowLeft size={16} />
          {te ? "వెనుకకు" : "Back"}
        </Link>
        <button
          type="button"
          onClick={() => setLang((l) => (l === "en" ? "te" : "en"))}
          className="rounded-full bg-[var(--navy)] px-3.5 py-1.5 text-xs font-bold text-[var(--gold)]"
        >
          {te ? "English" : "తెలుగు"}
        </button>
      </header>

      <section className="rounded-2xl border border-[var(--hairline-strong)] bg-[var(--surface)] p-5 shadow-sm">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-[#ffefbc] px-3 py-1 text-xs font-bold text-[#062356]">
          <Megaphone size={14} />
          {te ? "AT@NewsLo స్థానిక ప్రకటనలు" : "AT@NewsLo Local Ads"}
        </div>
        <h1 className="mb-1.5 text-2xl font-extrabold tracking-tight">
          {te ? "మీ వ్యాపారాన్ని మీ ఊరిలోనే ప్రమోట్ చేయండి" : "Promote your business in your mandal"}
        </h1>
        <p className="mb-5 text-sm text-[var(--ink-secondary)]">
          {te
            ? "మార్కాపురం జిల్లాలోని ప్రతి మండలానికి నేరుగా మీ ప్రకటన చేరుతుంది. బుక్ చేసిన తర్వాత మా బృందం 2 గంటల్లో కాల్ చేసి నిర్ధారిస్తుంది."
            : "Reach verified local readers across Markapur district. Submit your booking request and our desk will confirm your artwork & UPI payment within 2 hours."}
        </p>

        {receiptId ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950">
            <div className="mb-2 flex items-center gap-2 font-bold">
              <CheckCircle2 size={20} className="text-emerald-700" />
              {te ? "మీ ప్రకటన అభ్యర్థన నమోదైంది" : "Ad request submitted"}
            </div>
            <p className="text-sm">
              {te ? "రిఫరెన్స్ ఐడి:" : "Reference ID:"}{" "}
              <code className="rounded bg-white px-2 py-0.5 font-mono text-xs">{receiptId}</code>
            </p>
            <Link
              href="/"
              className="mt-4 inline-block rounded-full bg-[var(--navy)] px-4 py-2 text-sm font-bold text-[var(--gold)]"
            >
              {te ? "వార్తలకు వెళ్ళండి" : "Return to news"}
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-[var(--ink-secondary)]">
                {te ? "వ్యాపార పేరు *" : "Business Name *"}
              </label>
              <input
                required
                minLength={2}
                maxLength={120}
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder={te ? "ఉదా: శ్రీ సాయి మొబైల్స్" : "e.g., Sri Sai Mobiles"}
                className="w-full rounded-xl border border-[var(--hairline-strong)] bg-[var(--paper)] px-3 py-2.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-[var(--ink-secondary)]">
                  {te ? "మీ పేరు *" : "Contact Name *"}
                </label>
                <input
                  required
                  minLength={2}
                  maxLength={80}
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  className="w-full rounded-xl border border-[var(--hairline-strong)] bg-[var(--paper)] px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="ad-phone" className="mb-1 block text-xs font-bold uppercase tracking-wide text-[var(--ink-secondary)]">
                  {te ? "మొబైల్ నంబర్ *" : "WhatsApp / Phone *"}
                </label>
                <input
                  id="ad-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  required
                  minLength={10}
                  maxLength={16}
                  aria-invalid={Boolean(phoneError)}
                  aria-describedby={phoneError ? "ad-phone-error" : undefined}
                  value={phone}
                  onChange={(e) => {
                    const val = e.target.value;
                    setPhone(val);
                    if (phoneError && normalizeIndianPhone(val)) setPhoneError(null);
                  }}
                  placeholder="98XXXXXXXX"
                  className={`w-full rounded-xl border bg-[var(--paper)] px-3 py-2.5 text-sm ${
                    phoneError ? "border-red-500" : "border-[var(--hairline-strong)]"
                  }`}
                />
                {phoneError && (
                  <p id="ad-phone-error" role="alert" className="mt-1 text-xs font-semibold text-red-600">
                    {phoneError}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-[var(--ink-secondary)]">
                  {te ? "మండలం" : "Target Mandal"}
                </label>
                <select
                  value={mandalId}
                  onChange={(e) => setMandalId(e.target.value)}
                  className="w-full rounded-xl border border-[var(--hairline-strong)] bg-[var(--paper)] px-3 py-2.5 text-sm"
                >
                  <option value="all">{te ? "అన్ని మండలాలు (జిల్లా మొత్తం)" : "All Mandals (Full District)"}</option>
                  {MARKAPUR_MANDALS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {te ? m.nameTe : m.nameEn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-[var(--ink-secondary)]">
                  {te ? "ప్రకటన ఫార్మాట్" : "Ad Format"}
                </label>
                <select
                  value={adFormat}
                  onChange={(e) => setAdFormat(e.target.value as "card" | "full_image" | "video")}
                  className="w-full rounded-xl border border-[var(--hairline-strong)] bg-[var(--paper)] px-3 py-2.5 text-sm"
                >
                  {FORMATS.map((f) => (
                    <option key={f.id} value={f.id}>
                      {te ? f.te : f.en} — ₹{f.price}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-[var(--ink-secondary)]">
                {te ? "ప్రకటన శీర్షిక *" : "Ad Headline *"}
              </label>
              <input
                required
                minLength={4}
                maxLength={140}
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder={te ? "ఉదా: ఉగాది ప్రత్యేక తగ్గింపు 25%" : "e.g., Flat 25% Festival Discount"}
                className="w-full rounded-xl border border-[var(--hairline-strong)] bg-[var(--paper)] px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-[var(--ink-secondary)]">
                {te ? "వివరాలు / చిరునామా" : "Details / Address"}
              </label>
              <textarea
                rows={3}
                maxLength={400}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder={te ? "ఆఫర్ వివరాలు, ఫోన్ నంబర్ లేదా షాప్ అడ్రస్" : "Offer details, phone number, or shop address"}
                className="w-full rounded-xl border border-[var(--hairline-strong)] bg-[var(--paper)] px-3 py-2.5 text-sm"
              />
            </div>

            {error && <p className="text-sm font-semibold text-red-700">{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-full bg-[var(--navy)] px-5 py-3 text-sm font-bold text-[var(--gold)] disabled:opacity-60"
            >
              {submitting
                ? te
                  ? "పంపుతోంది..."
                  : "Submitting..."
                : te
                  ? `ప్రకటన అభ్యర్థన పంపండి (₹${selectedFormat.price})`
                  : `Submit Ad Booking Request (₹${selectedFormat.price})`}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
