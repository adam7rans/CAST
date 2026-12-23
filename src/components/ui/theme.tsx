import React, { useEffect, useLayoutEffect, useState } from 'react';
import './light.css';
import { TabBar } from '../Tabs';

export type Theme = 'dark' | 'light';

/** Light or dark for the page that calls it. `key` is the localStorage entry to share. */
export function useTheme(key: string, fallback: Theme) {
  const [theme, setTheme] = useState<Theme>(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem(key); } catch {}
    if (saved === 'system') return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    return saved === 'dark' || saved === 'light' ? saved : fallback;
  });
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    return () => { delete document.documentElement.dataset.theme; };
  }, [theme]);
  // Follows a change made elsewhere on the same site, such as the website's theme button.
  useEffect(() => {
    const follow = (e: StorageEvent) => {
      if (e.key !== key || !e.newValue) return;
      const dark = e.newValue === 'system' ? matchMedia('(prefers-color-scheme: dark)').matches : e.newValue === 'dark';
      setTheme(dark ? 'dark' : 'light');
    };
    window.addEventListener('storage', follow);
    return () => window.removeEventListener('storage', follow);
  }, [key]);
  const choose = (next: Theme) => {
    setTheme(next);
    try { localStorage.setItem(key, next); } catch {}
  };
  return [theme, choose] as const;
}

export function ThemeSwitch({ theme, onChange }: { theme: Theme; onChange: (next: Theme) => void }) {
  return (
    <div className="ds-theme">
      <TabBar label="Color theme" variant="sub" value={theme} onChange={onChange}
        tabs={[{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }]} />
    </div>
  );
}
