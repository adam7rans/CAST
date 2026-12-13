import React from 'react';
import { Icon } from '../ui/Icon';
import { Popover } from '../ui/Popover';
import { fmt, type PreviewTimelineProps } from './timelineUtils';
import type { usePreviewTimelineState } from './usePreviewTimelineState';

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
            <button
              key={c.id}
              data-dismiss
              className="action quiet"
              aria-pressed={clip?.id === c.id}
              onClick={() => {
                p.onSelectClip(c.id);
                p.onPlayheadChange(c.startSecond);
                t.focusClip(c);
              }}
            >
              {c.name} <span className="muted push">{fmt(c.endSecond - c.startSecond)}</span>
            </button>
          ))}
          {clip && item === 'clip' && (
            <>
              <button className="action quiet" data-dismiss onClick={() => p.onSelectClip(null)}>
                Deselect clip
              </button>
              <button
                className="action quiet"
                data-dismiss
                onClick={() => {
                  const name = window.prompt('Clip name', clip.name)?.trim();
                  if (name) p.onRenameClip?.(clip.id, name);
                }}
              >
                Rename clip
              </button>
              <button
                className="action danger"
                data-dismiss
                onClick={() => {
                  if (window.confirm('Delete “' + clip.name + '” from this project?')) p.onDeleteClip?.(clip.id);
                }}
              >
                <Icon name="trash" />
                Delete clip
              </button>
            </>
          )}
        </Popover>
      )}
      {p.onAddStart &&
        (p.pendingClipStart == null ? (
          <button className="action" onClick={p.onAddStart} title="Start clip (I)">
            <Icon name="plus" />
            Start clip
          </button>
        ) : (
          <>
            <span className="muted">{fmt(p.pendingClipStart)}</span>
            <button className="action" onClick={p.onAddEnd} title="End clip (O)">
              End clip
            </button>
            <button className="action quiet" onClick={p.onCancelPending}>
              Cancel
            </button>
          </>
        ))}
      {p.mediaKey && (
        <button className="action" onClick={p.onMarkSkip} disabled={!canFinish} title="Mark skip start or end (C)">
          <Icon name="scissors" />
          {marking ? 'End skip' : 'Skip'}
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
      <div className="row push" style={{ gap: 2 }}>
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
