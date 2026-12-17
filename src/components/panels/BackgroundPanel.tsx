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
        <TabBar<'grid'|'color'> variant="choice" tabs={[{value:'grid',label:'Transparency'},{value:'color',label:'Solid color'}]}
          value={bgOffMode} onChange={setBgOffMode} />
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
        sourceLabel={bg.noiseOff ? 'Source · flat color' : 'Source · noise'}
        playheadSecond={playheadSecond}
        sourceEnabled={!bg.noiseOff}
        onToggleSource={() => setBg((cur) => ({ ...cur, noiseOff: !cur.noiseOff }))}
        sourceControls={bg.noiseOff ? (
          <Section title="Flat color" help="Effects still apply to this color. Disable the effects for a plain background.">
            <ColorInput
              label="color"
              value={bg.solidColor ?? DEFAULT_SOLID_COLOR}
              onChange={(c) => setBg((cur) => ({ ...cur, solidColor: c }))}
            />
          </Section>
        ) : <BackgroundControls value={bg} onChange={setBg} onReset={() => setBg((cur) => ({ ...cur, ...DEFAULT_BACKGROUND }))} />}
      />
    )}
  </>
  );
};
