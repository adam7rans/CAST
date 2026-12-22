import React from 'react';
import { Icon } from './ui/Icon';
import { Popover } from './ui/Popover';
import { SaveConflictBanner } from './SaveConflictBanner';
import { useDashboardControl } from './app/useDashboard';
import type { SidebarPanelProps } from './panels/SidebarPanel.types';

export function ProjectBar({ activeProject, busy }: Pick<SidebarPanelProps, 'activeProject'> & { busy: boolean }) {
  const dashboard = useDashboardControl();
  return (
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
  );
}

export function ProjectDetails({
  saveStatus,
}: Pick<SidebarPanelProps, 'saveStatus'>) {
  const { state, at } = saveStatus;
  const failed = state === 'error' || state === 'conflict';
  return (
    <>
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
    </>
  );
}
