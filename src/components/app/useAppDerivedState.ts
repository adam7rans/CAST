import { useEffect, useMemo } from 'react';
import type React from 'react';
import type { JumpCutGap } from '../../hooks/useJumpCuts';
import type { GuideKey, EditorMode } from '../../lib/constants';
import { GUIDES } from '../../lib/constants';
import { fitRect, isVerticalVideo } from '../../lib/layoutUtils';
import { filterTranscriptToPlayableWindow } from '../../lib/transcriptPlayback';
import { mergeTimeGaps, sourceToOutputTime } from '../../lib/timeMapping';
import { applyClipCaptionEdits, type ClipCaptionEdits, type TranscriptData } from '../../lib/transcript';
import { MICRO_TIMELINE_COLORS, type ExportParams, type MicroTimeline } from '../../lib/types';

export const FULL_EXPORT_CHUNK_SECONDS = 300;

/** Per-chunk inward trim for Full mode. Values are absolute seconds, clamped to the chunk's original tile span. */
export type FullChunkRange = { startSecond?: number; endSecond?: number };

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function sanitizeExportPrefix(name: string, fallback: string) {
  return name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || fallback;
}

interface Args {
  transcript: TranscriptData | null;
  captionClipEdits: Record<string, ClipCaptionEdits>;
  editorMode: EditorMode;
  microTimelines: MicroTimeline[];
  selectedClipId: string | null;
  selectedFullSegmentId: string | null;
  setSelectedFullSegmentId: React.Dispatch<React.SetStateAction<string | null>>;
  fullChunkOverrides: Record<string, FullChunkRange>;
  jumpCutsEnabled: boolean;
  jumpCutGapDisabled: Record<string, boolean>;
  jumpCutGapsEffective: JumpCutGap[];
  jumpCutGaps: JumpCutGap[];
  selectedGapKey: string | null;
  baseExportParams: ExportParams;
  videoInfo: { name: string; duration: number; w: number; h: number } | null;
  audioInfo: { name: string; duration: number } | null;
  playheadSecond: number;
  previewSize: { w: number; h: number };
}

export function useAppDerivedState({
  transcript,
  captionClipEdits,
  editorMode,
  microTimelines,
  selectedClipId,
  selectedFullSegmentId,
  setSelectedFullSegmentId,
  fullChunkOverrides,
  jumpCutsEnabled,
  jumpCutGapDisabled,
  jumpCutGapsEffective,
  jumpCutGaps,
  selectedGapKey,
  baseExportParams,
  videoInfo,
  audioInfo,
  playheadSecond,
  previewSize,
}: Args) {
  const selectedProjectClip = microTimelines.find((mt) => mt.id === selectedClipId) ?? null;
  const mediaDuration = videoInfo?.duration ?? audioInfo?.duration ?? baseExportParams.duration ?? 10;
  const fullExportChunks = useMemo(() => {
    if (!Number.isFinite(mediaDuration) || mediaDuration <= 0) return [];
    const chunks: MicroTimeline[] = [];
    for (let start = 0, index = 0; start < mediaDuration - 0.001; index += 1) {
      const tileStart = start;
      const tileEnd = Math.min(mediaDuration, start + FULL_EXPORT_CHUNK_SECONDS);
      const id = `full-chunk-${index + 1}`;
      // Overrides can only trim inward (never past the chunk's original tile boundaries),
      // so chunks never overlap their neighbors — independent trim leaves a gap.
      const override = fullChunkOverrides[id];
      const startSecond = clamp(override?.startSecond ?? tileStart, tileStart, tileEnd - 0.01);
      const endSecond = clamp(override?.endSecond ?? tileEnd, startSecond + 0.01, tileEnd);
      chunks.push({
        id,
        name: `Full ${index + 1}`,
        startSecond,
        endSecond,
        color: MICRO_TIMELINE_COLORS[index % MICRO_TIMELINE_COLORS.length],
      });
      start = tileEnd;
    }
    return chunks;
  }, [mediaDuration, fullChunkOverrides]);
  const selectedFullSegment = fullExportChunks.find((chunk) => chunk.id === selectedFullSegmentId) ?? null;
  const selectedTimelineSegment = editorMode === 'clips' ? selectedProjectClip : selectedFullSegment;
  const timelineSegments = editorMode === 'clips' ? microTimelines : fullExportChunks;
  const activeSkipTimeGaps = useMemo(
    () =>
      mergeTimeGaps(
        jumpCutsEnabled
          ? jumpCutGapsEffective.filter((gap) => !jumpCutGapDisabled[gap.key]).map((gap) => ({ start: gap.startMs / 1000, end: gap.endMs / 1000 }))
          : [],
      ),
    [jumpCutGapDisabled, jumpCutGapsEffective, jumpCutsEnabled],
  );
  const selectedGap = jumpCutGaps.find((gap) => gap.key === selectedGapKey) ?? null;
  const effectiveTranscript = useMemo(
    () => {
      if (!transcript || editorMode !== 'clips' || !selectedProjectClip) return transcript;
      const clipTranscript = applyClipCaptionEdits(transcript, captionClipEdits[selectedProjectClip.id]);
      return filterTranscriptToPlayableWindow(clipTranscript, {
        clipStartMs: Math.round(selectedProjectClip.startSecond * 1000),
        clipEndMs: Math.round(selectedProjectClip.endSecond * 1000),
        removedRangesMs: activeSkipTimeGaps.map((gap) => ({
          startMs: Math.round(gap.start * 1000),
          endMs: Math.round(gap.end * 1000),
        })),
      });
    },
    [activeSkipTimeGaps, captionClipEdits, editorMode, selectedProjectClip, transcript],
  );
  // Scrubbing can leave the selected clip. Keep its edited transcript for
  // export and the stopped end frame, but show source captions beyond it.
  const outsideClip = editorMode === 'clips' && selectedProjectClip &&
    (playheadSecond < selectedProjectClip.startSecond || playheadSecond > selectedProjectClip.endSecond);
  const previewTranscript = outsideClip ? transcript : effectiveTranscript;
  const activeExportParams = useMemo(() => {
    if (selectedTimelineSegment) {
      const isLastFullChunk = editorMode === 'full' && selectedTimelineSegment.id === fullExportChunks[fullExportChunks.length - 1]?.id;
      return {
        ...baseExportParams,
        startSecond: selectedTimelineSegment.startSecond,
        endSecond: selectedTimelineSegment.endSecond,
        duration: Math.max(0.01, selectedTimelineSegment.endSecond - selectedTimelineSegment.startSecond),
        outroEnabled: editorMode === 'full' ? (isLastFullChunk ? baseExportParams.outroEnabled : false) : baseExportParams.outroEnabled,
        filenamePrefix: sanitizeExportPrefix(selectedTimelineSegment.name, baseExportParams.filenamePrefix),
      };
    }
    if (editorMode === 'full') {
      return {
        ...baseExportParams,
        startSecond: 0,
        endSecond: mediaDuration,
        duration: Math.max(0.01, mediaDuration),
        filenamePrefix: sanitizeExportPrefix(`${baseExportParams.filenamePrefix}-full`, baseExportParams.filenamePrefix),
      };
    }
    return baseExportParams;
  }, [baseExportParams, editorMode, fullExportChunks, mediaDuration, selectedTimelineSegment]);
  const timelineDuration = mediaDuration + (activeExportParams.outroEnabled ? 5 : 0);
  const musicTimelineDuration = useMemo(
    () => sourceToOutputTime(mediaDuration, activeSkipTimeGaps) + (activeExportParams.outroEnabled ? 5 : 0),
    [activeExportParams.outroEnabled, activeSkipTimeGaps, mediaDuration],
  );
  const musicPlayheadSecond = useMemo(
    () => sourceToOutputTime(playheadSecond, activeSkipTimeGaps),
    [activeSkipTimeGaps, playheadSecond],
  );
  const verticalVideo = isVerticalVideo(videoInfo);
  const availableGuides = verticalVideo ? GUIDES.filter((g) => g.key !== '1920x1080') : GUIDES;
  const previewFrame = videoInfo ? fitRect(previewSize.w, previewSize.h, videoInfo.w, videoInfo.h) : { x: 0, y: 0, w: previewSize.w, h: previewSize.h };
  const frameStyle = useMemo<React.CSSProperties>(
    () => (videoInfo ? { position: 'absolute', left: previewFrame.x, top: previewFrame.y, width: previewFrame.w, height: previewFrame.h } : { position: 'absolute', inset: 0, width: '100%', height: '100%' }),
    [previewFrame, videoInfo],
  );
  const audioMode = !!audioInfo && !videoInfo;

  useEffect(() => {
    if (editorMode !== 'full') return;
    if (fullExportChunks.length === 0) {
      if (selectedFullSegmentId !== null) setSelectedFullSegmentId(null);
      return;
    }
    if (!selectedFullSegmentId || !fullExportChunks.some((chunk) => chunk.id === selectedFullSegmentId)) {
      setSelectedFullSegmentId(fullExportChunks[0].id);
    }
  }, [editorMode, fullExportChunks, selectedFullSegmentId, setSelectedFullSegmentId]);

  return {
    mediaDuration,
    fullExportChunks,
    timelineSegments,
    selectedTimelineSegment,
    selectedGap,
    effectiveTranscript,
    previewTranscript,
    activeExportParams,
    timelineDuration,
    activeSkipTimeGaps,
    musicTimelineDuration,
    musicPlayheadSecond,
    availableGuides,
    previewFrame,
    frameStyle,
    audioMode,
  };
}
