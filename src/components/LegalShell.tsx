import React from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/Brand";

export function LegalShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#0B1220]">
      <header className="bg-[#0B1220] text-white px-4 h-14 flex items-center justify-between">
        <Link href="/"><BrandLogo inverted /></Link>
        <Link href="/" className="text-xs font-bold text-[#FF5A1F]">← Back to News</Link>
      </header>
      <main className="max-w-2xl mx-auto p-6 bg-white my-6 rounded-2xl border border-slate-200 space-y-4">
        <h1 className="font-display font-extrabold text-2xl">{title}</h1>
        <div className="text-sm text-slate-700 leading-relaxed space-y-3">{children}</div>
      </main>
    </div>
  );
}
