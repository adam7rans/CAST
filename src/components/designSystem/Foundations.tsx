import React, { useEffect, useState } from 'react';
import { ColorGrid } from './ColorGrid';

/** Reads a token's live value, so the page always shows what tokens.css says. */
export function useTokenValues(names: string[]) {
  const [values, setValues] = useState<Record<string, string>>({});
  useEffect(() => {
    const read = () => {
      const css = getComputedStyle(document.documentElement);
      setValues(Object.fromEntries(names.map((n) => [n, css.getPropertyValue(n).trim()])));
    };
    read();
    const themes = new MutationObserver(read);
    themes.observe(document.documentElement, { attributeFilter: ['data-theme'] });
    return () => themes.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return values;
}

const COLOR_GROUPS: { title: string; tokens: [string, string][] }[] = [
  { title: 'Surfaces', tokens: [
    ['--base', 'App canvas, header, timeline'],
    ['--inset','Effect rows and transcript'],
    ['--panel', 'Cards'],
    ['--surface', 'Popovers, menus, dialogs'],
    ['--raised', 'Buttons, fields, chips'],
    ['--hover', 'Hover and keyboard highlight'],
    ['--selected', 'Chosen tab or toggle'],
  ] },
  { title: 'Inspector layers', tokens: [
    ['--inspector-top', 'Video and Info tab, top of the icon row'],
    ['--inspector-bottom', 'Bottom of the icon row and the scroll fade'],
    ['--inspector-base', 'Panel behind the content'],
  ] },
  { title: 'Lines', tokens: [
    ['--edge', 'Dividers, quiet borders'],
    ['--line-strong', 'Control and popover borders'],
    ['--guide', 'Crop guide drawn over footage'],
  ] },
  { title: 'Text', tokens: [
    ['--text', 'Primary text, primary button'],
    ['--muted', 'Labels, secondary text'],
    ['--faint', 'Hints, timestamps, disabled'],
    ['--on-text', 'Text on a primary button'],
  ] },
  { title: 'Playgrade', tokens: [
    ['--rose','Warm stop'], ['--cream','Middle stop'], ['--iris','Cool stop'],
    ['--playgrade','Outline of a chosen value'], ['--orb','Effect thumbnails and dots'],
    ['--spectrum','Switches and primary buttons'], ['--slider-fill','Slider tracks'],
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
          <ColorGrid>
            {g.tokens.map(([name, use]) => (
              <div className="ds-card ds-color" key={name} data-flip={name}>
                <div className="ds-swatch" style={{ background: `var(${name})` }} />
                <div className="ds-color-text">
                  <div className="ds-token">{name}</div>
                  <div className="ds-meta">{values[name]?.includes('gradient(') ? 'Gradient' : values[name]}</div>
                  <div className="ds-meta">{use}</div>
                </div>
              </div>
            ))}
          </ColorGrid>
        </div>
      ))}
    </section>
  );
}
