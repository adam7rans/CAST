import React, { useState } from 'react';
import { ColorInput } from '../Controls';
import { FactChips } from '../dashboard/ProjectTile';
import type { ProjectSummary } from '../../lib/projectApi.dashboard';
import { NumberField } from '../ui/NumberField';
import { Disclosure } from '../ui/Disclosure';

const Caption: React.FC<{ children: React.ReactNode }> = ({ children }) => <p className="ds-caption">{children}</p>;

const EDITED = {
  mediaType: 'video', height: 1080, hasTranscript: true, musicTrackCount: 2, musicClipCount: 5,
  cutCount: 39, exportCount: 3, processing: false, linkedFrom: null,
} as unknown as ProjectSummary;
// Just imported from a phone: nothing done yet, and no captions.
const NEW_IMPORT = { ...EDITED, height: 720, hasTranscript: false, musicTrackCount: 0, musicClipCount: 0, cutCount: 0, exportCount: 0 } as ProjectSummary;

export function InputsSection() {
  const [name, setName] = useState('Clip 1');
  const [fps, setFps] = useState(30);
  const [color, setColor] = useState('#f2d1cf');
  const [notes, setNotes] = useState('0:00 Intro\n1:12 Why agents scheme\n4:30 What labs are doing');
  return (
    <section className="ds-section" id="inputs">
      <h2>Inputs and details</h2>
      <p>Inputs are fields you type or pick into: the label sits on the left, and each field is only as wide as what it holds. Details are facts shown rather than edited.</p>
      <div className="ds-two ds-inputs">
        <div>
          <h3 className="ds-subhead">Inputs</h3>
          <div className="ds-inspector ds-form">
            <label className="field"><span>Clip name</span><input type="text" value={name} onChange={(e) => setName(e.target.value)} /></label>
            <label className="field"><span>Frame rate (fps)</span><NumberField icon="film" label="Frame rate (fps)" value={fps} min={1} max={120} onChange={setFps} /></label>
            <ColorInput label="Text color" value={color} onChange={setColor} />
            <label className="field ds-stacked"><span>Chapters</span><textarea className="ds-textarea" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} /></label>
          </div>
          <Caption>Text <code>label.field</code> · Number <code>{'<NumberField>'}</code>: drag its icon · Color <code>{'<ColorInput>'}</code> · Long text <code>{'<textarea>'}</code></Caption>
        </div>
        <div>
          <h3 className="ds-subhead">Details</h3>
          <div className="ds-inspector ds-form ds-details">
            <div className="ds-facts"><span>Edited project</span><FactChips project={EDITED} /></div>
            <div className="ds-facts"><span>New import</span><FactChips project={NEW_IMPORT} /></div>
            <Disclosure title="Output details">
              <div className="muted">1920 × 1080 · H.264 · 30 fps · sample-clip.mp4</div>
            </Disclosure>
          </div>
          <Caption>Project facts <code>{'<FactChips>'}</code>, red only when something is missing · More on request <code>{'<Disclosure>'}</code></Caption>
        </div>
      </div>
    </section>
  );
}

const GAPS: [string, string, string][] = [
  ['Hand-set layout', 'About 390 inline style blocks across the panels', 'They use tokens but repeat spacing and layout by hand. Move repeated patterns into classes as each panel is next touched.'],
];

export function GapsSection() {
  return (
    <section className="ds-section" id="gaps">
      <h2>Not on the system yet</h2>
      <p>What a full sweep of the app turned up that still looks or behaves its own way.</p>
      <div className="ds-card">
        {GAPS.map(([what, where, why]) => (
          <div className="ds-row" key={what} style={{ gridTemplateColumns: '200px minmax(0,1fr)' }}>
            <span>{what}</span>
            <span><span className="muted">{why}</span><div className="ds-meta">{where}</div></span>
          </div>
        ))}
      </div>
    </section>
  );
}
