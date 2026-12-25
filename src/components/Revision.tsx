"use client";
import { useState } from "react";
import type { Article } from "@/lib/types";
import { getSupabaseBrowser } from "@/lib/supabase";

export function Revision({ story, done }: { story: Article; done: () => void }) {
  const [busy, wait] = useState(false),
    [error, fail] = useState("");
  const returned = story.status === "rejected";
  return (
    <details className="text-sm py-2">
      <summary className="cursor-pointer underline">{returned ? "Revise and resubmit" : "Edit copy"}</summary>
      <form
        className="space-y-2 py-2"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget,
            fields = Object.fromEntries(new FormData(form));
          wait(true);
          fail("");
          try {
            const token = (await getSupabaseBrowser()?.auth.getSession())?.data.session?.access_token;
            if (!token) throw Error("Sign in to edit.");
            const r = await fetch("/api/articles", {
              method: "PUT",
              headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
              body: JSON.stringify({ ...fields, id: story.id }),
            });
            if (!r.ok) throw Error("Could not save. Refresh to check the review stage.");
            form.closest("details")?.removeAttribute("open");
            done();
          } catch (e) {
            fail(e instanceof Error ? e.message : "Could not save.");
          } finally {
            wait(false);
          }
        }}
      >
        {(["titleEn", "titleTe", "summaryEn", "summaryTe"] as const).map((k, i) => (
          <label key={k} className="block">
            {["English headline", "తెలుగు శీర్షిక", "English summary", "తెలుగు సారాంశం"][i]}
            <textarea
              name={k}
              className="block w-full rounded border p-2"
              required
              rows={i < 2 ? 2 : 5}
              minLength={i < 2 ? 5 : 10}
              maxLength={[200, 240, 900, 1200][i]}
              defaultValue={story[k]}
            />
          </label>
        ))}
        <p>Saving sends this story back to first review.</p>
        {error && <p role="alert">{error}</p>}
        <button className="rounded-lg px-3 py-2 bg-[#062356] text-white" disabled={busy}>
          Save and submit
        </button>
      </form>
    </details>
  );
}
