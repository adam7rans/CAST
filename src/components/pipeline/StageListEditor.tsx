import React, { useRef, useState } from 'react';
import { Icon } from '../ui/Icon';
import { Select } from '../ui/Menu';
import { confirmDialog } from '../ui/Dialog';
import { SHADER_DEFINITIONS, createStage, getShaderDefinition } from '../../lib/pipeline/registry';
import type { PipelineStage } from '../../lib/pipeline/types';
import { StageControls } from './StageControls';
import { BeforePipeline } from './BeforePipeline';
import { useBefore } from '../ui/InterfaceComparison';
import { useStageDrag } from './useStageDrag';
import './pipeline.css';

const SOURCE = 'source';

export interface StageListProps {
  stages: PipelineStage[];
  setStages: (next: PipelineStage[]) => void;
  sourceLabel: string;
  sourceControls: React.ReactNode;
  playheadSecond: number;
  sourceEnabled?: boolean;
  onToggleSource?: () => void;
}

const shaderOptions = SHADER_DEFINITIONS.map(({ type, label, description }) => ({
  value: type,
  label: (
    <span className="shader-option" title={description}>
      <i aria-hidden className={'sample sample-' + type} />
      {label}
    </span>
  ),
}));

function Enable({ name, enabled, change }: { name: string; enabled: boolean; change: () => void }) {
  return (
    <button
      className="switch"
      aria-label={'Enable ' + name}
      role="switch"
      aria-checked={enabled}
      onClick={change}
      title={enabled ? 'Bypass ' + name : 'Enable ' + name}
    />
  );
}

/** Source stays fixed. Opening an effect never modifies the rendering order. */
export function StageListEditor({
  stages,
  setStages,
  sourceLabel,
  sourceControls,
  playheadSecond,
  sourceEnabled,
  onToggleSource,
}: StageListProps) {
  const before = useBefore();
  const [selected, setSelected] = useState<string | null>(
    () => (!before && stages.find((s) => s.enabled)?.id) || stages[0]?.id || SOURCE,
  );
  const [animationPanel, setAnimationPanel] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const active = selected && selected !== SOURCE && !stages.some((s) => s.id === selected) ? SOURCE : selected;
  const reveal = (id: string, focus = false) => {
    setSelected(id);
    if (before) return;
    requestAnimationFrame(() => {
      const row = root.current?.querySelector<HTMLButtonElement>('.effect-name[aria-expanded=true]');
      if (!row) return;
      if (focus) row.focus({ preventScroll: true });
      const scroller = root.current?.closest('.cast-scroll');
      if (!scroller) return;
      const card = row.closest('.effect')!.getBoundingClientRect();
      const bounds = scroller.getBoundingClientRect();
      const top = card.top - bounds.top - 10;
      const bottom = card.bottom - bounds.bottom + 10;
      if (top < 0 || bottom > 0) scroller.scrollTop += Math.min(top, Math.max(0, bottom));
    });
  };
  const toggle = (id: string) => (active === id ? setSelected(null) : reveal(id));
  const move = (from: number, to: number) => {
    if (from < 0 || to < 0 || to >= stages.length || from === to) return;
    const next = stages.slice();
    next.splice(to, 0, next.splice(from, 1)[0]);
    setStages(next);
  };
  const add = (type: string) => {
    const stage = createStage(type);
    setStages([...stages, stage]);
    reveal(stage.id, true);
  };
  const remove = async (id: string, name: string) => {
    if (
      !(await confirmDialog({
        title: 'Remove ' + name + '?',
        message: 'This removes the effect and its adjustments from the pipeline.',
        confirmLabel: 'Remove',
        danger: true,
      }))
    )
      return;
    setStages(stages.filter((s) => s.id !== id));
    if (selected === id) setSelected(null);
  };
  const update = (stage: PipelineStage) => setStages(stages.map((s) => (s.id === stage.id ? stage : s)));
  const drag = useStageDrag(stages, move);
  const counts = new Map<string, number>();
  const numbers = stages.map(({ type }) => {
    const n = (counts.get(type) ?? 0) + 1;
    counts.set(type, n);
    return n;
  });

  const names = stages.map(
    ({ type }, i) => (getShaderDefinition(type)?.label ?? type) + (counts.get(type)! > 1 ? ' ' + numbers[i] : ''),
  );

  if (before)
    return (
      <BeforePipeline
        stages={stages}
        selected={active}
        names={names}
        select={setSelected}
        sourceLabel={sourceLabel}
        sourceControls={sourceControls}
        playheadSecond={playheadSecond}
        sourceEnabled={sourceEnabled}
        onToggleSource={onToggleSource}
        add={add}
        move={move}
        remove={remove}
        update={update}
      />
    );

  return (
    <div className="pipeline" ref={root}>
      <div className="pipeline-title">
        <h3>Effect pipeline</h3>
        <Select
          label="Add shader"
          className="shader-add"
          chevron={false}
          value={null}
          options={shaderOptions}
          onChange={add}
          placeholder={
            <span className="row">
              <Icon name="plus" />
              Add shader
            </span>
          }
        />
      </div>
      <div className="effect" data-open={active === SOURCE}>
        <div className="effect-head source-head">
          <button className="effect-name" aria-expanded={active === SOURCE} onClick={() => toggle(SOURCE)}>
            <Icon name={onToggleSource ? 'layers' : 'crop'} size={18} />
            <span className="truncate">{sourceLabel}</span>
            <Icon name="chev" />
          </button>
          {onToggleSource && <Enable name="source noise" enabled={!!sourceEnabled} change={onToggleSource} />}
        </div>
        {active === SOURCE && <div className="effect-body">{sourceControls}</div>}
      </div>
      {stages.map((stage, i) => {
        const { id, type, enabled } = stage;
        const def = getShaderDefinition(type);
        const name = names[i];
        const { handle, target } = drag(id, i);
        const open = active === id;
        const moves = [
          ...(i > 0 ? [{ value: 'up', label: 'Move up' }] : []),
          ...(i < stages.length - 1 ? [{ value: 'down', label: 'Move down' }] : []),
          { value: 'remove', label: <span className="error">Remove effect</span> },
        ];
        return (
          <div className="effect" key={id} data-open={open} {...target}>
            <div className="effect-head">
              <button
                className="effect-grip"
                {...handle}
                title="Drag to reorder or use ↑ and ↓"
                aria-label={'Reorder ' + name + ' with arrow keys'}
                onKeyDown={(e) => {
                  if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
                  e.preventDefault();
                  move(i, i + (e.key === 'ArrowUp' ? -1 : 1));
                }}
              >
                <Icon name="grip" size={18} />
              </button>
              <button className="effect-name" aria-expanded={open} onClick={() => toggle(id)} title={def?.description}>
                <i aria-hidden className={'sample sample-' + type} />
                <span className="truncate">{name}</span>
                <Icon name="chev" />
              </button>
              <Enable name={name} enabled={enabled} change={() => update({ ...stage, enabled: !enabled })} />
              <Select
                label={name + ' actions'}
                className="effect-actions"
                chevron={false}
                value={null}
                options={moves}
                placeholder="•••"
                onChange={(v) => (v === 'remove' ? void remove(id, name) : move(i, i + (v === 'up' ? -1 : 1)))}
              />
            </div>
            {open && def && (
              <div className="effect-body">
                <StageControls
                  mode={{ animate: animationPanel === id, setAnimate: (on) => setAnimationPanel(on ? id : null) }}
                  stage={stage}
                  def={def}
                  animationTime={playheadSecond}
                  onChange={update}
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
