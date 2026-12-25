"use client";
import { useState, type FormEvent } from "react";

export function SupportForm({ deletion = false }: { deletion?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [ticket, setTicket] = useState("");
  const [error, setError] = useState("");
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const body = Object.fromEntries(new FormData(event.currentTarget));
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
        <label>
          విషయం · Topic
          <select className={field} name="kind">
            <option value="help">సహాయం · Help</option>
            <option value="correction">వార్త సవరణ · Correction or complaint</option>
            <option value="privacy">గోప్యత · Privacy</option>
          </select>
        </label>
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
        పాస్‌వర్డ్‌లు, ఓటీపీలు పంపవద్దు. Leave out passwords, codes, payment and ID details. We store your
        email and request for follow-up.{" "}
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
