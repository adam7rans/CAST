import React from 'react';
import type { SidebarPanelProps } from './SidebarPanel.types';
import { ProjectStatusPanel } from '../ProjectStatusPanel';

import { ExportStatus } from '../app/exportJob';

export function SidebarHeader(p: SidebarPanelProps) {
  return (
    <>
      <ExportStatus />
      {p.projectStatus.kind !== 'idle' && <ProjectStatusPanel project={p.activeProject} status={p.projectStatus} />}
    </>
  );
}
