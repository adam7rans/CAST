import React, { useState } from 'react';
import './space.css';
import { useTokenValues } from './Foundations';
import { Annotated, type MarkKind } from './Annotated';
import { EXAMPLES } from './SpaceExamples';
import { PageChoice } from './PageControls';
import { useSwap } from './useSwap';

// "Used for" says where the editor uses each token today, so keep it in step with the styles.
const GROUPS: { kind: MarkKind; title: string; tokens: [string, string][] }[] = [
  { kind: 'space', title: 'Spacing', tokens: [
    ['--sp-1', 'Above a dialog’s text field'], ['--sp-2', 'Between buttons, and inside dialogs'],
    ['--sp-3', 'Menu padding'], ['--sp-4', 'Panel padding'], ['--sp-6', 'Not used in the editor yet'],
  ] },
  { kind: 'radius', title: 'Corners', tokens: [
    ['--radius-sm', 'Menu rows'], ['--radius', 'Buttons and fields'], ['--radius-lg', 'Menus and dialogs'],
  ] },
  { kind: 'height', title: 'Control heights', tokens: [
    ['--control-h-sm', 'Copy button on an error message'], ['--control-h', 'Buttons and fields'], ['--control-h-lg', 'Main button'],
  ] },
];

const Sample = ({ kind, token }: { kind: MarkKind; token: string }) => (
  <span aria-hidden="true" className={`space-sample ${kind}`}
    style={kind === 'space' ? { width: `var(${token})` } : kind === 'radius' ? { borderTopLeftRadius: `var(${token})` } : { height: `var(${token})` }} />
);

export function SpaceSection() {
  const values = useTokenValues(GROUPS.flatMap((g) => g.tokens.map(([n]) => n)));
  const { chosen, shown, choose, visible, height, content } = useSwap();
  const [guides, setGuides] = useState<'on' | 'off'>('on');
  const { Component, notes, id } = EXAMPLES[shown];
  return (
    <section className="ds-section" id="space">
      <h2>Space and shape</h2>
      <p>Spacing steps come from a 4px scale. Shared controls use three corner sizes and three control heights.</p>

      <div className="anat-tabs">
        <PageChoice label="Example" value={EXAMPLES[chosen].id} options={EXAMPLES.map((e) => [e.id, e.name])}
          onChange={(next) => choose(EXAMPLES.findIndex((e) => e.id === next))} />
      </div>
      <div className="ds-card anat">
        <div className="anat-bar">
          <div className="anat-legend">
            {GROUPS.map((g) => <span key={g.kind} className={g.kind}>{g.title}</span>)}
          </div>
          <div className="anat-switch">
            <span className="ds-meta">Guides</span>
            <PageChoice label="Guides" value={guides} options={[['on', 'On'], ['off', 'Off']]} onChange={setGuides} />
          </div>
        </div>
        <div className="anat-body" style={{ height }}>
          <div className={visible ? 'anat-fade' : 'anat-fade out'} ref={content}>
            <Annotated key={id} notes={notes} guides={guides === 'on'} values={values}><Component /></Annotated>
          </div>
        </div>
      </div>
      <p className="ds-caption">The editor’s own components with sample content. They don’t respond to clicks.</p>

      {GROUPS.map((g) => (
        <table className="space-table" key={g.kind}>
          <caption className={g.kind}>{g.title}</caption>
          <thead><tr><th><span className="sr">Sample</span></th><th>Token</th><th>Size</th><th>Used for</th></tr></thead>
          <tbody>
            {g.tokens.map(([token, use]) => (
              <tr key={token}>
                <td><Sample kind={g.kind} token={token} /></td>
                <td className="ds-token">{token}</td>
                <td>{values[token]}</td>
                <td>{use}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ))}
    </section>
  );
}
