"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, Video } from "lucide-react";

interface ChannelRow {
  id: string;
  channel_id: string;
  name: string;
  name_te: string;
  region: "ap" | "ts" | "india";
  trust_tier: "official_public" | "partner" | "broadcaster";
  is_enabled: boolean;
  sort_order: number;
}

const TIER_LABEL: Record<ChannelRow["trust_tier"], string> = {
  official_public: "Public / Govt",
  partner: "Partner (Permission)",
  broadcaster: "External Broadcaster"
};

export function VideoChannelsPanel({
  getAuthHeaders,
  onStatus
}: {
  getAuthHeaders: () => Promise<Record<string, string>>;
  onStatus: (msg: string) => void;
}) {
  const [channels, setChannels] = useState<ChannelRow[]>([]);
  const [source, setSource] = useState<"supabase" | "default">("default");
  const [migrationPending, setMigrationPending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    channelId: "",
    name: "",
    nameTe: "",
    region: "ap" as "ap" | "ts" | "india",
    trustTier: "partner" as "official_public" | "partner" | "broadcaster",
    notes: ""
  });

  const load = useCallback(async () => {
    const auth = await getAuthHeaders();
    const res = await fetch("/api/video-channels", { headers: auth });
    const data = await res.json();
    if (res.ok && Array.isArray(data?.items)) {
      setChannels(data.items);
      setSource(data.source === "supabase" ? "supabase" : "default");
      setMigrationPending(Boolean(data.migrationPending));
    }
  }, [getAuthHeaders]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleEnabled = async (row: ChannelRow) => {
    if (source !== "supabase") {
      onStatus("Run migration 012_video_sources.sql in Supabase first to save changes.");
      return;
    }
    setBusy(true);
    try {
      const auth = await getAuthHeaders();
      const res = await fetch("/api/video-channels", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...auth },
        body: JSON.stringify({ id: row.id, isEnabled: !row.is_enabled })
      });
      const d = await res.json();
      if (res.ok && d?.ok) {
        onStatus(`${row.name} ${!row.is_enabled ? "enabled" : "paused"} in live video feed.`);
        await load();
      } else {
        onStatus(d?.error || "Could not update channel.");
      }
    } finally {
      setBusy(false);
    }
  };

  const addChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (source !== "supabase") {
      onStatus("Run migration 012_video_sources.sql in Supabase first to add channels.");
      return;
    }
    setBusy(true);
    try {
      const auth = await getAuthHeaders();
      const res = await fetch("/api/video-channels", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...auth },
        body: JSON.stringify({
          channelId: form.channelId.trim(),
          name: form.name.trim(),
          nameTe: form.nameTe.trim() || form.name.trim(),
          region: form.region,
          trustTier: form.trustTier,
          notes: form.notes.trim() || undefined
        })
      });
      const d = await res.json();
      if (res.ok && d?.ok) {
        setForm({ channelId: "", name: "", nameTe: "", region: "ap", trustTier: "partner", notes: "" });
        onStatus("Approved video channel added.");
        await load();
      } else {
        onStatus(d?.error || "Could not add channel.");
      }
    } finally {
      setBusy(false);
    }
  };

  const removeChannel = async (row: ChannelRow) => {
    if (source !== "supabase") return;
    setBusy(true);
    try {
      const auth = await getAuthHeaders();
      const res = await fetch(`/api/video-channels?id=${encodeURIComponent(row.id)}`, {
        method: "DELETE",
        headers: auth
      });
      if (res.ok) {
        onStatus(`Removed ${row.name}.`);
        await load();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-3.5 text-xs text-[#062356] space-y-1">
        <div className="font-bold flex items-center gap-1.5">
          <Video className="w-4 h-4" /> Way2News-Style Safe Video Control
        </div>
        <p>
          <strong>Your own MP4 videos</strong> uploaded via Reporter Studio always appear{" "}
          <strong>FIRST</strong> (0% copyright risk). External YouTube channels below stay cleanly attributed
          with zero ad overlays—pause or remove any channel in 1 click if requested.
        </p>
        {migrationPending && (
          <p className="font-semibold text-amber-800 pt-1">
            Note: Run <code>supabase/migrations/012_video_sources.sql</code> in Supabase SQL Editor to enable
            live editing.
          </p>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {channels.map((ch) => (
          <div key={ch.id} className="p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="font-bold text-sm text-[#062356] flex items-center gap-2">
                {ch.name}
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 uppercase">
                  {ch.region}
                </span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800">
                  {TIER_LABEL[ch.trust_tier]}
                </span>
              </div>
              <div className="text-xs text-slate-500 font-mono truncate">
                {ch.name_te} · {ch.channel_id}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void toggleEnabled(ch)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                  ch.is_enabled
                    ? "bg-emerald-600 text-white border-emerald-600"
                    : "bg-slate-100 text-slate-600 border-slate-300"
                }`}
              >
                {ch.is_enabled ? "ON (Live)" : "OFF (Paused)"}
              </button>
              {source === "supabase" && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void removeChannel(ch)}
                  className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                  aria-label={`Remove ${ch.name}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <form onSubmit={addChannel} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="text-xs font-bold uppercase tracking-wide text-slate-600 flex items-center gap-1.5">
          <Plus className="w-3.5 h-3.5" /> Add Approved YouTube Channel
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            required
            placeholder="YouTube Channel ID (UC...)"
            value={form.channelId}
            onChange={(e) => setForm((f) => ({ ...f, channelId: e.target.value }))}
            className="border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono"
          />
          <input
            required
            placeholder="Channel Name (English)"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            className="border border-slate-300 rounded-lg px-3 py-2 text-xs"
          />
          <input
            placeholder="Channel Name (Telugu)"
            value={form.nameTe}
            onChange={(e) => setForm((f) => ({ ...f, nameTe: e.target.value }))}
            className="border border-slate-300 rounded-lg px-3 py-2 text-xs"
          />
          <div className="flex gap-2">
            <select
              value={form.region}
              onChange={(e) => setForm((f) => ({ ...f, region: e.target.value as "ap" | "ts" | "india" }))}
              className="flex-1 border border-slate-300 rounded-lg px-2 py-2 text-xs"
            >
              <option value="ap">AP</option>
              <option value="ts">Telangana</option>
              <option value="india">India</option>
            </select>
            <select
              value={form.trustTier}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  trustTier: e.target.value as "official_public" | "partner" | "broadcaster"
                }))
              }
              className="flex-1 border border-slate-300 rounded-lg px-2 py-2 text-xs"
            >
              <option value="official_public">Public / Govt</option>
              <option value="partner">Partner (Permission)</option>
              <option value="broadcaster">Broadcaster</option>
            </select>
          </div>
        </div>
        <button
          type="submit"
          disabled={busy}
          className="px-4 py-2 rounded-lg bg-[#062356] text-[#FFD000] text-xs font-bold disabled:opacity-60"
        >
          Add Channel
        </button>
      </form>
    </div>
  );
}
