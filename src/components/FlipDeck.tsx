"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";

/**
 * 3D Half-Card Magazine Fold-Flip Engine (original implementation inspired by observed card-flip mechanics)
 * - Direct 1:1 pointer tracking with setPointerCapture + active pointerId multi-touch guard
 * - Fast flick commit threshold (velocity > 0.22 px/ms OR distance > 60px)
 * - Compositor-only transform + opacity (no layout thrashing)
 * - Pull-to-refresh on card 0 + crisp center hinge crease highlight
 * - prefers-reduced-motion degrades gracefully to opacity crossfade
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
  const dragProgress = Math.max(-1, Math.min(1, dragY / (height * 0.45)));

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
      }, reducedMotion ? 150 : 320);
    },
    [activeIndex, dragProgress, isAnimating, items.length, onIndexChange, reducedMotion]
  );

  // Keyboard ↑ / ↓ support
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
    // Ignore secondary touches during an active drag
    if (activePointerRef.current !== null || isAnimating || isInteractive(e.target)) return;
    if (e.button !== 0 && e.pointerType === "mouse") return;
    activePointerRef.current = e.pointerId;
    startYRef.current = e.clientY;
    startTimeRef.current = performance.now();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    setIsDragging(true);
    setDragY(0);
    setPullDist(0);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || activePointerRef.current !== e.pointerId || startYRef.current === null || isAnimating) return;
    const dy = e.clientY - startYRef.current;

    // Pull-to-refresh on first card
    if (activeIndex === 0 && dy > 0) {
      setPullDist(Math.min(82, dy * 0.55));
      setDragY(0);
      return;
    }
    // Gentle rubber-band resistance on last card
    if (activeIndex === items.length - 1 && dy < 0) {
      setDragY(dy * 0.16);
      return;
    }
    setDragY(dy);
  };

  const finishPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerRef.current !== e.pointerId) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
    activePointerRef.current = null;

    if (!isDragging || startYRef.current === null) return;
    const elapsed = Math.max(1, performance.now() - startTimeRef.current);
    const velocity = Math.abs(dragY) / elapsed; // px/ms

    if (pullDist > 54 && onRefresh) {
      setRefreshing(true);
      onRefresh();
      window.setTimeout(() => setRefreshing(false), 900);
    }
    setPullDist(0);

    // Snappy flick OR distance threshold
    const shouldFlip = Math.abs(dragY) > 60 || (Math.abs(dragY) > 18 && velocity > 0.22);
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
    if (now - wheelLockRef.current < 380) return;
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
  const shadowAlpha = Math.sin(p * Math.PI) * 0.4;
  const creaseAlpha = Math.sin(p * Math.PI) * 0.55;
  const transitionCss = isAnimating
    ? reducedMotion
      ? "opacity 150ms cubic-bezier(0.23, 1, 0.32, 1)"
      : "transform 320ms cubic-bezier(0.23, 1, 0.32, 1), opacity 200ms ease-out"
    : "none";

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
      {/* Pull-to-Refresh Bar */}
      {(pullDist > 4 || refreshing) && (
        <div
          className="absolute top-0 inset-x-0 z-40 flex items-center justify-center gap-2 text-xs font-bold text-[#062356] bg-white/95 dark:bg-[#0F1B33]/95 dark:text-[#FFD000] border-b border-slate-200 dark:border-slate-700 shadow-sm"
          style={{
            height: `${refreshing ? 46 : pullDist}px`,
            transition: isDragging ? "none" : "height 220ms cubic-bezier(0.23, 1, 0.32, 1)"
          }}
        >
          <RefreshCw className={`w-4 h-4 text-[#FF5A1F] ${refreshing ? "animate-spin" : ""}`} />
          <span>{refreshing ? "Refreshing latest news..." : pullDist > 54 ? "Release to refresh..." : "Pull to refresh"}</span>
        </div>
      )}

      {/* Resting flat card */}
      {dir === 0 && (
        <div className="absolute inset-0 w-full h-full">
          {currentNode}
        </div>
      )}

      {/* Reduced motion fallback */}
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

      {/* True 3D Half-Card Fold */}
      {dir !== 0 && !reducedMotion && (
        <>
          {/* Stationary TOP HALF */}
          <div className="absolute inset-x-0 top-0 h-1/2 overflow-hidden z-10">
            <div className="w-full h-[200%] relative">
              {dir === -1 ? targetNode : currentNode}
            </div>
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background: `linear-gradient(to top, rgba(0,0,0,${shadowAlpha}) 0%, transparent 42%)`,
                opacity: dir === 1 ? (pastHalf ? 1 : 0.35) : 0.65
              }}
            />
          </div>

          {/* Stationary BOTTOM HALF */}
          <div className="absolute inset-x-0 bottom-0 h-1/2 overflow-hidden z-10">
            <div className="w-full h-[200%] relative -translate-y-1/2">
              {dir === 1 ? targetNode : currentNode}
            </div>
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background: `linear-gradient(to bottom, rgba(0,0,0,${shadowAlpha}) 0%, transparent 42%)`,
                opacity: dir === -1 ? (pastHalf ? 1 : 0.35) : 0.65
              }}
            />
          </div>

          {/* Crisp fold crease line */}
          <div
            className="absolute inset-x-0 top-1/2 h-px z-30 pointer-events-none bg-white/80"
            style={{ opacity: creaseAlpha }}
          />

          {/* Folding FLAP: bottom half folds UP (next card) */}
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
              <div
                className="absolute inset-0 overflow-hidden bg-[var(--surface)]"
                style={{ backfaceVisibility: "hidden" }}
              >
                <div className="w-full h-[200%] relative -translate-y-1/2">
                  {currentNode}
                </div>
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{ background: `rgba(0,0,0,${shadowAlpha * 0.65})` }}
                />
              </div>
              <div
                className="absolute inset-0 overflow-hidden bg-[var(--surface)]"
                style={{ backfaceVisibility: "hidden", transform: "rotateX(180deg)" }}
              >
                <div className="w-full h-[200%] relative">
                  {targetNode}
                </div>
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{ background: `rgba(0,0,0,${(1 - p) * 0.24})` }}
                />
              </div>
            </div>
          )}

          {/* Folding FLAP: top half folds DOWN (previous card) */}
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
              <div
                className="absolute inset-0 overflow-hidden bg-[var(--surface)]"
                style={{ backfaceVisibility: "hidden" }}
              >
                <div className="w-full h-[200%] relative">
                  {currentNode}
                </div>
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{ background: `rgba(0,0,0,${shadowAlpha * 0.65})` }}
                />
              </div>
              <div
                className="absolute inset-0 overflow-hidden bg-[var(--surface)]"
                style={{ backfaceVisibility: "hidden", transform: "rotateX(180deg)" }}
              >
                <div className="w-full h-[200%] relative -translate-y-1/2">
                  {targetNode}
                </div>
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{ background: `rgba(0,0,0,${(1 - p) * 0.24})` }}
                />
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
