import React from 'react';
import type { MainTab } from '../../lib/constants';
import type { SidebarPanelProps } from './SidebarPanel.types';
import { useBefore } from '../ui/InterfaceComparison';
import { ProjectStatusPanel } from '../ProjectStatusPanel';
import { BackgroundPresetPicker } from './BackgroundPresetPicker';

import { ExportStatus } from '../app/exportJob';
import { TabBar } from '../Tabs';

export function SidebarHeader(p: SidebarPanelProps) {
  const before = useBefore();
  return (
    <>
      <ExportStatus />
      {p.projectStatus.kind !== 'idle' && <ProjectStatusPanel project={p.activeProject} status={p.projectStatus} />}
      {before && (p.mainTab === 'background' || p.mainTab === 'video') && (
        <div className="bar look-tabs">
          <TabBar<MainTab>
            value={p.mainTab}
            onChange={p.setMainTab}
            tabs={[
              { value: 'video', icon: p.audioMode ? 'wave' : 'film', label: p.audioMode ? 'Visualizer' : 'Video' },
              { value: 'background', icon: 'layers', label: 'Background' },
            ]}
          />
          {p.mainTab === 'background' && (
            <BackgroundPresetPicker setBg={p.setBg} setBgDither={p.setBgDither} addToast={p.addToast} />
          )}
        </div>
      )}
    </>
  );
}
