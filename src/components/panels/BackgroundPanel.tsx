import React from 'react';
import {
  DEFAULT_BACKGROUND,
  type BackgroundParams, type DitherParams,
} from '../../lib/types';
import { Section, ColorInput } from '../Controls';
import { BackgroundControls } from '../ParamControls';
import { StageListEditor } from '../pipeline/StageListEditor';
import { backgroundStages } from '../../lib/pipeline/backgroundPipeline';
import { TabBar } from '../Tabs';

interface Props {
  bg: BackgroundParams;
  setBg: React.Dispatch<React.SetStateAction<BackgroundParams>>;
  bgDither: DitherParams;
  playheadSecond: number;
  bgLayerOn: boolean;
  bgOffMode: 'grid' | 'color';
  setBgOffMode: React.Dispatch<React.SetStateAction<'grid' | 'color'>>;
  bgOffColor: string;
  setBgOffColor: React.Dispatch<React.SetStateAction<string>>;
}

const DEFAULT_SOLID_COLOR = '#000000';

export const BackgroundPanel: React.FC<Props> = ({
  bg, setBg, bgDither, playheadSecond,
  bgLayerOn, bgOffMode, setBgOffMode, bgOffColor, setBgOffColor,
}) => {
  const mode = bg.mode === 'color' ? 'color' : 'shader';
  return (
  <>
    {!bgLayerOn && (
      <Section title="Off state">
        <div style={{ display: 'flex', gap: 4, marginBottom: 8 }}>
          <button
            onClick={() => setBgOffMode('grid')}
            style={{
              flex: 1, padding: '4px 0', border: '1px solid #333', borderRadius: 3,
              background: bgOffMode === 'grid' ? '#1f6feb' : 'transparent',
              color: bgOffMode === 'grid' ? '#fff' : '#888',
              cursor: 'pointer', fontFamily: 'inherit', fontSize: 11,
              textTransform: 'uppercase', letterSpacing: 0.5,
            }}
          >
            Transparency
          </button>
          <button
            onClick={() => setBgOffMode('color')}
            style={{
              flex: 1, padding: '4px 0', border: '1px solid #333', borderRadius: 3,
              background: bgOffMode === 'color' ? '#1f6feb' : 'transparent',
              color: bgOffMode === 'color' ? '#fff' : '#888',
              cursor: 'pointer', fontFamily: 'inherit', fontSize: 11,
              textTransform: 'uppercase', letterSpacing: 0.5,
            }}
          >
            Solid Color
          </button>
        </div>
        {bgOffMode === 'color' && (
          <ColorInput label="color" value={bgOffColor} onChange={setBgOffColor} />
        )}
      </Section>
    )}
    <TabBar<'color' | 'shader'>
      tabs={[
        { value: 'color', label: 'Color' },
        { value: 'shader', label: 'Shader' },
      ]}
      value={mode}
      onChange={(m) => setBg((cur) => ({ ...cur, mode: m }))}
      variant="sub"
    />
    {mode === 'color' && (
      <Section title="Solid color">
        <ColorInput
          label="color"
          value={bg.solidColor ?? DEFAULT_SOLID_COLOR}
          onChange={(c) => setBg((cur) => ({ ...cur, solidColor: c }))}
        />
      </Section>
    )}
    {mode === 'shader' && (
      <StageListEditor
        stages={backgroundStages(bg, bgDither)}
        setStages={(next) => setBg((cur) => ({ ...cur, pipeline: next }))}
        sourceLabel="Source · noise"
        playheadSecond={playheadSecond}
        sourceControls={<BackgroundControls value={bg} onChange={setBg} onReset={() => setBg((cur) => ({ ...cur, ...DEFAULT_BACKGROUND }))} />}
      />
    )}
  </>
  );
};
