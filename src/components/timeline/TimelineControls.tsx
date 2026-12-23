import React from 'react';
import { Icon } from '../ui/Icon';
import { Popover } from '../ui/Popover';
import { MenuItem } from '../ui/Menu';
import { fmt, type PreviewTimelineProps } from './timelineUtils';
import type { usePreviewTimelineState } from './usePreviewTimelineState';
import { confirmDialog, promptDialog } from '../ui/Dialog';

interface Props {
  controls: PreviewTimelineProps;
  timeline: ReturnType<typeof usePreviewTimelineState>;
}

export function TimelineControls({ controls: p, timeline: t }: Props) {
  const clip = t.selectedClip;
  const item = p.timelineItemLabel ?? 'clip';
  const gap =
    p.skipGapsEnabled && p.selectedGapKey && p.skipGaps?.some((g) => g.key === p.selectedGapKey)
      ? p.selectedGapKey
      : null;
  const marking = p.pendingSkip != null;
  const canFinish = !marking || Math.abs(p.playhead * 1000 - p.pendingSkip!) >= 20;

  return (
    <div className="timeline-tools">
      {p.microTimelines.length > 0 && (
        <Popover
          title={item === 'clip' ? 'Clips' : 'Parts'}
          above
          trigger={() => (
            <>
              <span className="truncate" style={{ maxWidth: 135 }}>
                {clip?.name ?? 'Select clip'}
              </span>
              <Icon name="chev" />
            </>
          )}
        >
          {p.microTimelines.map((c) => (
            <MenuItem
              key={c.id}
              checked={clip?.id === c.id}
              hint={fmt(c.endSecond - c.startSecond)}
              onClick={() => {
                p.onSelectClip(c.id);
                p.onPlayheadChange(c.startSecond);
                t.focusClip(c);
              }}
            >
              {c.name}
            </MenuItem>
          ))}
          {clip && item === 'clip' && (
            <>
              <div className="menu-sep" />
              <MenuItem onClick={() => p.onSelectClip(null)}>Deselect clip</MenuItem>
              <MenuItem
                onClick={() => {
                  void promptDialog({ title: 'Rename clip', label: 'Clip name', defaultValue: clip.name, confirmLabel: 'Rename', done: (name) => `Renamed to “${name}”.` })
                    .then((name) => name && p.onRenameClip?.(clip.id, name));
                }}
              >
                Rename clip
              </MenuItem>
              <MenuItem
                danger
                onClick={() => {
                  void confirmDialog({ title: `Delete “${clip.name}”?`, message: 'Removes this clip from the project. Undo (Cmd+Z) brings it back.', confirmLabel: 'Delete clip', danger: true, done: `Deleted “${clip.name}”. Cmd+Z brings it back.` })
                    .then((ok) => ok && p.onDeleteClip?.(clip.id));
                }}
              >
                Delete clip
              </MenuItem>
            </>
          )}
        </Popover>
      )}
      {p.onAddStart &&
        (p.pendingClipStart == null ? (
          <button className="action" onClick={p.onAddStart} title="Start clip (I)">
            <Icon name="plus" />
            Start clip <kbd>I</kbd>
          </button>
        ) : (
          <>
            <span className="muted">{fmt(p.pendingClipStart)}</span>
            <button className="action" onClick={p.onAddEnd} title="End clip (O)">
              End clip <kbd>O</kbd>
            </button>
            <button className="action quiet" onClick={p.onCancelPending}>
              Cancel
            </button>
          </>
        ))}
      {p.mediaKey && (
        <button className="action" onClick={p.onMarkSkip} disabled={!canFinish} title="Mark skip start or end (C)">
          <Icon name="scissors" />
          {marking ? 'End skip' : 'Skip'} <kbd>C</kbd>
        </button>
      )}
      {marking && (
        <button className="action quiet" onClick={p.onCancelSkip}>
          Cancel skip
        </button>
      )}
      {gap && (
        <button className="action" onClick={() => p.onToggleGapDisabled?.(gap)}>
          {p.skipGapDisabled?.[gap] ? 'Skip in video' : 'Keep in video'}
        </button>
      )}
      <div className="row push zoom-tools">
        {clip && (
          <button className="action quiet" onClick={() => t.focusClip(clip)} title={'Focus ' + item}>
            <Icon name="target" />
            Focus
          </button>
        )}
        <button className="action quiet" onClick={t.zoomOut} title="Zoom out (−)">
          <Icon name="zoomOut" size={16} />
        </button>
        <button className="action quiet" onClick={t.zoomIn} title="Zoom in (+)">
          <Icon name="zoomIn" size={16} />
        </button>
        <button className="action quiet" onClick={t.resetView} title="Fit full timeline">
          Fit
        </button>
        <button
          className="action quiet"
          aria-pressed={t.followPlayhead}
          onClick={() => t.setFollowPlayhead((v) => !v)}
          title="Follow playhead"
        >
          <Icon name="follow" />
          Follow
        </button>
      </div>
    </div>
  );
}
