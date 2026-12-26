import React from "react";

/**
 * Refined AT@Newslo orbital app emblem (red AT, gold @, blue broadcast orbit on deep navy).
 * Crisp across favicon, header, and share cards.
 */
export function BrandMark({ size = 32 }: { size?: number; inverted?: boolean }) {
  const radius = Math.round(size * 0.22);
  return (
    <img
      src="/brand/icon-192.png"
      alt="AT@NewsLo"
      width={size}
      height={size}
      style={{ width: size, height: size, borderRadius: radius }}
      className="shrink-0 select-none object-contain bg-white border border-slate-200/70"
    />
  );
}

export function BrandLogo({
  inverted = false,
  showTagline = false,
  compact = false
}: {
  inverted?: boolean;
  showTagline?: boolean;
  compact?: boolean;
}) {
  const heightPx = compact ? 30 : showTagline ? 46 : 38;

  // Option A: Exact uploaded 3D AT@NewsLo logo on pure white (inside a crisp white pill on dark headers)
  return (
    <div className="inline-flex flex-col items-center select-none">
      <span
        className={
          inverted
            ? "inline-flex items-center justify-center rounded-lg bg-white px-2.5 py-1 shadow-xs"
            : "inline-flex items-center"
        }
      >
        <img
          src="/brand/wordmark.png"
          alt="AT@NewsLo — Voice of the Local"
          style={{ height: heightPx, width: "auto" }}
          className="object-contain select-none"
        />
      </span>
      {showTagline && !inverted && (
        <span className="text-[10.5px] font-medium mt-1 text-slate-500">
          Voice of the Local · Andhra &amp; Telangana
        </span>
      )}
    </div>
  );
}

/** Signature seam verification stamp — pairs AT@Newslo emblem with atn.co/<shortCode> */
export function WatermarkBadge({ size = "sm", shortCode }: { size?: "sm" | "xs"; shortCode?: string }) {
  return (
    <span className="inline-flex items-stretch rounded-md overflow-hidden border border-white/25 shadow-sm">
      <span
        className={`inline-flex items-center gap-1.5 bg-[#062356] ${
          size === "xs" ? "px-1.5 py-0.5" : "px-2 py-1"
        }`}
      >
        <BrandMark size={size === "xs" ? 13 : 15} />
        <span className="font-display italic font-black text-[10px] tracking-[-0.02em] leading-none">
          <span className="text-[#FF3939]">AT</span>
          <span className="text-[#FFD000]">@</span>
          <span className="text-[#06A8E4]">News</span>
          <span className="text-white">Lo</span>
        </span>
      </span>
      {shortCode && (
        <span className="inline-flex items-center px-1.5 py-1 bg-[#FFD000] text-[#062356] font-mono text-[10px] font-bold leading-none tabular">
          atn.co/{shortCode}
        </span>
      )}
    </span>
  );
}
