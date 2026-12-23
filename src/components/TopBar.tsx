import { ThemeSwitch, useTheme } from './ui/theme';
import { EditorialTools } from './EditorialTools';
import { FramePicker } from './FramePicker';
import React from 'react';
import type { SidebarPanelProps } from './panels/SidebarPanel.types';
import { Icon } from './ui/Icon';
import { Popover } from './ui/Popover';
import { MenuItem } from './ui/Menu';
import { ProjectBar, ProjectDetails } from './ProjectBar';
import { ShortcutsHelp } from './ShortcutsHelp';
import { CastMark } from './ui/CastMark';

export function TopBar(p: SidebarPanelProps & { busy: boolean }) {
  const [theme, setTheme] = useTheme('cast.theme', 'dark');
  return (
    <header className="bar studio-header">
      <ShortcutsHelp />
      <div className="identity">
        <span className="wordmark">
          <CastMark />
          CAST
        </span>
        <ProjectBar {...p} />
      </div>
      <div className="studio-actions">
        <ProjectDetails {...p} />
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
          <ThemeSwitch theme={theme} onChange={setTheme} />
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
      <FramePicker {...p} />
    </div>
  );
}
