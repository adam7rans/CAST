import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { captionPath, hasCaption } from '../helpers.js';
import { parseTranscript } from '../../src/lib/transcript.js';

// Word numbers are positions in this exact transcript. The version hash lets an
// answer prove it was written against the words CAST still has.
export type Word = { id: number; text: string; start: number; end: number };
export type Line = { start: number; first: number; last: number };
export type TimedTranscript = { version: string; words: Word[]; lines: Line[] };

export function loadTranscript(id: string): TimedTranscript | null {
  if (!hasCaption(id)) return null;
  const raw = fs.readFileSync(captionPath(id));
  const data = parseTranscript(JSON.parse(raw.toString('utf8')));
  const words: Word[] = [];
  const lines: Line[] = [];
  for (const u of data.utterances) {
    const first = words.length;
    for (const w of u.words ?? []) {
      const text = w.text.trim();
      if (!text || !Number.isFinite(w.start) || !(w.end >= w.start)) continue;
      words.push({ id: words.length, text, start: w.start, end: w.end });
    }
    if (words.length > first) lines.push({ start: words[first].start, first, last: words.length - 1 });
  }
  if (!words.length) return null;
  return { version: createHash('sha256').update(raw).digest('hex').slice(0, 16), words, lines };
}

export const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[^\p{L}\p{N}' ]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Does `phrase` read exactly like the words at one end of [from, to]? */
export function phraseMatches(phrase: string, words: Word[], from: number, to: number, end: 'start' | 'end') {
  const target = normalize(phrase);
  if (!target) return false;
  let text = '';
  for (let i = 0; i <= to - from; i++) {
    const w = words[end === 'start' ? from + i : to - i];
    text = normalize(end === 'start' ? text + ' ' + w.text : w.text + ' ' + text);
    if (text.length >= target.length) return text === target;
  }
  return false;
}

const clock = (ms: number) => {
  const s = ms / 1000;
  const m = Math.floor(s / 60);
  return (m ? m + ':' + String(Math.floor(s % 60)).padStart(2, '0') : String(Math.floor(s))) + '.' + Math.floor((s % 1) * 10);
};

/** One utterance per line: `[1:02.3] 120:So 121:the 122:thing` */
export function transcriptLines(t: TimedTranscript) {
  return t.lines
    .map((l) => '[' + clock(l.start) + '] ' + t.words.slice(l.first, l.last + 1).map((w) => w.id + ':' + w.text).join(' '))
    .join('\n');
}

export const wordAt = (t: TimedTranscript, ms: number) => {
  let lo = 0;
  let hi = t.words.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (t.words[mid].start <= ms) lo = mid;
    else hi = mid - 1;
  }
  return lo;
};
