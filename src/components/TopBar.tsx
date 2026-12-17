import { InterfaceComparison, useBefore } from './ui/InterfaceComparison';
import { EditorialTools } from './EditorialTools';
import { FramePicker } from './FramePicker';
import React, { useRef } from 'react';
import type { MainTab } from '../lib/constants';
import type { SidebarPanelProps } from './panels/SidebarPanel.types';
import { Icon } from './ui/Icon';
import { Popover } from './ui/Popover';
import { MenuItem } from './ui/Menu';
import { ProjectBar, ProjectDetails } from './ProjectBar';
import { ShortcutsHelp } from './ShortcutsHelp';
import { TabBar } from './Tabs';

export function TopBar(p: SidebarPanelProps & { busy: boolean }) {
  const before = useBefore();
  const look = useRef<MainTab>('video');
  if (p.mainTab === 'background' || p.mainTab === 'video') look.current = p.mainTab;
  return (
    <header className="bar studio-header">
      <ShortcutsHelp />
      <div className="identity">
        <span className="wordmark">
          <i />
          CAST
        </span>
        <ProjectBar {...p} />
        {before && <ProjectDetails {...p} />}
      </div>
      {before && (
        <nav aria-label="Sections">
          <TabBar<MainTab>
            value={p.mainTab}
            onChange={p.setMainTab}
            tabs={[
              { label: 'Edit', icon: 'scissors', value: 'editor' },
              { label: 'Look', icon: 'wand', value: look.current },
              { label: 'Captions', icon: 'type', value: 'captions' },
              { label: 'Audio', icon: 'wave', value: 'audio' },
              { label: 'Export', icon: 'download', value: 'export' },
            ]}
          />
        </nav>
      )}
      <div className="studio-actions">
        {!before && <ProjectDetails {...p} />}
        <Popover
          title="Tools"
          align="right"
          trigger={() => (
            <>
              <Icon name="sliders" />
              {p.mainTab === 'metal' ? 'Camera' : 'Tools'}
            </>
          )}
        >
          {p.activeProjectId && <EditorialTools key={p.activeProjectId} project={p.activeProjectId} />}
          <MenuItem checked={p.mainTab === 'metal'} onClick={() => p.setMainTab('metal')}>
            OBS camera
          </MenuItem>
          <MenuItem
            onClick={() => {
              window.location.href = '/design-system';
            }}
          >
            Design system
          </MenuItem>
          <span className="muted">Press ? for keyboard shortcuts</span>
        </Popover>
      </div>
    </header>
  );
}

export function PreviewTools(p: SidebarPanelProps) {
  const layers = [
    { label: 'Background', on: p.bgLayerOn, set: p.setBgLayerOn },
    ...(!p.audioMode ? [{ label: 'Video', on: p.videoLayerOn, set: p.setVideoLayerOn }] : []),
    { label: 'Captions', icon: 'type', on: p.captionsLayerOn, set: p.setCaptionsLayerOn },
    ...(p.musicLibrary.length || p.musicInfo || p.musicTimelineClips.length
      ? [{ label: 'Music', on: p.musicLayerOn, set: p.setMusicLayerOn }]
      : []),
  ];
  const hidden = layers.filter((l) => !l.on).map((l) => l.label);
  return (
    <div className="bar preview-tools">
      <Popover
        title="Output layers"
        trigger={() => (
          <>
            <Icon name="layers" />
            Layers {hidden.length > 0 && <span className="truncate">· {hidden.join(', ')} off</span>}
            <Icon name="chev" />
          </>
        )}
      >
        {layers.map((l) => (
          <label className="field" key={l.label}>
            <span className="row">
              <Icon name={l.label === 'Music' ? (l.on ? 'vol' : 'mute') : l.on ? 'eye' : 'eyeOff'} />
              {l.label}
            </span>
            <input type="checkbox" checked={l.on} onChange={(e) => l.set(e.target.checked)} />
          </label>
        ))}
      </Popover>
      <InterfaceComparison />
      <FramePicker {...p} />
    </div>
  );
}
