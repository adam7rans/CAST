import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type MutableRefObject } from 'react';
import { detectMouthSounds, mouthSoundProgress } from '../lib/projectApi';
import { buildMouthCutKey, MOUTH_SOUND_CLASSES } from '../lib/skipTypes';
import type { CustomCut } from '../lib/fillerDetector';

// Progress of the running analysis (0–1, or null), shared with the panel's
// progress line without threading it through every props layer.
let sharedProgress: number | null = null;
const listeners = new Set<() => void>();
function publishProgress(value: number | null) {
  sharedProgress = value;
  listeners.forEach((l) => l());
}
export function useMouthDetectProgress(): number | null {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => { listeners.delete(l); }; },
    () => sharedProgress,
  );
}

/**
 * "Detect mouth sounds": asks the server to find coughs, throat clearing,
 * sniffs… and replaces the project's mouth-sound cuts with the result (an old
 * run's cuts would otherwise stay mixed in). While the sound model runs, the
 * progress line shows how far it has got.
 */
export function useMouthSoundDetect(opts: {
  activeProjectId: string | null;
  activeProjectIdRef: MutableRefObject<string | null>;
  classes: string[];
  replaceMouthCuts: (cuts: CustomCut[]) => void;
  addToast: (message: string, kind?: 'success' | 'error' | 'info') => unknown;
}) {
  const { activeProjectId, activeProjectIdRef, classes, replaceMouthCuts, addToast } = opts;
  const [detecting, setDetecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const setProgress = publishProgress;
  const runRef = useRef(0);

  // Detection status belongs to one project — clear it on switch.
  useEffect(() => {
    runRef.current++;
    setDetecting(false);
    setError(null);
    setProgress(null);
  }, [activeProjectId]);

  useEffect(() => {
    if (!detecting || !activeProjectId) return;
    const timer = window.setInterval(() => {
      mouthSoundProgress(activeProjectId)
        .then((p) => setProgress(p && p.total > 0 ? p.done / p.total : null))
        .catch(() => {});
    }, 1500);
    return () => window.clearInterval(timer);
  }, [detecting, activeProjectId]);

  const detect = useCallback(async () => {
    const projectId = activeProjectIdRef.current;
    if (!projectId || detecting) return;
    const chosen = classes.filter((c) => MOUTH_SOUND_CLASSES.includes(c));
    if (chosen.length === 0) {
      addToast('Select at least one mouth-sound type first', 'error');
      return;
    }
    const run = ++runRef.current;
    setDetecting(true);
    setError(null);
    setProgress(null);
    try {
      const { regions } = await detectMouthSounds(projectId, chosen);
      if (run !== runRef.current) return; // switched project meanwhile
      const cuts = regions
        .filter((r) => Number.isFinite(r.startMs) && Number.isFinite(r.endMs) && r.endMs - r.startMs >= 20)
        .map((r) => ({
          key: buildMouthCutKey(r.startMs, r.endMs, r.label),
          startMs: Math.max(0, Math.round(r.startMs)),
          endMs: Math.max(0, Math.round(r.endMs)),
          label: r.label,
        }));
      replaceMouthCuts(cuts);
      addToast(cuts.length
        ? `Found ${cuts.length} mouth sound${cuts.length === 1 ? '' : 's'} — skips applied`
        : 'No mouth sounds found', cuts.length ? 'success' : 'info');
    } catch (e) {
      if (run !== runRef.current) return;
      const msg = e instanceof Error ? e.message : 'Mouth-sound analysis failed';
      setError(msg);
      addToast(msg, 'error');
    } finally {
      if (run === runRef.current) { setDetecting(false); setProgress(null); }
    }
  }, [activeProjectIdRef, addToast, classes, detecting, replaceMouthCuts]);

  return { mouthDetecting: detecting, mouthDetectError: error, handleDetectMouthSounds: detect };
}
