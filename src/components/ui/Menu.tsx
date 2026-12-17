import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Icon } from './Icon';

/**
 * CAST's one menu look: every dropdown and popover list uses these.
 * Selected = checkmark. Hover or keyboard focus = soft fill. No accent colors.
 */

export const MenuItem: React.FC<{
  checked?: boolean;
  danger?: boolean;
  hint?: React.ReactNode;
  disabled?: boolean;
  dismiss?: boolean;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  children: React.ReactNode;
}> = ({ checked, danger, hint, disabled, dismiss = true, onClick, children }) => (
  <button
    type="button"
    className={'menu-item' + (danger ? ' danger' : '')}
    role={checked === undefined ? 'menuitem' : 'menuitemradio'}
    aria-checked={checked}
    disabled={disabled}
    data-dismiss={dismiss || undefined}
    onClick={onClick}
    onPointerMove={(e) => e.currentTarget.focus({ preventScroll: true })}
  >
    <span className="menu-check">{checked && <Icon name="check" size={13} />}</span>
    <span className="truncate">{children}</span>
    {hint != null && <span className="menu-hint">{hint}</span>}
  </button>
);

const items = (menu: HTMLElement | null) =>
  Array.from(menu?.querySelectorAll<HTMLButtonElement>('.menu-item:enabled') ?? []);

/** Arrow keys, Home and End move between items; Escape and Tab close. */
export function menuKeys(e: React.KeyboardEvent<HTMLElement>, close: (refocus: boolean) => void) {
  const list = items(e.currentTarget);
  const at = list.indexOf(document.activeElement as HTMLButtonElement);
  const go = (i: number) => { e.preventDefault(); list[(i + list.length) % list.length]?.focus(); };
  if (e.key === 'ArrowDown') go(at + 1);
  else if (e.key === 'ArrowUp') go(at < 0 ? -1 : at - 1);
  else if (e.key === 'Home') go(0);
  else if (e.key === 'End') go(-1);
  else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); }
  else if (e.key === 'Tab') close(false);
}

export interface SelectOption<T> { value: T; label: React.ReactNode; hint?: React.ReactNode }

/** A dropdown that replaces the native <select>. Pass a placeholder for action menus ("Add shader…"). */
export function Select<T extends string | number>({
  value, options, onChange, label, placeholder, disabled, className = '', style, chevron = true,
}: {
  value: T | null | undefined;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  label: string;
  placeholder?: React.ReactNode;
  chevron?: boolean;
  disabled?: boolean;
  className?: string;
  style?: React.CSSProperties;
}) {
  const [pos, setPos] = useState<React.CSSProperties | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const current = options.find((o) => o.value === value);

  const close = (refocus: boolean) => {
    setPos(null);
    if (refocus) trigger.current?.focus();
  };
  const open = () => {
    const r = trigger.current!.getBoundingClientRect();
    const below = window.innerHeight - r.bottom;
    // Open toward whichever side fits the whole list; else the roomier side.
    const needed = Math.min(options.length * 29 + 12, window.innerHeight * 0.6);
    const up = below < needed + 16 && r.top > below;
    const right = r.left + 220 > window.innerWidth;
    setPos({
      position: 'fixed', minWidth: r.width,
      top: up ? 'auto' : r.bottom + 4, bottom: up ? window.innerHeight - r.top + 4 : 'auto',
      left: right ? 'auto' : r.left, right: right ? window.innerWidth - r.right : 'auto',
      maxHeight: (up ? r.top : below) - 16,
    });
  };

  useLayoutEffect(() => {
    if (!pos) return;
    const list = items(menu.current);
    (list.find((b) => b.getAttribute('aria-checked') === 'true') ?? list[0])?.focus({ preventScroll: true });
    list.find((b) => b.getAttribute('aria-checked') === 'true')?.scrollIntoView({ block: 'nearest' });
  }, [pos]);

  useEffect(() => {
    if (!pos) return;
    const outside = (e: Event) => {
      const t = e.target as Node;
      if (!menu.current?.contains(t) && !trigger.current?.contains(t)) setPos(null);
    };
    const onScroll = (e: Event) => { if (!menu.current?.contains(e.target as Node)) setPos(null); };
    document.addEventListener('pointerdown', outside, true);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onScroll);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onScroll);
    };
  }, [pos]);

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={'action select-trigger ' + className}
        style={style}
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={!!pos}
        disabled={disabled}
        onClick={() => (pos ? close(false) : open())}
        onKeyDown={(e) => {
          if (!pos && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); open(); }
        }}
      >
        <span className="truncate">{current?.label ?? placeholder ?? ''}</span>
        {chevron && <Icon name="chev" size={12} />}
      </button>
      {pos && (
        <div ref={menu} role="menu" aria-label={label} className="pop-content menu" style={pos}
          onKeyDown={(e) => { e.stopPropagation(); menuKeys(e, close); }}>
          {options.map((o) => (
            <MenuItem
              key={String(o.value)}
              checked={o.value === value}
              hint={o.hint}
              dismiss={false}
              onClick={(e) => {
                onChange(o.value);
                close(e.detail === 0);
              }}
            >
              {o.label}
            </MenuItem>
          ))}
        </div>
      )}
    </>
  );
}
