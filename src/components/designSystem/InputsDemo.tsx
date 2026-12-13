import React, { useState } from 'react';
import { ColorInput } from '../Controls';
import { BandMeter } from '../ReactivityControls';
import { FactChips } from '../dashboard/ProjectTile';
import type { ProjectSummary } from '../../lib/projectApi.dashboard';

const Caption: React.FC<{ children: React.ReactNode }> = ({ children }) => <p className="ds-caption">{children}</p>;

const SAMPLE_PROJECT = {
  mediaType: 'video', height: 1080, hasTranscript: true, musicTrackCount: 2, musicClipCount: 5,
  cutCount: 39, exportCount: 3, processing: false, linkedFrom: null,
} as unknown as ProjectSummary;
const NO_CAPTIONS = { ...SAMPLE_PROJECT, hasTranscript: false, musicTrackCount: 0, cutCount: 0, exportCount: 0 } as ProjectSummary;

export function InputsSection() {
  const [name, setName] = useState('Clip 1');
  const [fps, setFps] = useState(30);
  const [color, setColor] = useState('#f2d1cf');
  const [notes, setNotes] = useState('0:00 Intro\n1:12 Why agents scheme\n4:30 What labs are doing');
  return (
    <section className="ds-section" id="inputs">
      <h2>Inputs and details</h2>
      <p>Fields sit on <code>--raised</code> with no border and a 6px corner. Labels go on the left in grey, values on the right.</p>
      <div className="ds-two">
        <div className="ds-inspector" style={{ width: 'auto' }}>
          <label className="field"><span>Clip name</span><input type="text" value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label className="field"><span>Frame rate (fps)</span><input type="number" value={fps} onChange={(e) => setFps(Number(e.target.value))} /></label>
          <ColorInput label="Text color" value={color} onChange={setColor} />
          <div className="cast-scroll" style={{ overflow: 'visible', padding: 0 }}>
            <details>
              <summary>Output details</summary>
              <div className="muted">1920 × 1080 · H.264 · 30 fps · clip-1_10m53s-16m05s.mp4</div>
            </details>
          </div>
        </div>
        <div className="ds-inspector" style={{ width: 'auto' }}>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={4}
            style={{ width: '100%', background: 'var(--raised)', color: 'var(--text)', border: 0, borderRadius: 'var(--radius)', padding: 10, resize: 'vertical' }} />
          <div style={{ marginTop: 16 }}>
            <BandMeter label="Bass" value={0.72} />
            <BandMeter label="Mid" value={0.41} />
            <BandMeter label="High" value={0.18} />
          </div>
        </div>
      </div>
      <Caption>Text and number <code>label.field</code> · Color <code>{'<ColorInput>'}</code> · Disclosure <code>{'<details>'}</code> · Long text <code>{'<textarea>'}</code> · Live level <code>{'<BandMeter>'}</code></Caption>
      <div className="ds-specimen column">
        <FactChips project={SAMPLE_PROJECT} />
        <FactChips project={NO_CAPTIONS} />
      </div>
      <Caption>Project facts <code>{'<FactChips>'}</code> on library cards. Red only for something missing, like captions.</Caption>
    </section>
  );
}

const GAPS: [string, string, string][] = [
  ['Two label styles', 'Inspector fields vs. slider and color rows', 'Field labels are white 13px; slider and color labels are grey 12px. Pick one.'],
  ['Crash screen buttons', 'ErrorBoundary', 'Plain browser buttons, not the shared action buttons.'],
  ['Hand-built buttons', 'Music, Video source, Import presets, Export tests', 'Inline styles that only roughly match the action buttons.'],
  ['Delete-project dialog', 'Project library', 'Built before the shared dialog; should move onto it.'],
  ['Timeline marks', 'Clips, cuts, music lanes, waveform', 'Drawn with their own translucent greys, on purpose, so they blend over the waveform.'],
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
