import { AudioSource } from '../lib/AudioSource';
import { MusicPlayer } from '../lib/MusicPlayer';
import { DEFAULT_AUDIO_REACTIVITY, DEFAULT_VIDEO, normalizeVideoShaderParams } from '../lib/types';
import { convertToPipeline } from '../lib/pipeline/legacyConversion';
import { parseTranscript } from '../lib/transcript';
import { snapToExportResolution } from '../lib/layoutUtils';
import { describeMediaError } from '../lib/mediaError';
import { createProject, getAudioUrl, getMusicUrl, getProject, getTranscript, getVideoUrl, listProjects } from '../lib/projectApi';
import { MOUTH_SOUND_CLASSES } from '../lib/skipTypes';
import { DEFAULT_FILLER_CATEGORIES, sanitizeFillerCategories } from '../lib/fillerDetector';
import type { GuideKey } from '../lib/constants';
import type { ProjectHandlerRefs, ProjectHandlerSetters } from './useProjectHandlers.types';
import { applyProjectUiState, applyProjectVisualState, resetManagedMedia, resetProjectState } from './useProjectHandlers.shared';
import { rememberPreparation } from './preparedVideo';
import { rememberSettingsRev } from '../lib/settingsRev';

export type { ProjectHandlerRefs, ProjectHandlerSetters } from './useProjectHandlers.types';

export function createHandleCreateProject(refs: ProjectHandlerRefs, setters: ProjectHandlerSetters) {
  return async (name: string) => {
    try {
      const project = await createProject(name);
      const seededProject = await getProject(project.id);
      rememberPreparation(project.id,seededProject.preparation);
      rememberSettingsRev(project.id, (seededProject as { saveRev?: unknown }).saveRev);
      setters.setProjects(await listProjects());
      setters.setActiveProjectId(project.id);
      resetManagedMedia(refs);
      resetProjectState(setters);
      applyProjectVisualState(seededProject, setters);
      // New projects always start on the shader pipeline. The seed preset may still be in the
      // legacy single-shader format, so convert it here (same look, reorderable stages).
      const seededVideo = normalizeVideoShaderParams(seededProject.video ?? DEFAULT_VIDEO);
      setters.setVid(seededVideo.pipeline ? seededVideo : convertToPipeline(seededVideo));
      applyProjectUiState(seededProject, setters);
      setters.setSettingsReadyId(project.id);
      setters.setProjectStatus({ kind: 'success', message: `Project "${project.name}" created`, detail: `Folder: projects/${project.id}` });
      setters.addToast(`Project "${project.name}" created`, 'success');
    } catch {
      setters.addToast('Failed to create project', 'error');
    }
  };
}

export function createHandleSelectProject(refs: ProjectHandlerRefs, setters: ProjectHandlerSetters) {
  return async (id: string) => {
    try {
      // Block autosave until the freshly loaded state below has been applied,
      // so a mid-load empty state can never overwrite good data on disk.
      setters.setSettingsReadyId(null);
      const project = await getProject(id);
      // Saves from here on are based on this copy; see settingsRev.ts.
      rememberPreparation(id,project.preparation);
      rememberSettingsRev(id, (project as { saveRev?: unknown }).saveRev);
      setters.setActiveProjectId(id);
      setters.setPlaying(false);
      resetManagedMedia(refs);
      setters.setMusicInfo(null);
      setters.setMusicLibrary(Array.isArray((project as any).musicFiles) ? (project as any).musicFiles : project.musicFile ? [{ id: 'legacy-music', filename: project.musicFile, originalName: project.originalMusicName || project.musicFile }] : []);
      setters.setMusicAssetDurations(project.musicLibraryDurations && typeof project.musicLibraryDurations === 'object' ? project.musicLibraryDurations : {});
      setters.setSelectedMusicAssetIds([]);
      setters.setMusicTimelineClips(Array.isArray((project as any).musicTimelineClips) ? (project as any).musicTimelineClips : []);
      setters.setSelectedMusicClipId(null);
      setters.setSelectedGapKey(null);
      setters.setVideoInfo(null);
      setters.setAudioInfo(null);
      setters.setPlayheadSecond(0);
      setters.setTranscript(null);
      setters.setTranscriptName(null);
      setters.setCaptionClipEdits(project.captionClipEdits && typeof project.captionClipEdits === 'object' ? project.captionClipEdits : {});
      applyProjectVisualState(project, setters);
      applyProjectUiState(project, setters);
      if (project.microTimelines?.length) {
        setters.setMicroTimelines(project.microTimelines);
        setters.setSelectedClipId(project.selectedClipId ?? project.microTimelines[0]?.id ?? null);
      } else {
        setters.setMicroTimelines([]);
        setters.setSelectedClipId(null);
      }
      if (!project.ui || !('selectedFullSegmentId' in project.ui)) setters.setSelectedFullSegmentId(null);
      setters.setPendingClipStart(null);
      setters.setCustomCuts(Array.isArray(project.customCuts) ? project.customCuts : []);
      setters.setCustomCutsClearedAt(typeof project.customCutsClearedAt === 'number' ? project.customCutsClearedAt : null);
      setters.setMouthDetectClasses(
        Array.isArray((project.jumpCuts as any)?.mouthClasses)
          ? (project.jumpCuts as any).mouthClasses.filter((c: any) => typeof c === 'string')
          : [...MOUTH_SOUND_CLASSES],
      );
      const savedFillers = sanitizeFillerCategories((project.jumpCuts as any)?.fillerCategories);
      setters.setFillerCategories(savedFillers && savedFillers.length > 0 ? savedFillers : [...DEFAULT_FILLER_CATEGORIES]);
      setters.setJumpCutGapOverrides({});
      setters.setJumpCutGapDisabled({});
      setters.setShowSilenceGaps(false);
      setters.setShowFillerCuts(false);
      setters.setShowManualCuts(false);
      setters.setShowMouthCuts(false);
      if (project.jumpCuts) {
        if (typeof project.jumpCuts.enabled === 'boolean') setters.setJumpCutsEnabled(project.jumpCuts.enabled);
        if (typeof project.jumpCuts.gapMs === 'number') setters.setJumpCutGapMs(project.jumpCuts.gapMs);
        if (typeof project.jumpCuts.paddingMs === 'number') setters.setJumpCutPaddingMs(project.jumpCuts.paddingMs);
        if (typeof project.jumpCuts.customPaddingMs === 'number') setters.setCustomCutPaddingMs(project.jumpCuts.customPaddingMs);
        if (typeof project.jumpCuts.showSilence === 'boolean') setters.setShowSilenceGaps(project.jumpCuts.showSilence);
        if (typeof project.jumpCuts.showFiller === 'boolean') setters.setShowFillerCuts(project.jumpCuts.showFiller);
        if (typeof project.jumpCuts.showManual === 'boolean') setters.setShowManualCuts(project.jumpCuts.showManual);
        else if (project.jumpCuts.enabled && Array.isArray(project.customCuts) && project.customCuts.some((cut: any) => String(cut.key || '').startsWith('editorial:') || String(cut.key || '').startsWith('custom:'))) setters.setShowManualCuts(true);
        if (typeof (project.jumpCuts as any).showMouth === 'boolean') setters.setShowMouthCuts((project.jumpCuts as any).showMouth);
        else if (project.jumpCuts.enabled && Array.isArray(project.customCuts) && project.customCuts.some((cut: any) => String(cut.key || '').startsWith('mouth:'))) setters.setShowMouthCuts(true);
        if (project.jumpCuts.overrides && typeof project.jumpCuts.overrides === 'object') setters.setJumpCutGapOverrides(project.jumpCuts.overrides);
        if (project.jumpCuts.disabled && typeof project.jumpCuts.disabled === 'object') setters.setJumpCutGapDisabled(project.jumpCuts.disabled);
      } else setters.setJumpCutsEnabled(false);

      if (project.hasVideo) {
        const url = getVideoUrl(id);
        const video = document.createElement('video');
        video.src = url;
        video.muted = false;
        video.volume = 1;
        video.playsInline = true;
        video.preload = 'auto';
        video.addEventListener('loadedmetadata', () => {
          setters.setVideoInfo({ name: project.videoFile || 'video', duration: video.duration, w: video.videoWidth, h: video.videoHeight });
          const snap = snapToExportResolution(video.videoWidth, video.videoHeight);
          setters.setVidExport((prev) => {
            const nextEnd = prev.endSecond === undefined ? video.duration : Math.min(video.duration, prev.endSecond);
            const nextStart = Math.min(prev.startSecond, Math.max(0, nextEnd - 0.01));
            return { ...prev, width: snap.w, height: snap.h, startSecond: nextStart, endSecond: nextEnd, duration: Math.max(0.01, nextEnd - nextStart) };
          });
          refs.videoRendererRef.current?.setVideo(video);
          refs.videoElRef.current = video;
          refs.mediaElRef.current = video;
          refs.audioSourceRef.current = new AudioSource({ element: video, url });
          video.currentTime = 0;
        });
        video.addEventListener('error', () => {
          const msg = describeMediaError(video, project.videoFile || 'video', url);
          console.error('[project] video load failed:', msg, video.error);
          setters.setProjectStatus({ kind: 'error', message: 'Video failed to load', detail: msg });
          setters.addToast(msg, 'error');
        });
      } else if (project.videoFile || project.mediaType === 'video') {
        // A video is recorded in project.json but the file isn't on disk (hasVideo is
        // derived from the file existing). Say exactly what's missing and where.
        const msg = `Video file "${project.videoFile ?? '(unknown name)'}" is recorded for this ` +
          `project but was not found in projects/${id}/. It may have been moved, renamed, or the ` +
          `import didn't finish copying it.`;
        console.error('[project]', msg);
        setters.setProjectStatus({ kind: 'error', message: 'Video file missing', detail: msg });
        setters.addToast(msg, 'error');
      }

      if (project.hasAudio && !project.hasVideo) {
        const url = getAudioUrl(id);
        const audio = document.createElement('audio');
        audio.src = url;
        audio.crossOrigin = 'anonymous';
        audio.preload = 'auto';
        audio.addEventListener('loadedmetadata', () => {
          const duration = audio.duration;
          setters.setAudioInfo({ name: project.audioFile || 'audio', duration });
          setters.setBgExport((prev) => {
            const nextEnd = prev.endSecond === undefined ? duration : Math.min(duration, prev.endSecond);
            const nextStart = Math.min(prev.startSecond, Math.max(0, nextEnd - 0.01));
            return { ...prev, startSecond: nextStart, endSecond: nextEnd, duration: Math.max(0.01, nextEnd - nextStart) };
          });
          refs.audioElRef.current = audio;
          refs.mediaElRef.current = audio;
          refs.audioSourceRef.current = new AudioSource({ element: audio, url });
          audio.currentTime = 0;
        });
        audio.addEventListener('error', () => {
          const msg = describeMediaError(audio, project.audioFile || 'audio', url);
          console.error('[project] audio load failed:', msg, audio.error);
          setters.setProjectStatus({ kind: 'error', message: 'Audio failed to load', detail: msg });
          setters.addToast(msg, 'error');
        });
      } else if (!project.hasVideo && (project.audioFile || project.mediaType === 'audio')) {
        const msg = `Audio file "${project.audioFile ?? '(unknown name)'}" is recorded for this ` +
          `project but was not found in projects/${id}/.`;
        console.error('[project]', msg);
        setters.setProjectStatus({ kind: 'error', message: 'Audio file missing', detail: msg });
        setters.addToast(msg, 'error');
      }

      if (project.hasMusic && !(Array.isArray((project as any).musicFiles) && (project as any).musicFiles.length > 0)) {
        const url = getMusicUrl(id);
        const music = document.createElement('audio');
        music.src = url;
        music.crossOrigin = 'anonymous';
        music.preload = 'auto';
        music.loop = true;
        music.addEventListener('loadedmetadata', () => {
          setters.setMusicInfo({ name: project.originalMusicName || 'music' });
          refs.musicElRef.current = music;
          refs.musicPlayerRef.current = new MusicPlayer(music);
        });
      }

      if (project.hasTranscript) {
        const transcript = await getTranscript(id);
        if (transcript) {
          try {
            setters.setTranscript(parseTranscript(transcript));
            setters.setTranscriptName('caption.json');
          } catch {}
        }
      }

      if (!project.audioReactivity) setters.setAudioReactivity(DEFAULT_AUDIO_REACTIVITY);
      // All loaded state above batches into one render — only now is it safe
      // for autosave to resume.
      setters.setSettingsReadyId(id);
      setters.setProjectStatus({
        kind: 'success',
        message: `Loaded "${project.name}"`,
        detail: project.hasTranscript ? 'Caption JSON is ready' : project.hasVideo ? 'Video imported; captions not ready yet' : `Folder: projects/${id}`,
      });
    } catch {
      setters.addToast('Failed to load project', 'error');
    }
  };
}
