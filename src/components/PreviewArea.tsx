import React from 'react';
import type { CaptionMode, TranscriptData } from '../lib/transcript';
import type { AudioVisualizerParams, CaptionStyle, CaptionShaderParams, CompositionMode, ExportParams, VideoShaderParams } from '../lib/types';
import { resolveExportRange, guideRectInVideoFrame } from '../lib/layoutUtils';
import { CAPTION_REFERENCE_WIDTH } from '../lib/captionCanvas';
import type { GUIDES } from '../lib/constants';
import { ShaderCaptions } from './ShaderCaptions';
import { OutroOverlay } from './OutroOverlay';
import { GradientGuideOverlay } from './GradientGuideOverlay';
import { gradientView, guideStage, stageFromGradientView } from '../lib/pipeline/gradientStage';
import { StatusToast, type Toast } from './StatusToast';
import { PlayPauseFlash, useClickToPlay } from './preview/clickToPlay';
import { useRoundedCorners } from './preview/roundedCorners';

interface Props {
  previewWrapRef: React.Ref<HTMLDivElement>;
  bgCanvasRef: React.Ref<HTMLCanvasElement>;
  videoCanvasRef: React.Ref<HTMLCanvasElement>;
  visualizerCanvasRef: React.Ref<HTMLCanvasElement>;
  frameStyle: React.CSSProperties;
  bgLayerOn: boolean;
  bgOffMode: 'grid' | 'color';
  bgOffColor: string;
  videoLayerOn: boolean;
  vid: VideoShaderParams;
  setVid: React.Dispatch<React.SetStateAction<VideoShaderParams>>;
  captionsLayerOn: boolean;
  audioMode: boolean;
  compositionMode: CompositionMode;
  visualizer: AudioVisualizerParams;
  activeGuide: string | null;
  cropToGuide: boolean;
  availableGuides: readonly { key: string; w: number; h: number; label: string }[];
  previewFrame: { x: number; y: number; w: number; h: number };
  videoInfo: { name: string; duration: number; w: number; h: number } | null;
  audioInfo: { name: string; duration: number } | null;
  transcript: TranscriptData | null;
  captionMode: CaptionMode;
  captionStyle: CaptionStyle;
  captionShader: CaptionShaderParams;
  mediaElRef: React.MutableRefObject<HTMLMediaElement | null>;
  playheadSecond: number;
  playbackStartMs: number | undefined;
  activeExportParams: ExportParams;
  toasts: Toast[];
  onDismissToast: (id: number) => void;
  onDrop: React.DragEventHandler<HTMLDivElement>;
  playing: boolean;
  onTogglePlay: () => void;
}

export const PreviewArea: React.FC<Props> = ({
  previewWrapRef, bgCanvasRef, videoCanvasRef, visualizerCanvasRef, frameStyle,
  bgLayerOn, bgOffMode, bgOffColor, videoLayerOn, captionsLayerOn, audioMode,
  compositionMode, visualizer,
  vid, setVid,
  activeGuide, cropToGuide, availableGuides, previewFrame,
  videoInfo, audioInfo, transcript,
  captionMode, captionStyle, captionShader,
  mediaElRef, playheadSecond, playbackStartMs,
  activeExportParams, toasts, onDismissToast, onDrop, playing, onTogglePlay,
}) => {
  const clickToPlay = useClickToPlay(!!(videoInfo || audioInfo), playing, onTogglePlay);
  const gradGuide = guideStage(vid);
  const finalOutputFilter = activeExportParams.invertFinalOutput ? 'invert(1)' : 'none';
  // Cropping clips the picture rather than painting over it, so the stage shows around the video.
  const crop = cropToGuide ? availableGuides.find((g) => g.key === activeGuide) : undefined;
  const cropRect = crop && guideRectInVideoFrame(previewFrame, videoInfo, crop);
  // What is visible of the picture: the crop, or all of it.
  const shown = cropRect ?? previewFrame;
  const rounded = useRoundedCorners() && !!videoInfo;
  const round = rounded ? ' round var(--radius-lg)' : '';
  const clipPath = cropRect || rounded
    ? `inset(${shown.y}px calc(100% - ${shown.x + shown.w}px) calc(100% - ${shown.y + shown.h}px) ${shown.x}px${round})`
    : undefined;
  return (
  <div
    ref={previewWrapRef}
    {...clickToPlay.handlers}
    data-preview-surface
    style={{
      position: 'relative',
      flex: 1,
      width: '100%',
      height: '100%',
      overflow: 'hidden',
      minHeight: 0,
    }}
  >
    {/* The backdrop belongs to the video's frame only. */}
    <div data-preview-surface style={{
      ...frameStyle,
      // 1px inside the picture, so the backdrop never shows as a hairline beside it.
      clipPath: `inset(${shown.y - previewFrame.y + 1}px ${previewFrame.x + previewFrame.w - shown.x - shown.w + 1}px ${previewFrame.y + previewFrame.h - shown.y - shown.h + 1}px ${shown.x - previewFrame.x + 1}px${round})`,
      background: bgLayerOn
        ? '#000'
        : bgOffMode === 'color'
          ? bgOffColor
          : `repeating-conic-gradient(#1a1a1a 0 25%, #2a2a2a 0 50%) 50% / 20px 20px`,
    }} />
    <div data-preview-surface style={{ position: 'absolute', inset: 0, filter: finalOutputFilter, clipPath }}>
      <canvas
        ref={bgCanvasRef}
        style={{ ...frameStyle, display: bgLayerOn ? 'block' : 'none' }}
      />
      <canvas
        ref={videoCanvasRef}
        style={{ ...frameStyle, display: videoLayerOn && !audioMode ? 'block' : 'none' }}
      />
      <canvas
        ref={visualizerCanvasRef}
        style={{ ...frameStyle, display: compositionMode === 'audio' && visualizer.enabled ? 'block' : 'none', pointerEvents: 'none' }}
      />

      {/* captions overlay */}
      {captionsLayerOn && transcript && (() => {
        const guide = cropToGuide
          ? availableGuides.find((g) => g.key === activeGuide)
          : undefined;
        const captionFrame = guide
          ? guideRectInVideoFrame(previewFrame, videoInfo, guide)
          : previewFrame;

        let capOpacity = 1;
        const { end, outroDuration } = resolveExportRange(activeExportParams, videoInfo?.duration ?? audioInfo?.duration ?? null);
        if (outroDuration > 0 && playheadSecond > end) {
          const outroElapsed = playheadSecond - end;
          const fadeTargetSec = 3;
          capOpacity = Math.max(0, 1 - outroElapsed / fadeTargetSec);
        }

        return (
          <ShaderCaptions
            transcript={transcript}
            mode={captionMode}
            style={captionStyle}
            frame={captionFrame}
            referenceWidth={CAPTION_REFERENCE_WIDTH}
            timeSourceRef={mediaElRef}
            shader={captionShader}
            playhead={playheadSecond}
            opacity={capOpacity}
            playbackStartMs={playbackStartMs}
          />
        );
      })()}

      {/* outro transition overlay */}
      {activeExportParams.outroEnabled && (() => {
        const { end, outroDuration } = resolveExportRange(activeExportParams, videoInfo?.duration ?? audioInfo?.duration ?? null);
        const guide = cropToGuide
          ? availableGuides.find((g) => g.key === activeGuide)
          : undefined;
        const overlayFrame = guide && videoInfo
          ? guideRectInVideoFrame(previewFrame, videoInfo, guide)
          : previewFrame;
        return (
          <OutroOverlay
            frame={overlayFrame}
            playhead={playheadSecond}
            outroStart={end}
            outroDuration={outroDuration}
          />
        );
      })()}
    </div>

    {!audioMode && videoLayerOn && (
      <GradientGuideOverlay
        frame={previewFrame}
        value={gradGuide ? gradientView(vid, gradGuide) : (vid.pipeline ? { ...vid, gradientEnabled: false } : vid)}
        onChange={(next) => setVid((cur) => (gradGuide
          ? { ...cur, pipeline: cur.pipeline?.map((s) => (s.id === gradGuide.id ? stageFromGradientView(s, next) : s)) }
          : next))}
      />
    )}

    {/* composition guide outline (only the active one) */}
    {(() => {
      const g = availableGuides.find((x) => x.key === activeGuide);
      if (!g || cropToGuide) return null; // a cropped picture's own edge is the guide
      const r = guideRectInVideoFrame(previewFrame, videoInfo, g);
      // A guide the size of the whole picture frames nothing, and reads as stray edge lines.
      if (videoInfo && previewFrame.w - r.w < 2 && previewFrame.h - r.h < 2) return null;
      return (
        <div
          key={g.key}
          style={{
            position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h,
            // Drawn inside the box: an outer ring is cut off where the box meets the picture's edge.
            boxSizing: 'border-box', border: '2px solid var(--guide)',
            pointerEvents: 'none',
          }}
        />
      );
    })()}

    <PlayPauseFlash flash={clickToPlay.flash} />

    {/* status toasts */}
    <StatusToast toasts={toasts} onDismiss={onDismissToast} />

    {!videoInfo && !audioInfo && (
      <div
        onDrop={onDrop}
        onDragOver={(e) => e.preventDefault()}
        style={{
          position: 'absolute', inset: 0,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: 'var(--muted)', flexDirection: 'column', gap: 12,
          background: 'rgba(0,0,0,0.35)',
        }}
      >
        <div>No media loaded.</div>
        <div style={{ fontSize: 11 }}>Drop a video or audio file here or use the panel on the right.</div>
      </div>
    )}
  </div>
  );
};
