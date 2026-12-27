"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";

export interface CommandItem {
  id: string;
  label: string;
  hint?: string;
  run: () => void;
}

/** Lightweight zero-dependency Ctrl+K / Cmd+K quick-jump palette with full keyboard navigation. */
export function CommandPalette({
  open,
  onClose,
  items,
  placeholder,
}: {
  open: boolean;
  onClose: () => void;
  items: CommandItem[];
  placeholder: string;
}) {
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setCursor(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        (item.hint || "").toLowerCase().includes(q),
    );
  }, [items, query]);

  if (!open) return null;

  const activeIdx = cursor < filtered.length ? cursor : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quick navigation"
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 160,
        background: "rgba(4, 22, 55, 0.56)",
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "center",
        padding: "14vh 14px 24px",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: 440,
          borderRadius: 16,
          background: "#ffffff",
          color: "#0f172a",
          border: "1px solid rgba(6,35,86,0.14)",
          boxShadow: "0 20px 50px rgba(4,22,55,0.36)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "12px 14px",
            borderBottom: "1px solid rgba(6,35,86,0.1)",
          }}
        >
          <Search size={18} color="#062356" aria-hidden />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setCursor(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              else if (e.key === "ArrowDown") {
                e.preventDefault();
                setCursor((c) => Math.min(filtered.length - 1, c + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setCursor((c) => Math.max(0, c - 1));
              } else if (e.key === "Enter" && filtered[activeIdx]) {
                e.preventDefault();
                filtered[activeIdx].run();
                onClose();
              }
            }}
            placeholder={placeholder}
            aria-label={placeholder}
            style={{
              flex: 1,
              border: 0,
              outline: "none",
              fontSize: 15,
              background: "transparent",
              color: "#0f172a",
            }}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            style={{
              border: 0,
              background: "transparent",
              color: "#475569",
              padding: 4,
              cursor: "pointer",
            }}
          >
            <X size={18} />
          </button>
        </div>

        <div style={{ maxHeight: "52vh", overflowY: "auto", padding: 6 }}>
          {filtered.length === 0 ? (
            <p style={{ margin: 0, padding: "20px 12px", textAlign: "center", fontSize: 13, color: "#64748b" }}>
              No matching command
            </p>
          ) : (
            filtered.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  item.run();
                  onClose();
                }}
                onMouseEnter={() => setCursor(idx)}
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                  padding: "11px 12px",
                  borderRadius: 10,
                  border: 0,
                  cursor: "pointer",
                  textAlign: "left",
                  fontSize: 14,
                  fontWeight: 600,
                  background: idx === activeIdx ? "#062356" : "transparent",
                  color: idx === activeIdx ? "#ffd000" : "#0f172a",
                }}
              >
                <span>{item.label}</span>
                {item.hint && (
                  <small style={{ fontSize: 11, opacity: 0.72, fontWeight: 500 }}>
                    {item.hint}
                  </small>
                )}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
