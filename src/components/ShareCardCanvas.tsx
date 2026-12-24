"use client";

import React, { useRef, useState } from "react";
import { Download, Share2, X, CheckCircle2 } from "lucide-react";
import type { Article, Lang } from "@/lib/types";

export function ShareCardModal({
  article,
  lang,
  onClose,
  onShared
}: {
  article: Article;
  lang: Lang;
  onClose: () => void;
  onShared: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const title = lang === "te" ? article.titleTe : article.titleEn;
  const summary = lang === "te" ? article.summaryTe : article.summaryEn;
  const mandal = lang === "te" ? article.mandalNameTe : article.mandalNameEn;
  const shareUrl =
    typeof window !== "undefined" ? `${window.location.origin}/?story=${article.slug}` : "";

  const downloadCardPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = 1080;
    canvas.height = 1080;

    // Background
    ctx.fillStyle = "#FAF9F6";
    ctx.fillRect(0, 0, 1080, 1080);

    // Top dark navy band (AT@NewsLo)
    ctx.fillStyle = "#062356";
    ctx.fillRect(0, 0, 1080, 210);

    // Golden yellow accent strip
    ctx.fillStyle = "#FFD000";
    ctx.fillRect(0, 210, 1080, 14);

    // Brand text
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 58px sans-serif";
    ctx.fillText("AT", 64, 118);
    ctx.fillStyle = "#FFD000";
    ctx.fillText("@", 142, 118);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText("NewsLo", 204, 118);
    ctx.fillStyle = "#CBD5E1";
    ctx.font = "700 22px sans-serif";
    ctx.fillText("ANDHRA & TELANGANA · NO SPIN. REAL TRUTH.", 64, 162);

    // Verified pill
    ctx.fillStyle = "#15803D";
    ctx.beginPath();
    ctx.roundRect(64, 272, 300, 52, 26);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "700 24px sans-serif";
    ctx.fillText(`✓ VERIFIED · ${mandal}`, 90, 307);

    // Wrap headline
    const drawWrapped = (text: string, x: number, y: number, maxW: number, lineH: number, maxLines: number) => {
      const words = text.split(" ");
      let line = "";
      let cy = y;
      let count = 0;
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width > maxW && line) {
          ctx.fillText(line, x, cy);
          line = word;
          cy += lineH;
          count++;
          if (count >= maxLines - 1) break;
        } else {
          line = test;
        }
      }
      if (line) ctx.fillText(line, x, cy);
      return cy + lineH;
    };

    ctx.fillStyle = "#0B1220";
    ctx.font = "800 52px sans-serif";
    const nextY = drawWrapped(title, 64, 410, 952, 66, 4);

    ctx.fillStyle = "#334155";
    ctx.font = "400 34px sans-serif";
    drawWrapped(summary, 64, nextY + 36, 952, 50, 6);

    // Bottom watermark bar
    ctx.fillStyle = "#0B1220";
    ctx.fillRect(0, 956, 1080, 124);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "700 28px sans-serif";
    ctx.fillText(`Reporter: ${article.authorName}  •  ${article.sourceName}`, 64, 1012);
    ctx.fillStyle = "#FF5A1F";
    ctx.font = "700 24px sans-serif";
    ctx.fillText("Download ATNewslo  •  Markapur & AP/TS", 64, 1052);

    const a = document.createElement("a");
    a.download = `ATNewslo-${article.slug}.png`;
    a.href = canvas.toDataURL("image/png");
    a.click();
    onShared();
  };

  const shareWhatsApp = () => {
    const msg = `${title}\n\n${summary}\n\nVerified by ATNewslo (${mandal}): ${shareUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
    onShared();
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${title} — ${shareUrl}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      onShared();
    } catch {}
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-3">
      <div className="w-full max-w-md bg-[#FAF9F6] text-[#0B1220] rounded-2xl overflow-hidden shadow-2xl border border-slate-200">
        <div className="bg-[#0B1220] text-white px-4 py-3 flex items-center justify-between">
          <span className="font-display font-bold text-sm">Share Watermarked Card</span>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-white/10" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Visual Preview Card */}
        <div className="p-4">
          <div className="rounded-xl overflow-hidden border border-slate-200 bg-white shadow-sm">
            <div className="bg-[#062356] px-4 py-2.5 flex items-center justify-between border-b-4 border-[#FFD000]">
              <span className="font-display font-extrabold text-white text-sm">
                AT<span className="text-[#FFD000]">@</span>NewsLo
              </span>
              <span className="text-[10px] font-bold text-emerald-300">✓ VERIFIED · {mandal}</span>
            </div>
            <div className="p-4 space-y-2">
              <h4 className="font-display font-extrabold text-base leading-snug">{title}</h4>
              <p className="text-xs text-slate-600 line-clamp-3">{summary}</p>
            </div>
            <div className="bg-[#0B1220] px-4 py-2 text-[10px] text-slate-300 flex justify-between">
              <span>By {article.authorName}</span>
              <span className="text-[#FF5A1F] font-semibold">NO SPIN. REAL TRUTH.</span>
            </div>
          </div>

          <canvas ref={canvasRef} className="hidden" />

          <div className="grid grid-cols-2 gap-2 mt-4">
            <button
              onClick={shareWhatsApp}
              className="flex items-center justify-center gap-2 bg-[#15803D] text-white font-semibold text-sm py-2.5 rounded-xl hover:opacity-90"
            >
              <Share2 className="w-4 h-4" /> WhatsApp
            </button>
            <button
              onClick={downloadCardPng}
              className="flex items-center justify-center gap-2 bg-[#0B1220] text-white font-semibold text-sm py-2.5 rounded-xl hover:opacity-90"
            >
              <Download className="w-4 h-4" /> Save HD PNG
            </button>
          </div>
          <button
            onClick={copyLink}
            className="w-full mt-2 py-2 rounded-xl border border-slate-300 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-slate-100"
          >
            {copied ? <><CheckCircle2 className="w-4 h-4 text-[#15803D]" /> Copied link!</> : "Copy share text & link"}
          </button>
        </div>
      </div>
    </div>
  );
}
