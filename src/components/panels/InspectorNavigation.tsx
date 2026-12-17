import React from 'react';
import { InspectorIcon, type Tool } from '../ui/InspectorIcon';
import { TabBar, railStyle } from '../Tabs';
import { BackgroundPresetPicker } from './BackgroundPresetPicker';
import type { SidebarPanelProps } from './SidebarPanel.types';
import './inspector.css';

const tools: { id: Tool; label: string }[] = [
  { id: 'captions', label: 'Captions' },
  { id: 'transcript', label: 'Transcript' },
  { id: 'background', label: 'Background' },
  { id: 'video', label: 'Video' },
  { id: 'editor', label: 'Edit' },
  { id: 'audio', label: 'Audio' },
  { id: 'export', label: 'Export' },
];

export function ToolRail({
  active,
  onChange,
  audioMode = false,
}: {
  active: Tool | 'metal';
  onChange: (id: Tool) => void;
  audioMode?: boolean;
}) {
  const index = tools.findIndex((t) => t.id === active);
  return (
    <nav aria-label="Editing tools" className="tool-rail sliding-tabs" style={railStyle(index, tools.length)}>
      {tools.map(({ id, label }) => {
        const name = audioMode && id === 'video' ? 'Visualizer' : label;
        return (
          <button key={id} type="button" aria-pressed={id === active} aria-label={name} onClick={() => onChange(id)}>
            <InspectorIcon tool={id} active={id === active} />
            <span aria-hidden="true">{name}</span>
          </button>
        );
      })}
    </nav>
  );
}

export function InspectorNavigation({
  panel: p,
  info,
  setInfo,
}: {
  panel: SidebarPanelProps;
  info: boolean;
  setInfo: (open: boolean) => void;
}) {
  const active = p.mainTab === 'captions' && p.captionsSubTab === 'editor' ? 'transcript' : p.mainTab;
  function select(id: Tool) {
    if (id === 'transcript') {
      p.setMainTab('captions');
      p.setCaptionsSubTab('editor');
    } else {
      if (id === 'captions' && p.captionsSubTab === 'editor') p.setCaptionsSubTab('type');
      p.setMainTab(id);
    }
  }

  return (
    <div className="inspector-nav">
      <TabBar
        variant="folder"
        label="Inspector"
        value={info ? 'info' : 'video'}
        onChange={(v) => setInfo(v === 'info')}
        tabs={[
          { value: 'video', label: 'Video' },
          { value: 'info', label: 'Info' },
        ]}
      />
      {!info && <ToolRail active={active} onChange={select} audioMode={p.audioMode} />}
    </div>
  );
}

export function InspectorHeading({ panel: p }: { panel: SidebarPanelProps }) {
  const transcript = p.mainTab === 'captions' && p.captionsSubTab === 'editor';
  const title = transcript
    ? 'Transcript'
    : p.mainTab === 'video' && p.audioMode
      ? 'Visualizer'
      : (tools.find((t) => t.id === p.mainTab)?.label ?? 'OBS camera');
  const layer =
    p.mainTab === 'video'
      ? { on: p.videoLayerOn, change: p.setVideoLayerOn }
      : p.mainTab === 'background'
        ? { on: p.bgLayerOn, change: p.setBgLayerOn }
        : p.mainTab === 'captions' && !transcript
          ? { on: p.captionsLayerOn, change: p.setCaptionsLayerOn }
          : null;
  return (
    <div className="inspector-heading">
      <h2>{title}</h2>
      {p.mainTab === 'background' && (
        <BackgroundPresetPicker setBg={p.setBg} setBgDither={p.setBgDither} addToast={p.addToast} />
      )}
      {layer && (
        <button
          className="switch"
          type="button"
          role="switch"
          aria-label={title + ' layer'}
          aria-checked={layer.on}
          onClick={() => layer.change(!layer.on)}
        />
      )}
    </div>
  );
}

export function InspectorInfo({ panel: p }: { panel: SidebarPanelProps }) {
  const source = p.videoInfo ?? p.audioInfo;
  const seconds = Math.floor(source?.duration ?? 0);
  return (
    <div className="inspector-info">
      <h2>{p.activeProject?.name ?? 'Project info'}</h2>
      <dl>
        <dt>Source</dt>
        <dd>{source?.name ?? 'No media'}</dd>
        {p.videoInfo && (
          <>
            <dt>Resolution</dt>
            <dd>
              {p.videoInfo.w} × {p.videoInfo.h}
            </dd>
          </>
        )}
        {source && (
          <>
            <dt>Duration</dt>
            <dd>
              {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
            </dd>
          </>
        )}
        <dt>Transcript</dt>
        <dd>{p.transcriptName ?? (p.transcript ? 'Available' : 'None')}</dd>
        {p.activeProject?.videoOptimizationResult && (
          <>
            <dt>Optimized</dt>
            <dd>Black and white · {Math.round(p.activeProject.videoOptimizationResult.optimizedBytes / 1e6)} MB</dd>
          </>
        )}
        {!!p.saveStatus.at && (
          <>
            <dt>Last saved</dt>
            <dd>{new Date(p.saveStatus.at).toLocaleString()}</dd>
          </>
        )}
      </dl>
    </div>
  );
}
