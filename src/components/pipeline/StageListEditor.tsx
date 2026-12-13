import React, { useState } from 'react';
import { Section } from '../Controls';
import { C } from '../../lib/designTokens';
import { SHADER_DEFINITIONS, createStage, getShaderDefinition } from '../../lib/pipeline/registry';
import type { PipelineStage } from '../../lib/pipeline/types';
import { StageControls } from './StageControls';

const SOURCE = 'source';

const iconButton: React.CSSProperties = {
  width: 20, height: 20, padding: 0, background: 'transparent', color: C.faint, border: 'none',
  cursor: 'pointer', fontFamily: 'inherit', fontSize: 11, lineHeight: 1,
};

interface Props {
  stages: PipelineStage[];
  setStages: (next: PipelineStage[]) => void;
  /** Label of the fixed first row (e.g. "Source · position", "Source · noise"). */
  sourceLabel: string;
  /** Controls shown when the source row is selected. */
  sourceControls: React.ReactNode;
  playheadSecond: number;
  /** When given, the source row gets an on/off dot like the stages. */
  sourceEnabled?: boolean;
  onToggleSource?: () => void;
}

/**
 * Vertical, reorderable shader list shared by the Video and Background pipelines:
 * a fixed source row, then stages that run top to bottom. Selecting a row shows its controls below.
 */
export const StageListEditor: React.FC<Props> = ({ stages, setStages, sourceLabel, sourceControls, playheadSecond, sourceEnabled, onToggleSource }) => {
  const [selected, setSelected] = useState<string>(stages[0]?.id ?? SOURCE);
  const [dragId, setDragId] = useState<string | null>(null);
  const move = (from: number, to: number) => {
    if (to < 0 || to >= stages.length || from === to) return;
    const next = stages.slice();
    next.splice(to, 0, next.splice(from, 1)[0]);
    setStages(next);
  };
  const add = (type: string) => {
    const stage = createStage(type);
    setStages([...stages, stage]);
    setSelected(stage.id);
  };
  const remove = (id: string) => {
    setStages(stages.filter((s) => s.id !== id));
    if (selected === id) setSelected(SOURCE);
  };
  const update = (stage: PipelineStage) => setStages(stages.map((s) => (s.id === stage.id ? stage : s)));

  const rowStyle = (active: boolean, dragging: boolean): React.CSSProperties => ({
    display: 'flex', alignItems: 'center', gap: 6, padding: '2px 6px', borderRadius: 5, cursor: 'pointer',
    border: `1px solid ${active ? C.faint : C.line2}`, background: active ? C.line : C.field,
    opacity: dragging ? 0.4 : 1, marginBottom: 4,
  });

  const selectedStage = stages.find((s) => s.id === selected);
  const selectedDef = selectedStage ? getShaderDefinition(selectedStage.type) : undefined;
  const instanceCount = (type: string, id: string) => {
    const same = stages.filter((s) => s.type === type);
    return same.length > 1 ? ` ${same.findIndex((s) => s.id === id) + 1}` : '';
  };

  return (
    <>
      <Section title="Effects" help="Effects run from top to bottom. Drag a row or use its arrows to reorder.">
        <div onClick={() => setSelected(SOURCE)} style={rowStyle(selected === SOURCE || !selectedStage, false)}>
          {onToggleSource ? (
            <>
              <span style={{ width: 14 }} />
              <button
                aria-pressed={sourceEnabled} aria-label="Enable source noise"
                title={sourceEnabled ? 'On — click to turn off (flat color instead)' : 'Off — click to turn on'}
                onClick={(e) => { e.stopPropagation(); onToggleSource(); }}
                style={{ ...iconButton, color: sourceEnabled ? C.text : C.fainter, fontSize: 14 }}
              >{sourceEnabled ? '●' : '○'}</button>
            </>
          ) : (
            <span style={{ width: 20, textAlign: 'center', color: C.faint }}>▸</span>
          )}
          <button className="action quiet" style={{ flex: 1, justifyContent:"start", color: sourceEnabled === false ? C.faint : C.text, fontSize: 12 }}>{sourceLabel}</button>
        </div>
        {stages.map((stage, i) => (
          <div
            key={stage.id}
            draggable
            onDragStart={() => setDragId(stage.id)}
            onDragEnd={() => setDragId(null)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => { if (dragId) move(stages.findIndex((s) => s.id === dragId), i); setDragId(null); }}
            onClick={() => setSelected(stage.id)}
            style={rowStyle(selected === stage.id, dragId === stage.id)}
          >
            <span title="Drag to reorder" style={{ color: C.fainter, cursor: 'grab', width: 14 }}>⠿</span>
            <button
              aria-pressed={stage.enabled} aria-label={"Enable " + stage.type}
              title={stage.enabled ? 'On — click to bypass' : 'Off — click to enable'}
              onClick={(e) => { e.stopPropagation(); update({ ...stage, enabled: !stage.enabled }); }}
              style={{ ...iconButton, color: stage.enabled ? C.text : C.fainter, fontSize: 14 }}
            >{stage.enabled ? '●' : '○'}</button>
            <button className="action quiet" style={{ flex: 1, justifyContent:"start", color: stage.enabled ? C.text : C.faint, fontSize: 12 }}>
              {(getShaderDefinition(stage.type)?.label ?? stage.type) + instanceCount(stage.type, stage.id)}
            </button>
            <button title="Move up" disabled={i === 0} onClick={(e) => { e.stopPropagation(); move(i, i - 1); }} style={{ ...iconButton, opacity: i === 0 ? 0.3 : 1 }}>▲</button>
            <button title="Move down" disabled={i === stages.length - 1} onClick={(e) => { e.stopPropagation(); move(i, i + 1); }} style={{ ...iconButton, opacity: i === stages.length - 1 ? 0.3 : 1 }}>▼</button>
            <button title="Remove" onClick={(e) => { e.stopPropagation(); remove(stage.id); }} style={iconButton}>✕</button>
          </div>
        ))}
        <select
          value=""
          onChange={(e) => { if (e.target.value) add(e.target.value); }}
          style={{
            marginTop: 4, width: '100%', background: C.field, color: C.dim, border: `1px dashed ${C.line3}`, borderRadius: 5,
            padding: '6px 8px', fontFamily: 'inherit', fontSize: 11.5, cursor: 'pointer',
          }}
        >
          <option value="">+ Add shader…</option>
          {SHADER_DEFINITIONS.map((d) => <option key={d.type} value={d.type}>{d.label} — {d.description}</option>)}
        </select>
      </Section>

      {(selected === SOURCE || !selectedStage) && sourceControls}
      {selectedStage && selectedDef && (
        <StageControls stage={selectedStage} def={selectedDef} animationTime={playheadSecond} onChange={update} />
      )}
    </>
  );
};
