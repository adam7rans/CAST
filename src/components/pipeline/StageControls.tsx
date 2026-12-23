import { TabBar } from '../Tabs';
import React from 'react';
import { Section, Slider, Toggle, ColorInput, Select } from '../Controls';
import { AnimationRangeControl } from '../AnimationRangeControl';
import { Icon } from '../ui/Icon';
import { Popover } from '../ui/Popover';
import { resolveAnimationValue } from '../../lib/videoPositionAnimation';
import { GradientStagePanel } from './GradientStagePanel';
import type { AnimationRange } from '../../lib/types';
import type { PipelineStage, ShaderDefinition, StageControl, StageParamValue } from '../../lib/pipeline/types';

type SliderControl = Extract<StageControl, { kind: 'slider' }>;

const defaultRange = (c: SliderControl, value: number): AnimationRange => ({
  enabled: false,
  from: value,
  to: Math.min(c.max, value + (c.max - c.min) * 0.25),
  loop: 4,
});

interface Props {
  mode?: { animate: boolean; setAnimate: (on: boolean) => void };
  stage: PipelineStage;
  def: ShaderDefinition;
  animationTime: number;
  onChange: (stage: PipelineStage) => void;
}

/** Renders the control panel for one pipeline stage straight from its ShaderDefinition. */
export const StageControls: React.FC<Props> = ({ stage, def, animationTime, onChange, mode }) => {
  const animate = mode?.animate;
  if (def.customPanel === 'gradient') return <GradientStagePanel inline={!!mode} stage={stage} onChange={onChange} />;
  const setParam = (key: string, value: StageParamValue) =>
    onChange({ ...stage, params: { ...stage.params, [key]: value } });
  const setRange = (key: string, range: AnimationRange) =>
    onChange({ ...stage, animation: { ...stage.animation, [key]: range } });
  const visible = def.controls.filter((c) => !c.showIf || c.showIf(stage.params));
  const animatable = def.controls.filter((c): c is SliderControl => c.kind === 'slider' && !!c.animatable);

  const renderControl = (c: StageControl) => {
    const value = stage.params[c.key];
    switch (c.kind) {
      case 'slider': {
        const range = stage.animation?.[c.key];
        const live = resolveAnimationValue(
          range ?? { enabled: false, from: 0, to: 0, loop: 1 },
          Number(value),
          animationTime,
        );
        return (
          <Slider
            key={c.key}
            label={c.label}
            value={live}
            min={c.min}
            max={c.max}
            step={c.step}
            readOnly={!!range?.enabled}
            onChange={(v) => setParam(c.key, v)}
          />
        );
      }
      case 'toggle':
        return <Toggle key={c.key} label={c.label} value={!!value} onChange={(v) => setParam(c.key, v)} />;
      case 'color':
        return <ColorInput key={c.key} label={c.label} value={String(value)} onChange={(v) => setParam(c.key, v)} />;
      case 'select':
        return (
          <Select
            key={c.key}
            label={c.label}
            value={Number(value)}
            options={c.options}
            onChange={(v) => setParam(c.key, parseInt(v, 10))}
          />
        );
      case 'segment':
        return (
          <div key={c.key} className="control-row segment-row">
            <span>{c.label}</span>
            <TabBar
              variant="sub"
              label={c.label}
              value={String(!!value)}
              onChange={(v) => setParam(c.key, v === 'true')}
              tabs={c.options.map((o) => ({ value: String(o.value), label: o.label }))}
            />
          </div>
        );
    }
  };

  // A choice that swaps the settings under it keeps those settings in a group
  // beneath it, so it reads as "these belong to Gradient", not as more rows.
  const grouped = () => {
    const out: React.ReactNode[] = [];
    for (let i = 0; i < visible.length; i++) {
      const c = visible[i];
      if (c.kind !== 'segment') { out.push(renderControl(c)); continue; }
      const other = { ...stage.params, [c.key]: !stage.params[c.key] };
      const owned: StageControl[] = [];
      while (i + 1 < visible.length && visible[i + 1].showIf && !visible[i + 1].showIf!(other)) owned.push(visible[++i]);
      out.push(
        <div key={c.key} className="effect-choice-group">
          {renderControl(c)}
          {owned.length > 0 && <div key={String(stage.params[c.key])} className="effect-group">{owned.map(renderControl)}</div>}
        </div>,
      );
    }
    return out;
  };

  const animations =
    (!mode || animate) &&
    animatable.map((c) => (
      <AnimationRangeControl
        key={c.key}
        label={c.label}
        min={c.min}
        max={c.max}
        step={c.step}
        value={stage.animation?.[c.key] ?? defaultRange(c, Number(stage.params[c.key]))}
        onChange={(range) => setRange(c.key, range)}
      />
    ));

  if (!mode)
    return (
      <>
        <Section
          title={def.label}
          enabled={stage.enabled}
          onToggle={(enabled) => onChange({ ...stage, enabled })}
          onReset={() => onChange({ ...stage, params: { ...def.defaults }, animation: undefined })}
        >
          <span className="muted">{def.description}</span>
          {visible.map(renderControl)}
        </Section>
        {animatable.length > 0 && (
          <Section title="Animation" onReset={() => onChange({ ...stage, animation: undefined })}>
            {animations}
          </Section>
        )}
      </>
    );

  return (
    <>
      <div className="control-modes">
        {/* Only effects that can animate need to say which side you're on. */}
        {animatable.length > 0 && (
          <TabBar
            variant="sub"
            label="Shader controls"
            value={animate ? 'animate' : 'adjust'}
            onChange={(value) => mode.setAnimate(value === 'animate')}
            tabs={[
              { value: 'adjust', label: 'Adjust' },
              {
                value: 'animate',
                label: animatable.some((c) => stage.animation?.[c.key]?.enabled) ? 'Animate •' : 'Animate',
              },
            ]}
          />
        )}
        <div className="row push">
          <Popover className="info" title={def.label} align="right" trigger={() => <Icon name="info" />}>
            {def.description}
          </Popover>
          <button
            className="action quiet"
            title={animate ? 'Reset animation' : 'Reset adjustments'}
            onClick={() =>
              onChange(animate ? { ...stage, animation: undefined } : { ...stage, params: { ...def.defaults } })
            }
          >
            <Icon name="reset" />
            Reset
          </button>
        </div>
      </div>
      {animate ? animations : grouped()}
    </>
  );
};
