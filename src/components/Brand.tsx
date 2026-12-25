import React, { useId } from "react";

/**
 * Concept B broadcast-grade AT@NewsLo emblem:
 * Bold geometric A + circular cutout cradling the #FFD000 broadcast pin dot & signal arc.
 * Razor-sharp vector SVG at every size (16px favicon, header mark, 1024px app icon).
 */
export function BrandMark({ size = 32, inverted = false }: { size?: number; inverted?: boolean }) {
  const maskId = `at-mark-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const tileBg = inverted ? "#FFFFFF" : "#062356";
  const glyphFg = inverted ? "#062356" : "#FFFFFF";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 256 256"
      className="shrink-0 select-none"
      role="img"
      aria-label="AT@NewsLo"
    >
      <rect width="256" height="256" rx="56" fill={tileBg} />
      <defs>
        <mask id={maskId}>
          <rect width="256" height="256" fill="#fff" />
          <circle cx="146" cy="106" r="27" fill="#000" />
        </mask>
      </defs>
      <path
        fill={glyphFg}
        fillRule="evenodd"
        mask={`url(#${maskId})`}
        d="M114 58 H142 L196 198 H164 L152 165 H104 L92 198 H60 Z M112 141 H144 L128 96 Z"
      />
      <circle cx="146" cy="106" r="14" fill="#FFD000" />
      <path
        d="M150 65 A42 42 0 0 1 187 102"
        fill="none"
        stroke="#FFD000"
        strokeWidth="17"
        strokeLinecap="butt"
      />
    </svg>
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
  const heightPx = compact ? 28 : showTagline ? 42 : 34;

  // On light surfaces use our bespoke horizontal wordmark PNG; on dark surfaces keep crisp vector lockup
  if (!inverted) {
    return (
      <div className="inline-flex flex-col select-none">
        <img
          src="/brand/wordmark.png"
          alt="AT@NewsLo"
          style={{ height: heightPx, width: "auto" }}
          className="object-contain select-none"
        />
        {showTagline && (
          <span className="text-[10.5px] font-medium mt-1 text-slate-500">
            Andhra &amp; Telangana · No spin, real truth
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <BrandMark size={iconSize} inverted />
      <div className="inline-flex flex-col leading-none">
        <div className={`inline-flex items-baseline font-display tracking-[-0.03em] ${compact ? "text-[17px]" : showTagline ? "text-[24px]" : "text-[19px]"}`}>
          <span className="font-extrabold text-white">AT</span>
          <span className="font-extrabold mx-[0.5px] text-[#FFD000]">@</span>
          <span className="font-semibold text-white">NewsLo</span>
        </div>
        {showTagline && (
          <span className="text-[10.5px] font-medium mt-1 text-slate-300">
            Andhra &amp; Telangana · No spin, real truth
          </span>
        )}
      </div>
    </div>
  );
}

/** Signature seam verification stamp — pairs Concept B emblem with atn.co/<shortCode> */
export function WatermarkBadge({ size = "sm", shortCode }: { size?: "sm" | "xs"; shortCode?: string }) {
  return (
    <span className="inline-flex items-stretch rounded-md overflow-hidden border border-white/25 shadow-sm">
      <span
        className={`inline-flex items-center gap-1.5 bg-[#062356] ${
          size === "xs" ? "px-1.5 py-0.5" : "px-2 py-1"
        }`}
      >
        <BrandMark size={size === "xs" ? 13 : 15} />
        <span className="font-display font-bold text-white text-[10px] tracking-[-0.02em] leading-none">
          AT<span className="text-[#FFD000]">@</span>NewsLo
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
