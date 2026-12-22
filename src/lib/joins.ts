import type { CutRow } from './cutRows';

/** One place where two kept pieces meet, as the export will join them. */
export interface Join {
  /** The cut that made this join (the first, when back-to-back cuts merge). */
  key: string;
  label: string;
  /** Every cut removed at this join (back-to-back cuts make one join). */
  keys: string[];
  /** Kept audio before and after the removed stretch, in seconds. */
  before: [number, number];
  after: [number, number];
}

const SLIVER_SEC = 0.05;
/** Seconds of kept audio played on each side of a join (server/routes/joinAudio.ts). */
export const JOIN_CONTEXT_SEC = 1.2;

/** Where in the source a moment of the join audio comes from, to move the playhead with it. */
export function joinSourceTime(join: Join, t: number): number {
  const beforeStart = Math.max(join.before[0], join.before[1] - JOIN_CONTEXT_SEC);
  const beforeLen = join.before[1] - beforeStart;
  return t < beforeLen ? beforeStart + t : Math.min(join.after[1], join.after[0] + (t - beforeLen));
} // same as export: a sliver this short between cuts is dropped

/** The joins the export will make for the active (not turned off) cuts in a range. */
export function buildJoins(rows: CutRow[], range: { start: number; end: number }): Join[] {
  const active = rows.filter((r) => !r.disabled).sort((a, b) => a.startSec - b.startSec);
  const merged: { key: string; label: string; keys: string[]; start: number; end: number }[] = [];
  for (const r of active) {
    const last = merged[merged.length - 1];
    if (last && r.startSec - last.end < SLIVER_SEC) { last.end = Math.max(last.end, r.endSec); last.keys.push(r.key); }
    else merged.push({ key: r.key, label: r.label, keys: [r.key], start: r.startSec, end: r.endSec });
  }
  const joins: Join[] = [];
  merged.forEach((m, i) => {
    const keptBefore = i > 0 ? merged[i - 1].end : range.start;
    const keptAfter = i < merged.length - 1 ? merged[i + 1].start : range.end;
    // A cut at the very start or end of the range removes an edge; nothing is joined.
    if (m.start - keptBefore < SLIVER_SEC || keptAfter - m.end < SLIVER_SEC) return;
    joins.push({ key: m.key, label: m.label, keys: m.keys, before: [keptBefore, m.start], after: [m.end, keptAfter] });
  });
  return joins;
}

export function joinAudioUrl(projectId: string, join: Join): string {
  const f = (n: number) => n.toFixed(3);
  return `/api/projects/${encodeURIComponent(projectId)}/join-audio?before=${f(join.before[0])},${f(join.before[1])}&after=${f(join.after[0])},${f(join.after[1])}`;
}
