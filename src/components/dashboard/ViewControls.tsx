import React from 'react';
import '../panels/inspector.css';
import './view-controls.css';
import { FilledTrack } from '../Controls';
import { TabBar } from '../Tabs';

export type DashboardView = 'grid' | 'list';

/** Thumbnail size and grid/list switch: the editor's own slider and sliding tabs. */
export function ViewControls({ view, onView, size, min, max, onSize }: {
  view: DashboardView;
  onView: (view: DashboardView) => void;
  size: number;
  min: number;
  max: number;
  onSize: (size: number) => void;
}) {
  return (
    <>
      {view === 'grid' && (
        <div className="view-size" title="Thumbnail size">
          <FilledTrack label="Thumbnail size" value={size} min={min} max={max} step={4} readOnly={false} onChange={onSize} />
        </div>
      )}
      <div className="view-switch">
        <TabBar label="View" variant="sub" value={view} onChange={onView} tabs={[
          { value: 'grid', label: '', icon: 'grid', title: 'Grid view' },
          { value: 'list', label: '', icon: 'list', title: 'List view' },
        ]} />
      </div>
    </>
  );
}
