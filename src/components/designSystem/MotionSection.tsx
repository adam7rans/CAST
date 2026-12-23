import React, { useRef, useState } from 'react';
import './motion.css';
import { PageChoice } from './PageControls';
import { StatusToast, type Toast } from '../StatusToast';
import { Toggle } from '../Controls';
import { still } from './stills';
import { useFlip } from '../dashboard/useFlip';
import { MOTION } from '../../lib/designTokens';

/* Live motion specimens. CSS timings mirror tokens.css; layout timings are read from MOTION. */
const SPEEDS: [string, string, string][] = [
  ['--motion-fast', '160 ms', 'Switches, hover, toasts, tooltips'],
  ['--motion-base', '200 ms', 'Tab highlight and tab text'],
  ['MOTION.resize', `${MOTION.resize * 1000} ms`, 'Cards and panels changing size'],
  ['MOTION.view', `${MOTION.view * 1000} ms`, 'Switching between grid and list'],
];
const CURVES: [string, string, string][] = [
  ['--ease', 'ease', 'Small state changes'],
  ['--ease-slide', 'ease-in-out', 'Something sliding between two places'],
  ['MOTION.snap', 'snappy', 'Layout moves: quick start, soft landing'],
];

const CLIPS = [
  { id: 'a', name: 'Intro', length: '1:12', still: 1 },
  { id: 'b', name: 'Why it matters', length: '3:18', still: 3 },
  { id: 'c', name: 'Questions', length: '2:10', still: 5 },
];

function LayoutDemo() {
  const root = useRef<HTMLDivElement>(null);
  const flip = useFlip(root);
  const [view, setView] = useState<'grid' | 'list'>('grid');
  return (
    <div className="ds-specimen column">
      <PageChoice label="Layout" value={view} options={[['grid', 'Grid'], ['list', 'List']]}
        onChange={(next) => { if (next === view) return; flip(MOTION.view); setView(next); }} />
      <div ref={root} className="ds-flip" data-view={view}>
        {CLIPS.map((clip) => (
          <div className="ds-flip-item" key={clip.id}>
            <img className="ds-flip-thumb" src={still(clip.still)} alt="" data-flip={`t:${clip.id}`} />
            <div data-flip={`n:${clip.id}`} data-flip-move="">
              <div>{clip.name}</div>
              <div className="ds-meta">{clip.length}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function MotionSection() {
  const [on, setOn] = useState(true);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const next = useRef(0);
  return (
    <section className="ds-section" id="motion">
      <h2>Motion</h2>
      <p>Motion shows where something went or what changed. Transitions use four named speeds and three curves. With Reduce Motion on, these changes happen instantly.</p>
      <div className="ds-card" style={{ marginBottom: 'var(--sp-4)' }}>
        {[...SPEEDS, ...CURVES].map(([token, value, use]) => (
          <div className="ds-row" key={token}>
            <span className="ds-token">{token}</span>
            <span className="ds-meta">{value}</span>
            <span className="muted">{use}</span>
          </div>
        ))}
      </div>
      <LayoutDemo />
      <p className="ds-caption">Grid and list use the view speed and the snappy curve. Thumbnails travel and resize; text moves without stretching.</p>
      <div className="ds-motion-pair">
        <div>
          <div className="ds-specimen column">
            <Toggle label="Sample switch" value={on} onChange={setOn} />
          </div>
          <p className="ds-caption">The switch knob moves at fast speed.</p>
        </div>
        <div>
          <div className="ds-stage">
            <button type="button" className="page-button" onClick={() => setToasts((t) => [...t.slice(-1), { id: ++next.current, type: 'success', message: 'Saved preset “Tight focus”.' }])}>
              Show a toast
            </button>
            <StatusToast toasts={toasts} onDismiss={(id) => setToasts((t) => t.filter((x) => x.id !== id))} />
          </div>
          <p className="ds-caption">A toast rises 8px and fades in at fast speed. A success message closes itself after 4 seconds.</p>
        </div>
      </div>
    </section>
  );
}
