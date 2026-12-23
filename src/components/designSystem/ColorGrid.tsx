import React, { useRef } from 'react';
import { useFlip } from '../dashboard/useFlip';
import { useSmoothHeight } from './smoothHeight';

/** A grid of color cards that move like the projects grid: when the width
 *  changes, cards slide to their new places and the grid eases to its new height. */
export function ColorGrid({ children }: { children: React.ReactNode }) {
  const frame = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  useFlip(root, true);
  useSmoothHeight(frame, root);
  return (
    <div ref={frame} className="ds-grid-frame">
      <div ref={root} className="ds-grid">{children}</div>
    </div>
  );
}
