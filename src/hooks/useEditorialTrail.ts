import { useEffect, useRef } from 'react';

// Keep meaningful transitions even when several actions share the 800 ms autosave.
// Pointer movements during a single drag replace the pending frame.
type Frame = { action: string; state: Record<string, unknown> };
export function useEditorialTrail(project: string | null, ready: boolean, playing = false) {
  const isPlaying = useRef(playing);
  isPlaying.current = playing;
  const pending = useRef<Frame[]>([]);
  const dragging = useRef(false);
  const replace = useRef(false);
  const intent = useRef('edit');
  const previous = useRef('');
  const prepared = useRef<unknown>(undefined);
  // Hands-on time: gaps under 90 s between interactions in a visible window.
  // Watching playback counts too: reviewing a cut is part of editing it.
  const active = useRef(0);
  const last = useRef(0);
  const touchRef = useRef<() => void>(() => {});
  useEffect(() => touchRef.current(), [playing]);
  useEffect(() => {
    active.current = last.current = 0;
    pending.current = [];
    previous.current = '';
    intent.current = 'edit';
    replace.current = dragging.current = false;
  }, [project, ready]);
  useEffect(() => {
    const start = () => {
      dragging.current = true;
      replace.current = false;
    };
    const stop = () => {
      dragging.current = replace.current = false;
    };
    const markUndo = (e: Event) => {
      intent.current = (e as CustomEvent).detail;
    };
    window.addEventListener('pointerdown', start, true);
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    window.addEventListener('cast:history', markUndo);
    const touch = () => {
      const now = performance.now();
      if (document.visibilityState !== 'visible') last.current = 0;
      else if (last.current && now - last.current < 90_000) active.current += now - last.current;
      last.current = now;
    };
    const hidden = () => document.visibilityState !== 'visible' && (last.current = 0);
    touchRef.current = touch;
    const watch = window.setInterval(() => isPlaying.current && touch(), 10_000);
    for (const type of ['pointerdown', 'keydown', 'wheel']) window.addEventListener(type, touch, { capture: true, passive: true });
    document.addEventListener('visibilitychange', hidden);
    return () => {
      for (const type of ['pointerdown', 'keydown', 'wheel']) window.removeEventListener(type, touch, { capture: true });
      document.removeEventListener('visibilitychange', hidden);
      window.clearInterval(watch);
      window.removeEventListener('pointerdown', start, true);
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
      window.removeEventListener('cast:history', markUndo);
    };
  }, []);
  return {
    note(payload: Record<string, any>) {
      const { microTimelines, jumpCuts, captionClipEdits, musicTimelineClips } = payload;
      const state = {
        microTimelines,
        jumpCuts,
        captionClipEdits,
        musicTimelineClips,
        customCuts: payload.customCuts,
        fullChunkOverrides: payload.ui?.fullChunkOverrides,
      };
      const key = JSON.stringify(state);
      if (prepared.current !== payload.preparation) {
        // The server already recorded this transition as automatic.
        prepared.current = payload.preparation;
        previous.current = key;
        pending.current = [];
        return;
      }
      const action = intent.current;
      intent.current = 'edit';
      if (key === previous.current) return;
      if (previous.current) {
        if (replace.current) pending.current.pop();
        pending.current.push({ action, state });
        // Keep autosave well below the server's request limit on large timelines.
        if (key.length * pending.current.length > 3_000_000) pending.current.splice(0, pending.current.length - 1);
        if (pending.current.length > 100) pending.current.shift();
        replace.current = dragging.current;
      }
      previous.current = key;
    },
    activeMs() {
      const ms = Math.round(active.current);
      active.current = 0;
      return ms;
    },
    take() {
      replace.current = false;
      const frames = pending.current;
      pending.current = [];
      return frames;
    },
  };
}
