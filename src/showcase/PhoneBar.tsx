import React, { useEffect, useState } from 'react';
import { ThemeButton } from '../components/designSystem/PageControls';
import type { Theme } from '../components/ui/theme';

/**
 * Phones and tablets, on the page opened on its own: the back arrow and the
 * theme button in a band at the top. It slides away while scrolling down and
 * comes back on scrolling up, like the header on the website's other pages.
 */
export function PhoneBar({ href, theme, onTheme }: { href: string; theme: Theme; onTheme: (next: Theme) => void }) {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const y = () => document.scrollingElement?.scrollTop ?? 0;
    // Turn only after a few pixels in one direction, so a finger's jitter doesn't flicker it.
    let last = y(), turn = last;
    const update = () => {
      const now = y();
      if ((now - last) * (last - turn) < 0) turn = last;
      if (now <= 72) setHidden(false);
      else if (now - turn > 12) setHidden(true);
      else if (turn - now > 12) setHidden(false);
      last = now;
    };
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);
  return (
    <div className={`show-bar${hidden ? ' is-hidden' : ''}`}>
      <a className="show-bar-back" href={href} aria-label="Back to CAST">
        <svg aria-hidden="true" viewBox="0 0 36 16" width="36" height="16" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
          <path d="M35 8H1M8 1 1 8l7 7" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        </svg>
      </a>
      <ThemeButton theme={theme} onChange={onTheme} />
    </div>
  );
}
