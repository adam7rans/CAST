import React from 'react';
import { useTokenValues } from './Foundations';

const TYPE: [string, string, string][] = [
  ['--fs-lg', 'Panel and project titles', 'Studio session'],
  ['--fs-md', 'Labels, controls, body', 'Skip filler words'],
  ['--fs-sm', 'Secondary text', '12 cuts · 8.50 s removed'],
  ['--fs-xs', 'Counts, tiny hints', '120 caption lines'],
];
const MONO: [string, string, string] = ['--mono', 'Timecodes and shortcut keys', '0:27.94 · 16:59.64'];

export function TypeSection() {
  const values = useTokenValues(TYPE.map(([token]) => token));
  const size = (token: string) => values[token] ?? '';
  return (
    <section className="ds-section" id="type">
      <h2>Type</h2>
      <p>Use PP Mori where installed, with system sans as the fallback. Use monospace for timecodes and shortcut keys.</p>
      <div className="ds-card">
        {TYPE.map(([token, use, sample]) => (
          <div className="ds-row" key={token}>
            <span className="ds-token">{token}</span>
            <span className="ds-meta">{size(token)}</span>
            <span style={{ fontSize: `var(${token})`, fontWeight: token === '--fs-lg' ? 600 : 400 }}>{sample}<span className="ds-meta" style={{ marginLeft: 12 }}>{use}</span></span>
          </div>
        ))}
        <div className="ds-row">
          <span className="ds-token">{MONO[0]}</span>
          <span className="ds-meta">{size('--fs-sm')}</span>
          <span><span className="timecode">{MONO[2]}</span><span className="ds-meta" style={{ marginLeft: 12 }}>{MONO[1]}</span></span>
        </div>
      </div>
    </section>
  );
}
