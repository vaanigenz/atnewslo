"use client";
import { useState, type FormEvent } from "react";

export function SupportForm({ deletion = false }: { deletion?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [topic, setTopic] = useState("help");
  const [privacyRight, setPrivacyRight] = useState("access");
  const [ticket, setTicket] = useState("");
  const [error, setError] = useState("");
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const raw = Object.fromEntries(new FormData(event.currentTarget));
    const rightLabels: Record<string, string> = {
      access: "Data Access (Sec 11)",
      correction: "Data Correction (Sec 12)",
      withdraw: "Withdraw Consent (Sec 6)",
      nominee: "Nominee Request (Sec 14)",
      general: "General Privacy Query",
    };
    const msg =
      !deletion && raw.kind === "privacy"
        ? `[${rightLabels[privacyRight] || "Privacy"}] ${String(raw.message || "").trim()}`.slice(0, 1500)
        : String(raw.message || "");
    const body = { kind: raw.kind, email: raw.email, message: msg };
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.status === 429) {
        setError("కొద్దిసేపటి తర్వాత ప్రయత్నించండి. Please wait before retrying.");
        return;
      }
      const result = await res.json();
      if (!res.ok || !result.id) throw new Error();
      setTicket(result.id);
    } catch {
      setError("అభ్యర్థన నిర్ధారణ కాలేదు. Could not confirm receipt. Please retry.");
    } finally {
      setBusy(false);
    }
  }
  if (ticket)
    return (
      <p role="status" className="break-all">
        అభ్యర్థన అందింది. Save this request ID — {ticket}
      </p>
    );
  const field = "block w-full rounded-lg border border-slate-400 p-3 mt-1 text-base";
  return (
    <form className="grid gap-4" onSubmit={send}>
      {deletion ? (
        <input type="hidden" name="kind" value="deletion" />
      ) : (
        <>
          <label>
            విషయం · Topic
            <select
              className={field}
              name="kind"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
            >
              <option value="help">సహాయం · Help</option>
              <option value="correction">వార్త సవరణ · Correction or complaint</option>
              <option value="privacy">గోప్యత · Privacy &amp; DPDP rights</option>
            </select>
          </label>
          {topic === "privacy" && (
            <label>
              గోప్యతా అభ్యర్థన · Rights request type
              <select
                className={field}
                value={privacyRight}
                onChange={(e) => setPrivacyRight(e.target.value)}
              >
                <option value="access">Access my data (Sec 11)</option>
                <option value="correction">Correct my data (Sec 12)</option>
                <option value="withdraw">Withdraw consent (Sec 6)</option>
                <option value="nominee">Record a nominee (Sec 14)</option>
                <option value="general">Other privacy question</option>
              </select>
            </label>
          )}
        </>
      )}
      <label>
        ఈమెయిల్ · {deletion ? "Account email" : "Reply email"}
        <input required type="email" name="email" autoComplete="email" maxLength={254} className={field} />
      </label>
      <label>
        వివరాలు · Details {deletion && "(optional)"}
        <textarea
          name="message"
          rows={4}
          className={field}
          required={!deletion}
          minLength={deletion ? 0 : 3}
          maxLength={1500}
        />
      </label>
      <p>
        పాస్‌వర్డ్‌లు, ఓటీపీలు పంపవద్దు. Leave out passwords, codes, payment and ID details. We acknowledge
        within 48 hours and aim to resolve privacy requests within 30 days (max 90 days).{" "}
        <a href="/privacy" className="underline">
          Privacy policy
        </a>
      </p>
      {error && <p role="alert">{error}</p>}
      <button disabled={busy} className="rounded-xl bg-[#062356] p-3 text-white disabled:opacity-60">
        {busy ? "పంపుతున్నాం…" : deletion ? "తొలగింపు కోరండి · Request deletion" : "పంపండి · Send request"}
      </button>
    </form>
  );
}
