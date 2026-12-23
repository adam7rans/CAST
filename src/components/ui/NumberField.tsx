import React, { useRef, useState } from 'react';
import { Icon, type IconName } from './Icon';
import './number-field.css';

type Props = {
  icon: IconName;
  /** What the field is for; names the input for screen readers. */
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  onChange: (value: number) => void;
};

/**
 * A number box without spinner arrows. Drag its icon left or right to change the value, as in Figma
 * (Shift moves ten times as far), or type. The value is applied on release, Enter or leaving the box,
 * so one drag is one change.
 */
export function NumberField({ icon, label, value, min = -Infinity, max = Infinity, step = 1, disabled, onChange }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const drag = useRef<{ x: number; from: number; to: number } | null>(null);
  const places = String(step).split('.')[1]?.length ?? 0;
  const fit = (n: number) => Number(Math.min(max, Math.max(min, n)).toFixed(places));
  const shown = Number.isFinite(value) ? Number(value.toFixed(places)) : 0;

  const apply = (next: number) => { if (next !== shown) onChange(next); };
  const commit = () => {
    if (draft === null) return;
    const typed = Number(draft);
    if (draft.trim() !== '' && Number.isFinite(typed)) apply(fit(typed));
    setDraft(null);
  };
  const release = (keep: boolean) => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    if (keep) apply(d.to);
    setDraft(null);
  };

  return (
    <span className="num" data-disabled={disabled || undefined}>
      {/* A span, not a button: inside a <label> a button would take the label from the input. */}
      <span
        className="num-scrub" aria-hidden="true" title="Drag to change"
        onClick={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          if (disabled || e.button !== 0) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, from: shown, to: shown };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          // Two pixels of travel per step.
          const steps = Math.round((e.clientX - d.x) / 2) * (e.shiftKey ? 10 : 1);
          d.to = fit(d.from + steps * step);
          setDraft(String(d.to));
        }}
        onPointerUp={() => release(true)}
        onPointerCancel={() => release(false)}
      >
        {/* 20 units drawn at 14px: a one-pixel line, like the other icons. */}
        <Icon name={icon} size={14} strokeWidth={20 / 14} />
      </span>
      <input
        type="number" aria-label={label} disabled={disabled} step={step}
        min={Number.isFinite(min) ? min : undefined} max={Number.isFinite(max) ? max : undefined}
        value={draft ?? shown}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
      />
    </span>
  );
}
