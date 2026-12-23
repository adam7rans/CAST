import type { DraftLike, PlanGap } from './draftPlayback';
import { mergeGaps } from './draftPlayback';

/**
 * The draft being previewed in the editor, if any. The playhead loop reads it
 * every frame: while it is set, playback stops at the draft's last word and
 * jumps over the draft's own skips as well as the project's cuts.
 */
export type DraftPreview = { draftId: string; startMs: number; endMs: number; skips: PlanGap[] };

let active: DraftPreview | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function startDraftPreview(d: DraftLike) {
  const skips = d.skips.map((s, i) => ({ startMs: s.startMs, endMs: s.endMs, key: `draft:${d.id}:${i}` }));
  active = { draftId: d.id, startMs: d.startMs, endMs: d.endMs, skips };
  emit();
}

export function stopDraftPreview() {
  if (!active) return;
  active = null;
  emit();
}

export const getDraftPreview = () => active;

export function subscribeDraftPreview(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** Gaps to jump while previewing: the project's (if cuts are on) plus the draft's, inside the draft. */
let cache: { preview: DraftPreview; project: PlanGap[]; on: boolean; out: PlanGap[] } | null = null;
export function previewGaps(preview: DraftPreview, project: PlanGap[], cutsOn: boolean): PlanGap[] {
  if (cache && cache.preview === preview && cache.project === project && cache.on === cutsOn) return cache.out;
  const out = mergeGaps([...preview.skips, ...(cutsOn ? project : [])], preview.startMs, preview.endMs);
  cache = { preview, project, on: cutsOn, out };
  return out;
}

/** Seeking this far outside the draft means the owner moved on: stop previewing. */
export const PREVIEW_SLACK_SEC = 0.5;
