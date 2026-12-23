import { useEffect, useRef, useState } from 'react';
import { MOTION } from '../../lib/designTokens';
import type { Box, Measurements, Running } from './useFlip';

// Zooming the grid: the card size itself eases toward the slider, frame by
// frame, so pictures and their time badges are never stretched. Only a card
// that lands in another row or column slides there.

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
// Most of the way within MOTION.resize, like the other resizes.
const TIME_CONSTANT_MS = (MOTION.resize * 1000) / 4;

/** `target`, eased over a few frames each time it changes. */
export function useEased(target: number): number {
  const [value, setValue] = useState(target);
  const current = useRef(target);
  useEffect(() => {
    if (reduced()) { current.current = target; setValue(target); return; }
    let frame = 0;
    let last = performance.now();
    const step = (now: number) => {
      const elapsed = Math.min(now - last, 50);
      last = now;
      current.current += (target - current.current) * (1 - Math.exp(-elapsed / TIME_CONSTANT_MS));
      if (Math.abs(target - current.current) < 0.25) current.current = target;
      setValue(current.current);
      if (current.current !== target) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return value;
}

const SAME_LINE = 2;

/** Row and column of each item, counted separately for pictures and titles. */
function places(boxes: Array<[string, Box]>): Map<string, string> {
  const kinds = new Map<string, Array<[string, Box]>>();
  for (const entry of boxes) {
    const kind = entry[0].split(':')[0];
    kinds.set(kind, [...(kinds.get(kind) ?? []), entry]);
  }
  const out = new Map<string, string>();
  for (const list of kinds.values()) {
    const rows: number[] = [];
    for (const [, box] of list) if (!rows.some((y) => Math.abs(y - box.y) < SAME_LINE)) rows.push(box.y);
    rows.sort((a, b) => a - b);
    for (const [key, box] of list) {
      const row = rows.findIndex((y) => Math.abs(y - box.y) < SAME_LINE);
      const column = list.filter(([, other]) => Math.abs(other.y - box.y) < SAME_LINE && other.x < box.x - 1).length;
      out.set(key, `${row}:${column}`);
    }
  }
  return out;
}

/** Slide items that changed row or column; everything else just follows the layout. */
export function slideToNewPlaces(items: Measurements, before: Map<string, Box>, running: Running) {
  if (reduced()) return;
  const was = places([...before]);
  const now = places(items.map(({ key, natural }) => [key, natural]));
  for (const { key, node, visible, natural } of items) {
    const old = before.get(key);
    if (!old || was.get(key) === now.get(key)) continue;
    // Start from where it is drawn now, including any slide still running.
    const dx = old.x + (visible.x - natural.x) - natural.x;
    const dy = old.y + (visible.y - natural.y) - natural.y;
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
    running.get(node)?.cancel();
    running.set(node, node.animate(
      [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }],
      // --ease-slide: a gentle start, so a long move never leaps in its first frame.
      { duration: MOTION.resize * 1000, easing: 'ease-in-out' },
    ));
  }
}
