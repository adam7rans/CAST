import React, { useEffect, useState } from 'react';

/** Reads a token's live value, so the page always shows what tokens.css says. */
function useTokenValues(names: string[]) {
  const [values, setValues] = useState<Record<string, string>>({});
  useEffect(() => {
    const css = getComputedStyle(document.documentElement);
    setValues(Object.fromEntries(names.map((n) => [n, css.getPropertyValue(n).trim()])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return values;
}

const COLOR_GROUPS: { title: string; tokens: [string, string][] }[] = [
  { title: 'Surfaces', tokens: [
    ['--base', 'App canvas, header, timeline'],
    ['--inset','Effect rows and transcript'],
    ['--panel', 'Inspector, cards'],
    ['--surface', 'Popovers, menus, dialogs'],
    ['--raised', 'Buttons, fields, chips'],
    ['--hover', 'Hover and keyboard highlight'],
    ['--selected', 'Chosen tab or toggle'],
  ] },
  { title: 'Lines', tokens: [
    ['--edge', 'Dividers, quiet borders'],
    ['--line-strong', 'Control and popover borders'],
  ] },
  { title: 'Text', tokens: [
    ['--text', 'Primary text, primary button'],
    ['--muted', 'Labels, secondary text'],
    ['--faint', 'Hints, timestamps, disabled'],
    ['--on-text', 'Text on a primary button'],
  ] },
  { title: 'Playgrade', tokens: [
    ['--rose','Warm stop'], ['--cream','Middle stop'], ['--iris','Cool stop'],
    ['--playgrade','Slider tracks'], ['--orb','Slider handles and CAST mark'],
    ['--spectrum','Switches and primary actions'],
  ] },
  { title: 'Danger', tokens: [
    ['--danger', 'Errors, destructive actions'],
    ['--danger-bg', 'Error banner and toast fill'],
    ['--danger-line', 'Error banner and toast border'],
  ] },
];

export function ColorSection() {
  const values = useTokenValues(COLOR_GROUPS.flatMap((g) => g.tokens.map(([n]) => n)));
  return (
    <section className="ds-section" id="color">
      <h2>Color</h2>
      <p>Use Playgrade for active controls. Keep the waveform and playback icons neutral. Keep the same palette across tools. Reserve red for errors and destructive actions.</p>
      {COLOR_GROUPS.map((g) => (
        <div key={g.title} style={{ marginBottom: 24 }}>
          <div className="muted" style={{ marginBottom: 10 }}>{g.title}</div>
          <div className="ds-grid">
            {g.tokens.map(([name, use]) => (
              <div className="ds-card" key={name}>
                <div className="ds-swatch" style={{ background: `var(${name})` }} />
                <div className="ds-token">{name}</div>
                <div className="ds-meta">{values[name]?.startsWith('#') ? values[name] + ' · ' : ''}{use}</div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}

const TYPE: [string, string, string, string][] = [
  ['--fs-lg', '16px', 'Panel and project titles', 'Studio session'],
  ['--fs-md', '13px', 'Labels, controls, body', 'Skip filler words'],
  ['--fs-sm', '12px', 'Secondary text, timecodes', '12 cuts · 8.50 s removed'],
  ['--fs-xs', '11px', 'Counts, tiny hints', '120 caption lines'],
];

export function TypeSection() {
  return (
    <section className="ds-section" id="type">
      <h2>Type</h2>
      <p>Use PP Mori where installed, with system sans as the fallback. Use monospace for timecodes and shortcut keys.</p>
      <div className="ds-card">
        {TYPE.map(([token, size, use, sample]) => (
          <div className="ds-row" key={token}>
            <span className="ds-token">{token}</span>
            <span className="ds-meta">{size}</span>
            <span style={{ fontSize: `var(${token})`, fontWeight: token === '--fs-lg' ? 600 : 400 }}>{sample}<span className="ds-meta" style={{ marginLeft: 12 }}>{use}</span></span>
          </div>
        ))}
        <div className="ds-row">
          <span className="ds-token">--mono</span>
          <span className="ds-meta">12px</span>
          <span className="timecode">0:27.94 · 16:59.64</span>
        </div>
      </div>
    </section>
  );
}

const SPACE: [string, number, string][] = [
  ['--sp-1', 4, 'Icon to label'],
  ['--sp-2', 8, 'Between controls in a row'],
  ['--sp-3', 12, 'Popover padding'],
  ['--sp-4', 16, 'Panel padding'],
  ['--sp-6', 24, 'Between groups'],
];
const RADII: [string, string][] = [
  ['--radius-sm', 'Menu rows, small chips'],
  ['--radius', 'Buttons, fields'],
  ['--radius-lg', 'Popovers, dialogs, cards'],
];
const HEIGHTS: [string, string][] = [
  ['--control-h-sm', 'Timeline tools'],
  ['--control-h', 'Default control'],
  ['--control-h-lg', 'Primary action'],
];

export function SpaceSection() {
  return (
    <section className="ds-section" id="space">
      <h2>Space and shape</h2>
      <p>Everything sits on a 4px grid. Three corner sizes and three control heights cover the whole app.</p>
      <div className="ds-two">
        <div className="ds-card">
          <div className="muted" style={{ marginBottom: 6 }}>Spacing</div>
          {SPACE.map(([token, px, use]) => (
            <div className="ds-row" key={token} style={{ gridTemplateColumns: '80px 1fr' }}>
              <span className="ds-token">{token}</span>
              <span><div className="ds-bar" style={{ width: px * 4 }} /><div className="ds-meta">{px}px · {use}</div></span>
            </div>
          ))}
        </div>
        <div className="ds-card">
          <div className="muted" style={{ marginBottom: 12 }}>Corners</div>
          <div className="row" style={{ gap: 16, marginBottom: 20 }}>
            {RADII.map(([token, use]) => (
              <div key={token} style={{ width: 96 }}>
                <div className="ds-box" style={{ borderRadius: `var(${token})` }} />
                <div className="ds-token" style={{ marginTop: 6 }}>{token}</div>
                <div className="ds-meta">{use}</div>
              </div>
            ))}
          </div>
          <div className="muted" style={{ marginBottom: 12 }}>Control heights</div>
          <div className="row" style={{ alignItems: 'flex-end', gap: 16 }}>
            {HEIGHTS.map(([token, use]) => (
              <div key={token}>
                <button className="action" style={{ minHeight: `var(${token})` }}>Button</button>
                <div className="ds-token" style={{ marginTop: 6 }}>{token}</div>
                <div className="ds-meta">{use}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
