import type React from 'react';
import type { MicroTimeline, MusicTimelineClip } from '../../lib/types';

// ── constants ─────────────────────────────────────────────────────────────────
export const HANDLE_W = 10;
export const OUTRO_DUR = 5;
export const MIN_VIEW_SEC = 0.05;

// ── utilities ─────────────────────────────────────────────────────────────────
export function clamp(v: number, mn: number, mx: number) { return Math.min(mx, Math.max(mn, v)); }

export function fmt(sec: number) {
  if (!Number.isFinite(sec) || sec < 0) sec = 0;
  sec = Math.round(sec * 100) / 100;
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

// ── types ─────────────────────────────────────────────────────────────────────
export type DragKind =
  | null
  | { kind: 'clip-start' | 'clip-end'; id: string }
  | { kind: 'music-move'; id: string; offset: number }
  | { kind: 'music-fade-in' | 'music-fade-out'; id: string }
  | { kind: 'gap-start' | 'gap-end'; key: string }
  | 'play'
  | 'scroll';

export interface PreviewTimelineProps {
  duration: number;
  playhead: number;
  onPlayheadChange: (playhead: number) => void;
  /** Transport row (Row 1). Optional — the row still renders timecode + View without them. */
  playing?: boolean;
  onTogglePlay?: () => void;
  playbackRate?: number;
  onSetPlaybackRate?: (rate: number) => void;
  muted?: boolean;
  onToggleMuted?: () => void;
  outroEnabled?: boolean;
  microTimelines: MicroTimeline[];
  timelineItemLabel?: 'clip' | 'chunk';
  clipEditingEnabled?: boolean;
  musicTimelineClips?: MusicTimelineClip[];
  musicClipLabels?: Record<string, string>;
  musicDuration?: number;
  musicPlayhead?: number;
  selectedMusicClipId?: string | null;
  legacyTracksVisible?: boolean;
  onMarkSkip?: () => void;
  onCancelSkip?: () => void;
  pendingSkip?: number | null;
  musicMuted?: boolean;
  onToggleMusicMuted?: () => void;
  selectedId: string | null;
  pendingClipStart: number | null;
  onSelectClip: (id: string | null) => void;
  onSelectMusicClip?: (id: string | null) => void;
  onMusicPlayheadChange?: (playhead: number) => void;
  onClipRangeChange?: (id: string, start: number, end: number) => void;
  onMoveMusicClip?: (id: string, start: number, trackIndex?: 0 | 1) => void;
  onAdjustMusicClipFade?: (id: string, kind: 'fadeInSecond' | 'fadeOutSecond', value: number) => void;
  onAddStart?: () => void;
  onAddEnd?: () => void;
  onCancelPending?: () => void;
  onDeleteClip?: (id: string) => void;
  onRenameClip?: (id: string, name: string) => void;
  skipGapsEnabled?: boolean;
  /** Words track: the transcript, the project (for its waveform), a key that changes with the media, and the skip action. */
  transcript?: import('../../lib/transcript').TranscriptData | null;
  projectId?: string | null;
  mediaKey?: string;
  onSkipWords?: (startMs: number, endMs: number, label: string) => void;
  /** Open the full cuts list (Editor › Cuts). */
  onShowAllCuts?: () => void;
  skipGaps?: Array<{ startMs: number; endMs: number; key: string; kind?: 'silence' | 'custom'; label?: string }>;
  /** Effective skip zones after padding is applied — drawn as bright inner stripe */
  skipGapsEffective?: Array<{ startMs: number; endMs: number; key: string; kind?: 'silence' | 'custom'; label?: string }>;
  skipGapOverrides?: Record<string, { startMs: number; endMs: number }>;
  skipGapDisabled?: Record<string, true>;
  selectedGapKey?: string | null;
  onSelectGap?: (key: string | null) => void;
  onToggleGapDisabled?: (key: string) => void;
  onAdjustSkipGap?: (key: string, startMs: number, endMs: number) => void;
  onResetSkipGap?: (key: string) => void;
}
