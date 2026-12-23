import { useLayoutEffect, useRef, useState, type PointerEvent, type RefObject } from 'react';
import type { PipelineStage } from '../../lib/pipeline/types';

// Reordering effects: the whole card follows the pointer, and once its edge
// passes halfway over a neighbour, that neighbour slides into the space it left.
// Dropping settles the card into the gap. Source stays fixed at the top.

const SLIDE = 'transform 200ms ease-in-out';
const START_PX = 3;
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function useStageDrag(
  stages: PipelineStage[],
  move: (from: number, to: number) => void,
  root: RefObject<HTMLElement | null>,
) {
  const [dragging, setDragging] = useState<string | null>(null);
  const settle = useRef<{ id: string; top: number } | null>(null);
  const cards = () => Array.from(root.current?.querySelectorAll<HTMLElement>('[data-stage]') ?? []);

  // After a drop has re-ordered the list, put every card back in its own
  // place and let the dropped one glide the last few pixels into its slot.
  useLayoutEffect(() => {
    const done = settle.current;
    if (!done) return;
    settle.current = null;
    const all = cards();
    for (const card of all) { card.style.transition = 'none'; card.style.transform = ''; }
    const card = all.find((c) => c.dataset.stage === done.id);
    if (!card || reduced()) return;
    const dy = done.top - card.getBoundingClientRect().top;
    if (Math.abs(dy) > 0.5) card.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 160, easing: 'ease-out' });
  });

  function start(e: PointerEvent<HTMLElement>, id: string) {
    if (e.button !== 0) return;
    e.preventDefault();
    const grip = e.currentTarget;
    grip.setPointerCapture(e.pointerId);
    const all = cards();
    const from = all.findIndex((c) => c.dataset.stage === id);
    if (from < 0) return;
    const card = all[from];
    const boxes = all.map((c) => c.getBoundingClientRect());
    const gap = all.length > 1 ? boxes[1].top - boxes[0].bottom : 0;
    const size = boxes[from].height + gap;
    const lowest = boxes[0].top - boxes[from].top;
    const highest = boxes[all.length - 1].bottom - boxes[from].bottom;
    const startY = e.clientY;
    let to = from;
    let moving = false;

    const follow = (ev: globalThis.PointerEvent) => {
      const dy = Math.min(highest, Math.max(lowest, ev.clientY - startY));
      if (!moving) {
        if (Math.abs(dy) < START_PX) return;
        moving = true;
        setDragging(id);
        card.style.transition = 'none';
      }
      card.style.transform = `translateY(${dy}px)`;
      // The leading edge decides, so a tall open card can still pass short ones.
      const top = boxes[from].top + dy;
      const bottom = boxes[from].bottom + dy;
      to = from;
      for (let i = from + 1; i < all.length; i++) if (bottom > boxes[i].top + boxes[i].height / 2) to = i;
      for (let i = from - 1; i >= 0; i--) if (top < boxes[i].top + boxes[i].height / 2) to = i;
      all.forEach((other, i) => {
        if (i === from) return;
        const shift = i > from && i <= to ? -size : i < from && i >= to ? size : 0;
        other.style.transition = reduced() ? 'none' : SLIDE;
        other.style.transform = shift ? `translateY(${shift}px)` : '';
      });
    };
    const finish = (ev: globalThis.PointerEvent) => {
      grip.removeEventListener('pointermove', follow);
      grip.removeEventListener('pointerup', finish);
      grip.removeEventListener('pointercancel', finish);
      if (!moving) return;
      if (ev.type === 'pointercancel') to = from;
      settle.current = { id, top: ev.type === 'pointercancel' ? boxes[from].top : card.getBoundingClientRect().top };
      if (to !== from) move(from, to);
      setDragging(null);
    };
    grip.addEventListener('pointermove', follow);
    grip.addEventListener('pointerup', finish);
    grip.addEventListener('pointercancel', finish);
  }

  return (id: string) => ({
    handle: { onPointerDown: (e: PointerEvent<HTMLElement>) => start(e, id) },
    target: { 'data-stage': id, 'data-drag': dragging === id },
  });
}
