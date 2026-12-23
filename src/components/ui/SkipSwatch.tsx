import React from 'react';
import { SKIP_COLOR_META, SKIP_COLOR_ORDER, skipRgba, type SkipColorKind } from '../../lib/skipColors';

/** A small dot in a skip kind's colour. */
export const SkipSwatch: React.FC<{ kind: SkipColorKind; size?: number }> = ({ kind, size = 8 }) => (
  <span
    aria-hidden
    style={{
      display: 'inline-block', flex: '0 0 auto', width: size, height: size, borderRadius: '50%',
      background: skipRgba(kind, 0.95), verticalAlign: 'middle',
    }}
  />
);

/** Which colour means what: lists only the kinds given (in a fixed order). */
export const SkipLegend: React.FC<{ kinds: Iterable<SkipColorKind> }> = ({ kinds }) => {
  const present = new Set(kinds);
  const shown = SKIP_COLOR_ORDER.filter((k) => present.has(k));
  if (!shown.length) return null;
  return (
    <div role="list" aria-label="Skip colours" className="muted" style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px' }}>
      {shown.map((k) => (
        <span role="listitem" key={k} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <SkipSwatch kind={k} />
          {SKIP_COLOR_META[k].label}
        </span>
      ))}
    </div>
  );
};
