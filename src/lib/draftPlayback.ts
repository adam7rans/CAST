/**
 * Bounded, skip-aware playback of a suggested clip (a "draft").
 *
 * The plan is pure and has no browser code, so the Mac editor, the server and
 * a later phone review screen can all agree on exactly what a draft sounds
 * like: from its first word to its last, minus its own internal skips and any
 * cuts the project already makes inside that range.
 */

export type MsRange = { startMs: number; endMs: number };
export type PlanGap = MsRange & { key: string };
export type DraftLike = { id: string; startMs: number; endMs: number; skips: MsRange[] };

export interface DraftPlan {
  draftId: string;
  startMs: number;
  endMs: number;
  /** Everything removed inside the draft, sorted and merged. */
  gaps: PlanGap[];
  /** What actually plays, in source time, in order. */
  ranges: MsRange[];
  /** Total length that plays. */
  keptMs: number;
}

/** Ranges shorter than this between two gaps are not worth playing. */
const MIN_KEEP_MS = 1;

/** Sorts and merges gaps, clipped to [startMs, endMs]. */
export function mergeGaps(gaps: PlanGap[], startMs: number, endMs: number): PlanGap[] {
  const clipped = gaps
    .map((g) => ({ ...g, startMs: Math.max(g.startMs, startMs), endMs: Math.min(g.endMs, endMs) }))
    .filter((g) => g.endMs > g.startMs)
    .sort((a, b) => a.startMs - b.startMs);
  const out: PlanGap[] = [];
  for (const g of clipped) {
    const last = out[out.length - 1];
    if (last && g.startMs <= last.endMs + MIN_KEEP_MS) last.endMs = Math.max(last.endMs, g.endMs);
    else out.push({ ...g });
  }
  return out;
}

/** The draft's playback plan, given the project's own active cuts. */
export function draftPlaybackPlan(draft: DraftLike, projectGaps: PlanGap[] = []): DraftPlan {
  const startMs = Math.max(0, Math.min(draft.startMs, draft.endMs));
  const endMs = Math.max(draft.startMs, draft.endMs);
  const own = draft.skips.map((s, i) => ({ startMs: s.startMs, endMs: s.endMs, key: `draft:${draft.id}:${i}` }));
  const gaps = mergeGaps([...own, ...projectGaps], startMs, endMs);
  const ranges: MsRange[] = [];
  let at = startMs;
  for (const g of gaps) {
    if (g.startMs - at >= MIN_KEEP_MS) ranges.push({ startMs: at, endMs: g.startMs });
    at = Math.max(at, g.endMs);
  }
  if (endMs - at >= MIN_KEEP_MS) ranges.push({ startMs: at, endMs });
  const keptMs = ranges.reduce((sum, r) => sum + (r.endMs - r.startMs), 0);
  return { draftId: draft.id, startMs, endMs, gaps, ranges, keptMs };
}

/** Where playback should begin: the first moment that is actually kept. */
export const planStartMs = (plan: DraftPlan) => plan.ranges[0]?.startMs ?? plan.startMs;
