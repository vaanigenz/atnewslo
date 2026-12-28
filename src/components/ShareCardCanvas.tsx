"use client";

import React, { useRef, useState } from "react";
import { Download, Share2, X, CheckCircle2 } from "lucide-react";
import type { Article, Lang } from "@/lib/types";
import { teluguName, newsTopics } from "@/lib/telugu";

function loadImageWithCors(url: string): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timer = window.setTimeout(() => resolve(null), 4500);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = url;
  });
}

export function ShareCardModal({
  article,
  lang,
  onClose,
  onShared,
}: {
  article: Article;
  lang: Lang;
  onClose: () => void;
  onShared: () => void;
}) {
  const [failure, fail] = useState<string | null>(null);
  const [downloaded, setDownloaded] = useState(false);
  const [copied, setCopied] = useState(false);
  const [rendering, setRendering] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const title = lang === "te" ? article.titleTe : article.titleEn;
  const summary = lang === "te" ? article.summaryTe : article.summaryEn;
  const mandal = lang === "te" ? article.mandalNameTe : article.mandalNameEn;
  const te = lang === "te";
  const topic = te ? newsTopics[article.category] || "వార్తలు" : article.category;
  const source = te ? teluguName(article.sourceName) : article.sourceName;
  const author = te ? teluguName(article.authorName) : article.authorName;
  const shortCode = article.shortCode || "";
  const isExternal = article.slug.startsWith("press:") && Boolean(article.sourceUrl);
  const shareUrl = isExternal
    ? article.sourceUrl!
    : typeof window !== "undefined"
      ? `${window.location.origin}/?story=${encodeURIComponent(article.slug)}`
      : "";

  const downloadCardPng = async (native = false) => {
    const canvas = canvasRef.current;
    if (!canvas || rendering) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    setRendering(true);
    fail(null);
    setDownloaded(false);
    try {
      canvas.width = 1080;
      canvas.height = 1080;

      // Clean warm newsprint background
      ctx.fillStyle = "#FAF9F6";
      ctx.fillRect(0, 0, 1080, 1080);

      // Top crisp white header band with exact HD 3D AT@NewsLo logo (Option A)
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, 1080, 132);
      ctx.fillStyle = "#FFD000";
      ctx.fillRect(0, 132, 1080, 8);

      const logoImg = await loadImageWithCors(`${window.location.origin}/brand/wordmark.png`);
      if (logoImg) {
        const lh = 94;
        const lw = Math.round((logoImg.width / Math.max(1, logoImg.height)) * lh);
        ctx.drawImage(logoImg, 44, 19, Math.min(lw, 440), lh);
      } else {
        ctx.fillStyle = "#062356";
        ctx.font = "800 50px sans-serif";
        ctx.fillText("AT@NewsLo", 56, 84);
      }

      // Verification stamp top-right: #<shortCode>
      const badgeCode = shortCode || article.id.replace(/[^a-zA-Z0-9-]/g, "").slice(0, 8);
      ctx.fillStyle = "#062356";
      ctx.beginPath();
      ctx.roundRect(740, 40, 284, 52, 26);
      ctx.fill();
      ctx.fillStyle = "#FFD000";
      ctx.font = "800 24px monospace";
      ctx.fillText(`#${badgeCode}`, 768, 74);

      // Article hero photo (420px tall) with CORS fallback
      const photoTop = 136;
      const photoH = 420;
      const loadedImg = await loadImageWithCors(article.imageUrl);
      if (loadedImg) {
        const ratio = Math.min(1080 / loadedImg.width, photoH / loadedImg.height);
        const drawW = loadedImg.width * ratio;
        const drawH = loadedImg.height * ratio;
        const dx = (1080 - drawW) / 2;
        const dy = photoTop + (photoH - drawH) / 2;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, photoTop, 1080, photoH);
        ctx.clip();
        ctx.drawImage(loadedImg, dx, dy, drawW, drawH);
        ctx.restore();

        // Dark bottom scrim for legible badges
        const grad = ctx.createLinearGradient(0, photoTop + 250, 0, photoTop + photoH);
        grad.addColorStop(0, "rgba(6, 35, 86, 0)");
        grad.addColorStop(1, "rgba(6, 35, 86, 0.78)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, photoTop + 250, 1080, 170);
      } else {
        // Branded typographic fallback when image is missing or blocked by CORS
        ctx.fillStyle = "#0A1B3D";
        ctx.fillRect(0, photoTop, 1080, photoH);
        ctx.fillStyle = "#FFD000";
        ctx.font = "700 28px sans-serif";
        ctx.fillText(topic.toUpperCase(), 56, photoTop + 210);
        ctx.fillStyle = "rgba(255,255,255,0.65)";
        ctx.font = "600 22px sans-serif";
        ctx.fillText(`${mandal} · ${source}`, 56, photoTop + 254);
      }

      // Verified location pill overlaid bottom-left of photo
      ctx.fillStyle = "#15803D";
      ctx.beginPath();
      ctx.roundRect(56, photoTop + photoH - 68, Math.min(460, 160 + mandal.length * 16), 46, 23);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "700 22px sans-serif";
      ctx.fillText(`✓ ${mandal}`, 82, photoTop + photoH - 37);

      // Wrap helper
      const drawWrapped = (
        text: string,
        x: number,
        y: number,
        maxW: number,
        lineH: number,
        maxLines: number,
      ) => {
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
            if (count >= maxLines - 1) {
              line = `${line}...`;
              break;
            }
          } else {
            line = test;
          }
        }
        if (line) ctx.fillText(line, x, cy);
        return cy + lineH;
      };

      ctx.fillStyle = "#111827";
      ctx.font = "800 44px sans-serif";
      const nextY = drawWrapped(title, 56, 622, 968, 56, 3);

      ctx.fillStyle = "#374151";
      ctx.font = "400 30px sans-serif";
      drawWrapped(summary, 56, nextY + 18, 968, 44, 4);

      // Bottom unified Navy + Gold footer bar
      ctx.fillStyle = "#062356";
      ctx.fillRect(0, 964, 1080, 116);
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "700 26px sans-serif";
      ctx.fillText(`${author} · ${source}`, 56, 1014);
      ctx.fillStyle = "#FFD000";
      ctx.font = "700 22px sans-serif";
      ctx.fillText(
        shortCode
          ? te
            ? `ఏటీ న్యూస్‌లో · వార్త కోడ్ #${shortCode}`
            : `AT@NewsLo · Voice of the Local · Verify: #${shortCode}`
          : te
            ? "ఏటీ న్యూస్‌లో · స్థానిక వార్తల వేదిక"
            : "AT@NewsLo · Voice of the Local",
        56,
        1052,
      );

      const safeCode = shortCode || article.id.replace(/[^a-zA-Z0-9-]/g, "").slice(0, 8) || "story";
      const fileName = `ATNewsLo-${safeCode}.png`;

      const blob = await new Promise<Blob | null>((resolve) => {
        try {
          canvas.toBlob(resolve, "image/png");
        } catch {
          resolve(null);
        }
      });

      if (!blob) {
        fail(
          te
            ? "ఈ మూల చిత్రం బ్రౌజర్ డౌన్‌లోడ్‌కు అనుమతి లేదు (CORS). 'వాట్సాప్' లేదా 'లింక్ కాపీ' ఉపయోగించండి."
            : "Could not export PNG (source image blocked by CORS). Use WhatsApp or Copy Link instead.",
        );
        return;
      }

      if (native && navigator.share) {
        const files = [new File([blob], fileName, { type: "image/png" })];
        const payload = navigator.canShare?.({ files })
          ? { files, title, text: title + " " + shareUrl }
          : { title, text: title, url: shareUrl };
        await navigator.share(payload);
        onShared();
        return;
      }

      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = fileName;
      a.rel = "noopener";
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
      setDownloaded(true);
      onShared();
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) {
        fail(
          te
            ? "చిత్రాన్ని సేవ్ చేయలేకపోయాం. మళ్ళీ ప్రయత్నించండి."
            : "Could not save image. Please try again.",
        );
      }
    } finally {
      setRendering(false);
    }
  };

  const shareWhatsApp = () => {
    const msg = `${title}\n\n${summary}\n\nAT@NewsLo (#${shortCode}): ${shareUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
    onShared();
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      onShared();
    } catch {
      fail(te ? "లింక్ కాపీ కాలేదు." : "Could not copy link.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-3">
      <div className="w-full max-w-md bg-[#FAF9F6] text-[#111827] rounded-2xl max-h-[92dvh] overflow-y-auto shadow-2xl border border-slate-200">
        <div className="bg-[#062356] text-white px-4 py-3 flex items-center justify-between">
          <span className="font-display font-bold text-sm">{te ? "వార్త పంచుకోండి" : "Share story"}</span>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-white/10"
            aria-label={te ? "మూసివేయండి" : "Close"}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4">
          <div className="rounded-xl overflow-hidden border border-slate-200 bg-white shadow-sm">
            <div className="bg-white px-4 py-2 flex items-center justify-between border-b-4 border-[#FFD000]">
              <img
                src="/brand/wordmark.png"
                alt="AT@NewsLo"
                className="h-9 w-auto object-contain"
              />
              <span className="text-[10px] font-mono font-bold bg-[#062356] text-[#FFD000] px-2.5 py-0.5 rounded-full">
                #{shortCode || article.id.slice(0, 6)}
              </span>
            </div>
            {article.imageUrl ? (
              <div className="relative h-36 bg-[#062356]">
                <img src={article.imageUrl} alt="" className="w-full h-full object-contain" />
                <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/70 to-transparent" />
                <span className="absolute bottom-2 left-3 text-[10px] font-bold bg-[#15803D] text-white px-2 py-0.5 rounded-full">
                  ✓ {mandal}
                </span>
              </div>
            ) : (
              <div className="h-24 bg-[#062356] px-4 flex flex-col justify-center">
                <span className="text-[10px] font-bold text-[#FFD000] uppercase">{topic}</span>
                <span className="text-xs text-slate-200">
                  {mandal} · {source}
                </span>
              </div>
            )}
            <div className="p-3.5 space-y-1.5">
              <h4 className="font-display font-extrabold text-sm leading-snug line-clamp-2">{title}</h4>
              <p className="text-xs text-slate-600 line-clamp-2">{summary}</p>
            </div>
            <div className="bg-[#062356] px-4 py-2 text-[10px] text-slate-200 flex justify-between">
              <span>{author}</span>
              <span className="text-[#FFD000] font-semibold">
                {te ? "ఉన్నది ఉన్నట్లు" : "NO SPIN. REAL TRUTH."}
              </span>
            </div>
          </div>

          {downloaded && (
            <p role="status" className="mt-2 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-800">
              {te ? "చిత్రం సేవ్ అయింది! డౌన్‌లోడ్స్‌లో చూడండి." : "Image saved! Check your Downloads folder."}
            </p>
          )}
          {failure && (
            <div role="alert" className="mt-2 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700 space-y-1">
              <p className="font-semibold">{failure}</p>
              <input aria-label={te ? "వార్త లింక్" : "Story link"} className="w-full rounded border border-red-200 bg-white px-2 py-1 text-[11px]" value={shareUrl} readOnly onFocus={(e) => e.target.select()} />
            </div>
          )}
          {typeof navigator !== "undefined" && typeof navigator.share === "function" && (
            <button
              type="button"
              disabled={rendering}
              className="w-full p-3 rounded-xl bg-[#062356] text-white font-semibold mt-3"
              onClick={() => downloadCardPng(true)}
            >
              {lang === "te" ? "ఇతర యాప్‌లలో పంచుకోండి" : "Share to other apps"}
            </button>
          )}
          <canvas ref={canvasRef} className="hidden" />

          <div className="grid grid-cols-2 gap-2 mt-4">
            <button
              onClick={shareWhatsApp}
              className="flex items-center justify-center gap-2 bg-[#15803D] text-white font-semibold text-sm py-2.5 rounded-xl hover:opacity-90"
            >
              <Share2 className="w-4 h-4" /> {te ? "వాట్సాప్" : "WhatsApp"}
            </button>
            <button
              onClick={() => downloadCardPng()}
              disabled={rendering}
              className="flex items-center justify-center gap-2 bg-[#062356] text-[#FFD000] font-semibold text-sm py-2.5 rounded-xl hover:opacity-90 disabled:opacity-60"
            >
              <Download className="w-4 h-4" />{" "}
              {rendering ? (te ? "సిద్ధమవుతోంది…" : "Rendering...") : te ? "చిత్రాన్ని సేవ్ చేయండి" : "Save image"}
            </button>
          </div>
          <button
            onClick={copyLink}
            className="w-full mt-2 py-2 rounded-xl border border-slate-300 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-slate-100"
          >
            {copied ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-[#15803D]" /> {te ? "లింక్ కాపీ అయింది!" : "Copied link!"}
              </>
            ) : (
              te ? "లింక్ కాపీ చేయండి" : "Copy link"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
