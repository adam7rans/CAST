import type { AudioSource } from '../lib/AudioSource';
import { fadeInAfterCut, fadeOutForCut, holdSilentForCut } from '../lib/cutFades';

type Gap = { startMs: number; endMs: number; key: string };

/** Start the fade-out once the next skip is this close (a few frames' warning). */
const LOOKAHEAD_MS = 80;
/** Skips closer together than this are jumped as one (no blip of sound between). */
export const CHAIN_MS = 50;
/** If the player never reports the jump finished, fade back in anyway. */
const SEEK_FALLBACK_MS = 300;

/**
 * Jumps over skips during playback with a short fade on each side: the sound
 * fades out so it reaches silence right at the skip, stays silent while the
 * player jumps, and fades back in once the jump has landed. Cancelling (pause,
 * seeking away, turning skips off) always brings the sound back.
 */
export function createSkipPlayer(media: HTMLMediaElement, audio: () => AudioSource | null) {
  let fadingFor: string | null = null;
  let waitingForSeek = false;
  let fallback: ReturnType<typeof setTimeout> | null = null;

  const landed = () => {
    if (!waitingForSeek) return;
    waitingForSeek = false;
    fadingFor = null; // re-check the next skip from where the jump landed
    if (fallback) { clearTimeout(fallback); fallback = null; }
    fadeInAfterCut(audio());
  };
  media.addEventListener('seeked', landed);

  const restore = () => {
    if (!fadingFor && !waitingForSeek) return;
    fadingFor = null;
    waitingForSeek = false;
    fadeInAfterCut(audio());
  };

  return {
    /** Call each frame while playing. Returns where it jumped to (seconds), or null. */
    step(nowSec: number, gaps: Gap[]): number | null {
      if (waitingForSeek) return null; // still landing from the last jump
      const nowMs = nowSec * 1000;
      const rate = media.playbackRate || 1;
      for (let i = 0; i < gaps.length; i++) {
        const g = gaps[i];
        if (g.endMs <= nowMs) continue;
        if (nowMs >= g.startMs) {
          // Back-to-back skips (e.g. "like" then "I mean") are one jump.
          let endMs = g.endMs;
          for (let j = i + 1; j < gaps.length && gaps[j].startMs <= endMs + CHAIN_MS; j++) {
            endMs = Math.max(endMs, gaps[j].endMs);
          }
          const to = endMs / 1000;
          holdSilentForCut(audio());
          fadingFor = null;
          waitingForSeek = true;
          if (fallback) clearTimeout(fallback);
          fallback = setTimeout(landed, SEEK_FALLBACK_MS);
          try { media.currentTime = to; } catch {}
          return to;
        }
        const leadMs = (g.startMs - nowMs) / rate;
        if (leadMs <= LOOKAHEAD_MS) {
          if (fadingFor !== g.key) {
            fadeOutForCut(audio(), leadMs / 1000);
            fadingFor = g.key;
          }
        } else if (fadingFor) {
          restore(); // moved away from the skip it was fading for
        }
        return null;
      }
      if (fadingFor) restore();
      return null;
    },
    /** Paused, skips off, or not skipping right now: never leave the sound faded out. */
    reset: restore,
    dispose() {
      media.removeEventListener('seeked', landed);
      if (fallback) clearTimeout(fallback);
    },
  };
}
