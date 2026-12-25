"use client";
import React, { useEffect, useLayoutEffect, useRef } from "react";

type Props<T extends { id: string }> = {
  items: T[];
  activeIndex: number;
  onIndexChange: (i: number) => void;
  renderCard: (item: T, i: number) => React.ReactNode;
  onRefresh: () => void;
  paused: boolean;
  pullLabel: string;
};

// One live copy per story. The bent edge follows the finger, with the next
// sheet stationary below it. Native controls keep their own gestures.
export function FlipDeck<T extends { id: string }>(props: Props<T>) {
  const root = useRef<HTMLDivElement>(null);
  const current = useRef(props);
  const { activeIndex, items, renderCard, paused, pullLabel } = props;
  useLayoutEffect(() => {
    current.current = props;
  });
  useLayoutEffect(() => {
    const el = root.current!;
    if (paused) return;
    const page = el.querySelector<HTMLElement>('[data-page="0"]')!;
    const edge = el.querySelector<HTMLElement>(".fold")!;
    const pull = el.querySelector<HTMLElement>(".pull")!;
    let height = Math.max(1, el.clientHeight);
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0,
      start = 0,
      last = 0,
      velocity = 0,
      lastTime = 0,
      id = -1,
      moved = false;
    let direction = 1,
      progress = 0,
      suppress = false,
      wheelUntil = 0;
    const under = (dir: number) => el.querySelector<HTMLElement>('[data-page="' + dir + '"]');
    function paint(value: number) {
      progress = Math.max(0, Math.min(1, value));
      const p = progress,
        d = direction;
      const back = under(d),
        other = under(-d);
      if (other) other.style.visibility = "hidden";
      if (back) back.style.visibility = "visible";
      if (!back) {
        pull.style.opacity = String(d < 0 ? Math.min(1, p * 9) : 0);
        if (motion.matches) return;
        page.style.transform = "translateY(" + -d * Math.min(p * 130, 42) + "px)";
        return;
      }
      pull.style.opacity = "0";
      if (motion.matches) {
        page.style.opacity = String(1 - p);
        return;
      }
      // Slide the paper off its spine. The reverse face broadens at mid-turn.
      const curl = Math.sin(Math.PI * p);
      page.style.transformOrigin = d > 0 ? "50% 100%" : "50% 0%";
      page.style.transform =
        "translate3d(0," + -100 * d * p + "%,0) perspective(1450px) rotateX(" + -d * 9 * curl + "deg)";
      edge.style.transform =
        "translate3d(0," + (d > 0 ? 1 - p : p) * height + "px,0) scaleY(" + -d * curl + ")";
      edge.style.opacity = String(Math.min(1, curl * 6));

      back.style.opacity = String(0.72 + 0.28 * p);
    }
    function reset() {
      for (const node of el.querySelectorAll<HTMLElement>("[data-page],.fold,.pull"))
        node.removeAttribute("style");
      progress = 0;
    }
    function settle(commit: boolean) {
      if (!under(direction)) commit = false;
      const initial = progress,
        end = commit ? 1 : 0,
        t0 = performance.now();
      const duration = motion.matches ? 0 : commit ? 250 : 180;
      function tick(now: number) {
        const t = duration ? Math.min(1, (now - t0) / duration) : 1;
        if (t < 1) {
          paint(initial + (end - initial) * (1 - Math.pow(1 - t, 3)));
          frame = requestAnimationFrame(tick);
        } else {
          frame = 0;
          if (commit) {
            paint(1);
            current.current.onIndexChange(activeIndex + direction);
          } else reset();
        }
      }
      frame = requestAnimationFrame(tick);
    }
    function down(e: PointerEvent) {
      if (
        !e.isPrimary ||
        e.button !== 0 ||
        frame ||
        (e.target as Element).closest("video,input,a,[data-control]")
      )
        return;
      height = Math.max(1, el.clientHeight);
      start = last = e.clientY;
      lastTime = e.timeStamp;
      velocity = 0;
      id = e.pointerId;
      moved = suppress = false;
    }
    function move(e: PointerEvent) {
      if (e.pointerId !== id) return;
      const dy = start - e.clientY;
      if (!moved && Math.abs(dy) < 7) return;
      if (!moved) el.setPointerCapture(id);
      moved = suppress = true;
      velocity = (last - e.clientY) / Math.max(1, e.timeStamp - lastTime);
      last = e.clientY;
      lastTime = e.timeStamp;
      const dir = dy >= 0 ? 1 : -1;
      if (dir !== direction) {
        reset();
        direction = dir;
      }
      paint(Math.abs(dy) / height);
    }
    function end(e: PointerEvent) {
      if (e.pointerId !== id) return;
      id = -1;
      if (!moved) return;
      const released = e.type === "pointerup";
      if (released && direction < 0 && !activeIndex && progress * height > 75) current.current.onRefresh();
      settle(
        released &&
          (progress > 0.2 || (progress > 0.04 && e.timeStamp - lastTime < 90 && velocity * direction > 0.45)),
      );
    }
    function click(e: MouseEvent) {
      if (suppress && e.detail) {
        e.preventDefault();
        e.stopPropagation();
        suppress = false;
      }
    }
    function wheel(e: WheelEvent) {
      if (e.ctrlKey || Math.abs(e.deltaY) < 14 || frame || id !== -1 || Date.now() < wheelUntil) return;
      direction = Math.sign(e.deltaY);
      if (under(direction)) {
        wheelUntil = Date.now() + 450;
        settle(true);
      }
    }
    function key(e: KeyboardEvent) {
      if (
        frame ||
        id !== -1 ||
        e.altKey ||
        e.ctrlKey ||
        (e.target as Element).closest("input,textarea,select,video")
      )
        return;
      const d = ["ArrowUp", "ArrowLeft"].includes(e.key)
        ? -1
        : ["ArrowDown", "ArrowRight"].includes(e.key)
          ? 1
          : 0;
      if (d && under(d)) {
        e.preventDefault();
        current.current.onIndexChange(activeIndex + d);
      }
    }
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
    el.addEventListener("click", click, true);
    el.addEventListener("wheel", wheel);
    window.addEventListener("keydown", key);
    return () => {
      cancelAnimationFrame(frame);
      reset();
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", end);
      el.removeEventListener("pointercancel", end);
      el.removeEventListener("click", click, true);
      el.removeEventListener("wheel", wheel);
      window.removeEventListener("keydown", key);
    };
  }, [activeIndex, items[activeIndex]?.id, paused]);
  useEffect(() => {
    if (paused) root.current?.querySelectorAll("video").forEach((v) => v.pause());
  }, [paused]);
  return (
    <div className="deck" ref={root}>
      <div className="pull">{pullLabel}</div>
      {[-1, 0, 1].map((delta) => {
        const i = activeIndex + delta,
          story = items[i];
        return story ? (
          <div key={story.id} data-page={delta} inert={delta !== 0}>
            {renderCard(story, i)}
          </div>
        ) : null;
      })}
      <div className="fold" aria-hidden />
    </div>
  );
}
