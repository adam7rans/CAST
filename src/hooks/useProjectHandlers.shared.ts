import { DEFAULT_LIMITER } from '../lib/AudioSource';
import { normalizeBackground } from '../lib/pipeline/backgroundPipeline';
import { MOUTH_SOUND_CLASSES } from '../lib/skipTypes';
import { DEFAULT_FILLER_CATEGORIES } from '../lib/fillerDetector';
import { DEFAULT_MUSIC_PARAMS } from '../lib/MusicPlayer';
import { DEFAULT_AUDIO_REACTIVITY, DEFAULT_AUDIO_VISUALIZER, DEFAULT_BACKGROUND, DEFAULT_CAPTION_SHADER, DEFAULT_CAPTION_STYLE, DEFAULT_DITHER, DEFAULT_EXPORT, DEFAULT_VIDEO, normalizeCaptionShaderParams, normalizeVideoShaderParams } from '../lib/types';
import { seedGuideMap, type GuideKey } from '../lib/constants';
import { convertToPipeline } from '../lib/pipeline/legacyConversion';
import type { CaptionShaderParams, CaptionStyle } from '../lib/types';
import type { ProjectData } from '../lib/projectApi';
import type { ProjectHandlerRefs, ProjectHandlerSetters } from './useProjectHandlers.types';

function normalizeStyleMap(map: Record<string, any>): Record<string, CaptionStyle> {
  const out: Record<string, CaptionStyle> = {};
  for (const [key, value] of Object.entries(map)) {
    if (value && typeof value === 'object') out[key] = { ...DEFAULT_CAPTION_STYLE, ...value };
  }
  return out;
}

function normalizeShaderMap(map: Record<string, any>): Record<string, CaptionShaderParams> {
  const out: Record<string, CaptionShaderParams> = {};
  for (const [key, value] of Object.entries(map)) {
    if (value && typeof value === 'object') out[key] = normalizeCaptionShaderParams(value);
  }
  return out;
}

export function resetManagedMedia(refs: ProjectHandlerRefs) {
  refs.mediaElRef.current?.pause();
  refs.videoElRef.current = null;
  refs.audioElRef.current = null;
  refs.mediaElRef.current = null;
  refs.audioSourceRef.current?.dispose();
  refs.audioSourceRef.current = null;
  refs.videoRendererRef.current?.setVideo(null);
  refs.musicElRef.current?.pause();
  refs.musicPlayerRef.current?.dispose();
  refs.musicPlayerRef.current = null;
  refs.musicElRef.current = null;
}

export function resetProjectState(setters: ProjectHandlerSetters) {
  setters.setMainTab('video');
  setters.setBgSubTab('noise');
  setters.setVideoSubTab('shader');
  setters.setVideoShaderSubTab('image');
  setters.setCaptionsSubTab('editor');
  setters.setEditorSubTab('edits');
  setters.setEditorMode('clips');
  setters.setBg(DEFAULT_BACKGROUND);
  setters.setBgDither(DEFAULT_DITHER);
  setters.setVid(convertToPipeline(DEFAULT_VIDEO));
  setters.setBgExport({ ...DEFAULT_EXPORT, filenamePrefix: 'bg' });
  setters.setVidExport({ ...DEFAULT_EXPORT, filenamePrefix: 'talking' });
  setters.setActiveGuide(null);
  setters.setCropToGuide(false);
  setters.setBgLayerOn(true);
  setters.setVideoLayerOn(true);
  setters.setCaptionsLayerOn(true);
  setters.setCaptionMode('line');
  setters.setCaptionStyle(DEFAULT_CAPTION_STYLE);
  setters.setCaptionShader(DEFAULT_CAPTION_SHADER);
  setters.setCaptionStyleByGuide({});
  setters.setCaptionShaderByGuide({});
  setters.setMuted(false);
  setters.setMediaVolume(1);
  setters.setVideoInfo(null);
  setters.setAudioInfo(null);
  setters.setPlayheadSecond(0);
  setters.setTranscript(null);
  setters.setTranscriptName(null);
  setters.setCaptionClipEdits({});
  setters.setCurrentPresetId(null);
  setters.setPlaying(false);
  setters.setAudioReactivity(DEFAULT_AUDIO_REACTIVITY);
  setters.setVisualizer(DEFAULT_AUDIO_VISUALIZER);
  setters.setCompositionMode('video');
  setters.setMusicInfo(null);
  setters.setMusic(DEFAULT_MUSIC_PARAMS);
  setters.setMusicLibrary([]);
  setters.setMusicAssetDurations({});
  setters.setSelectedMusicAssetIds([]);
  setters.setMusicTimelineClips([]);
  setters.setSelectedMusicClipId(null);
  setters.setLimiter(DEFAULT_LIMITER);
  setters.setMusicLayerOn(true);
  setters.setShowAudioTracks(true);
  setters.setMicroTimelines([]);
  setters.setSelectedClipId(null);
  setters.setSelectedFullSegmentId(null);
  setters.setFullChunkOverrides({});
  setters.setPendingClipStart(null);
  setters.setCustomCuts([]);
  setters.setCustomCutsClearedAt(null);
  setters.setSettingsReadyId(null);
  setters.setJumpCutsEnabled(false);
  setters.setJumpCutGapMs(300);
  setters.setJumpCutPaddingMs(0);
  setters.setCustomCutPaddingMs(0);
  setters.setJumpCutGapOverrides({});
  setters.setJumpCutGapDisabled({});
  setters.setSelectedGapKey(null);
  setters.setShowSilenceGaps(false);
  setters.setShowFillerCuts(false);
  setters.setShowManualCuts(false);
  setters.setShowMouthCuts(false);
  setters.setMouthDetectClasses([...MOUTH_SOUND_CLASSES]);
  setters.setFillerCategories([...DEFAULT_FILLER_CATEGORIES]);
}

export function applyProjectVisualState(proj: ProjectData, setters: ProjectHandlerSetters) {
  if (proj.background) setters.setBg(normalizeBackground(proj.background));
  if (proj.backgroundDither) setters.setBgDither(proj.backgroundDither);
  if (proj.video) setters.setVid(normalizeVideoShaderParams(proj.video));
  setters.setAudioReactivity(proj.audioReactivity ? { ...DEFAULT_AUDIO_REACTIVITY, ...proj.audioReactivity } : DEFAULT_AUDIO_REACTIVITY);
  setters.setVisualizer(proj.visualizer ? { ...DEFAULT_AUDIO_VISUALIZER, ...proj.visualizer } : DEFAULT_AUDIO_VISUALIZER);
  setters.setCompositionMode(proj.compositionMode === 'audio' ? 'audio' : 'video');
  setters.setMusic(proj.music ? { ...DEFAULT_MUSIC_PARAMS, ...proj.music, sidechain: { ...DEFAULT_MUSIC_PARAMS.sidechain, ...(proj.music.sidechain ?? {}) } } : DEFAULT_MUSIC_PARAMS);
  setters.setLimiter(proj.limiter ? { ...DEFAULT_LIMITER, ...proj.limiter } : DEFAULT_LIMITER);
  if (proj.captionMode) setters.setCaptionMode(proj.captionMode);
  // Caption style/shader are per crop-guide. Prefer the per-guide maps; fall
  // back to seeding every guide slot from the legacy flat value.
  if (proj.captionStyleByGuide && typeof proj.captionStyleByGuide === 'object') {
    setters.setCaptionStyleByGuide(normalizeStyleMap(proj.captionStyleByGuide));
  } else if (proj.captionStyle) {
    setters.setCaptionStyleByGuide(seedGuideMap({ ...DEFAULT_CAPTION_STYLE, ...proj.captionStyle }));
  } else {
    setters.setCaptionStyleByGuide({});
  }
  if (proj.captionShaderByGuide && typeof proj.captionShaderByGuide === 'object') {
    setters.setCaptionShaderByGuide(normalizeShaderMap(proj.captionShaderByGuide));
  } else if (proj.captionShader) {
    setters.setCaptionShaderByGuide(seedGuideMap(normalizeCaptionShaderParams(proj.captionShader)));
  } else {
    setters.setCaptionShaderByGuide({});
  }
  if (proj.layers) {
    setters.setBgLayerOn(proj.layers.background ?? true);
    setters.setVideoLayerOn(proj.layers.video ?? true);
    setters.setCaptionsLayerOn(proj.layers.captions ?? true);
    setters.setMusicLayerOn(proj.layers.music ?? true);
    if (proj.layers.bgOffMode) setters.setBgOffMode(proj.layers.bgOffMode);
    if (proj.layers.bgOffColor) setters.setBgOffColor(proj.layers.bgOffColor);
  }
  if (proj.activeGuide !== undefined) setters.setActiveGuide(proj.activeGuide as GuideKey | null);
  else if (proj.guides) setters.setActiveGuide((Object.entries(proj.guides) as [GuideKey, boolean][]).find(([, on]) => on)?.[0] ?? null);
  else setters.setActiveGuide(null);
  if (proj.cropToGuide !== undefined) setters.setCropToGuide(proj.cropToGuide);
  if (proj.exportBackground) setters.setBgExport(proj.exportBackground);
  if (proj.exportVideo) setters.setVidExport(proj.exportVideo);
}

export function applyProjectUiState(proj: ProjectData, setters: ProjectHandlerSetters) {
  let saved: Record<string, string> = {};
  try { saved = JSON.parse(localStorage.getItem('cast.panels.' + proj.id) ?? '{}') || {}; } catch {}
  const ui = {...proj.ui};
  const panels = {
    mainTab:['editor','video','background','captions','audio','export','metal'], bgSubTab:['noise','dither'],
    videoSubTab:['shader','gradient','settings'], videoShaderSubTab:['image','rez','distortion','dither','position'],
    audioSubTab:['mixer','music','reactivity'], captionsSubTab:['editor','type','font','position','shader'], editorSubTab:['edits','cuts'],
  };
  for (const [key, choices] of Object.entries(panels)) {
    if (choices.includes(saved[key])) ui[key] = saved[key];
  }
  if (ui.mainTab === 'reactivity' || ui.mainTab === 'music') {
    ui.audioSubTab = ui.mainTab;
    ui.mainTab = 'audio';
  }
  if (!ui.audioSubTab || (ui.audioSubTab === 'music' && !saved.audioSubTab && !proj.hasMusic)) ui.audioSubTab = 'mixer';
  if (ui.editorSubTab === 'mode') ui.editorSubTab = 'edits';
  setters.setMainTab(ui.mainTab ?? 'editor');
  if (ui.bgSubTab) setters.setBgSubTab(ui.bgSubTab);
  if (ui.videoSubTab) {
    if (['levels', 'tone', 'color', 'image', 'rez', 'distortion', 'dither', 'position'].includes(ui.videoSubTab)) {
      setters.setVideoSubTab('shader');
      setters.setVideoShaderSubTab(['levels', 'tone', 'color'].includes(ui.videoSubTab) ? 'image' : ui.videoSubTab);
    } else setters.setVideoSubTab(ui.videoSubTab);
  }
  if (ui.videoShaderSubTab) setters.setVideoShaderSubTab(['levels', 'tone', 'color'].includes(ui.videoShaderSubTab) ? 'image' : ui.videoShaderSubTab);
  if (ui.audioSubTab) setters.setAudioSubTab(ui.audioSubTab);
  if (ui.captionsSubTab) setters.setCaptionsSubTab(ui.captionsSubTab === 'captions' ? 'editor' : ui.captionsSubTab);
  setters.setEditorSubTab(ui.editorSubTab ?? 'edits');
  setters.setEditorMode(ui.editorMode ?? 'clips');
  setters.setSelectedFullSegmentId(typeof ui.selectedFullSegmentId === 'string' || ui.selectedFullSegmentId === null ? ui.selectedFullSegmentId : null);
  setters.setFullChunkOverrides(ui.fullChunkOverrides && typeof ui.fullChunkOverrides === 'object' ? ui.fullChunkOverrides : {});
  setters.setShowAudioTracks(typeof ui.showAudioTracks === 'boolean' ? ui.showAudioTracks : true);
  if (typeof ui.muted === 'boolean') setters.setMuted(ui.muted);
  if (typeof ui.mediaVolume === 'number') setters.setMediaVolume(ui.mediaVolume);
  if (typeof ui.outroVolume === 'number') setters.setOutroVolume(ui.outroVolume);
  setters.setCurrentPresetId(typeof ui.presetId === 'string' && ui.presetId.trim() ? ui.presetId : null);
}
