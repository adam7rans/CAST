import React from 'react';
import type { SidebarPanelProps } from './SidebarPanel.types';
import { SidebarHeader } from './SidebarHeader';
import { SidebarContent } from './SidebarContent';
import { InspectorNavigation, InspectorInfo } from './InspectorNavigation';

export const SidebarPanel: React.FC<SidebarPanelProps> = (props) => {
  const [info, setInfo] = React.useState(false);
  React.useEffect(() => setInfo(false), [props.activeProjectId, props.mainTab]);
  return (
    <aside className="inspector">
      <SidebarHeader {...props} />
      <InspectorNavigation panel={props} info={info} setInfo={setInfo} />
      {info && <InspectorInfo panel={props} />}
      <SidebarContent key={props.activeProjectId} {...props} />
    </aside>
  );
};
