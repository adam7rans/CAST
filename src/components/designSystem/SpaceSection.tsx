import React from 'react';
import './space.css';
import { useTokenValues } from './Foundations';
import { Icon } from '../ui/Icon';

const GROUPS: { title: string; tokens: [string, string][] }[] = [
  { title: 'Spacing', tokens: [
    ['--sp-1', 'Icon to label'], ['--sp-2', 'Between controls'], ['--sp-3', 'Popover padding'],
    ['--sp-4', 'Panel padding'], ['--sp-6', 'Between groups'],
  ] },
  { title: 'Corners', tokens: [
    ['--radius-sm', 'Menu rows, chips'], ['--radius', 'Buttons, fields'], ['--radius-lg', 'Popovers, cards'],
  ] },
  { title: 'Control heights', tokens: [
    ['--control-h-sm', 'Timeline tools'], ['--control-h', 'Default'], ['--control-h-lg', 'Primary action'],
  ] },
];

/** A highlighted gap, sized by the token it stands for. */
const Gap = ({ size, across }: { size: string; across?: boolean }) => (
  <span aria-hidden="true" className="anat-gap" style={across ? { width: `var(${size})` } : { height: `var(${size})` }} />
);

/** One horizontal slice of the sample panel, with the labels that belong to it. */
function Line({ part, labels = [], children }: { part: string; labels?: [string, string][]; children?: React.ReactNode }) {
  return (
    <div className="anat-line">
      <div className={`anat-slice ${part}`}>{children}</div>
      <div className={labels.length ? 'anat-labels' : undefined}>
        {labels.map(([token, text]) => (
          <div key={token}><span className="ds-token">{token}</span><span className="ds-meta">{text}</span></div>
        ))}
      </div>
    </div>
  );
}

export function SpaceSection() {
  const values = useTokenValues(GROUPS.flatMap((g) => g.tokens.map(([n]) => n)));
  const say = (token: string, use: string): [string, string] => [token, `${values[token] ?? ''} ${use}`];
  return (
    <section className="ds-section" id="space">
      <h2>Space and shape</h2>
      <p>Spacing steps come from a 4px scale. Shared controls use three corner sizes and three control heights.</p>
      {/* A picture of the measurements, not a working panel: inert keeps it out of the tab order. */}
      <div className="ds-card anat" {...{ inert: '' }}>
        <Line part="top" labels={[say('--sp-4', 'panel padding'), say('--radius-lg', 'corners')]}>
          <Gap size="--sp-4" />
        </Line>
        <Line part="body" labels={[say('--sp-1', 'icon to label')]}>
          <div className="anat-row title"><Icon name="scissors" /><Gap size="--sp-1" across />Skip silence</div>
        </Line>
        <Line part="body"><div style={{ height: 'var(--sp-3)' }} /></Line>
        <Line part="body" labels={[say('--sp-2', 'between buttons'), say('--radius', 'corners'), say('--control-h', 'tall')]}>
          <div className="anat-row">
            <button className="action">um / uh</button><Gap size="--sp-2" across /><button className="action">like</button>
          </div>
        </Line>
        <Line part="body" labels={[say('--sp-6', 'between groups')]}><Gap size="--sp-6" /></Line>
        <Line part="body"><div className="anat-pop first"><Gap size="--sp-3" /></div></Line>
        <Line part="body" labels={[say('--radius-sm', 'menu rows'), say('--sp-3', 'popover padding')]}>
          <div className="anat-pop"><div className="anat-item">Clear filler cuts</div></div>
        </Line>
        <Line part="body"><div className="anat-pop last"><Gap size="--sp-3" /></div></Line>
        <Line part="bottom"><div style={{ height: 'var(--sp-4)' }} /></Line>
      </div>
      <div className="ds-values">
        {GROUPS.map((g) => (
          <div key={g.title}>
            <div className="muted">{g.title}</div>
            {g.tokens.map(([token, use]) => (
              <div className="ds-value" key={token}>
                <span className="ds-token">{token}</span>
                <span className="ds-meta">{values[token]} · {use}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
