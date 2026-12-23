import React from 'react';
import { Icon } from './ui/Icon';

import { Popover } from './ui/Popover';
import { Select as MenuSelect } from './ui/Menu';
import { ColorPicker } from './ui/ColorPicker';

export const Section: React.FC<{
  title: string;
  onReset?: () => void;
  enabled?: boolean;
  onToggle?: (v: boolean) => void;
  help?: string;
  children: React.ReactNode;
}> = ({ title, onReset, enabled, onToggle, help, children }) => (
  <section className="cast-section">
    <div className="row" style={{ marginBottom: 8 }}>
      <span className="section-label">{title}</span>
      {help && (
        <Popover className="info" title={title} align="right" trigger={() => <Icon name="info" />}>
          {help}
        </Popover>
      )}
      {onReset && (
        <button className="action quiet" onClick={onReset}>
          <Icon name="reset" />
          Reset
        </button>
      )}
      {onToggle && (
        <button
          className="switch"
          aria-label={title}
          role="switch"
          aria-checked={!!enabled}
          onClick={() => onToggle(!enabled)}
        />
      )}
    </div>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>{children}</div>
  </section>
);

export const Row: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <label className="control-row">
    <span>{label}</span>
    {children}
  </label>
);

/** Dark slider with a visible accent fill + round knob, and an editable value box. */
export const FilledTrack: React.FC<{
  value: number;
  min: number;
  max: number;
  step: number;
  readOnly: boolean;
  label?: string;
  listId?: string;
  onChange: (v: number) => void;
}> = ({ value, min, max, step, readOnly, label, listId, onChange }) => {
  const span = max - min || 1;
  const pct = Math.max(0, Math.min(100, ((value - min) / span) * 100));
  return (
    <div className="slider" style={{ '--amount': pct + '%' } as React.CSSProperties}>
      <div className="slider-track">
        <i />
      </div>
      <input
        aria-label={label}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        list={listId}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        disabled={readOnly}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          margin: 0,
          opacity: 0,
          cursor: readOnly ? 'default' : 'pointer',
          pointerEvents: readOnly ? 'none' : undefined,
        }}
      />
    </div>
  );
};

export const Slider: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  /** Shows a live value without allowing direct edits. */
  readOnly?: boolean;
  /** Optional tick marks rendered via <datalist>. */
  ticks?: number[];
  onChange: (v: number) => void;
}> = ({ label, value, min, max, step = 0.01, unit, readOnly = false, ticks, onChange }) => {
  const listId = React.useId();
  const hasTicks = !!(ticks && ticks.length);
  return (
    <div className="control-row" data-unit={unit}>
      <span>{label}</span>
      <FilledTrack
        label={label}
        value={Number.isFinite(value) ? value : min}
        min={min}
        max={max}
        step={step}
        readOnly={readOnly}
        listId={hasTicks ? listId : undefined}
        onChange={onChange}
      />
      {hasTicks ? (
        <datalist id={listId}>
          {ticks!.map((t) => (
            <option key={t} value={t} label={String(t)} />
          ))}
        </datalist>
      ) : null}
      <SliderValue
        label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={onChange}
        readOnly={readOnly}
      />
    </div>
  );
};

// Keep partial numbers local so clearing a field or typing a minus sign never writes NaN.
function SliderValue({ label, min, max, step, value, readOnly, onChange }: React.ComponentProps<typeof Slider>) {
  const [draft, setDraft] = React.useState<string | null>(null);
  const display = Number.isFinite(value) ? Number(value.toFixed(5)) : min;
  return (
    <input
      type="number"
      className="slider-value"
      aria-label={label + ' value'}
      min={min}
      max={max}
      step={step}
      value={draft ?? display}
      readOnly={readOnly}
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => {
        const field = e.currentTarget;
        setDraft(field.value);
        if (Number.isFinite(field.valueAsNumber) && field.valueAsNumber >= min && field.valueAsNumber <= max) {
          onChange(field.valueAsNumber);
        }
      }}
      onBlur={() => setDraft(null)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
      }}
    />
  );
}

export const Toggle: React.FC<{ label: string; value: boolean; onChange: (v: boolean) => void }> = ({
  label,
  value,
  onChange,
}) => (
  <label className="field">
    <span>{label}</span>
    <input type="checkbox" role="switch" checked={value} onChange={(e) => onChange(e.target.checked)} />
  </label>
);

export function ColorInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const [draft, setDraft] = React.useState<string | null>(null);
  return (
    <div className="control-row">
      <span>{label}</span>
      <div className="color-field">
        <ColorPicker label={label} value={value} onChange={onChange} />
        <input
          type="text"
          aria-label={label + ' hex'}
          spellCheck={false}
          value={draft ?? value}
          onChange={(e) => {
            const next = e.target.value;
            setDraft(next);
            if (/^#?[a-f0-9]{6}$/i.test(next)) onChange('#' + next.replace('#', ''));
          }}
          onBlur={() => {
            const hex = draft?.replace('#', '');
            if (hex && /^[a-f0-9]{3}$/i.test(hex)) onChange('#' + [...hex].map((c) => c + c).join(''));
            setDraft(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
          }}
        />
      </div>
    </div>
  );
}

export const Select: React.FC<{
  label: string;
  value: string | number;
  options: { label: string; value: string | number }[];
  onChange: (v: string) => void;
}> = ({ label, value, options, onChange }) => (
  <Row label={label}>
    <MenuSelect
      label={label}
      value={String(value)}
      options={options.map((o) => ({ value: String(o.value), label: o.label }))}
      onChange={onChange}
      style={{ width: '100%' }}
    />
    <span />
  </Row>
);
