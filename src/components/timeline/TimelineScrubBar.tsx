import React from 'react';
import { fmt } from './timelineUtils';

interface Props {
  start:number; span:number;
  playhead: number;
  playheadVisible: boolean;
  /** Playhead position as a percentage of the visible range. */
  visPlay: number;
  onTrackDown: (event: React.PointerEvent<HTMLDivElement>) => void;
  onPlayheadHandleDown: (event: React.PointerEvent<HTMLDivElement>) => void;
}

/** Thin bar above the tracks with the draggable playhead knob. */
export const TimelineScrubBar: React.FC<Props> = ({ start, span, playhead, playheadVisible, visPlay, onTrackDown, onPlayheadHandleDown }) => (
  <div
    onPointerDown={onTrackDown}
    style={{
      position: 'relative', height: 20, display:'flex', justifyContent:'space-between', color:'var(--muted)', fontSize:11,
      borderRadius: 4, userSelect: 'none', cursor: 'ew-resize',
    }}
  >
    {[0,.25,.5,.75,1].map(n => <span key={n}>{fmt(start + span * n)}</span>)}
    {playheadVisible && (
      <div
        onPointerDown={onPlayheadHandleDown}
        title={`Playhead ${fmt(playhead)} — drag to scrub`}
        style={{
          position: 'absolute', left: `calc(${visPlay}% - 6px)`, top: 14, width: 12, height: 6,
          borderRadius: 999, background: 'var(--text)', boxShadow: '0 0 8px rgba(255,255,255,0.45)',
          cursor: 'grab', zIndex: 8,
        }}
      />
    )}
  </div>
);
