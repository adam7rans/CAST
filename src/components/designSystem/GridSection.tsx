import React, { useRef, useState } from 'react';
import './grid.css';
import { ProjectCard, ProjectRow } from '../dashboard/ProjectTile';
import { DASHBOARD_CSS } from '../dashboard/dashboardStyles';
import { useFlip } from '../dashboard/useFlip';
import { useEased } from '../dashboard/glide';
import { MOTION } from '../../lib/designTokens';
import type { ProjectSummary } from '../../lib/projectApi.dashboard';
import { still } from './stills';
import { FilledTrack } from '../Controls';
import { ViewControls, type DashboardView } from '../dashboard/ViewControls';
import { CastMark } from '../ui/CastMark';
import { useSmoothHeight } from './smoothHeight';

/** Sample recordings in the shapes CAST meets: wide, tall, square, 4:3. */
const sample = (id: number, name: string, width: number, height: number, durationSec: number): ProjectSummary => ({
  id: `sample-${id}`, name, width, height, durationSec,
  createdAt: '', updatedAt: new Date(Date.now() - id * 86400000).toISOString(),
  mediaType: 'video', mediaName: null, hasTranscript: false, musicTrackCount: 0, musicClipCount: 0,
  cutCount: 0, exportCount: 0, sizeBytes: 0, hasThumbnail: false, thumbnailKey: null, processing: false, linkedFrom: null,
});
const SAMPLES = [
  sample(1, 'Morning walk', 1920, 1080, 1922),
  sample(2, 'Phone clip from the train platform', 1080, 1920, 26),
  sample(3, 'Studio session', 1920, 1080, 4278),
  sample(4, 'Square teaser', 1080, 1080, 45),
  sample(5, 'Interview', 1440, 1080, 2976),
  sample(6, 'Vertical cut', 1080, 1920, 33),
  sample(7, 'Questions and answers', 1920, 1080, 3760),
];
SAMPLES.forEach((p, i) => { p.sampleThumbnail = still(i + 1); });
const nothing = () => {};

export function GridSection() {
  const root = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  useSmoothHeight(frame, root);
  const [height, setHeight] = useState(120);
  const shownHeight = useEased(height);
  const flip = useFlip(root, true, shownHeight);
  const [width, setWidth] = useState(100);
  const [view, setView] = useState<DashboardView>('grid');
  return (
    <section className="ds-section" id="grid">
      <h2>Projects grid</h2>
      <p>
        Every card is the same height and as wide as its video’s shape, so nothing is cropped to fit. Cards glide to
        their new places when the space or the card size changes. Titles stay on one line; hover to read a long one.
      </p>
      <style>{DASHBOARD_CSS}</style>
      <div className="grid-demo">
        <div className="grid-controls">
          <span>Window width</span>
          <div className="grid-width">
            <FilledTrack label="Window width" value={width} min={45} max={100} step={1} readOnly={false} onChange={setWidth} />
          </div>
        </div>
        {/* The frame stands for the app window, so it narrows along with the slider. */}
        <div ref={frame} className="grid-window" style={{ width: `${width}%` }}>
          <div ref={root} className="grid-inner">
          <div className="grid-bar">
            <span className="wordmark"><CastMark />CAST</span><span className="grid-title">Projects</span>
            <ViewControls view={view} size={height} min={80} max={200}
              onView={(next) => { if (next === view) return; flip(MOTION.view); setView(next); }}
              onSize={setHeight} />
          </div>
          {view === 'grid' ? (
            <div className="cdash-grid">
              {SAMPLES.map((p) => <ProjectCard key={p.id} project={p} height={shownHeight} onOpen={nothing} onDelete={nothing} />)}
            </div>
          ) : (
            <div className="cdash-list">
              {SAMPLES.map((p) => <ProjectRow key={p.id} project={p} onOpen={nothing} onDelete={nothing} />)}
            </div>
          )}
          </div>
        </div>
      </div>
      <p className="ds-caption">
        The editor’s own cards and controls, with stills from real recordings. The window eases to each new height.
      </p>
    </section>
  );
}
