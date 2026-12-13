import React from 'react';
import type { MainTab } from '../../lib/constants';
import type { SidebarPanelProps } from './SidebarPanel.types';
import { C } from '../../lib/designTokens';
import { ProjectStatusPanel } from '../ProjectStatusPanel';
import { BackgroundPresetPicker } from './BackgroundPresetPicker';

import { ExportStatus } from '../app/exportJob';
import { TabBar } from '../Tabs';

export function SidebarHeader(p: SidebarPanelProps) {
  return (
    <>
      <ExportStatus />
      {p.projectStatus.kind !== 'idle' && <ProjectStatusPanel project={p.activeProject} status={p.projectStatus} />}
      {(p.mainTab === 'background' || p.mainTab === 'video') && (
        <div className="bar">
          <TabBar<MainTab>
            value={p.mainTab}
            onChange={p.setMainTab}
            tabs={[
              { value: 'video', label: p.audioMode ? 'Visualizer' : 'Video' },
              { value: 'background', label: 'Background' },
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
