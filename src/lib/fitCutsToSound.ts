import type { CustomCut } from './fillerDetector';

type Word = { start: number; end: number };

const MAX_LEAD_MS = 400; // how far a cut may grow back to catch a word's onset
const MAX_TAIL_MS = 300; // and forward to catch its tail
const DIP_MS = 30; // a sound may go quiet this long and still be the same sound
const WORD_GAP_MS = 15; // never reach into a neighbouring word
// After the main edges, follow the faintest part of the sound (a breathy onset,
// an "um" trailing off) until true silence, this far at most:
const SOFT_LEAD_MS = 120;
const SOFT_TAIL_MS = 250;
const PAD_MS = 40; // then this much further into the silence, so the 20 ms skip fades fall in it
/** Bump when the fitting changes: cuts fitted by an older version are fitted again (once). */
export const FIT_VERSION = 3;

function percentile(values: Uint8Array, p: number): number {
  const counts = new Uint32Array(256);
  for (const v of values) counts[v]++;
  const target = values.length * p;
  let seen = 0;
  for (let v = 0; v < 256; v++) { seen += counts[v]; if (seen >= target) return v; }
  return 255;
}

/**
 * Grow word-based cuts (filler words) to cover the word's whole sound. A
 * word's caption timing can start after its sound does — a soft "mmm" onset of
 * an "um" often begins 100–300 ms before the word box — and cutting from the
 * box start leaves that onset audible. Using the waveform peaks (loudest
 * sample per bin), each cut's edges move outward while the sound continues,
 * then a little further into the silence, never into the neighbouring words and
 * never shrinking the cut. Each result is marked with FIT_VERSION so a cut is
 * fitted once per version (no creeping on re-open).
 */
export function fitCutsToSound(cuts: CustomCut[], peaks: Uint8Array, rate: number, words: Word[]): CustomCut[] {
  if (peaks.length === 0) return cuts;
  const floor = percentile(peaks, 0.3);
  const sorted = [...words].sort((a, b) => a.start - b.start);
  const bin = (ms: number) => Math.max(0, Math.min(peaks.length - 1, Math.round((ms / 1000) * rate)));
  const ms = (b: number) => (b / rate) * 1000;
  const dip = Math.max(1, Math.round((DIP_MS / 1000) * rate));

  return cuts.map((cut) => {
    let prevEnd = 0;
    let nextStart = ms(peaks.length);
    for (const w of sorted) {
      if (w.start < cut.startMs - 5 && w.end <= cut.startMs + 5) prevEnd = Math.max(prevEnd, w.end);
      if (w.start >= cut.endMs - 5) { nextStart = w.start; break; }
    }
    const a = bin(cut.startMs);
    const b = bin(cut.endMs);
    let local = 0;
    for (let i = a; i <= b; i++) local = Math.max(local, peaks[i]);
    if (local <= floor + 2) return { ...cut, fitted: FIT_VERSION };
    // At least 8/255: near-silence (4–6) must not count as the word still sounding.
    const edge = Math.max(floor + 3, 8, local * 0.12);

    let s = a;
    const lo = bin(Math.max(prevEnd + WORD_GAP_MS, cut.startMs - MAX_LEAD_MS));
    for (let i = a - 1, quiet = 0; i >= lo; i--) {
      if (peaks[i] >= edge) { s = i; quiet = 0; } else if (++quiet > dip) break;
    }
    let e = b;
    const hi = bin(Math.min(nextStart - WORD_GAP_MS, cut.endMs + MAX_TAIL_MS));
    for (let i = b + 1, quiet = 0; i <= hi; i++) {
      if (peaks[i] >= edge) { e = i; quiet = 0; } else if (++quiet > dip) break;
    }
    // Faint edges: anything clearly above true silence (0–2 on a dead-quiet floor).
    const soft = Math.max(floor + 2, 3);
    const softLo = Math.max(lo, bin(ms(s) - SOFT_LEAD_MS));
    while (s > softLo && peaks[s - 1] >= soft) s--;
    const softHi = Math.min(hi, bin(ms(e) + SOFT_TAIL_MS));
    for (let i = e + 1, quiet = 0; i <= softHi; i++) {
      if (peaks[i] >= soft) { e = i; quiet = 0; } else if (++quiet > 2) break;
    }
    const soundStart = s < a ? Math.min(cut.startMs, ms(s)) : cut.startMs;
    const soundEnd = e > b ? Math.max(cut.endMs, ms(e + 1)) : cut.endMs;
    return {
      ...cut,
      startMs: Math.round(Math.min(cut.startMs, Math.max(prevEnd + WORD_GAP_MS, soundStart - PAD_MS))),
      endMs: Math.round(Math.max(cut.endMs, Math.min(nextStart - WORD_GAP_MS, soundEnd + PAD_MS))),
      fitted: FIT_VERSION,
    };
  });
}
