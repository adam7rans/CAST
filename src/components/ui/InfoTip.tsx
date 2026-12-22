import React, { useId, useState } from 'react';
import { C } from '../../lib/designTokens';
import { Icon } from './Icon';

/**
 * An ⓘ that shows its text straight away on hover or keyboard focus. The
 * browser's own title tooltip waits a second and doesn't appear in the CAST
 * app window, so this draws its own. The text opens below, aligned to the
 * right edge so it stays inside the sidebar.
 */
export const InfoTip: React.FC<{ text: string; width?: number }> = ({ text, width = 260 }) => {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <span
      style={{ position: 'relative', display: 'inline-grid', placeItems: 'center' }}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-label="More information"
        aria-describedby={open ? id : undefined}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }}
        style={{ display: 'grid', placeItems: 'center', width: 22, height: 22, padding: 0, border: 0, borderRadius: 11, background: 'transparent', color: open ? C.text : C.faint, cursor: 'default' }}
      >
        <Icon name="info" size={14} />
      </button>
      {open && (
        <span
          id={id}
          role="tooltip"
          style={{
            position: 'absolute', top: 'calc(100% + 6px)', right: 0, zIndex: 50, width,
            padding: '8px 10px', borderRadius: 6, background: C.raise, color: C.text,
            border: `1px solid ${C.line2}`, boxShadow: '0 6px 20px rgba(0,0,0,0.35)',
            fontSize: 11, lineHeight: 1.45, whiteSpace: 'normal', pointerEvents: 'none',
          }}
        >
          {text}
        </span>
      )}
    </span>
  );
};
