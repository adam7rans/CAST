import { useEffect, useRef } from 'react';
import type React from 'react';
import { createHandleCreateProject, createHandleSelectProject } from '../../hooks/useProjectHandlers';
import { createImportNativeMedia, createLoadFile, createLoadMusicFile, createHandleClearMusic as createClearMusic } from '../../hooks/useMediaLoader';
import { switchToOptimizedVideo } from '../../hooks/useMediaLoader.shared';
import { createTogglePlay, createHandleSeekPlayhead, usePlaybackKeyboard } from '../../hooks/usePlayback';
import { createExportComposition } from '../../hooks/useExporter';
import { applyPreparation } from '../../hooks/preparedVideo';
import { useProjectRouting, useSSEStream } from '../../hooks/useProjectEffects';
import type { ProjectHandlerSetters } from '../../hooks/useProjectHandlers.types';
import { useTranscriptHandlers } from '../../hooks/useTranscript';
import { outputToSourceTime } from '../../lib/timeMapping';
import { getProject } from '../../lib/projectApi';

interface Args {
  refs: any;
  state: any;
  // Typed so a setter added to ProjectHandlerSetters cannot be silently
  // omitted here — a missing key throws inside the project-load handler and
  // surfaces only as a generic "Failed to load project" toast.
  // The call site spreads the shared setters bag and injects addToast from the
  // toast hook, so it is supplied here rather than passed in directly.
  setters: Omit<ProjectHandlerSetters, 'addToast'>;
  toasts: any;
}

export function useProjectMediaControls({ refs, state, setters, toasts }: Args) {
  const projectRefs = {
    mediaElRef: refs.mediaElRef,
    videoElRef: refs.videoElRef,
    audioElRef: refs.audioElRef,
    audioSourceRef: refs.audioSourceRef,
    videoRendererRef: refs.videoRendererRef,
    musicElRef: refs.musicElRef,
    musicPlayerRef: refs.musicPlayerRef,
  };
  const handleCreateProject = createHandleCreateProject(projectRefs, { ...setters, addToast: toasts.addToast });
  const handleSelectProject = createHandleSelectProject(projectRefs, { ...setters, addToast: toasts.addToast });

  useProjectRouting(refs.activeProjectIdRef, state.activeProjectId, setters.setProjects, handleSelectProject);

  const mediaLoaderRefs = {
    ...projectRefs,
    videoBlobUrlRef: refs.videoBlobUrlRef,
    audioBlobUrlRef: refs.audioBlobUrlRef,
    activeProjectIdRef: refs.activeProjectIdRef,
  };
  const mediaLoaderSetters = {
    setProjects: setters.setProjects,
    setProjectStatus: setters.setProjectStatus,
    setMainTab: setters.setMainTab,
    setAudioSubTab: setters.setAudioSubTab,
    setPlaying: setters.setPlaying,
    setVideoInfo: setters.setVideoInfo,
    setAudioInfo: setters.setAudioInfo,
    setPlayheadSecond: setters.setPlayheadSecond,
    setTranscript: setters.setTranscript,
    setTranscriptName: setters.setTranscriptName,
    setVidExport: setters.setVidExport,
    setBgExport: setters.setBgExport,
    setMusicInfo: setters.setMusicInfo,
    setMusicLayerOn: setters.setMusicLayerOn,
    addToast: toasts.addToast,
    updateToast: toasts.updateToast,
  };
  const loadFile = createLoadFile(mediaLoaderRefs, mediaLoaderSetters);
  const importNativeFile = createImportNativeMedia(mediaLoaderRefs, mediaLoaderSetters);
  const loadMusicFile = createLoadMusicFile(mediaLoaderRefs, mediaLoaderSetters);
  const handleClearMusic = createClearMusic(mediaLoaderRefs, mediaLoaderSetters);

  const togglePlay = createTogglePlay(
    {
      mediaElRef: refs.mediaElRef,
      audioSourceRef: refs.audioSourceRef,
      musicElRef: refs.musicElRef,
      musicPlayerRef: refs.musicPlayerRef,
      playingInClipRef: refs.playingInClipRef,
      exportingRef: refs.exportingRef,
    },
    {
      music: state.music,
      musicLayerOn: state.musicLayerOn,
      hasTimelineMusic: state.musicTimelineClips.length > 0,
      videoInfo: state.videoInfo,
      audioInfo: state.audioInfo,
      selectedClip: state.selectedTimelineSegment,
    },
    {
      setPlaying: setters.setPlaying,
      setPlayheadSecond: setters.setPlayheadSecond,
      setPlaybackStartMs: setters.setPlaybackStartMs,
      setMuted: setters.setMuted,
    },
  );
  const togglePlayRef = useRef(togglePlay);
  useEffect(() => {
    togglePlayRef.current = togglePlay;
  }, [togglePlay]);

  const handleSeekPlayhead = createHandleSeekPlayhead(
    {
      mediaElRef: refs.mediaElRef,
      audioSourceRef: refs.audioSourceRef,
      musicElRef: refs.musicElRef,
      musicPlayerRef: refs.musicPlayerRef,
      playingInClipRef: refs.playingInClipRef,
      exportingRef: refs.exportingRef,
    },
    {
      music: state.music,
      musicLayerOn: state.musicLayerOn,
      hasTimelineMusic: state.musicTimelineClips.length > 0,
      videoInfo: state.videoInfo,
      audioInfo: state.audioInfo,
      selectedClip: state.selectedTimelineSegment,
    },
    {
      setPlaying: setters.setPlaying,
      setPlayheadSecond: setters.setPlayheadSecond,
      setPlaybackStartMs: setters.setPlaybackStartMs,
      setMuted: setters.setMuted,
    },
  );
  usePlaybackKeyboard(refs.mediaElRef, refs.previewWrapRef, togglePlayRef, handleSeekPlayhead, setters.setMuted, setters.setPlaybackRate);

  const { handleEditorUpdateTranscript, onPickTranscript } = useTranscriptHandlers({
    activeProjectIdRef: refs.activeProjectIdRef,
    setProjects: setters.setProjects,
    setProjectStatus: setters.setProjectStatus,
    setTranscript: setters.setTranscript,
    setTranscriptName: setters.setTranscriptName,
    addToast: toasts.addToast,
  });

  useSSEStream({
    activeProjectId: state.activeProjectId,
    activeProjectIdRef: refs.activeProjectIdRef,
    setProjectStatus: setters.setProjectStatus,
    setTranscript: setters.setTranscript,
    setTranscriptName: setters.setTranscriptName,
    setProjects: setters.setProjects,
    addToast: toasts.addToast,
    updateToast: toasts.updateToast,
    onPreparation: (id, event) => applyPreparation(id,event,setters),
    onVideoOptimized: (id) => {
      void getProject(id).then((project) => {
        if (refs.activeProjectIdRef.current !== id) return;
        switchToOptimizedVideo(mediaLoaderRefs, mediaLoaderSetters, id, project.originalVideoName || project.videoFile || 'video');
      }).catch(() => toasts.addToast('Compressed video is ready; reopen the project to load it', 'info'));
    },
  });

  const fitPreviewBack = () => {
    const width = Math.max(1, Math.floor(state.previewFrame.w));
    const height = Math.max(1, Math.floor(state.previewFrame.h));
    refs.bgRendererRef.current?.setSize(width, height);
    refs.videoRendererRef.current?.setSize(width, height);
  };

  const exportComposition = createExportComposition(
    {
      activeProjectIdRef: refs.activeProjectIdRef,
      bgRendererRef: refs.bgRendererRef,
      videoRendererRef: refs.videoRendererRef,
      videoElRef: refs.videoElRef,
      audioElRef: refs.audioElRef,
      audioSourceRef: refs.audioSourceRef,
      activeExportParamsRef: refs.activeExportParamsRef,
      exportingRef: refs.exportingRef,
      startRef: refs.startRef,
      jumpCutGapListRef: refs.jumpCutGapListRef,
    },
    {
      bg: state.bg,
      bgDither: state.bgDither,
      vid: state.vid,
      bgLayerOn: state.bgLayerOn,
      bgOffMode: state.bgOffMode,
      bgOffColor: state.bgOffColor,
      videoLayerOn: state.videoLayerOn,
      captionsLayerOn: state.captionsLayerOn,
      musicLayerOn: state.musicLayerOn,
      jumpCutsEnabled: state.jumpCutsEnabled,
      audioReactivity: state.audioReactivity,
      visualizer: state.visualizer,
      compositionMode: state.compositionMode,
      music: state.music,
      limiter: state.limiter,
      mediaVolume: state.mediaVolume,
      outroVolume: state.outroVolume,
      musicTimelineClips: state.musicTimelineClips,
      captionMode: state.captionMode,
      captionStyle: state.captionStyle,
      captionShader: state.captionShader,
      transcript: state.effectiveTranscript,
      videoInfo: state.videoInfo,
      audioInfo: state.audioInfo,
      cropToGuide: state.cropToGuide,
      activeGuide: state.activeGuide,
    },
    {
      setPlaying: setters.setPlaying,
      addToast: toasts.addToast,
      fitPreviewBack,
    },
  );

  return {
    handleCreateProject,
    handleSelectProject,
    loadMusicFile,
    importNativeFile,
    handleClearMusic,
    togglePlay,
    handleSeekPlayhead,
    handleMusicTimelineSeek: (second: number) => handleSeekPlayhead(outputToSourceTime(second, state.activeSkipTimeGaps, state.mediaDuration)),
    handleEditorUpdateTranscript,
    onPickTranscript,
    onPickFile: ((e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) loadFile(file);
    }) as React.ChangeEventHandler<HTMLInputElement>,
    onDrop: ((e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      const file = e.dataTransfer.files?.[0];
      if (file) loadFile(file);
    }) as React.DragEventHandler<HTMLDivElement>,
    exportComposition,
  };
}
