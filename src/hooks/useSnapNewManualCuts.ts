import { useEffect, useRef } from 'react';
import type { CustomCut } from '../lib/fillerDetector';
import { isManualCutKey } from '../lib/skipTypes';
import { SNAP_PENDING, snapManualCut } from '../lib/snapManualCut';
import type { TranscriptData } from '../lib/transcript';
import { fetchPeaks } from './useFillerDetect';

/**
 * Snap each newly made manual skip to the sound once (see snapManualCut).
 * Skips made before this existed carry no marker and are never moved.
 */
export function useSnapNewManualCuts(opts: {
  projectId: string | null;
  transcript: TranscriptData | null;
  customCuts: CustomCut[];
  setCustomCuts: React.Dispatch<React.SetStateAction<CustomCut[]>>;
}) {
  const { projectId, transcript, customCuts, setCustomCuts } = opts;
  const current = useRef(projectId);
  current.current = projectId;
  const pending = customCuts.some((c) => c.fitted === SNAP_PENDING && isManualCutKey(c.key));

  useEffect(() => {
    if (!projectId || !pending) return;
    let live = true;
    void fetchPeaks(projectId).then((wave) => {
      if (!live || current.current !== projectId) return;
      const words = (transcript?.utterances ?? []).flatMap((u) => u.words ?? [])
        .filter((w) => Number.isFinite(w.start) && Number.isFinite(w.end)) as Array<{ start: number; end: number }>;
      setCustomCuts((prev) => {
        if (!prev.some((c) => c.fitted === SNAP_PENDING)) return prev;
        return prev
          .map((c) => {
            if (c.fitted !== SNAP_PENDING || !isManualCutKey(c.key)) return c;
            // No waveform (audio not prepared yet): keep the skip where you put it.
            return wave ? snapManualCut(c, wave.peaks, wave.rate, words) : { ...c, fitted: undefined };
          })
          .sort((a, b) => a.startMs - b.startMs);
      });
    });
    return () => { live = false; };
  }, [projectId, pending, transcript, setCustomCuts]);
}
