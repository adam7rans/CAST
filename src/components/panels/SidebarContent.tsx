import React, { useState } from 'react';
import type { AudioSubTab, ExportSubTab } from '../../lib/constants';
import type { SidebarPanelProps } from './SidebarPanel.types';
import { InspectorHeading } from './InspectorNavigation';
import { TabBar } from '../Tabs';
import { ReactivityControls } from '../ReactivityControls';
import { MusicControls } from '../MusicControls';
import { MusicLibraryControls } from '../MusicLibraryControls';
import { ExportPanel } from '../ExportPanel';
import { ExportTestSection } from './ExportTestSection';
import { ImportPresetPanel } from '../ImportPresetPanel';
import { BackgroundPanel } from './BackgroundPanel';
import { VideoPanel } from './VideoPanel';
import { MetalCameraPanel } from './MetalCameraPanel';
import { VisualizerPanel } from './VisualizerPanel';
import { CaptionsPanel } from './CaptionsPanel';
import { EditorPanel } from './EditorPanel';
import { ClipDraftsPanel } from './ClipDraftsPanel';
import { TastePanel } from './TastePanel';
import { CutsListPanel } from './CutsListPanel';
import { FinalizePanel } from '../finalize/FinalizePanel';

export const SidebarContent: React.FC<SidebarPanelProps> = (p) => {
  const [exportSubTab, setExportSubTab] = useState<ExportSubTab>('export');
  return (
  <div className="cast-scroll" data-panel={p.mainTab} key={p.mainTab}>
    <InspectorHeading panel={p} />
    {p.mainTab === 'background' && (
      <BackgroundPanel
        bg={p.bg}
        setBg={p.setBg}
        bgDither={p.bgDither}
        playheadSecond={p.playheadSecond}
        bgLayerOn={p.bgLayerOn}
        bgOffMode={p.bgOffMode}
        setBgOffMode={p.setBgOffMode}
        bgOffColor={p.bgOffColor}
        setBgOffColor={p.setBgOffColor}
      />
    )}

    {p.mainTab === 'video' && (
      p.compositionMode === 'audio' ? <VisualizerPanel value={p.visualizer} onChange={p.setVisualizer} /> : <VideoPanel
        vid={p.vid}
        setVid={p.setVid}
        videoSubTab={p.videoSubTab}
        setVideoSubTab={p.setVideoSubTab}
        videoShaderSubTab={p.videoShaderSubTab}
        setVideoShaderSubTab={p.setVideoShaderSubTab}
        invertFinalOutput={p.invertFinalOutput}
        setInvertFinalOutput={p.setInvertFinalOutput}
        videoInfo={p.videoInfo}
        audioInfo={p.audioInfo}
        audioMode={p.audioMode}
        playheadSecond={p.playheadSecond}
        onPickFile={p.onPickFile}
        onDrop={p.onDrop}
        onImportNativeMedia={p.onImportNativeMedia}
      />
    )}

    {p.mainTab === 'metal' && <MetalCameraPanel />}

    {p.mainTab === 'captions' && (
      <CaptionsPanel
        captionsSubTab={p.captionsSubTab}
        setCaptionsSubTab={p.setCaptionsSubTab}
        transcript={p.transcript}
        transcriptName={p.transcriptName}
        captionMode={p.captionMode}
        setCaptionMode={p.setCaptionMode}
        captionStyle={p.captionStyle}
        setCaptionStyle={p.setCaptionStyle}
        captionShader={p.captionShader}
        setCaptionShader={p.setCaptionShader}
        playheadSecond={p.playheadSecond}
        onPropagateCaptions={p.onPropagateCaptions}
        onPickTranscript={p.onPickTranscript}
        onEditorUpdate={p.onEditorUpdate}
        onSearchMatchNavigate={p.onSearchMatchNavigate}
        cutGaps={p.cutGaps}
        cutGapDisabled={p.cutGapDisabled}
        cutsEnabled={p.jumpCutsEnabled}
      />
    )}

    {p.mainTab === 'audio' && (
      <>
        <TabBar<AudioSubTab>
          tabs={[
            { value: 'music', label: 'Music' },
            { value: 'mixer', label: 'Mixer' },
            { value: 'reactivity', label: 'Reactivity' },
          ]}
          value={p.audioSubTab}
          onChange={p.setAudioSubTab}
          variant="sub"
        />
        {p.audioSubTab === 'music' && (
          <MusicLibraryControls
            assets={p.musicLibrary}
            durations={p.musicAssetDurations}
            selectedAssetIds={p.selectedMusicAssetIds}
            onSelectedAssetIdsChange={p.setSelectedMusicAssetIds}
            onPickFiles={p.onPickMusicFiles}
            onDeleteAsset={p.onDeleteMusicAsset}
            onAutoArrangeSelected={p.onAutoArrangeSelectedMusic}
            arrangedClipCount={p.musicTimelineClips.length}


            onClearTimeline={p.onClearMusicTimeline}
            selectedMusicClip={p.selectedMusicClip}
            selectedMusicClipName={p.selectedMusicClipName}
            onUpdateSelectedClip={p.onUpdateSelectedMusicClip}
            onDeleteSelectedClip={p.onDeleteSelectedMusicClip}
          />
        )}
        {p.audioSubTab === 'reactivity' && (
          <ReactivityControls value={p.audioReactivity} onChange={p.setAudioReactivity} hasAudio={!!p.audioInfo} bandsRef={p.lastBandsRef} />
        )}
        {p.audioSubTab === 'mixer' && (
          <MusicControls
            value={p.music}
            onChange={p.setMusic}
            hasMusic={p.musicLibrary.length > 0 || !!p.musicInfo}
            musicName={p.musicLibrary[0]?.originalName ?? p.musicInfo?.name ?? null}
            onPickFile={p.onPickMusicFile}
            onClear={p.onClearMusic}
            duckGainRef={p.musicDuckGainRef}
            speechRmsRef={p.speechRmsRef}
            videoVolume={p.mediaVolume}
            onVideoVolumeChange={p.setMediaVolume}
            videoMuted={p.muted}
            onVideoMutedChange={p.setMuted}
            limiter={p.limiter}
            onLimiterChange={p.setLimiter}
            limiterReductionRef={p.limiterReductionRef}
            showFileSection={false}
          />
        )}
      </>
    )}

    {p.mainTab === 'editor' && (
      <EditorPanel {...p} hasMedia={!!(p.videoInfo || p.audioInfo)} />
    )}

    {p.mainTab === 'editor' && p.editorSubTab === 'drafts' && p.activeProjectId && (
      <ClipDraftsPanel
        key={p.activeProjectId}
        projectId={p.activeProjectId}
        setMicroTimelines={p.setMicroTimelines}
        setCustomCuts={p.setCustomCuts}
        setSelectedClipId={p.setSelectedClipId}
        setEditorMode={p.setEditorMode}
        showManualCuts={p.showManualCuts}
        setShowManualCuts={p.setShowManualCuts}
        playing={p.playing}
        togglePlay={p.togglePlay}
        onSeekMs={(ms) => p.onSearchMatchNavigate(ms, ms)}
      />
    )}

    {p.mainTab === 'editor' && p.editorSubTab === 'taste' && <TastePanel />}

    {p.mainTab === 'editor' && p.editorSubTab === 'cuts' && (
      <CutsListPanel
        key={p.activeProjectId}
        projectId={p.activeProjectId}
        clipName={p.selectedClipName} range={p.activeExportParams}
        overrides={p.cutOverrides} onReset={p.onResetGaps}
        gaps={p.cutGaps}
        disabled={p.cutGapDisabled}
        mediaDuration={p.mediaDuration}
        cutsEnabled={p.jumpCutsEnabled}
        selectedKey={p.selectedCutKey}
        onSelect={p.onSelectCut}
        editorPlaying={p.playing}
        onPauseEditor={p.togglePlay}
        onSeekMs={(ms) => p.onSearchMatchNavigate(ms, ms)}
        onRemove={p.onRemoveSelectedCustomCut}
        onToggleDisabled={p.onToggleSelectedGapDisabled}
      />
    )}

    {p.mainTab === 'export' && (
      <>
        <TabBar<ExportSubTab>
          tabs={[
            { value: 'export', label: 'Output' },
            { value: 'presets', label: 'Presets' },
            { value: 'tests', label: 'Tests' },
            { value: 'finalize', label: 'Finalize' },
          ]}
          value={exportSubTab}
          onChange={setExportSubTab}
          variant="sub"
        />
        {exportSubTab === 'export' && <ExportPanel {...p} />}
        {exportSubTab === 'presets' && (
          <ImportPresetPanel
            projects={p.projects}
            activeProjectId={p.activeProjectId}
            currentPresetId={p.currentPresetId}
            onPresetIdChange={p.setCurrentPresetId}
            currentSettings={p.currentPresetSettings}
            onApplySettings={p.onApplyPresetSettings}
            addToast={p.addToast}
          />
        )}
        {exportSubTab === 'tests' && (
          <ExportTestSection
            projectId={p.activeProjectId}
            initialOffsetSec={p.playheadSecond}
            addToast={p.addToast}
          />
        )}
        {exportSubTab === 'finalize' && <FinalizePanel projectId={p.activeProjectId}
          onSeek={(second) => p.onSearchMatchNavigate(second * 1000, second * 1000)} />}
      </>
    )}
  </div>
  );
};
