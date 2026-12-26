"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Activity, CheckCircle2, Clock, RefreshCw, XCircle } from "lucide-react";

export interface HealthRow {
  name: string;
  group: "live_te" | "ingest" | "shorts";
  url: string;
  status: "ok" | "stale" | "empty" | "error";
  httpStatus: number;
  latencyMs: number;
  items: number;
  withImage: number;
  latestAt: string | null;
  error?: string;
}

export interface FeedHealthPayload {
  ok: boolean;
  summary: {
    rssTotal: number;
    rssOk: number;
    rssStale: number;
    rssError: number;
    videoTotal: number;
    videoOk: number;
  };
  rss: HealthRow[];
  videos: HealthRow[];
  checkedAt: string;
}

function ago(iso: string | null): string {
  if (!iso) return "—";
  const mins = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 60000));
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 48) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function StatusPill({ status }: { status: HealthRow["status"] }) {
  if (status === "ok") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
        <CheckCircle2 className="w-3 h-3" /> LIVE
      </span>
    );
  }
  if (status === "stale") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
        <Clock className="w-3 h-3" /> STALE
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-700">
      <XCircle className="w-3 h-3" /> {status.toUpperCase()}
    </span>
  );
}

export function FeedHealthPanel({
  onLoaded,
}: {
  onLoaded?: (payload: FeedHealthPayload) => void;
}) {
  const [data, setData] = useState<FeedHealthPayload | null>(null);
  const [loading, setLoading] = useState(false);

  const check = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/health/feeds", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as FeedHealthPayload;
      setData(json);
      onLoaded?.(json);
    } finally {
      setLoading(false);
    }
  }, [onLoaded]);

  useEffect(() => {
    void check();
  }, [check]);

  const rows = data ? [...data.rss, ...data.videos] : [];

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-base text-[#062356] flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#06A8E4]" /> Live Source &amp; Shorts Health Monitor
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {data
              ? `${data.summary.rssOk}/${data.summary.rssTotal} RSS feeds LIVE · ${data.summary.videoOk}/${data.summary.videoTotal} YouTube Shorts channels LIVE · Checked ${ago(data.checkedAt)}`
              : "Probing every Telugu RSS feed and YouTube Shorts playlist..."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void check()}
          disabled={loading}
          className="px-3.5 py-2 rounded-xl bg-[#062356] text-[#FFD000] text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Re-check All
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#062356] text-white/90 text-[10px] uppercase tracking-wider">
              <tr>
                <th className="py-2.5 px-3">Source</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Latency</th>
                <th className="py-2.5 px-3">Items / Photos</th>
                <th className="py-2.5 px-3">Freshest</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    {loading ? "Running live probes..." : "No health report loaded yet."}
                  </td>
                </tr>
              )}
              {rows.map((r) => (
                <tr key={`${r.group}-${r.name}`} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-3 font-semibold text-[#062356]">{r.name}</td>
                  <td className="py-2.5 px-3">
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                      {r.group === "live_te" ? "Live TE" : r.group === "shorts" ? "Shorts" : "Ingest"}
                    </span>
                  </td>
                  <td className="py-2.5 px-3">
                    <StatusPill status={r.status} />
                  </td>
                  <td className="py-2.5 px-3 tabular-nums text-slate-600">{r.latencyMs}ms</td>
                  <td className="py-2.5 px-3 tabular-nums text-slate-700">
                    {r.error ? (
                      <span className="text-red-600">{r.error}</span>
                    ) : (
                      `${r.items} (${r.withImage} img)`
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-slate-600">{ago(r.latestAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
