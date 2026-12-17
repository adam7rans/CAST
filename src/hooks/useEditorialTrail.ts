import { useEffect, useRef } from 'react';

// Keep meaningful transitions even when several actions share the 800 ms autosave.
// Pointer movements during a single drag replace the pending frame.
type Frame = { action: string; state: Record<string, unknown> };
export function useEditorialTrail(project: string | null, ready: boolean) {
  const pending = useRef<Frame[]>([]);
  const dragging = useRef(false);
  const replace = useRef(false);
  const intent = useRef('edit');
  const previous = useRef('');
  useEffect(() => {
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
    return () => {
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
    take() {
      replace.current = false;
      const frames = pending.current;
      pending.current = [];
      return frames;
    },
  };
}
