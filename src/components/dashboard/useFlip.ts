import { useLayoutEffect, useRef, type RefObject } from 'react';

// REEL-style motion for the projects screen. Call `capture` just before a
// change (switching grid/list, resizing cards); after React redraws, every
// element marked data-flip="key" glides from where it was to where it now is.
// Thumbnails share keys across grid and list, so they travel and resize into
// the other view; elements new to the screen fade in. data-flip-move elements
// (text) only move, never stretch. Capturing mid-animation starts from where
// things currently appear, so dragging the size slider stays smooth.
const EASE = 'cubic-bezier(.22, 1, .36, 1)'; // close to SwiftUI's .snappy

export function useFlip(root: RefObject<HTMLElement | null>) {
  const pending = useRef<{ rects: Map<string, DOMRect>; ms: number } | null>(null);

  useLayoutEffect(() => {
    const job = pending.current;
    const el = root.current;
    if (!job || !el) return;
    pending.current = null;
    for (const node of el.querySelectorAll<HTMLElement>('[data-flip]')) {
      for (const running of node.getAnimations()) running.cancel();
      const from = job.rects.get(node.dataset.flip!);
      if (!from) {
        node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: job.ms, easing: 'ease-out' });
        continue;
      }
      const to = node.getBoundingClientRect();
      if (!to.width || !to.height) continue;
      const dx = from.left - to.left, dy = from.top - to.top;
      const move = 'flipMove' in node.dataset;
      const sx = move ? 1 : from.width / to.width, sy = move ? 1 : from.height / to.height;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && Math.abs(sx - 1) < 0.005 && Math.abs(sy - 1) < 0.005) continue;
      node.animate([
        { transformOrigin: '0 0', transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` },
        { transformOrigin: '0 0', transform: 'none' },
      ], { duration: job.ms, easing: EASE });
    }
  });

  /** Remembers where everything appears now; the next redraw animates from there. */
  return (seconds: number) => {
    const el = root.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rects = new Map<string, DOMRect>();
    for (const node of el.querySelectorAll<HTMLElement>('[data-flip]')) rects.set(node.dataset.flip!, node.getBoundingClientRect());
    pending.current = { rects, ms: seconds * 1000 };
  };
}
