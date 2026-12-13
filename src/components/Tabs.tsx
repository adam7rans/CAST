import React from 'react';

export interface TabDef<T extends string> {
  value: T;
  label: string;
  disabled?: boolean;
  /** Render a vertical divider before this tab. */
  divider?: boolean;
}

export function TabBar<T extends string>({
  tabs, value, onChange, variant = 'main',
}: {
  tabs: TabDef<T>[];
  value: T;
  onChange: (v: T) => void;
  variant?: 'main' | 'sub';
}) {
  return (
    <div className="tabs">
      {tabs.map((t) => (
        <button key={t.value} disabled={t.disabled} aria-pressed={t.value === value}
          onClick={() => onChange(t.value)}>{t.label}</button>
      ))}
    </div>
  );
}
