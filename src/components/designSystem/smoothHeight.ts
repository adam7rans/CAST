import { useEffect, type RefObject } from 'react';
import { MOTION } from '../../lib/designTokens';

// A box that grows and shrinks with its contents instead of jumping, as when
// the projects grid gains or loses a row. Eased every frame, so it follows a
// dragged slider without restarting.

const TIME_CONSTANT_MS = (MOTION.resize * 1000) / 3;
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Keeps `outer` as tall as `inner`, easing toward each new height. */
export function useSmoothHeight(outer: RefObject<HTMLElement | null>, inner: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const box = outer.current;
    const content = inner.current;
    if (!box || !content) return;
    const edges = box.offsetHeight - box.clientHeight;
    let shown = content.offsetHeight;
    let target = shown;
    let frame = 0;
    let last = 0;
    const draw = () => { box.style.height = `${shown + edges}px`; };
    const step = (now: number) => {
      const elapsed = Math.min(now - last, 50);
      last = now;
      shown += (target - shown) * (1 - Math.exp(-elapsed / TIME_CONSTANT_MS));
      if (Math.abs(target - shown) < 0.5) shown = target;
      draw();
      frame = shown === target ? 0 : requestAnimationFrame(step);
    };
    const observer = new ResizeObserver(() => {
      target = content.offsetHeight;
      if (reduced()) { cancelAnimationFrame(frame); frame = 0; shown = target; draw(); return; }
      if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); }
    });
    draw();
    observer.observe(content);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); box.style.height = ''; };
  }, [outer, inner]);
}
