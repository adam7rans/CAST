import React, { useEffect, useState } from 'react';

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * An effect's settings: the card grows to fit them and they fade in, then the
 * reverse on closing. Clipped only while moving, so help popups can spill out
 * once it is open. Kept out of the keyboard's reach while closed.
 */
export function Reveal({ open, children }: { open: boolean; children: React.ReactNode }) {
  const [settled, setSettled] = useState(open);
  useEffect(() => {
    if (!open) setSettled(false);
    else if (reduced()) setSettled(true);
  }, [open]);
  const closed = open ? {} : ({ inert: '' } as Record<string, string>);
  return (
    <div
      className="effect-reveal"
      data-settled={open && settled}
      {...closed}
      onTransitionEnd={(e) => {
        if (open && e.target === e.currentTarget && e.propertyName === 'grid-template-rows') setSettled(true);
      }}
    >
      <div>{children}</div>
    </div>
  );
}
