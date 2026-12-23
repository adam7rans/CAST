import React, { useEffect, useRef, useState } from 'react';
import { HexColorPicker } from 'react-colorful';
import './color-picker.css';

/**
 * Content Content's color picker: a round swatch that opens a shade square and a hue bar.
 * It replaces the system picker. The hex box beside it is for typing an exact value.
 */
export function ColorPicker({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [pos, setPos] = useState<React.CSSProperties | null>(null);
  const swatch = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  const open = () => {
    const r = swatch.current!.getBoundingClientRect();
    const [width, height] = [224, 198];
    // Above the swatch like Content Content, or below when there's no room.
    const up = r.top > height + 8;
    setPos({
      top: up ? r.top - height - 6 : r.bottom + 6,
      left: Math.max(8, Math.min(r.left, window.innerWidth - width - 8)),
    });
  };

  useEffect(() => {
    if (!pos) return;
    panel.current?.querySelector<HTMLElement>('.react-colorful__interactive')?.focus({ preventScroll: true });
    const inside = (e: Event) =>
      panel.current?.contains(e.target as Node) || swatch.current?.contains(e.target as Node);
    const away = (e: Event) => { if (!inside(e)) setPos(null); };
    const resized = () => setPos(null);
    document.addEventListener('pointerdown', away, true);
    document.addEventListener('focusin', away);
    window.addEventListener('scroll', away, true);
    window.addEventListener('resize', resized);
    return () => {
      document.removeEventListener('pointerdown', away, true);
      document.removeEventListener('focusin', away);
      window.removeEventListener('scroll', away, true);
      window.removeEventListener('resize', resized);
    };
  }, [pos]);

  return (
    <span className="picker-anchor" onKeyDown={(e) => {
      if (pos && e.key === 'Escape') {
        e.stopPropagation();
        setPos(null);
        swatch.current?.focus();
      }
    }}>
      <button ref={swatch} type="button" className="picker-swatch" style={{ background: value }}
        aria-label={`${label}: ${value}`} title="Pick a color" aria-haspopup="dialog" aria-expanded={!!pos}
        onClick={() => (pos ? setPos(null) : open())} />
      {/* .pop-content tells the editor's shortcuts to leave the arrow keys to the picker. */}
      {pos && (
        <div ref={panel} className="pop-content picker" role="dialog" aria-label={label} style={pos}>
          <HexColorPicker color={value} onChange={onChange} />
        </div>
      )}
    </span>
  );
}
