import React from 'react';
import { Icon } from './ui/Icon';
import { Popover } from './ui/Popover';
import { SaveConflictBanner } from './SaveConflictBanner';
import { useDashboardControl } from './app/useDashboard';
import type { SidebarPanelProps } from './panels/SidebarPanel.types';

export function ProjectBar({
  activeProject,
  videoInfo,
  audioInfo,
  saveStatus,
  busy,
}: Pick<SidebarPanelProps, 'activeProject' | 'videoInfo' | 'audioInfo' | 'saveStatus'> & { busy: boolean }) {
  const dashboard = useDashboardControl();
  const { state, at } = saveStatus;
  const failed = state === 'error' || state === 'conflict';
  const optimized = activeProject?.videoOptimizationResult;
  return (
    <>
      <button
        id="project-picker"
        className="action project"
        onClick={dashboard?.open}
        title={busy ? 'Finish or cancel the export before switching projects' : 'All projects'}
        disabled={busy}
      >
        <Icon name="grid" size={16} />
        <span>{activeProject?.name ?? 'Projects'}</span>
        <Icon name="chev" />
      </button>
      {state !== 'idle' && (
        <span
          className={failed ? 'row error' : 'row muted'}
          role="status"
          title={at ? 'Last saved ' + new Date(at).toLocaleTimeString() : undefined}
        >
          {state === 'saved' && <Icon name="check" />}
          {state === 'saved'
            ? 'Saved'
            : state === 'conflict'
              ? 'Not saving'
              : failed
                ? 'Save failed · keep this window open'
                : 'Saving…'}
        </span>
      )}
      {state === 'conflict' && <SaveConflictBanner />}
      <Popover title="Project details" trigger={() => <Icon name="info" size={16} />}>
        <span>{videoInfo?.name ?? audioInfo?.name ?? 'No media'}</span>
        {videoInfo && (
          <span>
            {videoInfo.w} × {videoInfo.h}
          </span>
        )}
        {optimized && <span>Black and white · {Math.round(optimized.optimizedBytes / 1e6)} MB</span>}
        {activeProject?.hasTranscript && <span>Transcript available</span>}
        {at && <span className="muted">Last saved {new Date(at).toLocaleTimeString()}</span>}
      </Popover>
    </>
  );
}
