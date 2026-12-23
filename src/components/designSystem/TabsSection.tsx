import React, { useState } from 'react';
import '../panels/inspector.css';
import './panel.css';
import { ToolRail } from '../panels/InspectorNavigation';
import { TabBar } from '../Tabs';
import type { Tool } from '../ui/InspectorIcon';

/* The editor's three levels of tabs, outermost first. */
export function TabsSection() {
  const [panel, setPanel] = useState('video');
  const [tool, setTool] = useState<Tool>('editor');
  const [sub, setSub] = useState('style');
  return (
    <section className="ds-section" id="tabs">
      <h2>Tabs</h2>
      <p>Tabs change what you see. Buttons do something. The editor has three levels of tabs, and a sliding highlight marks where you are.</p>
      <div className="inspector ds-tabs-demo">
        <p className="ds-meta">Panel tabs</p>
        <div className="inspector-nav">
          <TabBar variant="folder" label="Example panel" value={panel} onChange={setPanel}
            tabs={[{ value: 'video', label: 'Video' }, { value: 'info', label: 'Info' }]} />
        </div>
        <p className="ds-meta">Icon tabs</p>
        <div className="inspector-nav"><ToolRail active={tool} onChange={setTool} /></div>
        <p className="ds-meta">Section tabs</p>
        <div className="inspector-nav">
          <TabBar label="Caption controls" variant="sub" value={sub} onChange={setSub} tabs={[
            { value: 'style', label: 'Style' }, { value: 'position', label: 'Position' }, { value: 'effects', label: 'Effects' },
          ]} />
        </div>
      </div>
      <p className="ds-caption">
        Panel and section tabs <code>{'<TabBar>'}</code> · Icon tabs <code>{'<ToolRail>'}</code>. Hover an icon to see its name.
      </p>
    </section>
  );
}
