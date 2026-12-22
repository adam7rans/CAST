import React, { useRef, useState } from 'react';
import './grid.css';
import { ProjectCard } from '../dashboard/ProjectTile';
import { DASHBOARD_CSS } from '../dashboard/dashboardStyles';
import { useFlip } from '../dashboard/useFlip';
import { MOTION } from '../../lib/designTokens';
import type { ProjectSummary } from '../../lib/projectApi.dashboard';

/** Made-up recordings in the shapes CAST meets: wide, tall, square, 4:3. */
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
const nothing = () => {};

export function GridSection() {
  const root = useRef<HTMLDivElement>(null);
  const flip = useFlip(root, true);
  const [height, setHeight] = useState(120);
  const [width, setWidth] = useState(100);
  return (
    <section className="ds-section" id="grid">
      <h2>Projects grid</h2>
      <p>
        Every card is the same height and as wide as its video’s shape, so nothing is cropped to fit. Cards glide to
        their new places when the space or the zoom changes. Titles stay on one line; hover to read a long one.
      </p>
      <style>{DASHBOARD_CSS}</style>
      <div className="grid-demo">
        <div className="grid-controls">
          <label>Zoom
            <input type="range" className="cdash-size" min={80} max={200} step={4} value={height}
              onChange={(e) => { flip(MOTION.resize); setHeight(Number(e.target.value)); }} />
          </label>
          <label>Window width
            <input type="range" className="cdash-size" min={45} max={100} value={width}
              onChange={(e) => setWidth(Number(e.target.value))} />
          </label>
        </div>
        {/* The frame stands for the app window, so it narrows along with the slider. */}
        <div ref={root} className="grid-window" style={{ width: `${width}%` }}>
          <div className="grid-bar"><span className="wordmark"><i />CAST</span>Projects</div>
          <div className="cdash-grid">
            {SAMPLES.map((p) => <ProjectCard key={p.id} project={p} height={height} onOpen={nothing} onDelete={nothing} />)}
          </div>
        </div>
      </div>
      <p className="ds-caption">
        These are the editor’s own cards and motion, with made-up recordings. Zoom changes use the resize speed and the
        snappy curve. With Reduce Motion on, cards move instantly.
      </p>
    </section>
  );
}
