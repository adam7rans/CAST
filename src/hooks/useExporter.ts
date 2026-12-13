import { keepAwakeDuringExport } from '../lib/exportKeepAwake';
import { CaptionShaderRenderer } from '../lib/CaptionShaderRenderer';
import type { AudioSource } from '../lib/AudioSource';
import { BackgroundRenderer } from '../lib/BackgroundRenderer';
import { VideoRenderer } from '../lib/VideoRenderer';
import { AudioVisualizerRenderer } from '../lib/AudioVisualizerRenderer';
import { buildExportBaseName } from '../lib/exporter';
import { fingerprintExportRender } from '../lib/exportFingerprint';
import {
  createProjectExport,
} from '../lib/projectApi';
import { finishRenderedExport, renderExportFrames } from './useExporter.renderFrames';
import {
  planExport,
  resolveLayerRenderFrame,
} from './useExporter.shared';
import type {
  ExporterCallbacks,
  ExporterRefs,
  ExporterState,
} from './useExporter.types';

export type {
  ExporterCallbacks,
  ExporterRefs,
  ExporterState,
} from './useExporter.types';

export function createExportComposition(
  refs: ExporterRefs,
  state: ExporterState,
  callbacks: ExporterCallbacks,
) {
  return async (
    onProgress: (done: number, total: number, stage?: string) => void,
    signal: AbortSignal,
  ) => {
    const { activeProjectIdRef, bgRendererRef, videoRendererRef, videoElRef, audioElRef, audioSourceRef, activeExportParamsRef, exportingRef, startRef, jumpCutGapListRef } = refs;
    const { bg, bgDither, vid, bgLayerOn, bgOffMode, bgOffColor, videoLayerOn, captionsLayerOn, musicLayerOn, jumpCutsEnabled, audioReactivity, visualizer, compositionMode, music, limiter, mediaVolume, outroVolume, musicTimelineClips, captionMode, captionStyle, captionShader, transcript, videoInfo, audioInfo, cropToGuide, activeGuide } = state;
    const { setPlaying, addToast, fitPreviewBack } = callbacks;

    const projectId = activeProjectIdRef.current;
    if (!projectId) throw new Error('Create or select a project before exporting.');
    const video = videoElRef.current;
    // Audio-only projects can't turn the video layer off in the UI, so treat the
    // video layer as off whenever no video is actually loaded.
    const effectiveVideoLayerOn = videoLayerOn && !!video;
    const visualizerLayerOn = compositionMode === 'audio' && visualizer.enabled;
    if (!bgLayerOn && !effectiveVideoLayerOn && !captionsLayerOn && !visualizerLayerOn) throw new Error('Turn on at least one layer before exporting.');
    const audio = audioSourceRef.current;
    const params = activeExportParamsRef.current;
    const exportMode = params.exportMode ?? 'web';
    const sourceDuration = videoInfo?.duration ?? audioInfo?.duration ?? null;
    const { range, guide: activeGuideObj, width, height, timing } = planExport(
      params, sourceDuration, cropToGuide ? activeGuide : null, jumpCutsEnabled, jumpCutGapListRef.current,
    );
    const exportBaseName = buildExportBaseName(params.filenamePrefix, range.start, range.end);

    // Rendering seeks the video independently of the editor's playhead.
    const resumeTime = video?.currentTime;
    exportingRef.current = true;
    const mediaEl = video ?? audioElRef.current;
    if (mediaEl) { mediaEl.pause(); setPlaying(false); }

    let bgRenderer: BackgroundRenderer | null = null;
    let videoRenderer: VideoRenderer | null = null;
    let capRenderer: CaptionShaderRenderer | null = null;
    let releaseKeepAwake = () => {};
    try {
      // Visualizers require deterministic analysis; optional background
      // reactivity can still degrade gracefully if analysis is unavailable.
      if (audio && (visualizerLayerOn || audioReactivity.enabled)) onProgress(0, timing.total, 'Analyzing audio…');
      if (visualizerLayerOn) {
        if (!audio) throw new Error('Audio visualizer export requires a loaded audio source.');
        try { await audio.preloadEnvelope(); }
        catch (error) { throw new Error(`Could not analyze audio for visualizer export: ${error instanceof Error ? error.message : String(error)}`); }
      } else if (audio && audioReactivity.enabled) {
        try { await audio.preloadEnvelope(); } catch (error) { console.warn('Audio envelope preload failed', error); }
      }

      signal.throwIfAborted();
      onProgress(0, timing.total);
      const preserveAlpha = exportMode === 'master' && !bgLayerOn;
      const renderFrame = resolveLayerRenderFrame(width, height, videoInfo, activeGuideObj);

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Could not create export canvas.');
      const invertCanvas = params.invertFinalOutput ? document.createElement('canvas') : null;
      const invertCtx = invertCanvas?.getContext('2d') ?? null;
      if (invertCanvas) {
        invertCanvas.width = width;
        invertCanvas.height = height;
      }
      bgRenderer = bgLayerOn
        ? new BackgroundRenderer(document.createElement('canvas'), bg, bgDither)
        : null;
      videoRenderer = effectiveVideoLayerOn
        ? new VideoRenderer(document.createElement('canvas'), vid)
        : null;
      videoRenderer?.setVideo(video);
      const visualizerRenderer = compositionMode === 'audio' && visualizer.enabled ? new AudioVisualizerRenderer() : null;

      capRenderer = (captionsLayerOn && captionShader.enabled) ? new CaptionShaderRenderer(document.createElement('canvas')) : null;
      const capOffscreen = capRenderer ? document.createElement('canvas') : null;
      if (capRenderer && capOffscreen) {
        capRenderer.resize(width, height, 1);
        capOffscreen.width = width;
        capOffscreen.height = height;
      }

      // Keep the Mac awake while exporting; warnings stay on screen until closed.
      releaseKeepAwake = await keepAwakeDuringExport((message) => addToast(message, 'error'));

      signal.throwIfAborted();
      bgRenderer?.setSize(renderFrame.w, renderFrame.h);
      videoRenderer?.setSize(renderFrame.w, renderFrame.h);
      const renderFingerprint = await fingerprintExportRender({
        projectId,
        exportBaseName,
        width,
        height,
        fps: params.fps,
        range,
        timing: {
          total: timing.total,
          duration: timing.duration,
          contentDuration: timing.contentDuration,
          kept: timing.kept,
        },
        invertFinalOutput: params.invertFinalOutput,
        bg,
        bgDither,
        vid,
        bgLayerOn,
        bgOffMode,
        bgOffColor,
        videoLayerOn: effectiveVideoLayerOn,
        captionsLayerOn,
        audioReactivity,
        visualizer,
        compositionMode,
        captionMode,
        captionStyle,
        captionShader,
        transcript,
        videoInfo,
        audioInfo,
        cropToGuide,
        activeGuide,
      });
      signal.throwIfAborted();
      const created = await createProjectExport(projectId, {
        prefix: exportBaseName,
        width,
        height,
        fps: params.fps,
        totalFrames: timing.total,
        exportMode,
        preserveAlpha,
        startTime: range.start,
        duration: timing.duration,
        baseDuration: timing.contentDuration,
        outroDuration: range.outroDuration,
        musicOutputStartTime: timing.musicOutputStartTime,
        keptSegments: timing.activeGapsForExport.length > 0
          ? timing.kept.map(({ srcStart, srcEnd }) => ({ srcStart, srcEnd }))
          : undefined,
        layers: {
          background: bgLayerOn,
          video: effectiveVideoLayerOn,
          captions: captionsLayerOn,
          music: musicLayerOn,
        },
        musicTimelineClips,
        musicSnapshot: music,
        limiter,
        ui: {
          mediaVolume,
          outroVolume,
        },
        renderFingerprint,
      });
      await renderExportFrames({
        refs,
        state,
        signal,
        onProgress,
        projectId,
        created,
        exportBaseName,
        params,
        range,
        width,
        height,
        preserveAlpha,
        renderFrame,
        timing,
        video,
        audio,
        resources: {
          canvas,
          ctx,
          invertCanvas,
          invertCtx,
          bgRenderer,
          videoRenderer,
          visualizerRenderer,
          capRenderer,
          capOffscreen,
        },
      });

      signal.throwIfAborted();
      const finished = await finishRenderedExport(projectId, created.exportId);
      if (finished.error) throw new Error(finished.error);
      return finished.folder;
    } finally {
      releaseKeepAwake();
      bgRenderer?.dispose();
      videoRenderer?.dispose();
      capRenderer?.dispose();
      fitPreviewBack();
      startRef.current = performance.now();
      exportingRef.current = false;
      if (video && video === videoElRef.current && resumeTime !== undefined && video.currentTime !== resumeTime) {
        video.currentTime = resumeTime;
      }
    }
  };
}
