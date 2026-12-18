import { readProject } from '../helpers.js';
import { ref } from './decisions.js';
import { record } from './journal.js';
import type { Draft, DraftStatus, RejectReason } from '../clipFinder/store.js';

// Suggestions and their review outcomes, without titles, reasons or words.
// A kept draft's clip ref matches the `clip/<ref>` key in later saves, so trims
// made afterwards stay linked to the suggestion that produced the clip.

const shape = (d: Draft) => ({
  range: [d.startMs, d.endMs],
  words: [d.startWord, d.endWord],
  skips: d.skips.map((s) => [s.startMs, s.endMs]),
  rank: d.rank,
  confidence: d.confidence,
  clip: ref(d.clipId),
});

export function recordProposals(id: string, request: string, transcript: string, drafts: Draft[], rejected: number) {
  const p = readProject(id);
  if (!p) return;
  record(p, 'proposal', Date.now(), 'request:' + request, null, [
    {
      action: 'proposed',
      changes: [
        { key: 'request/' + request, from: null, to: { transcript, proposed: drafts.length, rejectedByCast: rejected } },
        ...drafts.map((d) => ({ key: 'proposal/' + d.id, from: null, to: shape(d) })),
      ],
    },
  ]);
}

export function recordReview(id: string, d: Draft, from: DraftStatus, action: string, reason: RejectReason | null) {
  const p = readProject(id);
  if (!p) return;
  const at = Date.now();
  record(p, 'review', at, 'review:' + d.id + ':' + action + ':' + at, null, [
    {
      action,
      changes: [
        {
          key: 'proposal/' + d.id,
          from: { status: from },
          to: { status: d.status, reason, range: [d.startMs, d.endMs], clip: d.status === 'kept' ? ref(d.clipId) : null },
        },
      ],
    },
  ]);
}
