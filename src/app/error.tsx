"use client";

import React, { useEffect } from "react";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(JSON.stringify({ ts: new Date().toISOString(), event: "ui.error_boundary", digest: error?.digest || null }));
  }, [error]);

  return (
    <main
      style={{
        minHeight: "100dvh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 14,
        padding: 24,
        textAlign: "center",
        background: "#edf2f9",
        color: "#062356",
        fontFamily: "system-ui, -apple-system, sans-serif",
      }}
    >
      <img
        src="/brand/icon-192.png"
        alt="AT@NewsLo"
        width={64}
        height={64}
        style={{ borderRadius: 16 }}
      />
      <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>
        Something went wrong · ఏదో సమస్య వచ్చింది
      </h1>
      <p style={{ margin: 0, fontSize: 14, color: "#475569", maxWidth: 340 }}>
        We couldn&apos;t load this screen. Please try again or go back Home.
      </p>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center", marginTop: 6 }}>
        <button
          type="button"
          onClick={reset}
          style={{
            background: "#062356",
            color: "#ffd000",
            border: 0,
            borderRadius: 10,
            padding: "11px 20px",
            minHeight: 44,
            fontWeight: 800,
            cursor: "pointer",
          }}
        >
          Try again · మళ్ళీ ప్రయత్నించండి
        </button>
        <a
          href="/"
          style={{
            background: "#ffffff",
            color: "#062356",
            border: "1.5px solid #cbd5e1",
            borderRadius: 10,
            padding: "10px 20px",
            minHeight: 44,
            fontWeight: 700,
            textDecoration: "none",
            display: "inline-flex",
            alignItems: "center",
          }}
        >
          Home · హోమ్
        </a>
      </div>
    </main>
  );
}
