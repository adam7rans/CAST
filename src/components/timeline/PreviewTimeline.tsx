import './timeline.css';
import { Icon } from '../ui/Icon';
import React from 'react';
import { type PreviewTimelineProps } from './timelineUtils';
import { ClipTrackOverlay } from './ClipTrackOverlay';
import { MusicTrackOverlay } from './MusicTrackOverlay';
import { SkipGapOverlay } from './SkipGapOverlay';
import { TimelineControls } from './TimelineControls';
import { TimelineTransport } from './TimelineTransport';
import { TimelineScrubBar } from './TimelineScrubBar';
import { WordWaveTrack } from './WordWaveTrack';
import { useAudioScrub } from './useAudioScrub';
import { useTimelineGestures } from './useTimelineGestures';
import { usePreviewTimelineState } from './usePreviewTimelineState';

export type { PreviewTimelineProps };

export const PreviewTimeline: React.FC<PreviewTimelineProps> = (props) => {
  const {
    playhead, onPlayheadChange, playing, muted, outroEnabled,
    microTimelines, clipEditingEnabled = true, musicTimelineClips = [], musicClipLabels = {},
    selectedMusicClipId = null, musicMuted = false, onToggleMusicMuted, selectedId,
    onSelectClip, onSelectMusicClip, onMusicPlayheadChange,
    skipGapsEnabled = false, skipGaps = [], skipGapsEffective = [],
    skipGapOverrides = {}, onResetSkipGap, skipGapDisabled = {}, selectedGapKey = null, onSelectGap,
    transcript, projectId, mediaKey = '', onSkipWords,
  } = props;
  // Dragging the playhead plays the audio under it, forwards or reversed (see useAudioScrub).
  const scrubRef = React.useRef<(time: number) => void>(() => {});
  const scrubbingPlayheadChange = (time: number) => { onPlayheadChange(time); scrubRef.current(time); };
  const timeline = usePreviewTimelineState({...props, onPlayheadChange: scrubbingPlayheadChange});
  scrubRef.current = useAudioScrub(projectId, mediaKey, timeline.dragKind === 'play', !playing && !muted, playhead);
  // Two-finger swipe / wheel pans; pinch or Ctrl/Cmd+wheel zooms at the cursor (only over the timeline).
  const rootRef = React.useRef<HTMLDivElement>(null);
  useTimelineGestures(rootRef, { viewStart: timeline.viewStart, viewEnd: timeline.viewEnd, setView: timeline.setViewClamped, trackRef: timeline.trackRef, onUserMove: timeline.stopFollowing });

  return (
    <div className="timeline" ref={rootRef} style={{
      display: 'flex', flexDirection: 'column', gap: 4,
      padding: '9px 16px 12px',
      borderTop: '1px solid var(--edge)', flexShrink: 0, overscrollBehavior: 'none',
    }}>
      <TimelineTransport {...props} tracks={timeline.tracks} setTracks={timeline.setTracks}
        cuts={timeline.clipCuts.length} removed={timeline.skippedSec} final={timeline.finalDur} />
      <TimelineScrubBar
        start={timeline.viewStart} span={timeline.viewSpan}
        playhead={playhead}
        playheadVisible={timeline.playheadVisible}
        visPlay={timeline.visPlay}
        onTrackDown={timeline.onTrackDown}
        onPlayheadHandleDown={timeline.onPlayheadHandleDown}
      />

      {/* range track */}
      <div
        ref={timeline.trackRef}
        onPointerDown={timeline.onTrackDown}
        style={{
          position: 'relative', height: 26, background: 'var(--inset)',
          border: '1px solid var(--edge)', borderRadius: 4,
          userSelect: 'none', cursor: 'ew-resize',
        }}
      >
        <ClipTrackOverlay
          microTimelines={microTimelines}
          selectedId={selectedId}
          selectedClip={timeline.selectedClip}
          editHandlesEnabled={clipEditingEnabled}
          outroEnabled={outroEnabled}
          pendingClipStart={timeline.pendingClipStart}
          secToPct={timeline.secToPct}
          timeAtClientX={timeline.timeAtClientX}
          onSelectClip={onSelectClip}
          onPlayheadChange={onPlayheadChange}
          setDragKind={timeline.setDragKind}
          startDrag={timeline.startDrag}
        />

        {/* skip-silence gaps */}
        {skipGapsEnabled && skipGaps.length > 0 && (
          <SkipGapOverlay
            skipGaps={skipGaps}
            skipGapsEffective={skipGapsEffective}
            skipGapOverrides={skipGapOverrides}
            skipGapDisabled={skipGapDisabled}
            selectedGapKey={selectedGapKey}
            hoverGapKey={timeline.hoverGapKey}
            onHoverGap={timeline.setHoverGapKey}
            dragKind={timeline.dragKind}
            secToPct={timeline.secToPct}
            timeAtClientX={timeline.timeAtClientX}
            onSelectGap={onSelectGap}
            onPlayheadChange={onPlayheadChange}
            startDrag={timeline.startDrag}
            onResetSkipGap={onResetSkipGap}
          />
        )}

        {/* playhead — rendered above all clip/gap layers so it's never obscured */}
        {timeline.playheadVisible && (
          <div style={{
            position: 'absolute', left: `calc(${timeline.visPlay}% - 1px)`,
            top: -11, bottom: -5, width: 2,
            background: 'var(--cream)', boxShadow: '0 0 4px #000',
            pointerEvents: 'none', zIndex: 30,
          }} />
        )}
      </div>

      {/* words track: top half of the waveform with each spoken word below it */}
      {(transcript || projectId) && (
        <WordWaveTrack
          projectId={projectId} mediaKey={mediaKey} transcript={transcript}
          viewStart={timeline.viewStart} viewEnd={timeline.viewEnd} playhead={playhead}
          cuts={skipGapsEffective} cutDisabled={skipGapDisabled} cutsEnabled={skipGapsEnabled}
          onShowWords={() => timeline.setViewClamped(playhead - 2, playhead + 6)}
          onSeek={onPlayheadChange} onSkipWords={onSkipWords}
        />
      )}

      {timeline.lanes.length > 0 && (
        <div style={{ position: 'relative' }}>
          <div
            ref={timeline.musicTrackRef}
            style={{
              position: 'relative',
              border: '1px solid var(--edge)',
              borderRadius: 4,
              overflow: 'hidden',
              background: musicMuted ? 'var(--base)' : 'var(--base)',
              opacity: musicMuted ? 0.5 : 1,
              transition: 'opacity var(--motion-fast)',
            }}
          >
            <MusicTrackOverlay
              clips={musicTimelineClips} lanes={timeline.lanes}
              clipLabels={musicClipLabels}
              selectedMusicClipId={selectedMusicClipId}
              dragKind={timeline.dragKind}
              secToPct={timeline.musicSecToPct}
              timeAtClientX={timeline.musicTimeAtClientX}
              onSelectMusicClip={(id) => {
                onSelectGap?.(null);
                onSelectMusicClip?.(id);
              }}
              onPlayheadChange={(next) => (onMusicPlayheadChange ?? onPlayheadChange)(next)}
              startDrag={timeline.startDrag}
            />
            {timeline.musicPlayheadVisible && (
              <div style={{
                position: 'absolute', left: `calc(${timeline.musicVisPlay}% - 1px)`,
                top: 0, bottom: 0, width: 2,
                background: 'var(--cream)', boxShadow: '0 0 4px #000',
                pointerEvents: 'none', zIndex: 5,
              }} />
            )}
          </div>
          {onToggleMusicMuted && (
            <button
              onClick={onToggleMusicMuted}
              title={musicMuted ? 'Unmute music tracks' : 'Mute music tracks'}
              style={{
                position: 'absolute', right: 0, top: '50%', transform: 'translateY(-50%)',
                width: 26, height: 22, padding: 0, display: 'inline-flex',
                alignItems: 'center', justifyContent: 'center',
                background: 'var(--panel)', border: `1px solid var(--edge)`,
                borderRadius: 3, cursor: 'pointer',
                color: musicMuted ? 'var(--muted)' : 'var(--text)',
                zIndex: 10,
              }}
            >
              <Icon name={musicMuted ? 'mute' : 'vol'} />
            </button>
          )}
        </div>
      )}

      {/* horizontal scroll bar */}
      <div
        ref={timeline.scrollRef}
        onPointerDown={timeline.onScrollDown}
        style={{
          position: 'relative', height: 9, background: 'var(--base)',
          border: '1px solid var(--edge)', borderRadius: 5,
          cursor: 'pointer', userSelect: 'none',
        }}
      >
        <div style={{
          position: 'absolute', left: `${timeline.scrollThumbLeftPct}%`, width: `${timeline.scrollThumbPct}%`,
          top: 0, bottom: 0,
          background: timeline.dragKind === 'scroll' ? 'var(--muted)' : 'var(--line-strong)',
          borderRadius: 5, minWidth: 18, pointerEvents: 'none',
        }} />
      </div>

      <TimelineControls controls={props} timeline={timeline} />
    </div>
  );
};
