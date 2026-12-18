import { digest } from '../editorial/decisions.js';
import { phraseMatches, type TimedTranscript, type Word } from './words.js';
import type { Draft, DraftSkip, RequestRecord } from './store.js';

export const MAX_CLIPS = 3;
const MIN_MS = 3_000;
const MAX_MS = 600_000;
const LEAD_MS = 200;
const TAIL_MS = 300;

export class AnswerError extends Error {}
type Range = { startMs: number; endMs: number };
export type AnswerContext = {
  recording: string;
  request: RequestRecord;
  transcript: TimedTranscript;
  /** Saved clips and earlier drafts; a new draft must not repeat one. */
  existing: (Range & { label: string })[];
};

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const int = (v: unknown) => (Number.isSafeInteger(v) ? (v as number) : null);

/** Accepts the JSON alone, fenced, or with a sentence around it. */
function extract(raw: string) {
  const a = raw.indexOf('{');
  const b = raw.lastIndexOf('}');
  if (a < 0 || b < a) throw new AnswerError('The answer contains no JSON object.');
  try {
    return JSON.parse(raw.slice(a, b + 1));
  } catch {
    throw new AnswerError('The answer is not valid JSON.');
  }
}

const overlap = (a: Range, b: Range) => {
  const shared = Math.min(a.endMs, b.endMs) - Math.max(a.startMs, b.startMs);
  return shared / Math.max(1, Math.min(a.endMs - a.startMs, b.endMs - b.startMs));
};

// Leave a little air around the first and last word without reaching into a
// neighbouring word.
function bounds(words: Word[], first: number, last: number): Range {
  const prev = words[first - 1];
  const next = words[last + 1];
  const start = words[first].start;
  const end = words[last].end;
  return {
    startMs: Math.max(0, Math.min(start, Math.max(prev ? prev.end : 0, start - LEAD_MS))),
    endMs: Math.max(end, Math.min(next ? next.start : end + TAIL_MS, end + TAIL_MS)),
  };
}

function skipsOf(raw: unknown, words: Word[], first: number, last: number): DraftSkip[] | string {
  if (raw == null) return [];
  if (!Array.isArray(raw) || raw.length > 30) return 'skips must be a list of at most 30 word ranges';
  const out: DraftSkip[] = [];
  for (const s of raw) {
    const from = int(s?.fromWord);
    const to = int(s?.toWord);
    if (from === null || to === null || from > to) return 'each skip needs fromWord ≤ toWord';
    if (from <= first || to >= last) return 'skips must sit inside the clip, keeping its first and last word';
    if (out.length && from <= out[out.length - 1].toWord) return 'skips must be in order and must not overlap';
    out.push({ fromWord: from, toWord: to, startMs: words[from].start, endMs: words[to].end, reason: text(s?.reason, 160) });
  }
  return out;
}

export function parseAnswer(raw: string, ctx: AnswerContext) {
  const answer = extract(raw);
  const { request, transcript } = ctx;
  if (answer?.schema !== 'cast.clips.v1') throw new AnswerError('The answer must use schema "cast.clips.v1".');
  if (answer.request !== request.id) throw new AnswerError('The answer belongs to a different request. Prepare a new one.');
  if (answer.transcript !== request.transcript || transcript.version !== request.transcript)
    throw new AnswerError('The transcript changed after this request. Prepare a new request.');
  if (!Array.isArray(answer.clips)) throw new AnswerError('The answer needs a "clips" list, empty if nothing fits.');
  if (answer.clips.length > MAX_CLIPS) throw new AnswerError('The answer has more than three clips.');

  const { words } = transcript;
  const drafts: Draft[] = [];
  const problems: string[] = [];
  const taken = [...ctx.existing];
  const now = new Date().toISOString();
  answer.clips.forEach((c: any, index: number) => {
    const name = 'Clip ' + (index + 1);
    const reject = (why: string) => problems.push(name + ': ' + why + '.');
    const first = int(c?.startWord);
    const last = int(c?.endWord);
    const title = text(c?.title, 120);
    if (!title) return reject('missing title');
    if (first === null || last === null || first < 0 || last >= words.length || first > last)
      return reject('word numbers are outside the transcript or reversed');
    const range = bounds(words, first, last);
    const length = range.endMs - range.startMs;
    if (length < MIN_MS || length > MAX_MS) return reject('length must be between 3 seconds and 10 minutes');
    if (!phraseMatches(text(c?.openingWords, 200), words, first, last, 'start'))
      return reject('opening words do not match word ' + first + ', so the range may be miscounted');
    if (!phraseMatches(text(c?.closingWords, 200), words, first, last, 'end'))
      return reject('closing words do not match word ' + last + ', so the range may be miscounted');
    const skips = skipsOf(c?.skips, words, first, last);
    if (typeof skips === 'string') return reject(skips);
    const repeat = taken.find((t) => overlap(t, range) >= 0.8);
    if (repeat) return reject('repeats ' + repeat.label);
    const confidence = typeof c?.confidence === 'number' && c.confidence >= 0 && c.confidence <= 1 ? c.confidence : null;
    const id = digest([ctx.recording, transcript.version, first, last]).slice(0, 16);
    taken.push({ ...range, label: 'clip ' + (index + 1) + ' of this answer' });
    drafts.push({
      id,
      request: request.id,
      rank: drafts.length + 1,
      title,
      rationale: text(c?.rationale, 600),
      uncertainty: text(c?.uncertainty, 400),
      confidence,
      startWord: first,
      endWord: last,
      ...range,
      opening: words.slice(first, Math.min(last, first + 5) + 1).map((w) => w.text).join(' '),
      closing: words.slice(Math.max(first, last - 5), last + 1).map((w) => w.text).join(' '),
      skips,
      status: 'proposed',
      clipId: 'draft-' + id,
      proposedAt: now,
    });
  });
  return { drafts, problems };
}
