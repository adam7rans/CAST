import React from 'react';
import type { SidebarPanelProps } from './SidebarPanel.types';
import { SidebarHeader } from './SidebarHeader';
import { SidebarContent } from './SidebarContent';
import { InspectorNavigation, InspectorInfo } from './InspectorNavigation';
import { useBefore } from '../ui/InterfaceComparison';

export const SidebarPanel: React.FC<SidebarPanelProps> = (props) => {
  const before = useBefore();
  const [info, setInfo] = React.useState(false);
  React.useEffect(() => setInfo(false), [before, props.activeProjectId, props.mainTab]);
  return (
    <aside className="inspector">
      <SidebarHeader {...props} />
      {!before && <InspectorNavigation panel={props} info={info} setInfo={setInfo} />}
      {!before && info && <InspectorInfo panel={props} />}
      <SidebarContent key={props.activeProjectId} {...props} />
    </aside>
  );
};
