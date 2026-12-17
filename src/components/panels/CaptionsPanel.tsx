import React, { useCallback, useRef, useState } from 'react';
import { CaptionLinesView } from '../CaptionLinesView';
import {
  DEFAULT_CAPTION_STYLE, DEFAULT_CAPTION_SHADER, DEFAULT_CAPTION_SHADER_ANIMATION,
  type CaptionStyle, type CaptionShaderParams, type CaptionShaderWaveType,
} from '../../lib/types';
import type { CaptionMode, TranscriptData } from '../../lib/transcript';
import type { CaptionsSubTab } from '../../lib/constants';
import { Section, Select, Slider, Toggle } from '../Controls';
import { TabBar } from '../Tabs';
import { PillToggle } from '../LayerToggle';
import { useBefore } from '../ui/InterfaceComparison';
import { CaptionFontControls, CaptionPositionControls, CaptionStyleControls, CaptionTypeControls } from '../CaptionFontControls';
import { CaptionsEditor } from '../CaptionsEditor';
import { CaptionShaderAnimationSection } from '../CaptionShaderAnimationSection';
import { resolveCaptionShaderParams } from '../../lib/captionShaderAnimation';

const WAVE_TYPE_OPTIONS: { label: string; value: CaptionShaderWaveType }[] = [
  { label: 'Sine',     value: 'sine' },
  { label: 'Triangle', value: 'triangle' },
  { label: 'Sawtooth', value: 'sawtooth' },
  { label: 'Square',   value: 'square' },
  { label: 'Pulse',    value: 'pulse' },
  { label: 'Noise',    value: 'noise' },
];

const WAVE_TYPE_LABEL: Record<CaptionShaderWaveType, string> = {
  sine: 'sine wave',
  triangle: 'triangle wave',
  sawtooth: 'sawtooth wave',
  square: 'square wave',
  pulse: 'pulse wave',
  noise: 'noise',
};

interface Props {
  captionsSubTab: CaptionsSubTab;
  setCaptionsSubTab: React.Dispatch<React.SetStateAction<CaptionsSubTab>>;
  transcript: TranscriptData | null;
  transcriptName: string | null;
  captionMode: CaptionMode;
  setCaptionMode: React.Dispatch<React.SetStateAction<CaptionMode>>;
  captionStyle: CaptionStyle;
  setCaptionStyle: React.Dispatch<React.SetStateAction<CaptionStyle>>;
  captionShader: CaptionShaderParams;
  setCaptionShader: React.Dispatch<React.SetStateAction<CaptionShaderParams>>;
  playheadSecond: number;
  onPropagateCaptions: () => void;
  onPickTranscript: React.ChangeEventHandler<HTMLInputElement>;
  onEditorUpdate: (data: TranscriptData) => void;
  onSearchMatchNavigate: (startMs: number, endMs: number) => void;
  /** Cuts, so the Lines view can strike through skipped words. */
  cutGaps: Array<{ startMs: number; endMs: number; key: string }>;
  cutGapDisabled: Record<string, true>;
  cutsEnabled: boolean;
}

export const CaptionsPanel: React.FC<Props> = ({
  captionsSubTab, setCaptionsSubTab,
  transcript,
  captionMode, setCaptionMode,
  captionStyle, setCaptionStyle,
  captionShader, setCaptionShader,
  playheadSecond,
  onPropagateCaptions,
  onEditorUpdate, onSearchMatchNavigate,
  cutGaps, cutGapDisabled, cutsEnabled,
}) => {
  const before = useBefore();
  const tab = captionsSubTab === 'font' || (before && captionsSubTab === 'position') ? 'type' : captionsSubTab;
  const liveShader = resolveCaptionShaderParams(captionShader, playheadSecond);
  return (
    <>
    {(before || tab !== 'editor') && (
      <TabBar<CaptionsSubTab>
        label="Caption settings"
        tabs={before ? [
          { value: 'editor', label: 'Transcript' },
          { value: 'type', label: 'Style' },
          { value: 'shader', label: 'Effects' },
        ] : [
          { value: 'type', label: 'Style' },
          { value: 'position', label: 'Position' },
          { value: 'shader', label: 'Effects' },
        ]}
        value={tab}
        onChange={setCaptionsSubTab}
        variant="sub"
      />
    )}

    {tab === 'position' && (
      <div className="caption-settings">
        <CaptionPositionControls value={captionStyle} onChange={setCaptionStyle} />
      </div>
    )}
    {!before && tab === 'type' && (
      <CaptionStyleControls mode={captionMode} setMode={setCaptionMode} value={captionStyle} onChange={setCaptionStyle} />
    )}

    {captionsSubTab === 'editor' && (
      <>

          <EditorViewSwitch
            transcript={transcript} captionStyle={captionStyle} playheadSecond={playheadSecond}
            cutGaps={cutGaps} cutGapDisabled={cutGapDisabled} cutsEnabled={cutsEnabled}
            onEditorUpdate={onEditorUpdate} onSearchMatchNavigate={onSearchMatchNavigate}
          />

      </>
    )}

    {before && tab === 'type' && (
      <>
        <Section title="Caption type">
          <div style={{ display: 'flex', gap: 6 }}>
            <PillToggle label="Line mode" on={captionMode === 'line'} onClick={() => setCaptionMode('line')} />
            <PillToggle label="Word mode" on={captionMode === 'word'} onClick={() => setCaptionMode('word')} />
          </div>
        </Section>
        <CaptionTypeControls value={captionStyle} onChange={setCaptionStyle} onReset={() => setCaptionStyle(DEFAULT_CAPTION_STYLE)} />
      </>
    )}

    {before && tab === 'type' && (
      <CaptionFontControls value={captionStyle} onChange={setCaptionStyle} onReset={() => setCaptionStyle(DEFAULT_CAPTION_STYLE)} />
    )}

    {captionsSubTab === 'shader' && (
      <>
        <Section title={`Shader (${WAVE_TYPE_LABEL[captionShader.waveType]})`} onReset={() => setCaptionShader(DEFAULT_CAPTION_SHADER)}>
        <Toggle
          label="enabled"
          value={captionShader.enabled}
          onChange={(enabled) => setCaptionShader({ ...captionShader, enabled })}
        />
        <Select
          label="wave"
          value={captionShader.waveType}
          options={WAVE_TYPE_OPTIONS}
          onChange={(v) => setCaptionShader({ ...captionShader, waveType: v as CaptionShaderWaveType })}
        />
        <Slider
          label="speed"
          value={liveShader.speed}
          min={0} max={20} step={0.1}
          ticks={[2, 5, 10]}
          readOnly={captionShader.animation.speed.enabled}
          onChange={(speed) => setCaptionShader({ ...captionShader, speed })}
        />
        <Slider
          label={captionShader.waveType === 'noise' ? 'scale' : 'frequency'}
          value={liveShader.frequency}
          min={0} max={240} step={0.5}
          ticks={[20, 60, 120, 180]}
          readOnly={captionShader.animation.frequency.enabled}
          onChange={(frequency) => setCaptionShader({ ...captionShader, frequency })}
        />
        <Slider
          label="amplitude"
          value={Math.max(0, Math.min(0.01, liveShader.amplitude))}
          min={0} max={0.01} step={0.00005}
          ticks={[0.001, 0.003, 0.005, 0.008]}
          readOnly={captionShader.animation.amplitude.enabled}
          onChange={(amplitude) => setCaptionShader({
            ...captionShader,
            amplitude: Math.max(0, Math.min(0.01, amplitude)),
          })}
        />
        {captionShader.waveType !== 'noise' && (
          <Slider
            label="angle°"
            value={liveShader.angleDeg}
            min={0} max={360} step={1}
            ticks={[0, 90, 180, 270]}
            readOnly={captionShader.animation.angle.enabled}
            onChange={(angleDeg) => setCaptionShader({ ...captionShader, angleDeg: Math.round(angleDeg) })}
          />
        )}
        {captionShader.waveType === 'pulse' && (
          <Slider
            label="pulse width"
            value={liveShader.pulseWidth}
            min={0.05} max={0.95} step={0.01}
            ticks={[0.25, 0.5, 0.75]}
            readOnly={captionShader.animation.pulseWidth.enabled}
            onChange={(pulseWidth) => setCaptionShader({ ...captionShader, pulseWidth })}
          />
        )}
        </Section>
        <CaptionShaderAnimationSection
          value={captionShader}
          onChange={setCaptionShader}
          onReset={() => setCaptionShader((current) => ({ ...current, ...DEFAULT_CAPTION_SHADER_ANIMATION }))}
        />
      </>
    )}

    {captionsSubTab !== 'editor' && (
      <div style={{ padding: '8px 12px' }}>
        <button
          onClick={onPropagateCaptions}
          style={{
            width: '100%', padding: '6px 0', background: 'var(--panel)',
            border: '1px solid var(--edge)', borderRadius: 4, color: 'var(--muted)',
            cursor: 'pointer', fontSize: 11, fontFamily: 'inherit',
          }}
          onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--hover)'; e.currentTarget.style.color = 'var(--text)'; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = 'var(--panel)'; e.currentTarget.style.color = 'var(--muted)'; }}
        >
          Propagate to all crops
        </button>
      </div>
    )}
    </>
  );
};

/** Captions shown as lines (one per on-screen caption), or as the raw JSON for detailed edits. */
const EditorViewSwitch: React.FC<Pick<Props, 'transcript' | 'captionStyle' | 'playheadSecond' | 'cutGaps' | 'cutGapDisabled' | 'cutsEnabled' | 'onEditorUpdate' | 'onSearchMatchNavigate'>> = (p) => {
  const [view, setView] = useState<'lines' | 'json'>('lines');
  // Stable callbacks so the memoized JSON editor doesn't re-render on playhead ticks.
  const latest = useRef(p);
  latest.current = p;
  const onUpdate = useCallback((data: TranscriptData) => latest.current.onEditorUpdate(data), []);
  const onNavigate = useCallback((startMs: number, endMs: number) => latest.current.onSearchMatchNavigate(startMs, endMs), []);
  return (
    <>
      <div data-level="choice" style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <PillToggle label="Lines" on={view === 'lines'} onClick={() => setView('lines')} />
        <PillToggle label="JSON" on={view === 'json'} onClick={() => setView('json')} />
      </div>
      {!p.transcript ? (
        <div style={{ color: 'var(--muted)', fontSize: 12, lineHeight: 1.6 }}>
          No captions yet. They're created automatically when you import a video or audio file.
        </div>
      ) : view === 'lines' ? (
        <CaptionLinesView
          transcript={p.transcript} captionStyle={p.captionStyle} playheadSecond={p.playheadSecond}
          cuts={p.cutGaps} cutDisabled={p.cutGapDisabled} cutsEnabled={p.cutsEnabled}
          onSeekMs={(ms) => p.onSearchMatchNavigate(ms, ms)}
        />
      ) : (
        <CaptionsEditor transcript={p.transcript} onUpdate={onUpdate} onSearchMatchNavigate={onNavigate} />
      )}
    </>
  );
};
