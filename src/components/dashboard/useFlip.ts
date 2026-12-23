import { useLayoutEffect, useRef, type RefObject } from 'react';
import { MOTION } from '../../lib/designTokens';
import { slideToNewPlaces } from './glide';

// REEL-style motion for the projects screen. Thumbnails keep their keys
// across grid and list; text moves without stretching.
const EASE = MOTION.snap;
const RESIZE_MS = MOTION.resize * 1000;
export type Box = { x: number; y: number; width: number; height: number };
type Rects = Map<string, Box>;
export type Running = WeakMap<HTMLElement, Animation>;

export function measure(root: HTMLElement, running: Running) {
  const offset = root.getBoundingClientRect();
  return Array.from(root.querySelectorAll<HTMLElement>('[data-flip]'), (node) => {
    const rect = node.getBoundingClientRect();
    const visible = {
      x: rect.left - offset.left + root.scrollLeft,
      y: rect.top - offset.top + root.scrollTop,
      width: rect.width,
      height: rect.height,
    };
    const animation = running.get(node);
    const transform = animation && getComputedStyle(node).transform;
    // Our FLIP transforms originate at the top left and contain only a
    // positive scale and translation. Undo them to read the new layout.
    const matrix = transform && transform !== 'none' ? new DOMMatrixReadOnly(transform) : null;
    const natural = matrix ? {
      x: visible.x - matrix.e, y: visible.y - matrix.f,
      width: visible.width / matrix.a, height: visible.height / matrix.d,
    } : visible;
    return { key: node.dataset.flip!, node, visible, natural };
  });
}
export type Measurements = ReturnType<typeof measure>;

function animate(node: HTMLElement, from: Box | undefined, to: Box, ms: number, running: Running, slideOnly = false) {
  running.get(node)?.cancel();
  if (!from) {
    running.set(node, node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms, easing: 'ease-out' }));
    return;
  }
  if (!to.width || !to.height) return;
  const dx = from.x - to.x, dy = from.y - to.y;
  const move = slideOnly || 'flipMove' in node.dataset;
  const sx = move ? 1 : from.width / to.width, sy = move ? 1 : from.height / to.height;
  if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && Math.abs(sx - 1) < 0.005 && Math.abs(sy - 1) < 0.005) return;
  running.set(node, node.animate([
    { transformOrigin: '0 0', transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` },
    { transformOrigin: '0 0', transform: 'none' },
  ], { duration: ms, easing: EASE }));
}

function layoutRects(items: Measurements): Rects {
  return new Map(items.map(({ key, natural }) => [key, natural]));
}

/**
 * `glide` is the eased card size while zooming (see glide.ts): when it
 * changes, cards that move to another row or column slide there.
 */
export function useFlip(root: RefObject<HTMLElement | null>, animateWidth = false, glide?: number) {
  const lastGlide = useRef(glide);
  const pending = useRef<{ rects: Rects; ms: number } | null>(null);
  const running = useRef<Running>(new WeakMap());
  const previous = useRef<{ width: number; rects: Rects } | null>(null);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const items = measure(el, running.current);
    const job = pending.current;
    pending.current = null;
    if (job) {
      for (const { key, node, natural } of items) {
        animate(node, job.rects.get(key), natural, job.ms, running.current);
      }
    }
    // While zooming the layout changes every frame, so always keep the latest
    // record of it, even when a scrollbar appearing has changed the width.
    const glided = glide !== lastGlide.current;
    if (glided && previous.current) slideToNewPlaces(items, previous.current.rects, running.current);
    lastGlide.current = glide;
    const before = previous.current;
    // A React commit can occur during the same frame as a resize. Don't
    // overwrite the old layout before the observer can transition from it.
    if (!animateWidth || job || glided || !before || before.width === el.clientWidth) {
      previous.current = { width: el.clientWidth, rects: layoutRects(items) };
    }
  });

  useLayoutEffect(() => {
    const el = root.current;
    if (!el || !animateWidth || typeof ResizeObserver === 'undefined') return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => {
      const width = el.clientWidth;
      const before = previous.current;
      if (before?.width === width) return;
      const items = measure(el, running.current);
      previous.current = { width, rects: layoutRects(items) };
      if (!before || motion.matches || pending.current) return;

      for (const { key, node, visible, natural } of items) {
        const old = before.rects.get(key);
        if (!old || !natural.width || !natural.height) continue;
        if (Math.max(Math.abs(old.x - natural.x), Math.abs(old.y - natural.y),
            Math.abs(old.width - natural.width), Math.abs(old.height - natural.height)) < 0.5) continue;
        // A live drag can interrupt an earlier FLIP. Rebase the current
        // transform on the previous layout, before wrapping took effect.
        const from = {
          x: old.x + (visible.x - natural.x), y: old.y + (visible.y - natural.y),
          width: old.width * visible.width / natural.width,
          height: old.height * visible.height / natural.height,
        };
        // Only slide: cards keep their size when the space changes, and a
        // scrollbar appearing mid-zoom must not stretch pictures or badges.
        animate(node, from, natural, RESIZE_MS, running.current, true);
      }
    };
    const observer = new ResizeObserver(update);
    observer.observe(el);
    const stopMotion = () => {
      if (!motion.matches) return;
      for (const node of el.querySelectorAll<HTMLElement>('[data-flip]')) running.current.get(node)?.cancel();
    };
    motion.addEventListener('change', stopMotion);
    return () => {
      observer.disconnect();
      motion.removeEventListener('change', stopMotion);
    };
  }, [root, animateWidth]);

  /** Before a React layout change, remember where everything appears now. */
  return (seconds: number) => {
    const el = root.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    pending.current = {
      rects: new Map(measure(el, running.current).map(({ key, visible }) => [key, visible])),
      ms: seconds * 1000,
    };
  };
}
