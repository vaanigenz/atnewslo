"use client";
import { useState, useEffect } from "react";
import { request } from "./reader-data";
const key = process.env.NEXT_PUBLIC_WEB_PUSH_KEY;
export function BrowserAlerts({ mandal, place, te }: { mandal: string; place: string; te: boolean }) {
  const [ready, set] = useState(false);
  const [on, toggle] = useState(false);
  const [busy, wait] = useState(false);
  const [failed, error] = useState(false);
  useEffect(() => {
    if (!key || !("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window))
      return;
    navigator.serviceWorker.ready
      .then(async (reg) => {
        const s = await reg.pushManager.getSubscription();
        if (s) {
          toggle(true);
          await request("/api/push/subscribe", { subscription: s, enabled: true, mandal }).catch(() =>
            error(true),
          );
        }
        set(true);
      })
      .catch(() => error(true));
  }, [mandal]);
  if (!key || !ready) return null;
  return (
    <div>
      <button
        className="row"
        disabled={busy}
        aria-pressed={on}
        onClick={async () => {
          wait(true);
          error(false);
          try {
            if (!on && (await Notification.requestPermission()) !== "granted") throw Error();
            const pm = (await navigator.serviceWorker.ready).pushManager;
            const existing = await pm.getSubscription();
            const sub =
              existing ||
              (!on ? await pm.subscribe({ userVisibleOnly: true, applicationServerKey: key }) : null);
            if (!sub) throw Error();
            try {
              await request("/api/push/subscribe", { subscription: sub, mandal, enabled: !on });
            } catch (e) {
              if (!existing) await sub.unsubscribe();
              throw e;
            }
            if (on) await sub.unsubscribe();
            toggle(!on);
          } catch {
            error(true);
          } finally {
            wait(false);
          }
        }}
      >
        {te ? "నోటిఫికేషన్లు" : "Breaking alerts"} · {place}
        <b>{on ? (te ? "ఆన్" : "On") : te ? "ఆఫ్" : "Off"}</b>
      </button>
      {failed && (
        <small role="alert">
          {te ? "అనుమతులు తనిఖీ చేయండి" : "Could not update alerts. Check permissions and retry."}
        </small>
      )}
    </div>
  );
}
