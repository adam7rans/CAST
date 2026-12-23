import assert from 'node:assert/strict';
import { draftPlaybackPlan, mergeGaps, planStartMs } from '../src/lib/draftPlayback.js';
import { getDraftPreview, previewGaps, startDraftPreview, stopDraftPreview, subscribeDraftPreview } from '../src/lib/draftPreview.js';

const draft = {
  id: 'd1',
  startMs: 10_000,
  endMs: 20_000,
  skips: [{ startMs: 12_000, endMs: 13_000 }, { startMs: 15_000, endMs: 15_500 }],
};
const gap = (startMs: number, endMs: number, key = `p${startMs}`) => ({ startMs, endMs, key });

// The draft alone: bounded to its range, its own skips removed.
let plan = draftPlaybackPlan(draft);
assert.deepEqual(plan.ranges, [
  { startMs: 10_000, endMs: 12_000 },
  { startMs: 13_000, endMs: 15_000 },
  { startMs: 15_500, endMs: 20_000 },
]);
assert.equal(plan.keptMs, 8_500);
assert.equal(planStartMs(plan), 10_000);

// Project cuts: ones outside the draft are ignored, ones crossing its edges are clipped,
// overlapping ones merge with the draft's skips.
plan = draftPlaybackPlan(draft, [
  gap(2_000, 3_000), // before the draft
  gap(9_000, 10_400), // crosses the start
  gap(12_500, 13_200), // overlaps the draft's first skip
  gap(17_000, 17_300), // a filler inside
  gap(19_800, 25_000), // crosses the end
]);
assert.deepEqual(plan.gaps.map((g) => [g.startMs, g.endMs]), [
  [10_000, 10_400], [12_000, 13_200], [15_000, 15_500], [17_000, 17_300], [19_800, 20_000],
]);
assert.deepEqual(plan.ranges, [
  { startMs: 10_400, endMs: 12_000 },
  { startMs: 13_200, endMs: 15_000 },
  { startMs: 15_500, endMs: 17_000 },
  { startMs: 17_300, endMs: 19_800 },
]);
assert.equal(plan.keptMs, 1_600 + 1_800 + 1_500 + 2_500);
assert.equal(planStartMs(plan), 10_400, 'playback starts at the first kept moment');
assert.ok(plan.ranges.every((r) => r.startMs >= draft.startMs && r.endMs <= draft.endMs), 'never plays outside the draft');

// Back-to-back gaps become one.
assert.deepEqual(mergeGaps([gap(5, 10), gap(10, 20), gap(30, 40)], 0, 100).map((g) => [g.startMs, g.endMs]), [[5, 20], [30, 40]]);

// A draft that is entirely skipped plays nothing rather than something wrong.
plan = draftPlaybackPlan({ id: 'd2', startMs: 0, endMs: 1_000, skips: [] }, [gap(0, 1_000)]);
assert.deepEqual(plan.ranges, []);
assert.equal(plan.keptMs, 0);

// Reversed bounds are put right.
plan = draftPlaybackPlan({ id: 'd3', startMs: 5_000, endMs: 4_000, skips: [] });
assert.deepEqual(plan.ranges, [{ startMs: 4_000, endMs: 5_000 }]);

// The editor's preview store: start, read, notify, gaps respect the cuts switch, stop.
let calls = 0;
const off = subscribeDraftPreview(() => { calls++; });
startDraftPreview(draft);
assert.equal(getDraftPreview()?.draftId, 'd1');
const project = [gap(17_000, 17_300), gap(30_000, 31_000)];
const on = previewGaps(getDraftPreview()!, project, true);
assert.deepEqual(on.map((g) => [g.startMs, g.endMs]), [[12_000, 13_000], [15_000, 15_500], [17_000, 17_300]]);
assert.equal(previewGaps(getDraftPreview()!, project, true), on, 'same inputs reuse the merged list');
const cutsOff = previewGaps(getDraftPreview()!, project, false);
assert.deepEqual(cutsOff.map((g) => [g.startMs, g.endMs]), [[12_000, 13_000], [15_000, 15_500]], 'draft skips still apply when project cuts are off');
stopDraftPreview();
stopDraftPreview(); // stopping twice is harmless and doesn't notify again
assert.equal(getDraftPreview(), null);
assert.equal(calls, 2);
off();

console.log('draft playback: all checks passed');
