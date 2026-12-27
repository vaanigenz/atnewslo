"use client";
import { useEffect, useState } from "react";
import type { TranslatedText } from "@/lib/editorial-guards";

const STORAGE_KEY = "at_tr_v1";
const MAX_LOCAL_ENTRIES = 600;
const RETRY_AFTER_MS = 30_000;

export interface TranslatableInput {
  id: string;
  title: string;
  summary?: string;
}

type Listener = (snapshot: Record<string, TranslatedText>) => void;

// Module-level shared store so HomeView, NewsApp, and LiveStateNews share ONE cache and never double-translate!
let loaded = false;
let memoryCache: Record<string, TranslatedText> = {};
const listeners = new Set<Listener>();
const inFlight = new Set<string>();
const failedAt = new Map<string, number>();

function ensureLoaded() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        memoryCache = parsed as Record<string, TranslatedText>;
      }
    }
  } catch {
    memoryCache = {};
  }
}

function persist() {
  if (typeof window === "undefined") return;
  try {
    const keys = Object.keys(memoryCache);
    if (keys.length > MAX_LOCAL_ENTRIES) {
      const next: Record<string, TranslatedText> = {};
      for (const k of keys.slice(keys.length - MAX_LOCAL_ENTRIES)) {
        next[k] = memoryCache[k];
      }
      memoryCache = next;
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryCache));
  } catch {
    // Ignore storage quota
  }
}

function emit() {
  const snap = { ...memoryCache };
  for (const fn of listeners) fn(snap);
}

/**
 * Shared client auto-translator backed by localStorage + POST /api/translate.
 * Keeps TE and EN feeds 100% identical in items & order — language is strictly a translation layer.
 */
export function useAutoTranslate(target: "en" | "te", pending: TranslatableInput[]) {
  const [cache, setCache] = useState<Record<string, TranslatedText>>(() => {
    ensureLoaded();
    return memoryCache;
  });
  const [translating, setTranslating] = useState(false);

  useEffect(() => {
    ensureLoaded();
    setCache({ ...memoryCache });
    const listener: Listener = (snap) => setCache(snap);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  const signature = pending.map((p) => p.id).join("|");

  useEffect(() => {
    ensureLoaded();
    if (!pending.length) return;
    const now = Date.now();
    const queue: TranslatableInput[] = [];
    const seenIds = new Set<string>();

    for (const item of pending) {
      const key = `${target}:${item.id}`;
      if (seenIds.has(key) || memoryCache[key] || inFlight.has(key)) continue;
      const lastFail = failedAt.get(key);
      if (lastFail && now - lastFail < RETRY_AFTER_MS) continue;
      seenIds.add(key);
      queue.push({ id: item.id, title: item.title, summary: item.summary || "" });
      if (queue.length >= 24) break;
    }

    if (!queue.length) return;

    const batchKeys = queue.map((q) => `${target}:${q.id}`);
    for (const k of batchKeys) inFlight.add(k);
    setTranslating(true);

    let cancelled = false;
    const controller = new AbortController();
    fetch("/api/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ target, items: queue }),
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { ok?: boolean; translations?: Record<string, TranslatedText> } | null) => {
        if (cancelled) return;
        let added = false;
        const map = data?.translations || {};
        for (const item of queue) {
          const key = `${target}:${item.id}`;
          const tr = map[item.id];
          if (tr?.title) {
            memoryCache[key] = { title: tr.title, summary: tr.summary || "" };
            failedAt.delete(key);
            added = true;
          } else {
            failedAt.set(key, Date.now());
          }
        }
        if (added) {
          persist();
          emit();
        }
      })
      .catch(() => {
        if (cancelled) return;
        const ts = Date.now();
        for (const k of batchKeys) failedAt.set(k, ts);
      })
      .finally(() => {
        for (const k of batchKeys) inFlight.delete(k);
        if (!cancelled) setTranslating(inFlight.size > 0);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, signature]);

  return { translations: cache, translating };
}
