import React, { useState } from 'react';
import {
  DEFAULT_VIDEO, DEFAULT_VIDEO_GRADIENT, DEFAULT_VIDEO_LEVELS, DEFAULT_VIDEO_TONE,
  DEFAULT_VIDEO_COLOR, DEFAULT_VIDEO_DISTORTION, DEFAULT_VIDEO_DISTORTION_ANIMATION, DEFAULT_VIDEO_DITHER, DEFAULT_VIDEO_REZ,
  DEFAULT_VIDEO_POSITION, DEFAULT_VIDEO_POSITION_ANIMATION, normalizeVideoShaderParams, type VideoShaderParams,
} from '../../lib/types';
import { VIDEO_PRESETS } from '../../lib/presets';
import { Section, Select, Toggle } from '../Controls';
import {
  VideoGradientSection, VideoImageSection, VideoRezSection,
  VideoPositionSection, VideoDistortionSection, VideoDitherSection,
} from '../ParamControls';
import { VideoPositionAnimationSection } from '../VideoPositionAnimationSection';
import { VideoDistortionAnimationSection } from '../VideoDistortionAnimationSection';
import { TabBar } from '../Tabs';
import { PipelineEditor } from '../pipeline/PipelineEditor';
import { convertToLegacy, convertToPipeline, keepPipeline } from '../../lib/pipeline/legacyConversion';
import type { VideoShaderSubTab, VideoSubTab } from '../../lib/constants';
import { confirmDialog } from '../ui/Dialog';

const MediaDropZone: React.FC<{
  onDrop: React.DragEventHandler<HTMLDivElement>;
  onPickFile: React.ChangeEventHandler<HTMLInputElement>;
}> = ({ onDrop, onPickFile }) => {
  const [over, setOver] = useState(false);
  return (
    <label
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { setOver(false); onDrop(e as any); }}
      style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '28px 16px',
        border: `2px dashed ${over ? 'var(--line-strong)' : 'var(--line-strong)'}`,
        borderRadius: 6,
        background: over ? 'rgba(200,202,206,0.08)' : 'transparent',
        color: over ? 'var(--text)' : 'var(--faint)',
        cursor: 'pointer',
        transition: 'border-color 150ms, background 150ms, color 150ms',
        fontFamily: 'inherit',
        fontSize: 13,
        textAlign: 'center',
      }}
    >
      Drop video or audio here
      <input type="file" accept="video/*,audio/*" onChange={onPickFile} style={{ display: 'none' }} />
    </label>
  );
};

interface Props {
  vid: VideoShaderParams;
  setVid: React.Dispatch<React.SetStateAction<VideoShaderParams>>;
  videoSubTab: VideoSubTab;
  setVideoSubTab: React.Dispatch<React.SetStateAction<VideoSubTab>>;
  videoShaderSubTab: VideoShaderSubTab;
  setVideoShaderSubTab: React.Dispatch<React.SetStateAction<VideoShaderSubTab>>;
  invertFinalOutput: boolean;
  setInvertFinalOutput: (value: boolean) => void;
  videoInfo: { name: string; duration: number; w: number; h: number } | null;
  audioInfo: { name: string; duration: number } | null;
  audioMode: boolean;
  playheadSecond: number;
  onPickFile: React.ChangeEventHandler<HTMLInputElement>;
  onDrop: React.DragEventHandler<HTMLDivElement>;
  onImportNativeMedia: () => void;
}

export const VideoPanel: React.FC<Props> = ({
  vid, setVid, videoSubTab, setVideoSubTab, videoShaderSubTab, setVideoShaderSubTab, invertFinalOutput, setInvertFinalOutput, videoInfo, audioInfo, audioMode, playheadSecond, onPickFile, onDrop, onImportNativeMedia,
}) => (
  <>
    {!videoInfo && !audioInfo ? (
      <Section title="Import media">
        <MediaDropZone onDrop={onDrop} onPickFile={onPickFile} />
        <button
          onClick={onImportNativeMedia}
          style={{
            display: 'block', width: '100%', padding: '10px 14px', background: 'var(--selected)',
            color: 'var(--text)', borderRadius: 3, cursor: 'pointer', border: 'none',
            fontFamily: 'inherit', marginTop: 8,
          }}
        >
          Add video or audio…
        </button>
      </Section>
    ) : (
      <>
        <TabBar<VideoSubTab>
          tabs={[
            { value: 'shader', label: 'Shader', disabled: audioMode },
            ...(vid.pipeline ? [] : [{ value: 'gradient' as const, label: 'Gradient', disabled: audioMode }]),
            { value: 'settings', label: 'Settings' },
          ]}
          value={audioMode && videoSubTab !== 'settings' ? 'settings' : (vid.pipeline && videoSubTab === 'gradient' ? 'shader' : videoSubTab)}
          onChange={setVideoSubTab}
          variant="sub"
        />
        {!audioMode && (
          <>
            {videoSubTab === 'gradient' && !vid.pipeline && (
              <VideoGradientSection value={vid} onChange={setVid} onReset={() => setVid(v => ({ ...v, ...DEFAULT_VIDEO_GRADIENT }))} />
            )}
            {(videoSubTab === 'shader' || (videoSubTab === 'gradient' && !!vid.pipeline)) && (
              <>
                <div className="row" style={{marginBottom:12}}>
                  <Toggle label="Effects" value={vid.shaderEnabled} onChange={shaderEnabled => setVid(v => ({...v,shaderEnabled}))} />
                  <Toggle label="Invert" value={invertFinalOutput} onChange={setInvertFinalOutput} />
                  <button className="action quiet push" onClick={() => setVid(vid.pipeline ? convertToPipeline(DEFAULT_VIDEO) : DEFAULT_VIDEO)}>
                    Restore all
                  </button>
                </div>
                {vid.pipeline ? (
                  <PipelineEditor vid={vid} setVid={setVid} playheadSecond={playheadSecond} />
                ) : (
                <>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '6px 8px', marginBottom: 6, border: '1px dashed var(--edge)', borderRadius: 5, color: 'var(--muted)', fontSize: 11 }}>
                  <span>Fixed shader order. The pipeline lets you reorder and add shaders.</span>
                  <button
                    onClick={() => { void confirmDialog({ title: 'Switch to the shader pipeline?', message: 'The look stays the same, and only this project changes. The pipeline lets you reorder shaders and add new ones. Undo (Cmd+Z) reverts it.', confirmLabel: 'Use pipeline' }).then((ok) => ok && setVid(convertToPipeline(vid))); }}
                    style={{ flexShrink: 0, padding: '3px 8px', background: 'var(--selected)', color: 'var(--text)', border: 'none', borderRadius: 3, cursor: 'pointer', fontFamily: 'inherit', fontSize: 10.5 }}
                  >
                    Use pipeline
                  </button>
                </div>
                <TabBar<VideoShaderSubTab>
                  tabs={[
                    { value: 'image', label: 'Image' },
                    { value: 'rez', label: 'Rez' },
                    { value: 'distortion', label: 'Distort' },
                    { value: 'dither', label: 'Dither' },
                    { value: 'position', label: 'Position', divider: true },
                  ]}
                  value={videoShaderSubTab}
                  onChange={setVideoShaderSubTab}
                  variant="sub"
                />
                {videoShaderSubTab === 'image' && <VideoImageSection value={vid} onChange={setVid} onReset={() => setVid(v => ({ ...v, ...DEFAULT_VIDEO_LEVELS, ...DEFAULT_VIDEO_TONE, ...DEFAULT_VIDEO_COLOR }))} />}
                {videoShaderSubTab === 'rez' && <VideoRezSection value={vid} onChange={setVid} onReset={() => setVid(v => ({ ...v, ...DEFAULT_VIDEO_REZ }))} />}
                {videoShaderSubTab === 'distortion' && (
                  <>
                    <VideoDistortionSection value={vid} onChange={setVid} animationTime={playheadSecond} onReset={() => setVid(v => ({ ...v, ...DEFAULT_VIDEO_DISTORTION }))} />
                    <VideoDistortionAnimationSection value={vid} onChange={setVid} onReset={() => setVid(v => ({ ...v, ...DEFAULT_VIDEO_DISTORTION_ANIMATION }))} />
                  </>
                )}
                {videoShaderSubTab === 'dither' && <VideoDitherSection value={vid} onChange={setVid} onReset={() => setVid(v => ({ ...v, ...DEFAULT_VIDEO_DITHER }))} />}
                {videoShaderSubTab === 'position' && (
                  <>
                    <VideoPositionSection value={vid} onChange={setVid} animationTime={playheadSecond} onReset={() => setVid(v => ({ ...v, ...DEFAULT_VIDEO_POSITION }))} />
                    <VideoPositionAnimationSection value={vid} onChange={setVid} onReset={() => setVid(v => ({ ...v, ...DEFAULT_VIDEO_POSITION_ANIMATION }))} />
                  </>
                )}
                </>
                )}
              </>
            )}
          </>
        )}
        {videoSubTab === 'settings' && (
          <>
            <Section title="Source">
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
                <div style={{ color: 'var(--muted)', minWidth: 0 }}>
                  {videoInfo
                    ? <>{videoInfo.name}<br />{videoInfo.w}×{videoInfo.h} · {videoInfo.duration.toFixed(2)}s</>
                    : <>{audioInfo!.name}<br />audio-only · {audioInfo!.duration.toFixed(2)}s</>}
                </div>
                <button
                  onClick={onImportNativeMedia}
                  style={{
                    flexShrink: 0,
                    display: 'inline-block',
                    padding: '6px 12px',
                    background: 'var(--surface)',
                    color: 'var(--text)',
                    borderRadius: 3,
                    cursor: 'pointer',
                    border: 'none',
                    fontFamily: 'inherit',
                  }}
                >
                  Replace by moving file…
                </button>
              </div>
            </Section>
            {!audioMode && (
              <Section title="Shader engine">
                <div style={{ color: 'var(--muted)', lineHeight: 1.5, marginBottom: 8 }}>
                  {vid.pipeline
                    ? 'Pipeline: shaders run in the order you set and you can add more. Only this project uses it.'
                    : 'Legacy: one fixed shader (image → rez → distort → dither). Pipeline lets you reorder shaders and add new ones.'}
                </div>
                <button
                  onClick={() => {
                    if (vid.pipeline) {
                      void confirmDialog({ title: 'Switch back to the legacy shader?', message: 'Your legacy settings come back exactly as they were before converting. Changes made in the pipeline are not carried over. Undo (Cmd+Z) reverts it.', confirmLabel: 'Switch back' }).then((ok) => ok && setVid(convertToLegacy(vid)));
                    } else {
                      void confirmDialog({ title: 'Switch to the shader pipeline?', message: 'The look stays the same, and only this project changes. The pipeline lets you reorder shaders and add new ones. Undo (Cmd+Z) reverts it.', confirmLabel: 'Use pipeline' }).then((ok) => ok && setVid(convertToPipeline(vid)));
                    }
                  }}
                  style={{ padding: '6px 12px', background: 'var(--surface)', color: 'var(--text)', borderRadius: 3, cursor: 'pointer', border: 'none', fontFamily: 'inherit' }}
                >
                  {vid.pipeline ? 'Switch back to legacy shader…' : 'Convert this project to pipeline…'}
                </button>
              </Section>
            )}
            {!audioMode && (
              <Section title="Preset">
                <Select
                  label="load"
                  value={''}
                  options={[
                    { label: '— pick a preset —', value: '' },
                    ...VIDEO_PRESETS.map((p) => ({ label: p.name, value: p.name })),
                  ]}
                  onChange={(name) => {
                    const p = VIDEO_PRESETS.find((x) => x.name === name);
                    if (p) setVid((cur) => keepPipeline(cur, normalizeVideoShaderParams(p.params)));
                  }}
                />
              </Section>
            )}
          </>
        )}
      </>
    )}
  </>
);
