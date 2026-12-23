import React, { useEffect, useMemo, useRef, useState } from 'react';
import { C } from '../../lib/designTokens';
import { buildCutRows, removedSeconds, type CutGap, type CutRow } from '../../lib/cutRows';
import { type SkipType } from '../../lib/skipTypes';
import { fmt } from '../timeline/timelineUtils';
import { Icon } from '../ui/Icon';
import { confirmDialog } from '../ui/Dialog';
import { CutPlayerBar, useCutPlayer } from './JoinListener';
import { buildJoins } from '../../lib/joins';
import { Disclosure } from '../ui/Disclosure';
import { SkipLegend, SkipSwatch } from '../ui/SkipSwatch';
import { isDraftSkipKey, type SkipColorKind } from '../../lib/skipColors';

interface Props {
  projectId: string | null;
  gaps: CutGap[];
  clipName?: string;
  range: {startSecond: number; endSecond?: number};
  overrides: Record<string, unknown>;
  onReset: (keys: string[]) => void;
  disabled: Record<string, true>;
  mediaDuration: number;
  cutsEnabled: boolean;
  selectedKey: string | null;
  onSelect: (key: string | null) => void;
  onSeekMs: (ms: number) => void;
  /** The editor is playing; hearing a cut pauses it first. */
  editorPlaying: boolean;
  onPauseEditor: () => void;
  onRemove: (key: string) => void;
  onToggleDisabled: (key: string) => void;
}

const TYPE_ORDER: SkipType[] = ['manual', 'filler', 'mouth', 'silence'];
const TYPE_NAME: Record<SkipType, string> = { manual: 'Manual', filler: 'Filler', mouth: 'Mouth', silence: 'Silence' };
const colorOf = (row: CutRow): SkipColorKind => (isDraftSkipKey(row.key) ? 'draft' : row.type);

/** Every cut in the project, filterable by type: jump to, turn off, or delete each one. */
export const CutsListPanel: React.FC<Props> = (p) => {
  const [whole, setWhole] = useState(false);
  const local = !whole && !!p.clipName;
  const start = local ? p.range.startSecond : 0;
  const end = local ? p.range.endSecond ?? p.mediaDuration : p.mediaDuration;
  const rows = useMemo(
    () => buildCutRows(p.gaps, p.disabled, { start, end }, true),
    [p.gaps, p.disabled, start, end],
  );
  const counts = useMemo(() => {
    const c: Partial<Record<SkipType, number>> = {};
    for (const row of rows) c[row.type] = (c[row.type] ?? 0) + 1;
    return c;
  }, [rows]);
  const [filter, setFilter] = useState<SkipType | 'all'>('all');
  const shown = useMemo(() => (filter === 'all' ? rows : rows.filter((r) => r.type === filter)), [rows, filter]);
  const removed = removedSeconds(shown);

  const selectedRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => { selectedRef.current?.scrollIntoView({ block: 'nearest' }); }, [p.selectedKey]);

  // The sidebar re-renders on every playhead tick (~60×/s while playing); keep
  // the row list identical between ticks so hundreds of silence cuts cost nothing.
  const actions = useRef(p);
  actions.current = p;

  // Each active cut plays the join it makes (back-to-back cuts share one).
  const joins = useMemo(() => (p.cutsEnabled ? buildJoins(rows, { start, end }) : []), [rows, start, end, p.cutsEnabled]);
  const joinOf = useMemo(() => new Map(joins.flatMap((j, i) => j.keys.map((k) => [k, i] as const))), [joins]);
  const player = useCutPlayer(p.projectId, joins, joinOf, {
    // Show where the cut is: select it on the timeline and move the playhead with the sound.
    onStart: (key) => {
      if (actions.current.editorPlaying) actions.current.onPauseEditor();
      actions.current.onSelect(key);
    },
    onSourceTime: (sec) => actions.current.onSeekMs(sec * 1000),
  });
  const playingKey = player.current;
  const playingRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => { playingRef.current?.scrollIntoView({ block: 'nearest' }); }, [playingKey]);

  const playerRef = useRef(player);
  playerRef.current = player;
  const rowElements = useMemo(() => shown.map((row) => {
    const canPlay = joinOf.has(row.key);
    const isPlaying = row.key === playingKey;
    return (
      <CutListRow
        key={row.key}
        row={row}
        selected={row.key === p.selectedKey}
        playing={isPlaying}
        rowRef={isPlaying ? playingRef : row.key === p.selectedKey ? selectedRef : undefined}
        onPlay={canPlay ? () => (isPlaying ? playerRef.current.stop() : playerRef.current.play(row.key)) : undefined}
        onOpen={() => { actions.current.onSeekMs(row.startSec * 1000); actions.current.onSelect(row.key); }}
        onRemove={() => actions.current.onRemove(row.key)}
        onToggle={() => actions.current.onToggleDisabled(row.key)}
      />
    );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [shown, p.selectedKey, joinOf, playingKey]);
  const playable = useMemo(() => shown.filter((r) => joinOf.has(r.key)).map((r) => r.key), [shown, joinOf]);
  const nowRow = playingKey ? rows.find((r) => r.key === playingKey) : undefined;

  const changed = new Set([...Object.keys(p.overrides), ...Object.keys(p.disabled)]);
  const filtered = shown.map(row => row.key).filter(key => changed.has(key));
  const reset = (keys: string[], scope: string) => {
    void confirmDialog({
      title: `Reset ${keys.length} adjusted cut${keys.length === 1 ? '' : 's'}?`,
      message: `Restores the original timing and turns back on every adjusted cut ${scope}.`,
      confirmLabel: 'Reset',
      done: `Reset ${keys.length} cut${keys.length === 1 ? '' : 's'}.`,
    }).then((ok) => ok && p.onReset(keys));
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {p.clipName && <div className="tabs" data-level="choice">
        <button aria-pressed={local} onClick={() => {setWhole(false);setFilter('all');}}>{p.clipName}</button>
        <button aria-pressed={!local} onClick={() => {setWhole(true);setFilter('all');}}>Project</button>
      </div>}
      <div className="muted">
        {shown.filter(r => !r.disabled).length} active · {fmt(removed)} removed
        {shown.some(r => r.disabled) && ' · ' + shown.filter(r => r.disabled).length + ' kept'}
      </div>
      {changed.size > 0 && <Disclosure title="Reset adjustments">
        <div className="row">
          {filtered.length > 0 && <button className="action" onClick={() =>
            reset(filtered, 'in ' + (local ? p.clipName : 'this project') + (filter === 'all' ? '' : ' · ' + TYPE_NAME[filter]))}>
            Reset filtered cuts ({filtered.length})
          </button>}
          <button className="action quiet" onClick={() => reset([...changed], 'across the entire project, including hidden categories')}>
            Reset entire project’s cut adjustments ({changed.size})
          </button>
        </div>
      </Disclosure>}
      {!rows.length && <span className="muted">No cuts in this range.</span>}
      {p.projectId && joins.length > 0 && <CutPlayerBar
        player={player} keys={playable}
        nowLabel={nowRow ? `${nowRow.label} at ${fmt(nowRow.startSec)}` : null}
      />}
      <div role="group" aria-label="Filter cuts" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        <FilterChip active={filter === 'all'} onClick={() => setFilter('all')} label={`All ${rows.length}`} />
        {TYPE_ORDER.filter((t) => counts[t]).map((t) => (
          <FilterChip key={t} active={filter === t} onClick={() => setFilter(t)} label={`${TYPE_NAME[t]} ${counts[t]}`} />
        ))}
      </div>
      <SkipLegend kinds={rows.map(colorOf)} />

      <div style={{ border: `1px solid ${C.line}`, borderRadius: 6, overflow: 'hidden' }}>
        {rowElements}
      </div>
    </div>
  );
};

const FilterChip: React.FC<{ active: boolean; label: string; onClick: () => void }> = ({ active, label, onClick }) => (
  <button className="action quiet" aria-pressed={active} onClick={onClick}>{label}</button>
);

const CutListRow: React.FC<{
  row: CutRow; selected: boolean; playing: boolean; rowRef?: React.Ref<HTMLDivElement>;
  onPlay?: () => void; onOpen: () => void; onRemove: () => void; onToggle: () => void;
}> = ({ row, selected, playing, rowRef, onPlay, onOpen, onRemove, onToggle }) => (
  <div
    ref={rowRef}
    role="button"
    tabIndex={0}
    onClick={onOpen}
    onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onOpen(); } }}
    title={`Jump to ${fmt(row.startSec)}`}
    style={{
      display: 'grid', gridTemplateColumns: '24px 58px 54px minmax(0,1fr) auto', alignItems: 'center', gap: 6,
      padding: '6px 8px 6px 4px', borderBottom: `1px solid ${C.line}`, cursor: 'pointer', fontSize: 11,
      background: playing || selected ? C.line2 : 'transparent', opacity: row.disabled ? 0.75 : 1,
      boxShadow: playing ? `inset 2px 0 0 ${C.text}` : 'none',
      fontVariantNumeric: 'tabular-nums',
    }}
  >
    <span onClick={(e) => e.stopPropagation()}>
      {onPlay && (
        <RowAction label={playing ? 'Stop' : 'Hear this cut as the export will sound'} onClick={onPlay}>
          <Icon name={playing ? 'pause' : 'play'} size={11} />
        </RowAction>
      )}
    </span>
    <span style={{ color: C.text }}>{fmt(row.startSec)}</span>
    <span style={{ color: C.dim, textDecoration: row.disabled ? 'line-through' : 'none' }}>−{fmt(row.durSec)}</span>
    <span style={{ color: C.dim, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: 6 }}>
      <SkipSwatch kind={colorOf(row)} />
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{row.label}{row.disabled ? ' (kept)' : ''}</span>
    </span>
    <span style={{ display: 'flex', gap: 2 }} onClick={(e) => e.stopPropagation()}>
      {(
        <RowAction label={row.disabled ? 'Skip in video' : 'Keep in video'} onClick={onToggle}>
          <Icon name={row.disabled ? 'scissors' : 'reset'} size={13} />
        </RowAction>
      )}
      {row.removable && (
        <RowAction label="Delete this cut" onClick={onRemove}><Icon name="trash" size={13} /></RowAction>
      )}
    </span>
  </div>
);

const RowAction: React.FC<{ label: string; onClick: () => void; children: React.ReactNode }> = ({ label, onClick, children }) => (
  <button
    type="button"
    title={label}
    aria-label={label}
    onClick={onClick}
    style={{ width: 24, height: 22, display: 'grid', placeItems: 'center', border: 0, borderRadius: 4, background: 'transparent', color: C.faint, cursor: 'pointer' }}
  >
    {children}
  </button>
);
