import React from 'react';
import type { SidebarPanelProps } from './SidebarPanel.types';
import { SidebarHeader } from './SidebarHeader';
import { SidebarContent } from './SidebarContent';

export const SidebarPanel: React.FC<SidebarPanelProps> = (props) => (
  <aside className="inspector">
    <SidebarHeader {...props} />
    <SidebarContent key={props.activeProjectId} {...props} />
  </aside>
);
