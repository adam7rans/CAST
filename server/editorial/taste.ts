import { collectExamples } from './examples.js';
import { readEntries, type Entry } from './journal.js';
import type { LearnArea } from '../../src/lib/skipReasons.js';
import type { TasteSection, TasteSummary } from '../../src/lib/taste.js';

// Counts for the Taste page: how much labelled evidence each part of CAST has,
// and how far each is from the point where a trained model is worth testing.
// Targets are rough first estimates from the learning plan.
const TARGET = { detection: 50, cleanup: 200, timing: 30, selection: 100 };

export function tasteSummary(events: Entry[] = readEntries()): TasteSummary {
  // The latest reason per skip wins; a cleared reason removes it.
  const latest = new Map<string, { reason: string; area: LearnArea; recording: string }>();
  for (const e of events) {
    if (e.mode !== 'reason') continue;
    for (const { key, to } of e.steps[0]?.changes ?? []) {
      const id = e.recording + '/' + key;
      if (to?.reason && typeof to.area === 'string') latest.set(id, { reason: to.reason, area: to.area, recording: e.recording });
      else latest.delete(id);
    }
  }
  const labels = [...latest.values()];
  const byReason = (area: LearnArea) => {
    const counts: Record<string, number> = {};
    for (const l of labels) if (l.area === area) counts[l.reason] = (counts[l.reason] ?? 0) + 1;
    return counts;
  };
  const areaCount = (area: LearnArea) => labels.filter((l) => l.area === area).length;

  const { reviews, edits } = collectExamples(events);
  const decided = reviews.filter((r) => r.verdict !== 'pending' && r.verdict !== 'stale');
  const kept = reviews.filter((r) => r.verdict === 'kept');
  const rejected = decided.filter((r) => r.verdict !== 'kept' && r.verdict !== 'passed');
  const recordings = (rows: { recording: string }[]) => new Set(rows.map((r) => r.recording)).size;

  const section = (
    id: TasteSection['id'], title: string, count: number, target: number, detail: string,
    breakdown: Record<string, number> = {},
  ): TasteSection => ({ id, title, count, target, detail, breakdown, stage: count >= target ? 'ready' : 'learning' });

  return {
    sections: [
      section('detection', 'Detection', areaCount('detection'), TARGET.detection,
        'Skips you labelled as missed sounds, and detected cuts you turned off as wrong.', byReason('detection')),
      section('cleanup', 'Clean-up', areaCount('cleanup') + edits.length, TARGET.cleanup,
        edits.length + ' cut decisions matched to exports, plus ' + areaCount('cleanup') + ' resized skips you labelled.',
        byReason('cleanup')),
      section('timing', 'Timing', kept.length, TARGET.timing,
        kept.length + ' kept clips across ' + recordings(kept) + ' recordings.'),
      section('selection', 'Selection', decided.length, TARGET.selection,
        decided.length + ' reviewed suggestions: ' + kept.length + ' kept, ' + rejected.length + ' rejected, ' +
          (decided.length - kept.length - rejected.length) + ' passed.'),
    ],
    taste: byReason('taste'),
    labelled: labels.length,
  };
}
