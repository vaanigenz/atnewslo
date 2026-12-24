"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";

/**
 * 60–120fps Zero-Re-Render 3D Half-Card Magazine Fold-Flip Engine
 * ----------------------------------------------------------------
 * Why the previous version felt stuck:
 *   It called React `setDragY()` on every `pointermove`, re-rendering 4 full card
 *   trees 60x/sec.
 * How this version hits native butter smoothness:
 *   - TRACK phase: 100% direct DOM `style.transform` / `style.opacity` mutations inside
 *     `pointermove` (ZERO React re-renders while your finger moves!).
 *   - RELEASE phase: pure GPU compositor CSS transition (`cubic-bezier(0.23, 1, 0.32, 1)`),
 *     seeded on either distance (> 48px) OR flick velocity (> 0.16 px/ms).
 *   - Interruptible mid-flight: touching during settle cancels the timer immediately.
 *   - Adjacent cards stay pre-rendered in the DOM so images decode before you swipe.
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
  const [flipDir, setFlipDir] = useState<1 | -1 | 0>(0);
  const [refreshing, setRefreshing] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const boxRef = useRef<HTMLDivElement>(null);
  const flapRef = useRef<HTMLDivElement>(null);
  const frontShadowRef = useRef<HTMLDivElement>(null);
  const backShadowRef = useRef<HTMLDivElement>(null);
  const topShadowRef = useRef<HTMLDivElement>(null);
  const botShadowRef = useRef<HTMLDivElement>(null);
  const creaseRef = useRef<HTMLDivElement>(null);
  const pullRef = useRef<HTMLDivElement>(null);
  const pullLabelRef = useRef<HTMLSpanElement>(null);
  const fadeNextRef = useRef<HTMLDivElement>(null);
  const fadeCurRef = useRef<HTMLDivElement>(null);

  const pointerIdRef = useRef<number | null>(null);
  const startYRef = useRef<number>(0);
  const startTimeRef = useRef<number>(0);
  const dragYRef = useRef<number>(0);
  const pullDistRef = useRef<number>(0);
  const dirRef = useRef<1 | -1 | 0>(0);
  const animatingRef = useRef<boolean>(false);
  const settleTimerRef = useRef<number | null>(null);
  const wheelLockRef = useRef<number>(0);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const clearTimer = () => {
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
  };

  useEffect(() => () => clearTimer(), []);

  const applyFrame = useCallback(
    (dir: 1 | -1, progress: number, animated: boolean) => {
      const p = Math.max(0, Math.min(1, progress));
      const transition = animated
        ? reducedMotion
          ? "opacity 160ms cubic-bezier(0.23, 1, 0.32, 1)"
          : "transform 280ms cubic-bezier(0.23, 1, 0.32, 1), opacity 220ms ease-out"
        : "none";

      if (reducedMotion) {
        if (fadeCurRef.current) {
          fadeCurRef.current.style.transition = transition;
          fadeCurRef.current.style.opacity = String(1 - p);
        }
        if (fadeNextRef.current) {
          fadeNextRef.current.style.transition = transition;
          fadeNextRef.current.style.opacity = String(p);
        }
        return;
      }

      const angle = p * 180;
      const shade = Math.sin(p * Math.PI) * 0.38;
      if (flapRef.current) {
        flapRef.current.style.transition = transition;
        flapRef.current.style.transform = `rotateX(${dir === 1 ? angle : -angle}deg)`;
      }
      if (frontShadowRef.current) {
        frontShadowRef.current.style.transition = animated ? "opacity 240ms ease-out" : "none";
        frontShadowRef.current.style.opacity = String(shade * 0.9);
      }
      if (backShadowRef.current) {
        backShadowRef.current.style.transition = animated ? "opacity 240ms ease-out" : "none";
        backShadowRef.current.style.opacity = String((1 - p) * 0.3);
      }
      if (topShadowRef.current) {
        topShadowRef.current.style.transition = animated ? "opacity 240ms ease-out" : "none";
        topShadowRef.current.style.opacity = String(dir === 1 ? (p >= 0.5 ? shade : shade * 0.4) : shade);
      }
      if (botShadowRef.current) {
        botShadowRef.current.style.transition = animated ? "opacity 240ms ease-out" : "none";
        botShadowRef.current.style.opacity = String(dir === -1 ? (p >= 0.5 ? shade : shade * 0.4) : shade);
      }
      if (creaseRef.current) {
        creaseRef.current.style.transition = animated ? "opacity 240ms ease-out" : "none";
        creaseRef.current.style.opacity = String(Math.sin(p * Math.PI) * 0.6);
      }
    },
    [reducedMotion]
  );

  const settleTo = useCallback(
    (dir: 1 | -1, complete: boolean) => {
      clearTimer();
      animatingRef.current = true;
      const ms = reducedMotion ? 160 : complete ? 280 : 220;

      requestAnimationFrame(() => {
        applyFrame(dir, complete ? 1 : 0, true);
      });

      settleTimerRef.current = window.setTimeout(() => {
        animatingRef.current = false;
        dirRef.current = 0;
        dragYRef.current = 0;
        setFlipDir(0);
        if (complete) {
          onIndexChange(Math.max(0, Math.min(items.length - 1, activeIndex + dir)));
        }
      }, ms + 16);
    },
    [activeIndex, applyFrame, items.length, onIndexChange, reducedMotion]
  );

  const triggerFlip = useCallback(
    (dir: 1 | -1) => {
      if (animatingRef.current) return;
      const target = activeIndex + dir;
      if (target < 0 || target >= items.length) return;
      dirRef.current = dir;
      setFlipDir(dir);
      // Paint starting 0deg frame first, then animate smoothly to 180deg on next frame
      requestAnimationFrame(() => {
        applyFrame(dir, 0, false);
        requestAnimationFrame(() => {
          settleTo(dir, true);
        });
      });
    },
    [activeIndex, applyFrame, items.length, settleTo]
  );

  // Instant keyboard ↑/↓ navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === "ArrowDown" || e.key === "PageDown") {
        e.preventDefault();
        triggerFlip(1);
      } else if (e.key === "ArrowUp" || e.key === "PageUp") {
        e.preventDefault();
        triggerFlip(-1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [triggerFlip]);

  const isInteractive = (target: EventTarget | null) => {
    if (!(target instanceof HTMLElement)) return false;
    return Boolean(target.closest("button, a, input, select, textarea, iframe, [data-no-flip]"));
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== null || isInteractive(e.target)) return;
    if (e.button !== 0 && e.pointerType === "mouse") return;

    // Allow interrupting a mid-flight flip cleanly
    if (animatingRef.current) {
      clearTimer();
      animatingRef.current = false;
    }

    pointerIdRef.current = e.pointerId;
    startYRef.current = e.clientY;
    startTimeRef.current = performance.now();
    dragYRef.current = 0;
    pullDistRef.current = 0;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    const dy = e.clientY - startYRef.current;
    dragYRef.current = dy;

    // Pull-to-refresh on card 0
    if (activeIndex === 0 && dy > 0) {
      const pull = Math.min(72, dy * 0.48);
      pullDistRef.current = pull;
      if (pullRef.current) {
        pullRef.current.style.transition = "none";
        pullRef.current.style.transform = `translateY(${pull - 48}px)`;
        pullRef.current.style.opacity = String(Math.min(1, pull / 32));
      }
      if (pullLabelRef.current) {
        pullLabelRef.current.textContent = pull > 50 ? "Release to update" : "Pull to refresh";
      }
      return;
    }

    const desiredDir: 1 | -1 | 0 = dy < -4 ? 1 : dy > 4 ? -1 : 0;
    if (desiredDir === 0) return;

    // Boundary rubber-band
    const canMove = (desiredDir === 1 && activeIndex < items.length - 1) || (desiredDir === -1 && activeIndex > 0);
    if (!canMove) return;

    // Switch React state only ONCE per drag start (never per move frame!)
    if (dirRef.current !== desiredDir) {
      dirRef.current = desiredDir;
      setFlipDir(desiredDir);
    }

    const boxH = boxRef.current?.clientHeight || 640;
    const progress = Math.abs(dy) / (boxH * 0.46);
    applyFrame(desiredDir, progress, false);
  };

  const finishPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch {}
    pointerIdRef.current = null;

    // Pull-to-refresh settle
    if (pullDistRef.current > 0) {
      const shouldRefresh = pullDistRef.current > 50 && Boolean(onRefresh);
      if (pullRef.current) {
        pullRef.current.style.transition = "transform 220ms cubic-bezier(0.23, 1, 0.32, 1), opacity 180ms ease-out";
        pullRef.current.style.transform = shouldRefresh ? "translateY(0px)" : "translateY(-48px)";
        pullRef.current.style.opacity = shouldRefresh ? "1" : "0";
      }
      pullDistRef.current = 0;
      if (shouldRefresh && onRefresh) {
        setRefreshing(true);
        onRefresh();
        window.setTimeout(() => {
          setRefreshing(false);
          if (pullRef.current) {
            pullRef.current.style.transform = "translateY(-48px)";
            pullRef.current.style.opacity = "0";
          }
        }, 850);
      }
    }

    const dir = dirRef.current;
    if (dir === 0) return;

    const dy = dragYRef.current;
    const elapsed = Math.max(1, performance.now() - startTimeRef.current);
    const velocity = Math.abs(dy) / elapsed;
    const canMove = (dir === 1 && activeIndex < items.length - 1) || (dir === -1 && activeIndex > 0);
    const commit = canMove && ((dir === 1 && dy < 0) || (dir === -1 && dy > 0)) && (Math.abs(dy) > 48 || velocity > 0.16);

    settleTo(dir, commit);
  };

  const onWheel = (e: React.WheelEvent) => {
    if (animatingRef.current) return;
    const now = performance.now();
    if (now - wheelLockRef.current < 340) return;
    if (Math.abs(e.deltaY) < 20) return;
    wheelLockRef.current = now;
    if (e.deltaY > 0) triggerFlip(1);
    else triggerFlip(-1);
  };

  if (items.length === 0) {
    return <div className="flex-1 overflow-hidden">{emptyState}</div>;
  }

  const nextIdx = flipDir === 1 ? Math.min(items.length - 1, activeIndex + 1) : flipDir === -1 ? Math.max(0, activeIndex - 1) : activeIndex;
  const preloadNext = activeIndex + 1 < items.length ? activeIndex + 1 : null;
  const progressRatio = items.length > 1 ? (activeIndex + 1) / items.length : 1;

  const currentNode = renderCard(items[activeIndex], activeIndex);
  const targetNode = flipDir !== 0 ? renderCard(items[nextIdx], nextIdx) : null;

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
      {/* Top reading progress hairline (GPU scaleX only) */}
      <div className="absolute top-0 inset-x-0 h-[2px] z-40 bg-black/10 pointer-events-none">
        <div className="h-full w-full bg-[#FFD000] bar-fill" style={{ transform: `scaleX(${progressRatio})` }} />
      </div>

      {/* GPU transform pull-to-refresh pill (never animates height!) */}
      <div
        ref={pullRef}
        className="absolute top-0 inset-x-0 h-12 z-40 flex items-center justify-center gap-2 text-xs font-medium text-[var(--ink)] bg-[var(--surface)]/95 border-b border-[var(--hairline)] pointer-events-none"
        style={{ transform: "translateY(-48px)", opacity: 0 }}
      >
        <RefreshCw className={`w-3.5 h-3.5 text-[#062356] dark:text-[#FFD000] ${refreshing ? "animate-spin" : ""}`} />
        <span ref={pullLabelRef}>{refreshing ? "Updating feed" : "Pull to refresh"}</span>
      </div>

      {/* Pre-decode next card invisibly so images NEVER flash blank on flip */}
      {preloadNext !== null && flipDir === 0 && (
        <div aria-hidden="true" className="absolute inset-0 opacity-0 pointer-events-none -z-10">
          {renderCard(items[preloadNext], preloadNext)}
        </div>
      )}

      {/* Resting flat card */}
      {flipDir === 0 && <div className="absolute inset-0 w-full h-full">{currentNode}</div>}

      {/* Reduced motion fallback */}
      {flipDir !== 0 && reducedMotion && (
        <>
          <div ref={fadeCurRef} className="absolute inset-0">{currentNode}</div>
          <div ref={fadeNextRef} className="absolute inset-0" style={{ opacity: 0 }}>{targetNode}</div>
        </>
      )}

      {/* Zero-Re-Render 3D Half-Card Fold */}
      {flipDir !== 0 && !reducedMotion && (
        <>
          {/* Stationary TOP HALF */}
          <div className="absolute inset-x-0 top-0 h-1/2 overflow-hidden z-10">
            <div className="w-full h-[200%] relative">{flipDir === -1 ? targetNode : currentNode}</div>
            <div ref={topShadowRef} className="absolute inset-0 bg-black pointer-events-none" style={{ opacity: 0 }} />
          </div>

          {/* Stationary BOTTOM HALF */}
          <div className="absolute inset-x-0 bottom-0 h-1/2 overflow-hidden z-10">
            <div className="w-full h-[200%] relative -translate-y-1/2">{flipDir === 1 ? targetNode : currentNode}</div>
            <div ref={botShadowRef} className="absolute inset-0 bg-black pointer-events-none" style={{ opacity: 0 }} />
          </div>

          {/* Center fold crease highlight */}
          <div ref={creaseRef} className="absolute inset-x-0 top-1/2 h-px z-30 bg-white/80 pointer-events-none" style={{ opacity: 0 }} />

          {/* Moving FLAP (direct DOM rotateX — zero React renders!) */}
          {flipDir === 1 && (
            <div
              ref={flapRef}
              className="absolute inset-x-0 bottom-0 h-1/2 z-20"
              style={{
                transformOrigin: "center top",
                transformStyle: "preserve-3d",
                willChange: "transform",
                transform: "rotateX(0deg)"
              }}
            >
              <div className="absolute inset-0 overflow-hidden bg-[var(--surface)]" style={{ backfaceVisibility: "hidden" }}>
                <div className="w-full h-[200%] relative -translate-y-1/2">{currentNode}</div>
                <div ref={frontShadowRef} className="absolute inset-0 bg-black pointer-events-none" style={{ opacity: 0 }} />
              </div>
              <div className="absolute inset-0 overflow-hidden bg-[var(--surface)]" style={{ backfaceVisibility: "hidden", transform: "rotateX(180deg)" }}>
                <div className="w-full h-[200%] relative">{targetNode}</div>
                <div ref={backShadowRef} className="absolute inset-0 bg-black pointer-events-none" style={{ opacity: 0 }} />
              </div>
            </div>
          )}

          {flipDir === -1 && (
            <div
              ref={flapRef}
              className="absolute inset-x-0 top-0 h-1/2 z-20"
              style={{
                transformOrigin: "center bottom",
                transformStyle: "preserve-3d",
                willChange: "transform",
                transform: "rotateX(0deg)"
              }}
            >
              <div className="absolute inset-0 overflow-hidden bg-[var(--surface)]" style={{ backfaceVisibility: "hidden" }}>
                <div className="w-full h-[200%] relative">{currentNode}</div>
                <div ref={frontShadowRef} className="absolute inset-0 bg-black pointer-events-none" style={{ opacity: 0 }} />
              </div>
              <div className="absolute inset-0 overflow-hidden bg-[var(--surface)]" style={{ backfaceVisibility: "hidden", transform: "rotateX(180deg)" }}>
                <div className="w-full h-[200%] relative -translate-y-1/2">{targetNode}</div>
                <div ref={backShadowRef} className="absolute inset-0 bg-black pointer-events-none" style={{ opacity: 0 }} />
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
