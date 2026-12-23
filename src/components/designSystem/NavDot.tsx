import React, { useLayoutEffect, useState } from 'react';

/** The dot beside the section being read. It slides as the page scrolls. */
export function NavDot({ active }: { active: string }) {
  const [dot, setDot] = useState<HTMLSpanElement | null>(null);
  const [at, setAt] = useState<{ top: number; left: number } | null>(null);
  useLayoutEffect(() => {
    const nav = dot?.parentElement;
    if (!nav) return;
    const place = () => {
      const link = nav.querySelector<HTMLElement>('a[aria-current]');
      // A hidden sidebar has no size: leave the dot out until it has one.
      setAt(link?.offsetHeight ? { top: link.offsetTop + link.offsetHeight / 2, left: link.offsetLeft } : null);
    };
    place();
    const watch = new ResizeObserver(place);
    watch.observe(nav);
    void document.fonts.ready.then(place);
    return () => watch.disconnect();
  }, [dot, active]);
  return <span ref={setDot} className="ds-dot" aria-hidden="true" style={at ?? { display: 'none' }} />;
}
