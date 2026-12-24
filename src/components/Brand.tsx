import React from "react";

/**
 * Crisp AT@NewsLo logo matching the user's reference:
 * Navy (#062356) clearly separated italic AT wordmark + Gold (#FFD000) @ + Charcoal/White NewsLo.
 * Uses optical typography + crisp swoosh bar instead of colliding hand-drawn bezier legs.
 */
export function BrandMark({ size = 32, inverted = false }: { size?: number; inverted?: boolean }) {
  const bg = inverted ? "#FFFFFF" : "#062356";
  const fg = inverted ? "#062356" : "#FFFFFF";
  return (
    <span
      className="inline-flex items-center justify-center rounded-lg font-display font-extrabold italic select-none shrink-0"
      style={{
        width: size,
        height: size,
        backgroundColor: bg,
        color: fg,
        fontSize: Math.round(size * 0.42),
        letterSpacing: "-0.06em"
      }}
      aria-label="AT@NewsLo mark"
    >
      AT<span style={{ color: "#FFD000", fontStyle: "normal", marginLeft: "0.5px" }}>@</span>
    </span>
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
  const newsColor = inverted ? "#FFFFFF" : "#0F172A";
  const atSize = compact ? "text-[19px]" : showTagline ? "text-[29px]" : "text-[22px]";
  const symbolSize = compact ? "text-[18px]" : showTagline ? "text-[27px]" : "text-[21px]";
  const wordSize = compact ? "text-[17px]" : showTagline ? "text-[25px]" : "text-[20px]";

  return (
    <div className="inline-flex flex-col select-none">
      <div className="inline-flex items-baseline leading-none">
        <span className="relative inline-flex items-baseline">
          <span
            className={`font-display font-extrabold italic tracking-[-0.06em] ${atSize}`}
            style={{ color: atColor, paddingRight: "1px" }}
          >
            AT
          </span>
          {/* Subtle brand motion bar beneath AT matching reference sweep */}
          <span
            className="block absolute left-0 right-[2px] -bottom-[1.5px] rounded-full"
            style={{ height: compact ? "2px" : "2.5px", backgroundColor: "#FFD000" }}
            aria-hidden="true"
          />
        </span>
        <span
          className={`font-display font-bold leading-none ${symbolSize}`}
          style={{ color: "#FFD000", marginLeft: "1px", marginRight: "1px" }}
        >
          @
        </span>
        <span
          className={`font-display font-semibold tracking-[-0.03em] leading-none ${wordSize}`}
          style={{ color: newsColor }}
        >
          NewsLo
        </span>
      </div>
      {showTagline && (
        <span className={`text-[10px] font-medium mt-1.5 ${inverted ? "text-slate-300" : "text-slate-500"}`}>
          Andhra &amp; Telangana · No spin, real truth
        </span>
      )}
    </div>
  );
}

/** Signature seam verification stamp — crisp at every size */
export function WatermarkBadge({ size = "sm", shortCode }: { size?: "sm" | "xs"; shortCode?: string }) {
  return (
    <span className="inline-flex items-stretch rounded-md overflow-hidden border border-white/25 shadow-sm">
      <span
        className={`inline-flex items-center bg-[#062356] ${
          size === "xs" ? "px-1.5 py-0.5" : "px-2 py-1"
        }`}
      >
        <span className="font-display font-bold italic text-white text-[10px] tracking-[-0.04em] leading-none">AT</span>
        <span className="font-display font-bold text-[#FFD000] text-[10px] leading-none mx-[0.5px]">@</span>
        <span className="font-display font-semibold text-white text-[10px] tracking-[-0.02em] leading-none">NewsLo</span>
      </span>
      {shortCode && (
        <span className="inline-flex items-center px-1.5 py-1 bg-[#FFD000] text-[#062356] font-mono text-[10px] font-semibold leading-none tabular">
          atn.co/{shortCode}
        </span>
      )}
    </span>
  );
}
