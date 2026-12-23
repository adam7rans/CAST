import React from 'react';
import { Icon, type IconName } from './ui/Icon';

export interface TabDef<T extends string> {
  value: T;
  label: string;
  icon?: IconName;
  disabled?: boolean;
  divider?: boolean;
  /** Names an icon-only tab. */
  title?: string;
}

export const railStyle = (index: number, count: number) =>
  ({ '--index': index, '--count': count, '--visible': index < 0 ? 0 : 1 }) as React.CSSProperties;

export function TabBar<T extends string>({
  tabs,
  value,
  onChange,
  variant = 'main',
  label,
}: {
  tabs: TabDef<T>[];
  value: T;
  onChange: (v: T) => void;
  variant?: 'main' | 'sub' | 'folder' | 'choice';
  label?: string;
}) {
  const selected = tabs.findIndex((t) => t.value === value);
  return (
    <div
      className={variant === 'sub' ? 'tabs sliding-tabs' : 'tabs'}
      data-level={variant}
      role="group"
      aria-label={label}
      style={railStyle(selected, tabs.length)}
    >
      {tabs.map((t) => (
        <button
          type="button"
          key={t.value}
          disabled={t.disabled}
          aria-pressed={t.value === value}
          aria-label={t.title}
          title={t.title}
          onClick={() => onChange(t.value)}
        >
          {t.icon && <Icon name={t.icon} size={17} />}
          {t.label}
        </button>
      ))}
    </div>
  );
}
