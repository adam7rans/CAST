import { useStageDrag } from './useStageDrag';
import React from 'react';
import { Section } from '../Controls';
import { Select } from '../ui/Menu';
import { SHADER_DEFINITIONS, getShaderDefinition } from '../../lib/pipeline/registry';
import type { PipelineStage } from '../../lib/pipeline/types';
import { StageControls } from './StageControls';
import type { StageListProps } from './StageListEditor';

interface Props extends Omit<StageListProps, 'setStages'> {
  selected: string | null;
  select: (id: string) => void;
  add: (type: string) => void;
  move: (from: number, to: number) => void;
  remove: (id: string, name: string) => void;
  update: (stage: PipelineStage) => void;
  names: string[];
}

const options = SHADER_DEFINITIONS.map((d) => ({ value: d.type, label: d.label, hint: d.description }));

/** Original list and separate parameter panel. Both layouts share the same edit commands. */
export function BeforePipeline({
  stages,
  sourceLabel,
  sourceControls,
  sourceEnabled,
  onToggleSource,
  playheadSecond,
  selected,
  select,
  names,
  move,
  remove,
  update,
  add,
}: Props) {
  const drag = useStageDrag(stages, move);
  const current = stages.find((s) => s.id === selected);
  const def = current && getShaderDefinition(current.type);
  return (
    <>
      <Section title="Effects" help="Effects run from top to bottom. Drag a row or use its arrows to reorder.">
        <div className="before-effect" data-active={!current}>
          {onToggleSource ? (
            <button aria-pressed={sourceEnabled} aria-label="Enable source noise" onClick={onToggleSource}>
              {sourceEnabled ? '●' : '○'}
            </button>
          ) : (
            <span aria-hidden>▸</span>
          )}
          <button className="action quiet" onClick={() => select('source')}>
            {sourceLabel}
          </button>
        </div>
        {stages.map((s, i) => {
          const { handle, target } = drag(s.id, i);
          return (
            <div className="before-effect" data-active={current === s} key={s.id} {...handle} {...target}>
              <span title="Drag to reorder">⠿</span>
              <button
                aria-label={'Enable ' + names[i]}
                aria-pressed={s.enabled}
                onClick={() => update({ ...s, enabled: !s.enabled })}
              >
                {s.enabled ? '●' : '○'}
              </button>
              <button className="action quiet" onClick={() => select(s.id)}>
                {names[i]}
              </button>
              <button title="Move up" disabled={!i} onClick={() => move(i, i - 1)}>
                ▲
              </button>
              <button title="Move down" disabled={i === stages.length - 1} onClick={() => move(i, i + 1)}>
                ▼
              </button>
              <button title="Remove" aria-label={'Remove ' + names[i]} onClick={() => remove(s.id, names[i])}>
                ✕
              </button>
            </div>
          );
        })}
        <Select label="Add shader" value={null} options={options} placeholder="+ Add shader…" onChange={add} />
      </Section>
      {current && def ? (
        <StageControls key={current.id} stage={current} def={def} animationTime={playheadSecond} onChange={update} />
      ) : (
        sourceControls
      )}
    </>
  );
}
