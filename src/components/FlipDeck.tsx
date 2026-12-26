"use client";
import React, { useEffect, useRef } from "react";

const INTERACTIVE =
  "a,button:not([data-photo-tap]),input,textarea,select,label,video,iframe,[data-control],[role=button]:not([data-photo-tap]),[data-hscroll]";

/**
 * Vertical editorial pager matching the Way2News recording (00:26–00:27, 00:34–00:42):
 * - Incoming next article rises straight from the bottom covering the receding previous one
 *   with a narrow top-edge shadow and subtle dim/compression on the receding page.
 * - Direct GPU transform + opacity writes during drag (zero React re-renders per move).
 * - Axis lock yields cleanly to horizontal carousels inside cards.
 * - Only prev (-1), current (0), and next (+1) pages stay mounted.
 */
export function FlipDeck<T extends { id: string }>({
  items,
  activeIndex,
  onIndexChange,
  renderCard,
  paused = false,
  onRefresh,
  pullLabel,
  refreshing = false,
  onBackgroundTap,
  className = "",
}: {
  items: T[];
  activeIndex: number;
  onIndexChange: (index: number) => void;
  renderCard: (item: T, index: number) => React.ReactNode;
  paused?: boolean;
  onRefresh: () => void;
  pullLabel: string;
  refreshing?: boolean;
  onBackgroundTap?: () => void;
  className?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const current = useRef({ items, activeIndex, onIndexChange, onRefresh, paused, onBackgroundTap });
  current.current = { items, activeIndex, onIndexChange, onRefresh, paused, onBackgroundTap };

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pages = () =>
      new Map(
        Array.from(el.querySelectorAll<HTMLElement>(":scope > [data-page]")).map((node) => [
          Number(node.dataset.page),
          node,
        ]),
      );
    const shadeEl = el.querySelector<HTMLElement>(":scope > .rn-deck-shade");
    const pullEl = el.querySelector<HTMLElement>(":scope > .rn-deck-pull");

    let pointerId = -1;
    let startX = 0;
    let startY = 0;
    let lastY = 0;
    let lastTime = 0;
    let velocity = 0;
    let height = 1;
    let axis: "" | "x" | "y" = "";
    let dir = 0;
    let progress = 0;
    let frame = 0;
    let suppressClick = false;
    let wheelUntil = 0;

    const hasPage = (d: number) => Boolean(current.current.items[activeIndex + d]);

    function resetVisuals() {
      for (const [k, node] of pages()) {
        node.style.transform = k === 1 ? "translate3d(0,100%,0)" : "translate3d(0,0,0)";
        node.style.opacity = "1";
        node.style.zIndex = k === 1 ? "3" : k === 0 ? "2" : "1";
        node.classList.remove("is-moving");
        node.style.visibility = k === 0 ? "visible" : "hidden";
      }
      if (shadeEl) shadeEl.style.opacity = "0";
      if (pullEl) {
        pullEl.style.opacity = "0";
        pullEl.style.transform = "translate3d(0,-100%,0)";
      }
      progress = 0;
      dir = 0;
      axis = "";
    }

    function paint(p: number) {
      progress = Math.max(0, Math.min(1, p));
      const map = pages();
      const prevNode = map.get(-1);
      const currNode = map.get(0);
      const nextNode = map.get(1);

      if (dir > 0 && nextNode && currNode) {
        // Incoming next page rises straight from bottom over receding current page (composite-only for 120FPS)
        currNode.style.visibility = "visible";
        currNode.style.zIndex = "2";
        currNode.classList.remove("is-moving");
        currNode.style.transform = reduced
          ? "translate3d(0,0,0)"
          : `translate3d(0,${(-progress * 4.2).toFixed(2)}%,0) scale(${(1 - progress * 0.038).toFixed(4)})`;
        currNode.style.opacity = String((1 - progress * 0.24).toFixed(3));

        nextNode.style.visibility = "visible";
        nextNode.style.zIndex = "4";
        nextNode.classList.add("is-moving");
        nextNode.style.transform = `translate3d(0,${((1 - progress) * 100).toFixed(2)}%,0)`;

        if (prevNode) prevNode.style.visibility = "hidden";
        if (shadeEl) {
          shadeEl.style.zIndex = "3";
          shadeEl.style.opacity = String((progress * 0.36).toFixed(3));
        }
        if (pullEl) pullEl.style.opacity = "0";
      } else if (dir < 0 && currNode) {
        if (!prevNode) {
          // Elastic pull-to-refresh at index 0
          const resist = Math.min(92, progress * height * 0.36);
          currNode.style.visibility = "visible";
          currNode.style.zIndex = "2";
          currNode.classList.remove("is-moving");
          currNode.style.transform = `translate3d(0,${resist.toFixed(1)}px,0)`;
          currNode.style.opacity = "1";
          if (pullEl) {
            pullEl.style.opacity = String(Math.min(1, resist / 56).toFixed(2));
            pullEl.style.transform = `translate3d(0,${Math.min(0, resist - 48).toFixed(1)}px,0)`;
          }
          if (shadeEl) shadeEl.style.opacity = "0";
          return;
        }
        // Pulling current page straight down to uncover previous page (composite-only for 120FPS)
        prevNode.style.visibility = "visible";
        prevNode.style.zIndex = "2";
        prevNode.classList.remove("is-moving");
        prevNode.style.transform = reduced
          ? "translate3d(0,0,0)"
          : `translate3d(0,${(-(1 - progress) * 4.2).toFixed(2)}%,0) scale(${(0.962 + progress * 0.038).toFixed(4)})`;
        prevNode.style.opacity = String((0.76 + progress * 0.24).toFixed(3));

        currNode.style.visibility = "visible";
        currNode.style.zIndex = "4";
        currNode.classList.add("is-moving");
        currNode.style.transform = `translate3d(0,${(progress * 100).toFixed(2)}%,0)`;

        if (nextNode) nextNode.style.visibility = "hidden";
        if (shadeEl) {
          shadeEl.style.zIndex = "3";
          shadeEl.style.opacity = String(((1 - progress) * 0.36).toFixed(3));
        }
        if (pullEl) pullEl.style.opacity = "0";
      }
    }

    function settle(commit: boolean) {
      const from = progress;
      const to = commit ? 1 : 0;
      const targetDir = dir;
      const start = performance.now();
      const duration = reduced ? 120 : commit ? 340 : 240;
      cancelAnimationFrame(frame);

      function step(now: number) {
        const t = Math.min(1, (now - start) / duration);
        // Smooth physical page-turn deceleration curve tuned for 120Hz displays
        const eased = 1 - Math.pow(1 - t, 3.8);
        dir = targetDir;
        paint(from + (to - from) * eased);
        if (t < 1) {
          frame = requestAnimationFrame(step);
        } else {
          frame = 0;
          if (commit && targetDir && hasPage(targetDir)) {
            current.current.onIndexChange(activeIndex + targetDir);
          } else {
            resetVisuals();
          }
        }
      }
      frame = requestAnimationFrame(step);
    }

    resetVisuals();

    function onDown(e: PointerEvent) {
      if (current.current.paused || frame || e.button !== 0 || pointerId !== -1) return;
      const target = e.target as Element | null;
      if (target?.closest(INTERACTIVE)) return;
      pointerId = e.pointerId;
      startX = e.clientX;
      startY = lastY = e.clientY;
      lastTime = e.timeStamp;
      velocity = 0;
      axis = "";
      dir = 0;
      progress = 0;
      suppressClick = false;
      height = el?.clientHeight || 1;
    }

    function onMove(e: PointerEvent) {
      if (e.pointerId !== pointerId) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;

      if (!axis) {
        if (Math.hypot(dx, dy) < 8) return;
        if (Math.abs(dx) > Math.abs(dy) * 1.15) {
          // Yield to horizontal carousels inside cards
          axis = "x";
          pointerId = -1;
          return;
        }
        axis = "y";
        suppressClick = true;
        try {
          el?.setPointerCapture(e.pointerId);
        } catch {
          // Ignore browsers that block capture on synthetic events
        }
      }

      const dt = Math.max(1, e.timeStamp - lastTime);
      velocity = -(e.clientY - lastY) / dt; // positive = dragging upward (next)
      lastY = e.clientY;
      lastTime = e.timeStamp;

      const wantedDir = dy < 0 ? 1 : -1;
      if (wantedDir !== dir) {
        if (wantedDir > 0 && !hasPage(1)) {
          // No next story: slight resistance only
          dir = 0;
          return;
        }
        dir = wantedDir;
      }
      paint(Math.abs(dy) / height);
    }

    function onUp(e: PointerEvent) {
      if (e.pointerId !== pointerId) return;
      const wasAxis = axis;
      const finalY = e.clientY - startY;
      pointerId = -1;

      if (!wasAxis) {
        // Short tap on photo opens full photo; neutral tap toggles controls mode
        if (e.type === "pointerup" && Math.abs(finalY) < 8 && Math.abs(e.clientX - startX) < 8) {
          const hit = document.elementFromPoint(e.clientX, e.clientY);
          if (hit?.closest("[data-photo-tap]")) return;
          current.current.onBackgroundTap?.();
        }
        return;
      }
      if (wasAxis !== "y" || !dir) {
        resetVisuals();
        return;
      }

      const released = e.type === "pointerup";
      if (released && dir < 0 && activeIndex === 0 && progress * height > 68) {
        // Smooth hold + spin animation instead of instant snap
        const currNode = pages().get(0);
        if (currNode) {
          currNode.style.transition = reduced ? "none" : "transform 280ms cubic-bezier(0.22, 1, 0.36, 1)";
          currNode.style.transform = "translate3d(0,56px,0)";
        }
        if (pullEl) {
          pullEl.classList.add("is-refreshing");
          pullEl.style.transition = reduced ? "none" : "transform 220ms ease, opacity 220ms ease";
          pullEl.style.opacity = "1";
          pullEl.style.transform = "translate3d(0,12px,0)";
        }
        current.current.onRefresh();
        window.setTimeout(() => {
          if (currNode) {
            currNode.style.transition = reduced ? "none" : "transform 340ms cubic-bezier(0.22, 1, 0.36, 1)";
            currNode.style.transform = "translate3d(0,0,0)";
          }
          if (pullEl) {
            pullEl.style.opacity = "0";
            pullEl.style.transform = "translate3d(0,-100%,0)";
            window.setTimeout(() => {
              pullEl.classList.remove("is-refreshing");
              if (currNode) currNode.style.transition = "";
              pullEl.style.transition = "";
            }, 340);
          }
        }, reduced ? 180 : 720);
        progress = 0;
        dir = 0;
        axis = "";
        return;
      }
      const fastFlick = Math.abs(velocity) > 0.42 && Math.sign(velocity) === dir && progress > 0.04;
      const commit = released && hasPage(dir) && (progress >= 0.22 || fastFlick);
      settle(commit);
    }

    function onClickCapture(e: MouseEvent) {
      if (suppressClick && e.detail) {
        e.preventDefault();
        e.stopPropagation();
        suppressClick = false;
      }
    }

    function onWheel(e: WheelEvent) {
      if (
        current.current.paused ||
        e.ctrlKey ||
        Math.abs(e.deltaY) < 18 ||
        frame ||
        pointerId !== -1 ||
        Date.now() < wheelUntil
      )
        return;
      const target = e.target as Element | null;
      const scroller = target?.closest("[data-scrollable]") as HTMLElement | null;
      if (scroller && scroller.scrollHeight > scroller.clientHeight + 2) {
        const atTop = scroller.scrollTop <= 1;
        const atBottom = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2;
        if ((e.deltaY < 0 && !atTop) || (e.deltaY > 0 && !atBottom)) return;
      }
      const d = Math.sign(e.deltaY);
      if (hasPage(d)) {
        wheelUntil = Date.now() + 420;
        dir = d;
        settle(true);
      }
    }

    function onKey(e: KeyboardEvent) {
      if (
        current.current.paused ||
        frame ||
        pointerId !== -1 ||
        e.altKey ||
        e.ctrlKey ||
        (e.target as Element | null)?.closest("input,textarea,select,video,iframe")
      )
        return;
      const d = ["ArrowUp", "ArrowLeft"].includes(e.key)
        ? -1
        : ["ArrowDown", "ArrowRight"].includes(e.key)
          ? 1
          : 0;
      if (d && hasPage(d)) {
        e.preventDefault();
        dir = d;
        settle(true);
      }
    }

    // Prevent iOS Safari / Android Chrome from hijacking vertical drag on the card body
    let touchStartX = 0;
    let touchStartY = 0;
    let touchLocked: "" | "x" | "y" = "";
    function onTouchStart(e: TouchEvent) {
      if (e.touches.length !== 1 || current.current.paused) return;
      const target = e.target as Element | null;
      if (target?.closest(INTERACTIVE)) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      touchLocked = "";
    }
    function onTouchMove(e: TouchEvent) {
      if (e.touches.length !== 1 || current.current.paused) return;
      const target = e.target as Element | null;
      if (target?.closest(INTERACTIVE)) return;
      const dx = e.touches[0].clientX - touchStartX;
      const dy = e.touches[0].clientY - touchStartY;
      if (!touchLocked && Math.hypot(dx, dy) >= 6) {
        touchLocked = Math.abs(dx) > Math.abs(dy) * 1.15 ? "x" : "y";
      }
      if (touchLocked !== "y") return;
      const scroller = target?.closest("[data-scrollable]") as HTMLElement | null;
      if (scroller && scroller.scrollHeight > scroller.clientHeight + 2) {
        const atTop = scroller.scrollTop <= 1;
        const atBottom = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2;
        if ((dy > 0 && !atTop) || (dy < 0 && !atBottom)) return;
      }
      if (e.cancelable) e.preventDefault();
    }

    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("click", onClickCapture, true);
    el.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("keydown", onKey);

    return () => {
      cancelAnimationFrame(frame);
      resetVisuals();
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("click", onClickCapture, true);
      el.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
    };
  }, [activeIndex, items[activeIndex]?.id, paused]);

  useEffect(() => {
    if (paused) root.current?.querySelectorAll("video").forEach((v) => v.pause());
  }, [paused]);

  return (
    <div className={`rn-deck ${className}`} ref={root}>
      <div className={"rn-deck-pull" + (refreshing ? " is-refreshing" : "")} aria-hidden>
        <span className="rn-pull-spinner" />
        <span>{pullLabel}</span>
      </div>
      <div className="rn-deck-shade" aria-hidden />
      {[-1, 0, 1].map((delta) => {
        const i = activeIndex + delta;
        const story = items[i];
        return story ? (
          <div
            key={story.id}
            data-page={delta}
            inert={delta !== 0}
            className="rn-deck-page"
          >
            {renderCard(story, i)}
          </div>
        ) : null;
      })}
    </div>
  );
}
