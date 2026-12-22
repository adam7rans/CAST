import type { Entry } from './journal.js';

type Span = [number, number];
type Kind = 'filler' | 'stutter' | 'mouth';
type Cut = { kind: Kind; proposed: Span; override: Span | null; disabled: boolean };
type Proposal = { range: Span; clip: string; verdict: string; version?: string; textVersion?: string; words?: Span };
export type Source = {
  version?: string;
  cuts: Map<string, Cut>;
  clips: Map<string, Span>;
  proposals: Map<string, Proposal>;
};
export type Example = { recording: string; kind: Kind; before: number; after: number; historical: boolean };
export type Review = { recording: string; verdict: string; length: number; shift?: Span };
const span = (v: unknown): v is Span =>
  Array.isArray(v) && v.length === 2 && v.every(Number.isSafeInteger) && v[0] >= 0 && v[1] > v[0];
const length = ([a, b]: Span) => b - a;
const same = (a: Span, b: Span) => a[0] === b[0] && a[1] === b[1];

function matchExport(e: Entry, state: Source, examples: Map<string, Example>) {
  const kept = e.render?.kept;
  if (!kept?.length || !kept.every(span)) return;
  const gaps = new Set<string>();
  for (let i = 1; i < kept.length; i++) {
    const end = kept[i - 1][1];
    if (end > kept[i][0]) return;
    gaps.add([end, kept[i][0]].join());
  }
  for (const [key, { kind, proposed, override, disabled }] of state.cuts) {
    // Merged cuts and partial overlaps cannot establish who removed what.
    if (disabled) {
      if (!kept.some(([a, b]) => a <= proposed[0] && b >= proposed[1])) continue;
    } else if (!override || same(proposed, override) || !gaps.has(override.join())) continue;
    const id = [e.recording, key, ...proposed].join('/');
    examples.set(id, {
      recording: e.recording, kind, before: length(proposed), after: disabled ? 0 : length(override!),
      historical: !e.transcript,
    });
  }
}

// Replay in journal order. A historical export can predate the baseline that
// describes it. Its matching intervals are examples, never proof of a vote.
export type LegacyCheck = (recording: string, version: string, timing: string) => boolean;
export function collectExamples(events: Entry[], verified?: LegacyCheck) {
  const sources = new Map<string, Source>();
  const examples = new Map<string, Example>();
  const seen = new Set<string>();
  for (const e of events) {
    // Reason entries label a skip; they don't describe its state.
    if (e.mode === 'snapshot' || e.mode === 'reason' || seen.has(e.id)) continue;
    seen.add(e.id);
    let s = sources.get(e.recording);
    if (!s) {
      s = { cuts: new Map(), clips: new Map(), proposals: new Map() };
      sources.set(e.recording, s);
    }
    if (e.transcript && e.transcript !== s.version) {
      s.cuts.clear();
      s.clips.clear();
      s.version = e.transcript;
    }
    if (e.mode === 'export') {
      matchExport(e, s, examples);
      continue;
    }
    for (const step of e.steps) {
      // Request hashes cover the transcript bytes, unlike e.transcript (timings).
      const textVersion = e.mode === 'proposal'
        ? step.changes.find(c => c.key.startsWith('request/'))?.to?.transcript : undefined;
      for (const { key, to } of step.changes) {
        const [kind, id] = key.split('/');
        if (kind === 'proposal') {
          if (e.mode === 'proposal' && span(to?.range) && typeof to.clip === 'string') {
            s.proposals.set(id, { range: to.range, clip: to.clip, verdict: 'pending', version: e.transcript,
              textVersion, words: span(to.words) ? to.words : undefined });
          } else if (e.mode === 'review') {
            const p = s.proposals.get(id);
            if (!p || !span(to?.range) || !same(p.range, to.range)) continue;
            if (p.version && e.transcript && p.version !== e.transcript) {
              p.verdict = 'stale';
              continue;
            }
            if (to.status === 'kept' && to.clip === p.clip) p.verdict = 'kept';
            if (to.status === 'passed') p.verdict = 'passed';
            if (to.status === 'proposed') p.verdict = 'pending';
            if (to.status === 'rejected') {
              p.verdict = ['selection', 'editing', 'boundaries', 'duplicate'].includes(to.reason) ? to.reason : 'other';
            }
          }
        } else if (kind === 'clip') {
          if (span(to)) s.clips.set(id, to);
          else s.clips.delete(id);
        } else if (kind === 'filler' || kind === 'stutter' || kind === 'mouth') {
          if (span(to?.proposed)) {
            s.cuts.set(key, {
              kind, proposed: to.proposed, override: span(to.override) ? to.override : null, disabled: to.disabled === true,
            });
          } else s.cuts.delete(key);
        }
      }
    }
  }

  const reviews: Review[] = [];
  for (const [recording, s] of sources) {
    for (const { range, verdict, clip, version, textVersion } of s.proposals.values()) {
      const final = s.clips.get(clip);
      const review: Review = { recording, verdict, length: length(range) };
      if (verdict === 'kept' && final && (version === s.version ||
          (!version && textVersion && s.version && verified?.(recording, textVersion, s.version)))) {
        review.shift = [final[0] - range[0], final[1] - range[1]];
      }
      reviews.push(review);
    }
  }
  return { reviews, edits: [...examples.values()], sources };
}
