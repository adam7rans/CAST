import type { WaveformPeaks } from './useWaveformPeaks';
import { CUT_FADE_SEC } from '../../lib/cutFades';


/**
 * Draw the top half of the waveform for [viewStart, viewEnd] seconds onto
 * `canvas`, bars growing up from the bottom edge: each column's peak faintly,
 * its average loudness solid (so speech and pauses stay readable when zoomed
 * out). Columns inside an active cut are dimmed. The short fades either side
 * of each cut (CUT_FADE_SEC) are drawn as they sound: the bars taper to nothing
 * into the cut and grow back after it, with a fade line over them.
 */
export function drawWaveform(
  canvas: HTMLCanvasElement,
  data: WaveformPeaks,
  viewStart: number,
  viewEnd: number,
  cuts: Array<{ startMs: number; endMs: number }>,
) {
  const dpr = window.devicePixelRatio || 1;
  const cssW = canvas.clientWidth;
  const cssH = canvas.clientHeight;
  if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);
  // Read per draw so the waveform follows the theme.
  const css = getComputedStyle(canvas);
  const token = (name: string) => css.getPropertyValue(name).trim();
  const wave = token('--wave'), peak = token('--wave-peak'), cut = token('--wave-cut'), cutPeak = token('--wave-cut-peak');
  const span = Math.max(0.001, viewEnd - viewStart);
  const { peaks, rate, reference, floor } = data;
  const range = Math.max(1, reference - floor);
  const sorted = [...cuts].sort((a, b) => a.startMs - b.startMs);
  const scale = (level: number) => Math.sqrt(Math.min(1, Math.max(0, level - floor) / range)) * (cssH - 1);
  let cutIdx = 0;
  for (let x = 0; x < cssW; x++) {
    const t0 = viewStart + (x / cssW) * span;
    const t1 = viewStart + ((x + 1) / cssW) * span;
    const i0 = Math.max(0, Math.floor(t0 * rate));
    const i1 = Math.min(peaks.length, Math.max(i0 + 1, Math.ceil(t1 * rate)));
    let v = 0;
    let sum = 0;
    for (let i = i0; i < i1; i++) { if (peaks[i] > v) v = peaks[i]; sum += peaks[i]; }
    if (v === 0) continue;
    // Subtract the room's background noise first, so silence draws as nothing rather than a low shelf.
    const h = scale(v);
    const avgH = scale(sum / (i1 - i0));
    const midMs = ((t0 + t1) / 2) * 1000;
    while (cutIdx < sorted.length && sorted[cutIdx].endMs <= midMs) cutIdx++;
    const inCut = cutIdx < sorted.length && sorted[cutIdx].startMs <= midMs;
    const g = inCut ? 1 : fadeGain(midMs, sorted, cutIdx);
    ctx.fillStyle = inCut ? cutPeak : peak;
    ctx.fillRect(x, cssH - h * g, 1, h * g);
    ctx.fillStyle = inCut ? cut : wave;
    ctx.fillRect(x, cssH - avgH * g, 1, avgH * g);
  }
  drawFadeLines(ctx, sorted, viewStart, span, cssW, cssH, token('--wave-fade'));
}

const FADE_MS = CUT_FADE_SEC * 1000;

/** Playback level just outside a cut: ramps 1 → 0 into its start, 0 → 1 after its end. */
function fadeGain(ms: number, cuts: Array<{ startMs: number; endMs: number }>, next: number): number {
  const ahead = cuts[next];
  const behind = cuts[next - 1];
  let g = 1;
  if (ahead && ahead.startMs - ms < FADE_MS) g = Math.min(g, Math.max(0, (ahead.startMs - ms) / FADE_MS));
  if (behind && ms - behind.endMs < FADE_MS) g = Math.min(g, Math.max(0, (ms - behind.endMs) / FADE_MS));
  return g;
}

/** A DAW-style fade line over each fade (shown up to about a minute in view). */
function drawFadeLines(
  ctx: CanvasRenderingContext2D, cuts: Array<{ startMs: number; endMs: number }>,
  viewStart: number, span: number, cssW: number, cssH: number, color: string,
) {
  const px = (ms: number) => ((ms / 1000 - viewStart) / span) * cssW;
  const fadePx = px(FADE_MS) - px(0);
  if (fadePx < 0.25) return; // zoomed far out (over ~a minute in view): would only clutter
  // A 20 ms fade is ~2 px at a 10-second view; draw it at least 6 px wide so it
  // can be seen, and at its true width once zoomed in further.
  const w = Math.max(6, fadePx);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const c of cuts) {
    const a = px(c.startMs);
    const b = px(c.endMs);
    if (b < -20 || a > cssW + 20) continue;
    ctx.moveTo(a - w, 1);
    ctx.lineTo(a, cssH - 1);
    ctx.moveTo(b, cssH - 1);
    ctx.lineTo(b + w, 1);
  }
  ctx.stroke();
}
