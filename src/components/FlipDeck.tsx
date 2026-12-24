"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";

/**
 * 3D Half-Card Magazine Fold-Flip Engine
 * - Pointer-captured 1:1 drag with multi-touch guard
 * - Snappy flick commit (velocity > 0.20 px/ms OR distance > 56px)
 * - Reading progress hairline bar along top edge (GPU scaleX only)
 * - Crisp center crease highlight & pull-to-refresh on card 0
 * - Full prefers-reduced-motion opacity crossfade fallback
 */
export function FlipDeck<T>({
  items,
  activeIndex,
  onIndexChange,
  renderCard,
  onRefresh,
  emptyState
}: {
  items: T[];
  activeIndex: number;
  onIndexChange: (index: number) => void;
  renderCard: (item: T, idx: number) => React.ReactNode;
  onRefresh?: () => void;
  emptyState?: React.ReactNode;
}) {
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const [animDir, setAnimDir] = useState<1 | -1 | 0>(0);
  const [snapProgress, setSnapProgress] = useState(0);
  const [pullDist, setPullDist] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const boxRef = useRef<HTMLDivElement>(null);
  const startYRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const activePointerRef = useRef<number | null>(null);
  const wheelLockRef = useRef<number>(0);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const height = boxRef.current?.clientHeight || 640;
  const dragProgress = Math.max(-1, Math.min(1, dragY / (height * 0.44)));

  const commitFlip = useCallback(
    (dir: 1 | -1) => {
      if (isAnimating) return;
      const target = activeIndex + dir;
      if (target < 0 || target >= items.length) {
        setDragY(0);
        setIsDragging(false);
        return;
      }
      setAnimDir(dir);
      setIsAnimating(true);
      setIsDragging(false);
      setSnapProgress(Math.abs(dragProgress));

      requestAnimationFrame(() => {
        setSnapProgress(1);
      });

      window.setTimeout(() => {
        onIndexChange(target);
        setIsAnimating(false);
        setAnimDir(0);
        setDragY(0);
        setSnapProgress(0);
      }, reducedMotion ? 140 : 300);
    },
    [activeIndex, dragProgress, isAnimating, items.length, onIndexChange, reducedMotion]
  );

  // Instant keyboard ↑/↓ navigation (no artificial delay)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === "ArrowDown" || e.key === "PageDown") {
        e.preventDefault();
        commitFlip(1);
      } else if (e.key === "ArrowUp" || e.key === "PageUp") {
        e.preventDefault();
        commitFlip(-1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [commitFlip]);

  const isInteractive = (target: EventTarget | null) => {
    if (!(target instanceof HTMLElement)) return false;
    return Boolean(target.closest("button, a, input, select, textarea, iframe, [data-no-flip]"));
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerRef.current !== null || isAnimating || isInteractive(e.target)) return;
    if (e.button !== 0 && e.pointerType === "mouse") return;
    activePointerRef.current = e.pointerId;
    startYRef.current = e.clientY;
    startTimeRef.current = performance.now();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    setIsDragging(true);
    setDragY(0);
    setPullDist(0);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || activePointerRef.current !== e.pointerId || startYRef.current === null || isAnimating) return;
    const dy = e.clientY - startYRef.current;

    if (activeIndex === 0 && dy > 0) {
      setPullDist(Math.min(76, dy * 0.52));
      setDragY(0);
      return;
    }
    if (activeIndex === items.length - 1 && dy < 0) {
      setDragY(dy * 0.14);
      return;
    }
    setDragY(dy);
  };

  const finishPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerRef.current !== e.pointerId) return;
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch {}
    activePointerRef.current = null;

    if (!isDragging || startYRef.current === null) return;
    const elapsed = Math.max(1, performance.now() - startTimeRef.current);
    const velocity = Math.abs(dragY) / elapsed;

    if (pullDist > 52 && onRefresh) {
      setRefreshing(true);
      onRefresh();
      window.setTimeout(() => setRefreshing(false), 850);
    }
    setPullDist(0);

    const shouldFlip = Math.abs(dragY) > 56 || (Math.abs(dragY) > 16 && velocity > 0.2);
    if (shouldFlip && dragY < 0 && activeIndex < items.length - 1) {
      commitFlip(1);
    } else if (shouldFlip && dragY > 0 && activeIndex > 0) {
      commitFlip(-1);
    } else {
      setIsDragging(false);
      setDragY(0);
    }
    startYRef.current = null;
  };

  const onWheel = (e: React.WheelEvent) => {
    if (isAnimating) return;
    const now = performance.now();
    if (now - wheelLockRef.current < 360) return;
    if (Math.abs(e.deltaY) < 24) return;
    wheelLockRef.current = now;
    if (e.deltaY > 0) commitFlip(1);
    else commitFlip(-1);
  };

  if (items.length === 0) {
    return <div className="flex-1 overflow-hidden">{emptyState}</div>;
  }

  const dir: 1 | -1 | 0 = isAnimating ? animDir : dragY < -2 ? 1 : dragY > 2 ? -1 : 0;
  const p = isAnimating ? snapProgress : Math.abs(dragProgress);
  const nextIdx = dir === 1 ? Math.min(items.length - 1, activeIndex + 1) : dir === -1 ? Math.max(0, activeIndex - 1) : activeIndex;

  const angle = p * 180;
  const pastHalf = angle >= 90;
  const shadowAlpha = Math.sin(p * Math.PI) * 0.36;
  const creaseAlpha = Math.sin(p * Math.PI) * 0.5;
  const transitionCss = isAnimating
    ? reducedMotion
      ? "opacity 140ms cubic-bezier(0.23, 1, 0.32, 1)"
      : "transform 300ms cubic-bezier(0.23, 1, 0.32, 1), opacity 180ms ease-out"
    : "none";

  const progressRatio = items.length > 1 ? (activeIndex + 1) / items.length : 1;
  const currentNode = renderCard(items[activeIndex], activeIndex);
  const targetNode = renderCard(items[nextIdx], nextIdx);

  return (
    <div
      ref={boxRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finishPointer}
      onPointerCancel={finishPointer}
      onWheel={onWheel}
      className="flex-1 relative overflow-hidden select-none touch-none bg-[var(--surface)]"
      style={{ perspective: reducedMotion ? "none" : "1400px" }}
    >
      {/* GPU reading progress hairline */}
      <div className="absolute top-0 inset-x-0 h-[2px] z-40 bg-black/10 pointer-events-none">
        <div
          className="h-full w-full bg-[#FFD000] bar-fill"
          style={{ transform: `scaleX(${progressRatio})` }}
        />
      </div>

      {/* Pull-to-refresh */}
      {(pullDist > 4 || refreshing) && (
        <div
          className="absolute top-0 inset-x-0 z-40 flex items-center justify-center gap-2 text-xs font-medium text-[var(--ink)] bg-[var(--surface)]/95 border-b border-[var(--hairline)]"
          style={{
            height: `${refreshing ? 44 : pullDist}px`,
            transition: isDragging ? "none" : "height 200ms cubic-bezier(0.23, 1, 0.32, 1)"
          }}
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#062356] dark:text-[#FFD000] ${refreshing ? "animate-spin" : ""}`} />
          <span>{refreshing ? "Updating feed" : pullDist > 52 ? "Release to update" : "Pull to refresh"}</span>
        </div>
      )}

      {dir === 0 && (
        <div className="absolute inset-0 w-full h-full">
          {currentNode}
        </div>
      )}

      {dir !== 0 && reducedMotion && (
        <>
          <div className="absolute inset-0" style={{ opacity: 1 - p, transition: transitionCss }}>
            {currentNode}
          </div>
          <div className="absolute inset-0" style={{ opacity: p, transition: transitionCss }}>
            {targetNode}
          </div>
        </>
      )}

      {dir !== 0 && !reducedMotion && (
        <>
          <div className="absolute inset-x-0 top-0 h-1/2 overflow-hidden z-10">
            <div className="w-full h-[200%] relative">
              {dir === -1 ? targetNode : currentNode}
            </div>
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background: `linear-gradient(to top, rgba(0,0,0,${shadowAlpha}) 0%, transparent 40%)`,
                opacity: dir === 1 ? (pastHalf ? 1 : 0.3) : 0.6
              }}
            />
          </div>

          <div className="absolute inset-x-0 bottom-0 h-1/2 overflow-hidden z-10">
            <div className="w-full h-[200%] relative -translate-y-1/2">
              {dir === 1 ? targetNode : currentNode}
            </div>
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background: `linear-gradient(to bottom, rgba(0,0,0,${shadowAlpha}) 0%, transparent 40%)`,
                opacity: dir === -1 ? (pastHalf ? 1 : 0.3) : 0.6
              }}
            />
          </div>

          <div
            className="absolute inset-x-0 top-1/2 h-px z-30 pointer-events-none bg-white/75"
            style={{ opacity: creaseAlpha }}
          />

          {dir === 1 && (
            <div
              className="absolute inset-x-0 bottom-0 h-1/2 z-20"
              style={{
                transformOrigin: "center top",
                transformStyle: "preserve-3d",
                willChange: "transform",
                transform: `rotateX(${angle}deg)`,
                transition: transitionCss
              }}
            >
              <div className="absolute inset-0 overflow-hidden bg-[var(--surface)]" style={{ backfaceVisibility: "hidden" }}>
                <div className="w-full h-[200%] relative -translate-y-1/2">{currentNode}</div>
                <div className="absolute inset-0 pointer-events-none" style={{ background: `rgba(0,0,0,${shadowAlpha * 0.6})` }} />
              </div>
              <div className="absolute inset-0 overflow-hidden bg-[var(--surface)]" style={{ backfaceVisibility: "hidden", transform: "rotateX(180deg)" }}>
                <div className="w-full h-[200%] relative">{targetNode}</div>
                <div className="absolute inset-0 pointer-events-none" style={{ background: `rgba(0,0,0,${(1 - p) * 0.2})` }} />
              </div>
            </div>
          )}

          {dir === -1 && (
            <div
              className="absolute inset-x-0 top-0 h-1/2 z-20"
              style={{
                transformOrigin: "center bottom",
                transformStyle: "preserve-3d",
                willChange: "transform",
                transform: `rotateX(-${angle}deg)`,
                transition: transitionCss
              }}
            >
              <div className="absolute inset-0 overflow-hidden bg-[var(--surface)]" style={{ backfaceVisibility: "hidden" }}>
                <div className="w-full h-[200%] relative">{currentNode}</div>
                <div className="absolute inset-0 pointer-events-none" style={{ background: `rgba(0,0,0,${shadowAlpha * 0.6})` }} />
              </div>
              <div className="absolute inset-0 overflow-hidden bg-[var(--surface)]" style={{ backfaceVisibility: "hidden", transform: "rotateX(180deg)" }}>
                <div className="w-full h-[200%] relative -translate-y-1/2">{targetNode}</div>
                <div className="absolute inset-0 pointer-events-none" style={{ background: `rgba(0,0,0,${(1 - p) * 0.2})` }} />
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
