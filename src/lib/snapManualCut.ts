import type { CustomCut } from './fillerDetector';

type Word = { start: number; end: number };

/** Manual skips made from now on are marked with this until snapped. */
export const SNAP_PENDING = 0;
/** Marks a manual skip whose edges were snapped to the sound. */
export const SNAP_VERSION = 1;

const SEARCH_MS = 90; // how far an edge may move to find the quietest point
const WORD_GAP_MS = 15; // never reach into a neighbouring word

/**
 * Move each edge of a hand-placed skip to the quietest nearby point so it
 * doesn't clip a word. An edge that lands inside a word first moves to that
 * word's nearer boundary (you keep or lose the whole word, never half of it),
 * then to the quietest waveform bin within reach, without crossing into the
 * neighbouring words.
 */
export function snapManualCut(cut: CustomCut, peaks: Uint8Array, rate: number, words: Word[]): CustomCut {
  const sorted = [...words].sort((a, b) => a.start - b.start);
  const bin = (ms: number) => Math.max(0, Math.min(peaks.length - 1, Math.round((ms / 1000) * rate)));
  const ms = (b: number) => (b / rate) * 1000;

  const snap = (t: number) => {
    const inside = sorted.find((w) => w.start < t && t < w.end);
    if (inside) t = t - inside.start < inside.end - t ? inside.start : inside.end;
    // The quiet stretch around t: between the last word ending by t and the next word starting after it.
    let lo = 0;
    let hi = ms(peaks.length - 1);
    for (const w of sorted) {
      if (w.end <= t + 1) lo = Math.max(lo, w.end + WORD_GAP_MS);
      else if (w.start >= t - 1) { hi = Math.min(hi, w.start - WORD_GAP_MS); break; }
    }
    const from = Math.max(lo, t - SEARCH_MS);
    const to = Math.min(hi, t + SEARCH_MS);
    if (!peaks.length || to <= from) return Math.round(t);
    let best = bin(t);
    for (let b = bin(from); b <= bin(to); b++) {
      if (peaks[b] < peaks[best] || (peaks[b] === peaks[best] && Math.abs(b - bin(t)) < Math.abs(best - bin(t)))) best = b;
    }
    // Bins are 10 ms wide: keep the edge inside the quiet stretch after rounding.
    return Math.round(Math.max(from, Math.min(to, ms(best))));
  };

  const startMs = snap(cut.startMs);
  const endMs = snap(cut.endMs);
  if (endMs - startMs < 20) return { ...cut, fitted: SNAP_VERSION };
  return { ...cut, startMs, endMs, fitted: SNAP_VERSION };
}
