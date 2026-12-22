import { useCallback, useEffect, useRef, type MutableRefObject } from 'react';
import { isFillerCutKey } from '../lib/skipTypes';
import { detectFillerCuts, type CustomCut } from '../lib/fillerDetector';
import { FIT_VERSION, fitCutsToSound } from '../lib/fitCutsToSound';
import type { TranscriptData } from '../lib/transcript';
import { useSnapNewManualCuts } from './useSnapNewManualCuts';

// One waveform per project, shared by filler fitting and manual skip snapping.
const peaksCache = new Map<string, Promise<{ peaks: Uint8Array; rate: number } | null>>();
export function fetchPeaks(projectId: string) {
  let p = peaksCache.get(projectId);
  if (!p) {
    p = loadPeaks(projectId);
    peaksCache.clear();
    peaksCache.set(projectId, p);
    void p.then((v) => { if (!v) peaksCache.delete(projectId); });
  }
  return p;
}

async function loadPeaks(projectId: string): Promise<{ peaks: Uint8Array; rate: number } | null> {
  try {
    const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}/peaks`);
    if (!res.ok) return null;
    return { peaks: new Uint8Array(await res.arrayBuffer()), rate: Number(res.headers.get('X-Peaks-Rate')) || 100 };
  } catch {
    return null;
  }
}

/**
 * "Skip filler words": finds every filler in the transcript (the chips then
 * choose live which kinds are skipped), grows each cut to cover the word's
 * whole sound, and replaces the previous run's filler cuts.
 */
export function useFillerDetect(opts: {
  activeProjectIdRef: MutableRefObject<string | null>;
  transcript: TranscriptData | null;
  replaceFillerCuts: (cuts: CustomCut[]) => void;
  addToast: (message: string, type?: 'success' | 'error' | 'info') => unknown;
}) {
  const { activeProjectIdRef, transcript, replaceFillerCuts, addToast } = opts;
  return useCallback(async () => {
    if (!transcript) return;
    const projectId = activeProjectIdRef.current;
    let cuts = detectFillerCuts(transcript);
    if (cuts.length === 0) {
      addToast('No filler words found', 'info');
      return;
    }
    const wave = projectId ? await fetchPeaks(projectId) : null;
    if (projectId !== activeProjectIdRef.current) return; // switched project meanwhile
    if (wave) {
      const words = transcript.utterances.flatMap((u) => u.words ?? [])
        .filter((w) => Number.isFinite(w.start) && Number.isFinite(w.end)) as Array<{ start: number; end: number }>;
      cuts = fitCutsToSound(cuts, wave.peaks, wave.rate, words);
    }
    replaceFillerCuts(cuts);
    addToast(`Found ${cuts.length} filler word${cuts.length === 1 ? '' : 's'}; the chips choose which kinds are skipped`, 'success');
  }, [activeProjectIdRef, addToast, replaceFillerCuts, transcript]);
}

/**
 * Fit a project's existing filler cuts to the sound once, when it opens, so
 * cuts made before fitting existed (which start at the word box and can leave
 * an "um"'s onset audible) are fixed without re-running detection. Only cuts
 * not yet fitted by the current FIT_VERSION are touched, and each keeps its key, so its on/off
 * state and any dragged edges stay attached.
 */
export function useFitFillerCutsOnLoad(opts: {
  projectId: string | null;
  ready: boolean;
  transcript: TranscriptData | null;
  customCuts: CustomCut[];
  setCustomCuts: React.Dispatch<React.SetStateAction<CustomCut[]>>;
}) {
  const { projectId, ready, transcript, customCuts, setCustomCuts } = opts;
  useSnapNewManualCuts(opts);
  const done = useRef<string | null>(null);
  const current = useRef(projectId);
  current.current = projectId;
  useEffect(() => {
    if (!projectId || !ready || !transcript || done.current === projectId) return;
    if (!customCuts.some((c) => isFillerCutKey(c.key) && c.fitted !== FIT_VERSION)) return;
    done.current = projectId;
    void fetchPeaks(projectId).then((wave) => {
      if (!wave || current.current !== projectId) return; // switched project meanwhile
      const words = transcript.utterances.flatMap((u) => u.words ?? [])
        .filter((w) => Number.isFinite(w.start) && Number.isFinite(w.end)) as Array<{ start: number; end: number }>;
      setCustomCuts((prev) => {
        const todo = prev.filter((c) => isFillerCutKey(c.key) && c.fitted !== FIT_VERSION);
        if (todo.length === 0) return prev;
        const fitted = new Map(fitCutsToSound(todo, wave.peaks, wave.rate, words).map((c) => [c.key, c]));
        return prev.map((c) => fitted.get(c.key) ?? c);
      });
    });
  }, [projectId, ready, transcript, customCuts, setCustomCuts]);
}
