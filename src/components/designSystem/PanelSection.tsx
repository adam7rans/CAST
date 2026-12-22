import React, { useState } from 'react';
import '../panels/inspector.css';
import './panel.css';
import { ToolRail } from '../panels/InspectorNavigation';
import { TabBar } from '../Tabs';
import { Section, Slider, Toggle } from '../Controls';
import type { Tool } from '../ui/InspectorIcon';

type Group = { title: string; sliders: [label: string, value: number, max: number][]; toggle?: string };

// Stand-in settings: enough under each tool to scroll.
const PANELS: Record<Tool, { title: string; groups: Group[] }> = {
  captions: { title: 'Captions', groups: [
    { title: 'Text', sliders: [['Size', 48, 96], ['Line height', 110, 160]] },
    { title: 'Position', sliders: [['Across', 50, 100], ['Down', 82, 100]] },
    { title: 'Effects', sliders: [['Speed', 4, 20], ['Strength', 30, 100]], toggle: 'Animate' },
  ] },
  transcript: { title: 'Transcript', groups: [
    { title: 'Line breaks', sliders: [['Words per line', 7, 14], ['Pause (ms)', 400, 2000]] },
    { title: 'Highlight', sliders: [['Fade (ms)', 150, 300]], toggle: 'Follow the playhead' },
    { title: 'Search', sliders: [['Results shown', 20, 50]] },
  ] },
  background: { title: 'Background', groups: [
    { title: 'Gradient', sliders: [['Angle', 45, 360], ['Spread', 60, 100]] },
    { title: 'Texture', sliders: [['Grain', 20, 100], ['Scale', 40, 100]], toggle: 'Animate' },
    { title: 'Dither', sliders: [['Cell size', 3, 12]] },
  ] },
  video: { title: 'Video', groups: [
    { title: 'Image', sliders: [['Brightness', 50, 100], ['Contrast', 62, 100]] },
    { title: 'Distort', sliders: [['Wave size', 33, 100], ['Wave speed', 17, 50]], toggle: 'Animate' },
    { title: 'Position', sliders: [['Scale', 100, 200], ['Rotation', 0, 360]] },
  ] },
  editor: { title: 'Edit', groups: [
    { title: 'Skip silence', sliders: [['Min gap (ms)', 300, 2000], ['Trim (ms)', 80, 500]] },
    { title: 'Skip filler words', sliders: [['Trim (ms)', 0, 500]], toggle: 'Include hedges' },
    { title: 'Mouth sounds', sliders: [['Sensitivity', 50, 100]], toggle: 'Coughs and sneezes' },
  ] },
  audio: { title: 'Audio', groups: [
    { title: 'Music', sliders: [['Volume', 40, 100], ['Fade (ms)', 600, 2000]], toggle: 'Lower under speech' },
    { title: 'Voice', sliders: [['Volume', 100, 150]] },
    { title: 'Joins', sliders: [['Blend (ms)', 12, 60]] },
  ] },
  export: { title: 'Export', groups: [
    { title: 'Current range', sliders: [['Frame rate (fps)', 30, 60], ['Quality', 80, 100]], toggle: 'Invert output' },
    { title: 'Outro', sliders: [['Length (s)', 4, 10]], toggle: 'Add outro' },
    { title: 'Range', sliders: [['Start (s)', 0, 600], ['Length (s)', 60, 600]] },
  ] },
};

function Settings({ group }: { group: Group }) {
  const [values, setValues] = useState(() => group.sliders.map(([, value]) => value));
  const [on, setOn] = useState(true);
  return (
    <Section title={group.title}>
      {group.sliders.map(([label, , max], i) => (
        <Slider key={label} label={label} value={values[i]} min={0} max={max} step={1}
          onChange={(v) => setValues((all) => all.map((old, j) => (j === i ? v : old)))} />
      ))}
      {group.toggle && <Toggle label={group.toggle} value={on} onChange={setOn} />}
    </Section>
  );
}

export function PanelSection() {
  const [tab, setTab] = useState('video');
  const [tool, setTool] = useState<Tool>('editor');
  const panel = PANELS[tool];
  return (
    <section className="ds-section" id="panel">
      <h2>Inspector panel</h2>
      <p>
        The chosen tab, the icon row and the panel share one background, so they read as one surface.
        Scroll inside the panel and its contents fade out under the icons instead of being cut off.
      </p>
      <div className="inspector ds-panel-demo">
        <div className="inspector-nav">
          <TabBar variant="folder" label="Example inspector" value={tab} onChange={setTab}
            tabs={[{ value: 'video', label: 'Video' }, { value: 'info', label: 'Info' }]} />
          {tab === 'video' && <ToolRail active={tool} onChange={(id) => setTool(id)} />}
        </div>
        {tab === 'video' ? (
          <div className="cast-scroll" key={tool} tabIndex={0} aria-label={panel.title + ' settings'}>
            <div className="inspector-heading"><h2>{panel.title}</h2></div>
            {panel.groups.map((g) => <Settings key={g.title} group={g} />)}
          </div>
        ) : (
          <div className="inspector-info">
            <h2>Studio session</h2>
            <dl><dt>Resolution</dt><dd>1920 × 1080</dd><dt>Duration</dt><dd>32:02</dd><dt>Transcript</dt><dd>Available</dd></dl>
          </div>
        )}
      </div>
      <p className="ds-caption">
        The editor’s own tabs, icon row and controls, with example settings. Colors: <code>--inspector-top</code>,{' '}
        <code>--inspector-bottom</code> and <code>--inspector-base</code>. Fade depth: <code>--scroll-fade</code>.
      </p>
    </section>
  );
}
