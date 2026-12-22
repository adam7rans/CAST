import type { EditorProfile } from '../../src/lib/editorProfile.js';
import { collectExamples, type Example, type Review, type Source, type LegacyCheck } from './examples.js';
import type { Entry } from './journal.js';

const median = (data: number[]) => {
  const values = [...data].sort((a, b) => a - b);
  return (values[Math.floor(values.length / 2)] + values[Math.floor((values.length - 1) / 2)]) / 2;
};
const sources = (rows: { recording: string }[]) => new Set(rows.map(r => r.recording)).size;
const recordings = (n: number) => n + (n === 1 ? ' recording' : ' recordings');

// Give each recording equal weight. Test the median learned on all OTHER
// recordings against leaving each draft alone, including unchanged clips.
export function evaluateBoundary(reviews: Review[], edge: 0 | 1) {
  const groups = new Map<string, number[]>();
  for (const { recording, shift } of reviews) {
    if (!shift) continue;
    const group = groups.get(recording) ?? [];
    group.push(shift[edge]);
    groups.set(recording, group);
  }
  const sets = [...groups.values()];
  if (sets.filter(g => g.some(Boolean)).length < 3) return null;
  const centers = sets.map(median);
  const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  const error = (predict: (index: number) => number) => mean(sets.map((g, i) => {
    const estimate = predict(i);
    return mean(g.map(v => Math.abs(v - estimate)));
  }));
  const baseline = error(() => 0);
  const model = error(i => median(centers.filter((_, j) => i !== j)));
  return { offset: Math.round(median(centers)), baseline, model, count: sets.length };
}

function timingAdvice(reviews: Review[]) {
  const advice: string[] = [];
  for (const edge of [0, 1] as const) {
    const result = evaluateBoundary(reviews, edge);
    if (!result || !result.offset || result.model >= result.baseline) continue;
    const { offset, count, model, baseline } = result;
    advice.push(
      'Compare a natural ' + (edge ? 'ending' : 'opening') + ' about ' + Math.abs(offset) + ' ms ' +
      (offset < 0 ? 'earlier' : 'later') + '. Keep it only if the thought reads better. ' +
      'Testing on ' + recordings(count) + ' one at a time reduced average error from ' +
      Math.round(baseline) + ' to ' + Math.round(model) + ' ms against saved positions.',
    );
  }
  return advice;
}

// Retrieve contrasting outcomes close to the typical detection of that kind
// in the target. Duration alone cannot establish what should be removed.
function editAdvice(edits: Example[], target: Source | undefined) {
  const advice: string[] = [];
  const cuts = [...(target?.cuts.values() ?? [])];
  for (const kind of ['filler', 'stutter', 'mouth'] as const) {
    const candidates = edits.filter(e => e.kind === kind);
    const durations = cuts.filter(c => c.kind === kind && !c.disabled).map(c => c.proposed[1] - c.proposed[0]);
    if (!candidates.length || (cuts.length && !durations.length)) continue;
    const typical = median(durations.length ? durations : candidates.map(e => e.before));
    candidates.sort((a, b) => Math.abs(a.before - typical) - Math.abs(b.before - typical));
    const examples = [
      candidates.find(e => e.after > e.before),
      candidates.find(e => e.after === 0),
      candidates.find(e => e.after > 0 && e.after < e.before),
    ].filter((e): e is Example => !!e);
    const label = { filler: 'Filler', stutter: 'Stutter', mouth: 'Mouth sound' }[kind];
    advice.push(label + ' examples from past exports. ' + examples.map(e =>
      e.before + ' ms suggested → ' + (e.after ? e.after + ' ms removed' : 'audio retained'),
    ).join(', ') + '.');
  }
  if (advice.length) advice.push(
    'Check for a whole abandoned phrase around a hesitation. Suggest a wider skip only when the restart fully replaces it. ' +
    'Preserve deliberate emphasis and flag uncertain joins for listening. Never copy a duration mechanically.',
  );
  return advice;
}

export function editorProfile(events: Entry[], target: string, options?: {
  compare: (sources: Map<string, Source>) => string[];
  verifiedLegacy: LegacyCheck;
}): EditorProfile {
  const { reviews, edits, sources: states } = collectExamples(events, options?.verifiedLegacy);
  const kept = reviews.filter(r => r.verdict === 'kept');
  const count = (verdict: string) => reviews.filter(r => r.verdict === verdict).length;
  const moved = kept.filter(r => r.shift?.some(Boolean));
  const retained = edits.filter(e => !e.after).length;
  const longer = edits.filter(e => e.after > e.before).length;
  const others = reviews.filter(r => r.recording !== target);
  const positives = others.filter(r => r.verdict === 'kept');
  const long = positives.filter(r => r.length > 120000).length;
  const timing = timingAdvice(others);
  const guidance = [
    ...(long ? [
      long + ' of ' + positives.length + ' keeps from ' + recordings(sources(positives)) +
      ' exceeded two minutes before skips. Allow a longer draft if the payoff needs the setup. Do not pad it.',
    ] : []),
    ...(options?.compare(states) ?? []),
    ...timing,
    ...editAdvice(edits.filter(e => e.recording !== target), states.get(target)),
  ];
  return {
    selection: kept.length + ' kept across ' + recordings(sources(kept)) + ', ' + count('selection') +
      ' rejected for the idea, ' + count('pending') + ' pending, ' + count('passed') + ' passed. ' +
      'Separate objections to timing (' + count('boundaries') + ') and cuts (' + count('editing') + ').',
    boundaries: (moved.length ? moved.length + ' kept clips with changed boundaries across ' + recordings(sources(moved)) + '. '
      : 'No saved boundary changes on kept drafts yet. ') +
      (timing.length ? 'Timing comparisons are suggestions only.' :
        'A timing suggestion needs corrections on at least three other recordings and lower error in testing.'),
    editing: edits.length + ' cut decisions matched exports from ' + recordings(sources(edits)) + '. ' +
      retained + ' retained, ' + longer + ' widened, ' + (edits.length - longer - retained) + ' shortened.' +
      (edits.some(e => e.historical) ? ' Includes historical matches with unverified transcript versions.' : ''),
    guidance,
  };
}
