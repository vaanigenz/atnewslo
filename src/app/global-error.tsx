"use client";

import React from "react";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 14,
          padding: 24,
          textAlign: "center",
          background: "#041637",
          color: "#ffffff",
          fontFamily: "system-ui, -apple-system, sans-serif",
        }}
      >
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>AT@NewsLo — Temporary Error</h1>
        <p style={{ margin: 0, fontSize: 14, color: "#cbd5e1", maxWidth: 340 }}>
          Please tap below to reload the app.
        </p>
        <button
          type="button"
          onClick={reset}
          style={{
            background: "#ffd000",
            color: "#062356",
            border: 0,
            borderRadius: 10,
            padding: "12px 24px",
            minHeight: 44,
            fontWeight: 800,
            cursor: "pointer",
          }}
        >
          Reload app
        </button>
      </body>
    </html>
  );
}
