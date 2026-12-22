import React, { useEffect, useRef, useState } from 'react';
import { menuKeys } from './Menu';

export const Popover: React.FC<{
  trigger: (open: boolean) => React.ReactNode;
  children: React.ReactNode;
  align?: 'left' | 'right';
  above?: boolean;
  title: string;
  className?: string;
  /** Held open, for showing the menu as a still picture on the design system page. */
  pinned?: boolean;
}> = ({ trigger, children, align, above, title, className = '', pinned }) => {
  const [chosen, setOpen] = useState(false);
  const open = pinned || chosen;
  const ref = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open || pinned) return;
    const dismiss = (e: Event) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
    };
  }, [open, pinned]);
  return (
    <div
      ref={ref}
      className={'popup ' + className}
      onKeyDown={(e) => {
        if (open && (e.target as Element).classList.contains('menu-item')) {
          menuKeys(e, (refocus) => { setOpen(false); if (refocus) button.current?.focus(); });
          return;
        }
        if (open && e.key === 'Escape') {
          e.stopPropagation();
          setOpen(false);
          button.current?.focus();
        }
      }}
    >
      <button
        ref={button}
        className="action quiet"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        title={title}
        aria-label={title}
      >
        {trigger(open)}
      </button>
      {open && (
        <div
          className={['pop-content', align === 'right' && 'end', above && 'above'].filter(Boolean).join(' ')}
          onClick={(e) => {
            if ((e.target as HTMLElement).closest('[data-dismiss]')) {
              setOpen(false);
              // Only a keyboard choice returns focus; a mouse choice leaves no ring behind.
              if (e.detail === 0) button.current?.focus();
            }
          }}
        >
          <span className="muted">{title}</span>
          {children}
        </div>
      )}
    </div>
  );
};
