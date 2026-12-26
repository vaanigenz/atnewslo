import React from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/Brand";

export function LegalShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-[#EDF2F9] text-[#0B1220] pb-[calc(env(safe-area-inset-bottom)+28px)]">
      <header className="sticky top-0 z-20 bg-[#062356] text-white border-b-2 border-[#FFD000] px-4 pt-[calc(env(safe-area-inset-top)+10px)] pb-3 min-h-[calc(56px+env(safe-area-inset-top))] flex items-center justify-between gap-3">
        <Link href="/" className="shrink-0"><BrandLogo inverted /></Link>
        <Link href="/" className="text-xs font-extrabold text-[#FFD000] whitespace-nowrap">← Back to News</Link>
      </header>
      <main className="max-w-2xl mx-auto p-6 bg-white my-5 mx-3 sm:mx-auto rounded-2xl border border-slate-200 space-y-4">
        <h1 className="font-display font-extrabold text-2xl">{title}</h1>
        <div className="text-sm text-slate-700 leading-relaxed space-y-3">{children}</div>
      </main>
    </div>
  );
}
