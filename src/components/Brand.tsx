import React from "react";

/**
 * Refined AT@Newslo orbital app emblem (red AT, gold @, blue broadcast orbit on deep navy).
 * Crisp across favicon, header, and share cards.
 */
export function BrandMark({ size = 32 }: { size?: number; inverted?: boolean }) {
  const radius = Math.round(size * 0.22);
  return (
    <img
      src="/brand/app-icon.svg"
      alt="AT@Newslo"
      width={size}
      height={size}
      style={{ width: size, height: size, borderRadius: radius }}
      className="shrink-0 select-none object-cover"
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
  const iconSize = compact ? 28 : showTagline ? 40 : 32;
  const heightPx = compact ? 30 : showTagline ? 48 : 38;

  // Light surfaces: flagship AT@Newslo broadcast ribbon PNG
  if (!inverted) {
    return (
      <div className="inline-flex flex-col select-none">
        <img
          src="/brand/wordmark.png"
          alt="AT@Newslo"
          style={{ height: heightPx, width: "auto" }}
          className="object-contain select-none"
        />
        {showTagline && (
          <span className="text-[10.5px] font-medium mt-1 text-slate-500">
            Voice of the Local · Andhra &amp; Telangana
          </span>
        )}
      </div>
    );
  }

  // Dark navy headers: orbital AT@ icon + exact tri-color AT@Newslo wordmark
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <BrandMark size={iconSize} />
      <div className="inline-flex flex-col leading-none">
        <div
          className={`inline-flex items-baseline italic font-display tracking-[-0.03em] ${
            compact ? "text-[17px]" : showTagline ? "text-[24px]" : "text-[19px]"
          }`}
        >
          <span className="font-black text-[#FF3939]">AT</span>
          <span className="font-black mx-[0.5px] text-[#FFD000]">@</span>
          <span className="font-black text-[#06A8E4]">Newslo</span>
        </div>
        {showTagline && (
          <span className="text-[10.5px] font-medium mt-1 text-slate-300">
            Voice of the Local · Andhra &amp; Telangana
          </span>
        )}
      </div>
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
          <span className="text-[#06A8E4]">Newslo</span>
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
