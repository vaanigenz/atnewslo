"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";

/**
 * Zero-Remount GPU Vertical Snap Pager
 * ------------------------------------
 * Replaces the previous 4-copy 3D flap mount that caused images, videos, and polls
 * to remount and flicker on every flip.
 *   - Exactly ONE mounted DOM instance per card (prev, active, next).
 *   - Direct DOM `translate3d(...)` tracking during drag (zero React re-renders per frame).
 *   - GPU compositor settle curve (`cubic-bezier(0.23, 1, 0.32, 1)`), prefers-reduced-motion aware.
 *   - Keyboard ArrowUp/ArrowDown/ArrowLeft/ArrowRight + wheel + touch + pull-to-refresh.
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
  const [refreshing, setRefreshing] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const boxRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const pullRef = useRef<HTMLDivElement>(null);
  const pullLabelRef = useRef<HTMLSpanElement>(null);

  const pointerIdRef = useRef<number | null>(null);
  const startYRef = useRef(0);
  const startTimeRef = useRef(0);
  const dragYRef = useRef(0);
  const pullDistRef = useRef(0);
  const wheelLockRef = useRef(0);
  const stepTimerRef = useRef<number | null>(null);
  const isAnimatingRef = useRef(false);

  useEffect(() => {
    return () => {
      if (stepTimerRef.current !== null) window.clearTimeout(stepTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const stepTo = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(items.length - 1, next));
      if (clamped === activeIndex) {
        if (trackRef.current) {
          trackRef.current.style.transition = reducedMotion
            ? "none"
            : "transform 220ms cubic-bezier(0.23, 1, 0.32, 1)";
          trackRef.current.style.transform = "translate3d(0, 0px, 0)";
        }
        return;
      }

      if (stepTimerRef.current !== null) {
        window.clearTimeout(stepTimerRef.current);
        stepTimerRef.current = null;
      }

      if (reducedMotion || !trackRef.current) {
        onIndexChange(clamped);
        return;
      }

      isAnimatingRef.current = true;
      trackRef.current.style.transition = "transform 260ms cubic-bezier(0.23, 1, 0.32, 1)";
      trackRef.current.style.transform = `translate3d(0, ${(activeIndex - clamped) * 100}%, 0)`;
      stepTimerRef.current = window.setTimeout(() => {
        stepTimerRef.current = null;
        isAnimatingRef.current = false;
        onIndexChange(clamped);
      }, 260);
    },
    [activeIndex, items.length, onIndexChange, reducedMotion]
  );

  // Reset track offset cleanly after index settles (and cancel any pending transition)
  useEffect(() => {
    if (stepTimerRef.current !== null) {
      window.clearTimeout(stepTimerRef.current);
      stepTimerRef.current = null;
    }
    isAnimatingRef.current = false;
    if (!trackRef.current) return;
    trackRef.current.style.transition = "none";
    trackRef.current.style.transform = "translate3d(0, 0px, 0)";
  }, [activeIndex, items.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === "ArrowDown" || e.key === "ArrowRight" || e.key === "PageDown") {
        e.preventDefault();
        stepTo(activeIndex + 1);
      } else if (e.key === "ArrowUp" || e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        stepTo(activeIndex - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeIndex, stepTo]);

  const isInteractive = (target: EventTarget | null) => {
    if (!(target instanceof HTMLElement)) return false;
    return Boolean(target.closest("button, a, input, select, textarea, iframe, [data-no-flip]"));
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isAnimatingRef.current || pointerIdRef.current !== null || isInteractive(e.target)) return;
    if (e.button !== 0 && e.pointerType === "mouse") return;
    pointerIdRef.current = e.pointerId;
    startYRef.current = e.clientY;
    startTimeRef.current = performance.now();
    dragYRef.current = 0;
    pullDistRef.current = 0;
    if (trackRef.current) trackRef.current.style.transition = "none";
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    const dy = e.clientY - startYRef.current;
    dragYRef.current = dy;

    if (activeIndex === 0 && dy > 0) {
      const pull = Math.min(72, dy * 0.48);
      pullDistRef.current = pull;
      if (pullRef.current) {
        pullRef.current.style.transition = "none";
        pullRef.current.style.transform = `translate3d(0, ${pull - 48}px, 0)`;
        pullRef.current.style.opacity = String(Math.min(1, pull / 32));
      }
      if (pullLabelRef.current) {
        pullLabelRef.current.textContent = pull > 50 ? "Release to update" : "Pull to refresh";
      }
      return;
    }

    const boxH = boxRef.current?.clientHeight || 640;
    const atEdge = (dy > 0 && activeIndex === 0) || (dy < 0 && activeIndex >= items.length - 1);
    const damped = atEdge ? dy * 0.25 : Math.max(-boxH * 0.95, Math.min(boxH * 0.95, dy));
    if (trackRef.current && !reducedMotion) {
      trackRef.current.style.transform = `translate3d(0, ${damped}px, 0)`;
    }
  };

  const finishPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
    pointerIdRef.current = null;

    if (pullDistRef.current > 0) {
      const shouldRefresh = pullDistRef.current > 50 && Boolean(onRefresh);
      if (pullRef.current) {
        pullRef.current.style.transition = "transform 220ms cubic-bezier(0.23, 1, 0.32, 1), opacity 180ms ease-out";
        pullRef.current.style.transform = shouldRefresh ? "translate3d(0, 0px, 0)" : "translate3d(0, -48px, 0)";
        pullRef.current.style.opacity = shouldRefresh ? "1" : "0";
      }
      pullDistRef.current = 0;
      if (shouldRefresh && onRefresh) {
        setRefreshing(true);
        onRefresh();
        window.setTimeout(() => {
          setRefreshing(false);
          if (pullRef.current) {
            pullRef.current.style.transform = "translate3d(0, -48px, 0)";
            pullRef.current.style.opacity = "0";
          }
        }, 850);
      }
    }

    const dy = dragYRef.current;
    const elapsed = Math.max(1, performance.now() - startTimeRef.current);
    const velocity = Math.abs(dy) / elapsed;
    const commit = Math.abs(dy) > 54 || velocity > 0.22;

    if (commit && dy < 0 && activeIndex < items.length - 1) {
      stepTo(activeIndex + 1);
    } else if (commit && dy > 0 && activeIndex > 0) {
      stepTo(activeIndex - 1);
    } else if (trackRef.current) {
      trackRef.current.style.transition = reducedMotion
        ? "none"
        : "transform 220ms cubic-bezier(0.23, 1, 0.32, 1)";
      trackRef.current.style.transform = "translate3d(0, 0px, 0)";
    }
  };

  const onWheel = (e: React.WheelEvent) => {
    const now = performance.now();
    if (now - wheelLockRef.current < 320) return;
    if (Math.abs(e.deltaY) < 22) return;
    wheelLockRef.current = now;
    if (e.deltaY > 0 && activeIndex < items.length - 1) stepTo(activeIndex + 1);
    else if (e.deltaY < 0 && activeIndex > 0) stepTo(activeIndex - 1);
  };

  if (items.length === 0) {
    return <div className="flex-1 overflow-hidden">{emptyState}</div>;
  }

  const prevIdx = activeIndex > 0 ? activeIndex - 1 : null;
  const nextIdx = activeIndex + 1 < items.length ? activeIndex + 1 : null;
  const progressRatio = items.length > 1 ? (activeIndex + 1) / items.length : 1;

  return (
    <div
      ref={boxRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finishPointer}
      onPointerCancel={finishPointer}
      onWheel={onWheel}
      className="flex-1 relative overflow-hidden select-none touch-none bg-[var(--surface)]"
    >
      {/* Top reading progress hairline (GPU scaleX) */}
      <div className="absolute top-0 inset-x-0 h-[2px] z-40 bg-black/10 pointer-events-none">
        <div
          className="h-full w-full bg-[#FFD000] bar-fill"
          style={{ transform: `scaleX(${progressRatio})` }}
        />
      </div>

      {/* Pull-to-refresh pill */}
      <div
        ref={pullRef}
        className="absolute top-0 inset-x-0 h-12 z-40 flex items-center justify-center gap-2 text-xs font-medium text-[var(--ink)] bg-[var(--surface)]/95 border-b border-[var(--hairline)] pointer-events-none"
        style={{ transform: "translate3d(0, -48px, 0)", opacity: 0 }}
      >
        <RefreshCw className={`w-3.5 h-3.5 text-[#062356] dark:text-[#FFD000] ${refreshing ? "animate-spin" : ""}`} />
        <span ref={pullLabelRef}>{refreshing ? "Updating feed" : "Pull to refresh"}</span>
      </div>

      {/* Single-mount sliding track: prev (-100%), active (0%), next (+100%) */}
      <div
        ref={trackRef}
        className="absolute inset-0 w-full h-full will-change-transform"
        style={{ transform: "translate3d(0, 0px, 0)" }}
      >
        {prevIdx !== null && (
          <div className="absolute inset-x-0 -top-full w-full h-full" aria-hidden="true">
            {renderCard(items[prevIdx], prevIdx)}
          </div>
        )}
        <div className="absolute inset-0 w-full h-full">
          {renderCard(items[activeIndex], activeIndex)}
        </div>
        {nextIdx !== null && (
          <div className="absolute inset-x-0 top-full w-full h-full" aria-hidden="true">
            {renderCard(items[nextIdx], nextIdx)}
          </div>
        )}
      </div>
    </div>
  );
}
