import { useEffect, useLayoutEffect, useRef, useState } from 'react';

// In step with space.css: the fade is 0.6 of --motion-fast, the resize is --motion-base.
const FADE_MS = 96;
const RESIZE_MS = 200;

/**
 * Switches between examples in three steps: fade out, resize, fade in.
 * `chosen` moves at once (for the tab), `shown` once the old content has faded.
 */
export function useSwap() {
  const [chosen, setChosen] = useState(0);
  const [shown, setShown] = useState(0);
  const [visible, setVisible] = useState(true);
  const [height, setHeight] = useState<number>();
  const content = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (chosen === shown) { setVisible(true); return; }
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setVisible(false);
    const timer = setTimeout(() => setShown(chosen), still ? 0 : FADE_MS);
    return () => clearTimeout(timer);
  }, [chosen]);

  // Once the new content is in, give the height time to settle before showing it.
  useEffect(() => {
    if (visible || chosen !== shown) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = setTimeout(() => setVisible(true), still ? 0 : RESIZE_MS);
    return () => clearTimeout(timer);
  }, [shown, chosen]);

  useLayoutEffect(() => {
    const el = content.current;
    if (!el) return;
    const watch = new ResizeObserver(() => setHeight(el.offsetHeight));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  return { chosen, shown, choose: setChosen, visible, height, content };
}
