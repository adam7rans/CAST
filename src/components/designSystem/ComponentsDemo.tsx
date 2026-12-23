import React, { useState } from 'react';
import { Icon } from '../ui/Icon';
import { Popover } from '../ui/Popover';
import { MenuItem, Select } from '../ui/Menu';
import { TabBar } from '../Tabs';
import { Section, Slider, Toggle } from '../Controls';
import { PillToggle } from '../LayerToggle';

const KINDS: [name: string, kind: string, icon: 'download' | 'plus' | 'trash' | null, label: string][] = [
  ['Primary', 'primary', 'download', 'Export clip'], ['Secondary', '', null, 'Detect fillers'],
  ['Quiet', 'quiet', 'plus', 'Start clip'], ['Danger', 'danger', 'trash', 'Delete clip'],
];

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];

const Caption: React.FC<{ children: React.ReactNode }> = ({ children }) => <p className="ds-caption">{children}</p>;

/** The dropdown's row: the real <Select> under Rest, then still copies of its button. */
function DropdownRow() {
  const [speed, setSpeed] = useState(1);
  return (
    <tr>
      <th scope="row">Dropdown</th>
      <td><Select label="Playback speed" value={speed} onChange={setSpeed} options={SPEEDS.map((n) => ({ value: n, label: `${n}×` }))} /></td>
      {['ds-hover', 'ds-fake-focus', ''].map((state, i) => (
        <td key={i}>
          <button className={`action select-trigger ds-held ${state}`} tabIndex={-1} aria-hidden="true" disabled={i === 2}>
            <span>{speed}×</span><Icon name="chev" size={12} />
          </button>
        </td>
      ))}
    </tr>
  );
}

export function ButtonsSection() {
  return (
    <section className="ds-section" id="buttons">
      <h2>Buttons</h2>
      <p>Four kinds of action, and a dropdown that opens a list. A screen has at most one primary action. Destructive actions are red and always ask first.</p>
      <div className="ds-specimen ds-states">
        <table>
          <thead><tr><td />{['Rest', 'Hover', 'Keyboard focus', 'Disabled'].map((state) => <th key={state} scope="col">{state}</th>)}</tr></thead>
          <tbody>
            {KINDS.map(([name, kind, icon, label]) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                <td><button className={'action ' + kind}>{icon && <Icon name={icon} />}{label}</button></td>
                {/* The other states are held still to be compared; the one under Rest is live. */}
                {['ds-hover', 'ds-fake-focus', ''].map((state, i) => (
                  <td key={i}>
                    <button className={`action ${kind} ds-held ${state}`} tabIndex={-1} aria-hidden="true" disabled={i === 2}>
                      {icon && <Icon name={icon} />}{label}
                    </button>
                  </td>
                ))}
              </tr>
            ))}
            <DropdownRow />
          </tbody>
        </table>
      </div>
      <Caption>Primary <code>action primary</code> · Secondary <code>action</code> · Quiet <code>action quiet</code> · Danger <code>action danger</code> · Dropdown <code>{'<Select>'}</code>. Press Tab to see the focus ring.</Caption>
    </section>
  );
}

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
  const [choice, setChoice] = useState('line');
  const [chips, setChips] = useState({ um: true, like: true, hedges: false });
  const [crop, setCrop] = useState(true);
  const [on, setOn] = useState(true);
  const [gap, setGap] = useState(300);
  return (
    <section className="ds-section" id="controls">
      <h2>Choices, chips, switches and sliders</h2>
      <p>These change a setting. An outline and a tinted fill mark the chosen value, and a filled chip is switched on.</p>
      <div className="ds-specimen column narrow">
        <TabBar label="Caption type" variant="choice" value={choice} onChange={setChoice} tabs={[
          { value: 'line', label: 'Lines' }, { value: 'word', label: 'Word' },
        ]} />
        <div className="row">
          {(Object.keys(chips) as (keyof typeof chips)[]).map((k) => (
            <PillToggle key={k} label={k === 'um' ? 'um / uh' : k} on={chips[k]} onClick={() => setChips({ ...chips, [k]: !chips[k] })} />
          ))}
        </div>
      </div>
      <Caption>Choice <code>{'<TabBar variant="choice">'}</code> · Toggle chips <code>{'<PillToggle>'}</code> (an <code>action quiet</code> with <code>aria-pressed</code>)</Caption>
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
