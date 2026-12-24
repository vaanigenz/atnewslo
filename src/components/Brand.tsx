import React from "react";

/**
 * Polished geometric AT@NewsLo logo matching the user's reference:
 * Deep Navy (#062356) sweeping AT monogram + Golden Yellow (#FFD000) @ + Charcoal (#111827) NewsLo
 */
export function BrandMark({ size = 32, inverted = false }: { size?: number; inverted?: boolean }) {
  const atColor = inverted ? "#FFFFFF" : "#062356";
  return (
    <svg width={size} height={size} viewBox="0 0 160 120" fill="none" aria-label="AT@NewsLo mark">
      <path fill={atColor} d="M14 96 L46 20 H66 L76 58 L61 60 L54 36 L30 96 Z" />
      <path fill={atColor} d="M28 73 C44 58, 66 54, 86 58 C68 63, 49 69, 36 82 Z" />
      <path fill={atColor} d="M54 20 H108 L103 34 H82 L68 78 C66 86, 72 91, 86 91 L82 97 C60 99, 50 90, 54 75 L66 34 H50 Z" />
      <text
        x="98"
        y="94"
        fill="#FFD000"
        fontFamily="var(--font-jakarta), 'Segoe UI', Arial, sans-serif"
        fontSize="74"
        fontWeight="800"
      >
        @
      </text>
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
  const atColor = inverted ? "#FFFFFF" : "#062356";
  const textColor = inverted ? "text-white" : "text-[#111827] dark:text-white";
  return (
    <div className="inline-flex flex-col select-none">
      <div className={`inline-flex items-center ${compact ? "gap-0.5" : "gap-1"} leading-none`}>
        <svg
          width={compact ? 36 : showTagline ? 56 : 44}
          height={compact ? 21 : showTagline ? 32 : 26}
          viewBox="0 0 112 96"
          fill="none"
          aria-hidden="true"
        >
          <path fill={atColor} d="M8 86 L40 10 H60 L72 52 L56 54 L49 27 L24 86 Z" />
          <path fill={atColor} d="M22 63 C39 48, 62 44, 83 48 C65 53, 45 59, 31 72 Z" />
          <path fill={atColor} d="M48 10 H108 L102 25 H80 L65 70 C63 78, 69 83, 83 83 L79 90 C57 92, 46 82, 51 66 L64 25 H44 Z" />
        </svg>
        <span
          className={`font-display font-extrabold leading-none ${compact ? "text-[16px]" : showTagline ? "text-[26px]" : "text-[20px]"}`}
          style={{ color: "#FFD000", marginLeft: "-3px", marginRight: "-1px" }}
        >
          @
        </span>
        <span
          className={`font-display font-extrabold tracking-tight leading-none ${textColor} ${compact ? "text-[15px]" : showTagline ? "text-[24px]" : "text-[18px]"}`}
        >
          NewsLo
        </span>
      </div>
      {showTagline && (
        <span className={`text-[9px] font-bold tracking-[0.18em] mt-1 ${inverted ? "text-slate-300" : "text-slate-500"}`}>
          ANDHRA &amp; TELANGANA · NO SPIN. REAL TRUTH.
        </span>
      )}
    </div>
  );
}

/** Signature overlapping photo-seam watermark pill with optional short Article ID for Fact-Check */
export function WatermarkBadge({ size = "sm", shortCode }: { size?: "sm" | "xs"; shortCode?: string }) {
  return (
    <span className="inline-flex items-stretch rounded-sm overflow-hidden shadow-md border border-white/30">
      <span
        className={`inline-flex items-center gap-0.5 bg-[#062356] ${
          size === "xs" ? "px-1.5 py-0.5" : "px-2 py-0.5"
        }`}
      >
        <span className="font-display font-extrabold text-white text-[10px] tracking-tight leading-none">AT</span>
        <span className="font-display font-extrabold text-[#FFD000] text-[10px] leading-none">@</span>
        <span className="font-display font-extrabold text-white text-[10px] tracking-tight leading-none">NewsLo</span>
      </span>
      {shortCode && (
        <span className="inline-flex items-center px-1.5 py-0.5 bg-[#FFD000] text-[#062356] font-mono text-[9.5px] font-extrabold leading-none">
          atn.co/{shortCode}
        </span>
      )}
    </span>
  );
}
