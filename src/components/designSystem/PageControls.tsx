import React from 'react';
import './page-controls.css';
import type { Theme } from '../ui/theme';

/*
 * Controls that run the design system page itself, styled like the website so
 * they aren't mistaken for the specimens, which are the editor's own components.
 */
export function PageChoice<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: [T, string][]; onChange: (next: T) => void;
}) {
  return (
    <div className="page-choice" role="group" aria-label={label}>
      {options.map(([id, name]) => (
        <button key={id} type="button" aria-pressed={id === value} onClick={() => onChange(id)}>{name}</button>
      ))}
    </div>
  );
}

/** Sun or moon, like the website's own theme button: it shows the mode you would switch to. */
export function ThemeButton({ theme, onChange }: { theme: Theme; onChange: (next: Theme) => void }) {
  const next: Theme = theme === 'light' ? 'dark' : 'light';
  return (
    <button type="button" className="page-theme" aria-label={`Switch to ${next} mode`} title={`Switch to ${next} mode`} onClick={() => onChange(next)}>
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {next === 'dark'
          ? <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />
          : <><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4" /></>}
      </svg>
    </button>
  );
}
