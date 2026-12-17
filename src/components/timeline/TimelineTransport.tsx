import React from 'react';
import { Icon } from '../ui/Icon';
import { Popover } from '../ui/Popover';
import { MenuItem, Select } from '../ui/Menu';
import { PLAYBACK_RATE_STEPS } from '../../hooks/usePlayback';
import { fmt, type PreviewTimelineProps } from './timelineUtils';
import type { TrackMode } from './useTimelineWorkspace';

interface Props extends Pick<
  PreviewTimelineProps,
  | 'playing'
  | 'onTogglePlay'
  | 'playhead'
  | 'playbackRate'
  | 'onSetPlaybackRate'
  | 'muted'
  | 'onToggleMuted'
  | 'onShowAllCuts'
> {
  tracks: TrackMode;
  setTracks: (mode: TrackMode) => void;
  cuts: number;
  removed: number;
  final: number;
}

export function TimelineTransport(p: Props) {
  return (
    <div className="row transport">
      <button
        className="play"
        aria-label={p.playing ? 'Pause' : 'Play'}
        onClick={p.onTogglePlay}
        title={p.playing ? 'Pause' : 'Play'}
      >
        <Icon size={22} name={p.playing ? 'pause' : 'play'} />
      </button>
      <span className="timecode" title="Source position">
        {fmt(p.playhead)}
      </span>
      <Select
        label="Playback speed"
        value={p.playbackRate}
        options={PLAYBACK_RATE_STEPS.map((n) => ({ value: n, label: `${n}×` }))}
        onChange={(n) => p.onSetPlaybackRate?.(n)}
      />
      <button className="action quiet" title={p.muted ? 'Unmute' : 'Mute'} onClick={p.onToggleMuted}>
        <Icon name={p.muted ? 'mute' : 'vol'} size={16} />
      </button>
      <span className="muted final-time">Final {fmt(p.final)}</span>
      {p.cuts > 0 && (
        <button className="action quiet" onClick={p.onShowAllCuts}>
          {p.cuts} {p.cuts === 1 ? 'cut' : 'cuts'} · {fmt(p.removed)} removed <Icon name="chevR" />
        </button>
      )}
      <Popover
        title="Music tracks"
        className="push"
        align="right"
        above
        trigger={() => (
          <>
            <Icon name="sliders" />
            Tracks
          </>
        )}
      >
        {(['auto', 'both', 'hidden'] as const).map((mode, i) => (
          <MenuItem key={mode} checked={p.tracks === mode} onClick={() => p.setTracks(mode)}>
            {['Auto · occupied only', 'Show both', 'Hide'][i]}
          </MenuItem>
        ))}
      </Popover>
    </div>
  );
}
