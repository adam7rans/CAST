import type { AudioSource } from './AudioSource';

/**
 * Short fades around a skip during preview playback, like the clip-edge fades
 * in a DAW: without them the waveform is cut off mid-swing and you hear a
 * click. The export uses the same length (server/routes/exportRoutes.audioFilter.ts).
 */
export const CUT_FADE_SEC = 0.02;

/**
 * Stop any fade in progress and keep the level it has reached. Plain
 * cancelScheduledValues would snap a half-finished ramp back to its starting
 * level, which is itself a click; cancelAndHoldAtTime holds it in place.
 */
function holdAt(gain: AudioParam, now: number): number {
  if (typeof gain.cancelAndHoldAtTime === 'function') gain.cancelAndHoldAtTime(now);
  else {
    const level = gain.value;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(level, now);
  }
  return gain.value;
}

/** Fade to silence so the sound reaches 0 in `leadSec`, i.e. right at the cut. */
export function fadeOutForCut(audio: AudioSource | null, leadSec: number, fadeSec = CUT_FADE_SEC) {
  const t = audio?.cutFadeTarget();
  if (!t) return;
  const now = t.ctx.currentTime;
  const end = now + Math.max(0.002, leadSec);
  const start = Math.max(now, end - fadeSec);
  const current = holdAt(t.gain, now);
  t.gain.setValueAtTime(current, start);
  t.gain.linearRampToValueAtTime(0, end);
}

/** Stay silent while the player jumps over a skip. */
export function holdSilentForCut(audio: AudioSource | null) {
  const t = audio?.cutFadeTarget();
  if (!t) return;
  const now = t.ctx.currentTime;
  t.gain.cancelScheduledValues(now);
  t.gain.setValueAtTime(0, now);
}

/** Fade back in after a skip, or restore the sound after a cancelled fade-out. */
export function fadeInAfterCut(audio: AudioSource | null, fadeSec = CUT_FADE_SEC) {
  const t = audio?.cutFadeTarget();
  if (!t) return;
  const now = t.ctx.currentTime;
  holdAt(t.gain, now);
  t.gain.linearRampToValueAtTime(1, now + fadeSec);
}
