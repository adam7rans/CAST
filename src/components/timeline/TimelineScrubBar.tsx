import React from 'react';
import { fmt } from './timelineUtils';

interface Props {
  start: number;
  span: number;
  playhead: number;
  playheadVisible: boolean;
  /** Playhead position as a percentage of the visible range. */
  visPlay: number;
  onTrackDown: (event: React.PointerEvent<HTMLDivElement>) => void;
  onPlayheadHandleDown: (event: React.PointerEvent<HTMLDivElement>) => void;
}

/** Thin bar above the tracks with the draggable playhead knob. */
export const TimelineScrubBar: React.FC<Props> = ({
  start,
  span,
  playhead,
  playheadVisible,
  visPlay,
  onTrackDown,
  onPlayheadHandleDown,
}) => (
  <div className="ruler" onPointerDown={onTrackDown}>
    {[0, 0.25, 0.5, 0.75, 1].map((n) => (
      <span key={n} style={{ left: n * 100 + '%' }}>
        {fmt(start + span * n)}
      </span>
    ))}
    {playheadVisible && (
      <div
        className="scrub-handle"
        onPointerDown={(e) => {
          e.stopPropagation();
          onPlayheadHandleDown(e);
        }}
        title={`Playhead ${fmt(playhead)} — drag to scrub`}
        style={{ left: visPlay + '%' }}
      />
    )}
  </div>
);
