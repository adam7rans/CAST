/**
 * Decide where mouth sounds are, from frame-level sound scores
 * (scripts/sed_scores.py: probability of each class every 40 ms), the
 * waveform peaks (loudest sample per 10 ms) and the caption words.
 *
 *  1. Find stretches where a chosen mouth sound scores high: a stretch starts
 *     above START and continues while the score stays above KEEP, so a burst
 *     that dips a little in the middle stays one stretch.
 *  2. Drop stretches that are really breathing or a sigh (the model scores
 *     those separately and much higher).
 *  3. Join stretches less than JOIN_MS apart, so a run of throat-clearing
 *     pulses becomes one cut.
 *  4. Fit each cut to the actual burst of sound in the waveform.
 *  5. Never cut into a word that is really speech: trim the cut back to the
 *     word's edge. (A "word" the model hears as the mouth sound itself, e.g.
 *     a cough transcribed as "uh", may be covered.)
 */
export interface SoundScores { classes: string[]; frameMs: number; frames: number; data: Uint8Array }
export interface TimedWord { text: string; start: number; end: number }
export interface MouthRegion { startMs: number; endMs: number; label: string; score: number }

/** Chip name in the app → class name in the model. */
export const MOUTH_TARGETS: Record<string, string> = {
  Cough: 'Cough',
  Sneeze: 'Sneeze',
  'Throat clearing': 'Throat clearing',
  Sniff: 'Sniff',
  Snort: 'Snort',
  Slurp: 'Slurp, drinking straw',
};
const LABEL: Record<string, string> = { 'Slurp, drinking straw': 'slurp' };
const BREATH = ['Sigh', 'Breathing', 'Yawn'];
const SPEECH = ['Speech', 'Male speech, man speaking', 'Narration, monologue', 'Conversation', 'Whispering'];

// 0.15 missed a quiet two-pulse throat clearing (0.137) in "30min"; 0.10
// recovers it and one cough in NOV 3, and adds nothing else across the three
// tested projects. Below ~0.08 new, unchecked detections start to appear.
const START = 0.10;
const KEEP = 0.07;
const JOIN_MS = 1000;
const MAX_LEAD_MS = 250; // how far before the scored stretch a cut may start
const MAX_TAIL_MS = 300; // and after it may end
const DIP_MS = 60; // a burst may go quiet this long and continue
const PAD_MS = 30;
const MIN_MS = 120;
const WORD_GAP_MS = 15;

function percentile(values: Uint8Array, p: number): number {
  const counts = new Uint32Array(256);
  for (const v of values) counts[v]++;
  const target = values.length * p;
  let seen = 0;
  for (let v = 0; v < 256; v++) { seen += counts[v]; if (seen >= target) return v; }
  return 255;
}

function column(s: SoundScores, name: string): Float32Array | null {
  const c = s.classes.indexOf(name);
  if (c < 0) return null;
  const out = new Float32Array(s.frames);
  const n = s.classes.length;
  for (let f = 0; f < s.frames; f++) out[f] = s.data[f * n + c] / 255;
  return out;
}

/** Median over 5 frames (200 ms): removes single-frame flickers. */
function median5(x: Float32Array): Float32Array {
  const out = new Float32Array(x.length);
  const w: number[] = [];
  for (let i = 0; i < x.length; i++) {
    w.length = 0;
    for (let j = Math.max(0, i - 2); j <= Math.min(x.length - 1, i + 2); j++) w.push(x[j]);
    w.sort((a, b) => a - b);
    out[i] = w[w.length >> 1];
  }
  return out;
}

const maxOver = (cols: Float32Array[], a: number, b: number) => {
  let m = 0;
  for (const c of cols) for (let f = a; f < b; f++) if (c[f] > m) m = c[f];
  return m;
};

export function detectMouthSounds(
  scores: SoundScores, peaks: Uint8Array, peakRate: number, words: TimedWord[], chips: string[],
): MouthRegion[] {
  const targets = chips.map((c) => MOUTH_TARGETS[c]).filter((t) => t && scores.classes.includes(t));
  if (targets.length === 0 || scores.frames === 0) return [];
  const raw = targets.map((t) => column(scores, t)!);
  const smooth = raw.map(median5);
  const breath = BREATH.map((t) => column(scores, t)).filter((c): c is Float32Array => !!c);
  const speech = SPEECH.map((t) => column(scores, t)).filter((c): c is Float32Array => !!c);
  const F = scores.frameMs;

  // 1. Stretches: start above START, continue while above KEEP.
  type Stretch = { a: number; b: number; score: number; label: string };
  const stretches: Stretch[] = [];
  const best = (f: number) => {
    let m = 0; let k = 0;
    for (let i = 0; i < smooth.length; i++) if (smooth[i][f] > m) { m = smooth[i][f]; k = i; }
    return { m, k };
  };
  for (let f = 0; f < scores.frames;) {
    if (best(f).m < KEEP) { f++; continue; }
    let g = f;
    let top = 0; let topK = 0;
    while (g < scores.frames && best(g).m >= KEEP) {
      const { m, k } = best(g);
      if (m > top) { top = m; topK = k; }
      g++;
    }
    if (top >= START) stretches.push({ a: f, b: g, score: top, label: targets[topK] });
    f = g;
  }

  // 2. Breathing / sighs scored far higher than the mouth sound: not a mouth sound.
  const kept = stretches.filter((s) => maxOver(breath, s.a, s.b) < 2 * maxOver(raw, s.a, s.b));

  // 3. Join nearby stretches into one cut.
  const joined: Stretch[] = [];
  for (const s of kept) {
    const last = joined[joined.length - 1];
    if (last && (s.a - last.b) * F <= JOIN_MS) {
      last.b = s.b;
      if (s.score > last.score) { last.score = s.score; last.label = s.label; }
    } else joined.push({ ...s });
  }

  // 4. Fit to the burst of sound in the waveform.
  const floor = percentile(peaks, 0.3);
  const bin = (ms: number) => Math.max(0, Math.min(peaks.length - 1, Math.round((ms / 1000) * peakRate)));
  const ms = (b: number) => (b / peakRate) * 1000;
  const regions: MouthRegion[] = [];
  for (const s of joined) {
    const a = bin(s.a * F);
    const b = bin(s.b * F);
    let local = 0;
    for (let i = a; i <= b; i++) local = Math.max(local, peaks[i]);
    if (local <= floor + 2) continue; // nothing audible here
    const core = local * 0.3;
    const edge = Math.max(floor + 3, local * 0.1);
    let first = a; while (first < b && peaks[first] < core) first++;
    let last = b; while (last > a && peaks[last] < core) last--;
    const dip = Math.round((DIP_MS / 1000) * peakRate);
    let start = first;
    const leadLimit = bin(s.a * F - MAX_LEAD_MS);
    for (let i = first - 1, quiet = 0; i >= leadLimit; i--) {
      if (peaks[i] >= edge) { start = i; quiet = 0; } else if (++quiet > dip) break;
    }
    let end = last;
    const tailLimit = bin(s.b * F + MAX_TAIL_MS);
    for (let i = last + 1, quiet = 0; i <= tailLimit; i++) {
      if (peaks[i] >= edge) { end = i; quiet = 0; } else if (++quiet > dip) break;
    }
    let startMs = Math.max(0, ms(start) - PAD_MS);
    let endMs = ms(end + 1) + PAD_MS;
    const peakMs = ms((first + last) / 2);

    // 5. Keep real words whole.
    for (const w of words) {
      if (w.end <= startMs || w.start >= endMs) continue;
      const fa = Math.floor(w.start / F);
      const fb = Math.max(fa + 1, Math.ceil(w.end / F));
      if (maxOver(raw, fa, fb) >= 0.8 * maxOver(speech, fa, fb)) continue; // the "word" is the sound
      if ((w.start + w.end) / 2 < peakMs) startMs = Math.max(startMs, w.end + WORD_GAP_MS);
      else endMs = Math.min(endMs, w.start - WORD_GAP_MS);
    }
    if (endMs - startMs < MIN_MS) continue;
    regions.push({
      startMs: Math.round(startMs),
      endMs: Math.round(endMs),
      label: LABEL[s.label] ?? s.label.toLowerCase(),
      score: Math.round(s.score * 1000) / 1000,
    });
  }
  return regions;
}
