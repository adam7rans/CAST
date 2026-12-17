import React, { useState } from 'react';
import { Icon } from '../ui/Icon';
import { Popover } from '../ui/Popover';
import { MenuItem, Select } from '../ui/Menu';
import { TabBar } from '../Tabs';
import { useBefore } from '../ui/InterfaceComparison';
import { Section, Slider, Toggle } from '../Controls';
import { PillToggle } from '../LayerToggle';

const Caption: React.FC<{ children: React.ReactNode }> = ({ children }) => <p className="ds-caption">{children}</p>;

export function ButtonsSection() {
  return (
    <section className="ds-section" id="buttons">
      <h2>Buttons</h2>
      <p>Four kinds. A screen has at most one primary action. Destructive actions are red and always ask first.</p>
      <div className="ds-specimen">
        <button className="action primary"><Icon name="download" />Export clip</button>
        <button className="action">Detect fillers</button>
        <button className="action quiet"><Icon name="plus" />Start clip</button>
        <button className="action danger"><Icon name="trash" />Delete clip</button>
        <button className="action" disabled>Disabled</button>
      </div>
      <Caption>Primary <code>action primary</code> · Secondary <code>action</code> · Quiet <code>action quiet</code> · Danger <code>action danger</code></Caption>
    </section>
  );
}

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];

export function MenusSection() {
  const [speed, setSpeed] = useState(1);
  const [profile, setProfile] = useState('web');
  const [tracks, setTracks] = useState<'auto' | 'both' | 'hidden'>('auto');
  return (
    <section className="ds-section" id="menus">
      <h2>Dropdowns and menus</h2>
      <p>Every list of choices is the same menu. The current choice has a checkmark. Hover or arrow keys give a soft grey fill. No blue highlight, no side bar. Try them.</p>
      <div className="ds-specimen">
        <Select label="Playback speed" value={speed} onChange={setSpeed}
          options={SPEEDS.map((n) => ({ value: n, label: `${n}×` }))} />
        <Select label="Export profile" value={profile} onChange={setProfile}
          options={[{ value: 'web', label: 'YouTube' }, { value: 'master', label: 'Master (RAW)' }]} />
        <Select label="Add shader" value={null} placeholder="+ Add shader…" onChange={() => {}}
          options={[{ value: 'rez', label: 'Rez', hint: 'Pixel grid' }, { value: 'dither', label: 'Dither', hint: 'Ordered dots' }]} />
        <Popover title="Music tracks" trigger={() => <><Icon name="sliders" />Tracks</>}>
          {(['auto', 'both', 'hidden'] as const).map((m, i) => (
            <MenuItem key={m} checked={tracks === m} onClick={() => setTracks(m)}>
              {['Auto · occupied only', 'Show both', 'Hide'][i]}
            </MenuItem>
          ))}
        </Popover>
        <Popover title="Clips" trigger={() => <>Clip 1<Icon name="chev" /></>}>
          <MenuItem checked hint="4:34" onClick={() => {}}>Clip 1</MenuItem>
          <MenuItem checked={false} hint="2:10" onClick={() => {}}>Clip 2</MenuItem>
          <div className="menu-sep" />
          <MenuItem onClick={() => {}}>Rename clip</MenuItem>
          <MenuItem danger onClick={() => {}}>Delete clip</MenuItem>
        </Popover>
      </div>
      <Caption>Dropdown <code>{'<Select>'}</code> · Menu rows <code>{'<MenuItem>'}</code> inside <code>{'<Popover>'}</code> · Divider <code>menu-sep</code></Caption>
    </section>
  );
}

export function ControlsSection() {
  const before = useBefore();
  const [tab, setTab] = useState('style');
  const [choice, setChoice] = useState('line');
  const [chips, setChips] = useState({ um: true, like: true, hedges: false });
  const [crop, setCrop] = useState(true);
  const [on, setOn] = useState(true);
  const [gap, setGap] = useState(300);
  return (
    <section className="ds-section" id="controls">
      <h2>Tabs, chips, switches and sliders</h2>
      <p>A sliding highlight marks the active panel. An outline and a tinted fill mark a selected value.</p>
      <div className="ds-specimen column">
        <TabBar label="Caption controls" variant="sub" value={tab} onChange={setTab} tabs={[
          { value: 'style', label: 'Style' }, { value: 'position', label: 'Position' }, { value: 'effects', label: 'Effects' },
        ]} />
        {!before && <TabBar label="Caption type" variant="choice" value={choice} onChange={setChoice} tabs={[
          { value: 'line', label: 'Lines' }, { value: 'word', label: 'Word' },
        ]} />}
        <div className="row">
          {(Object.keys(chips) as (keyof typeof chips)[]).map((k) => (
            <PillToggle key={k} label={k === 'um' ? 'um / uh' : k} on={chips[k]} onClick={() => setChips({ ...chips, [k]: !chips[k] })} />
          ))}
        </div>
      </div>
      <Caption>Tabs <code>{'<TabBar>'}</code> · Toggle chips <code>{'<PillToggle>'}</code> (an <code>action quiet</code> with <code>aria-pressed</code>)</Caption>
      <div className="ds-inspector">
        <Section title="Skip silence" help="Removes pauses longer than the gap." enabled={on} onToggle={setOn}>
          <Slider label="Min gap (ms)" value={gap} min={0} max={2000} step={10} onChange={setGap} />
        </Section>
        <Toggle label="Crop output" value={crop} onChange={setCrop} />
      </div>
      <Caption>Inspector section <code>{'<Section>'}</code> with ⓘ help and switch · Slider row <code>{'<Slider>'}</code> · Field switch <code>{'<Toggle>'}</code></Caption>
    </section>
  );
}

export function StatesSection() {
  return (
    <section className="ds-section" id="states">
      <h2>States</h2>
      <p>The same states everywhere. A mouse click never leaves a ring. Keyboard focus shows a thin grey one.</p>
      <div className="ds-specimen">
        <button className="action quiet">Rest</button>
        <button className="action quiet" style={{ background: 'var(--hover)', color: 'var(--text)' }}>Hover</button>
        <button className="action quiet" aria-pressed>Selected</button>
        <button className="action quiet ds-fake-focus">Keyboard focus</button>
        <button className="action quiet" disabled>Disabled</button>
        <button className="action danger">Danger</button>
      </div>
      <Caption>Press Tab on this page to see real keyboard focus move through the controls.</Caption>
    </section>
  );
}
