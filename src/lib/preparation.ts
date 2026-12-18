import type { CustomCut } from './fillerDetector';
import { isFillerCutKey, isMouthCutKey, mergeCutsByKey } from './skipTypes';

export type Preparation = {
  importedAt: string;
  stage: 'queued' | 'mouth' | 'ready' | 'partial' | 'failed';
  clearedAt: number | null;
  fillers?: number;
  mouth?: number;
};

export type PreparedUpdate = {
  type: 'preparation';
  message: string;
  preparation: Preparation;
  cuts: CustomCut[];
  showFiller: boolean;
  showMouth: boolean;
  showSilence: boolean;
};

export function preparedKind(key: string) {
  return isFillerCutKey(key) ? 'fillers' : isMouthCutKey(key) ? 'mouth' : null;
}

// A settings save can be in flight while analysis finishes. Only replace
// categories the job just produced. Never replace the editor's manual cuts.
export function reconcileCuts(local: CustomCut[], prepared: CustomCut[], next: Preparation, seen?: Preparation) {
  const prior = seen?.importedAt === next.importedAt ? seen : undefined;
  const changed = (cut: CustomCut) => {
    const kind = preparedKind(cut.key);
    return kind && next[kind] !== undefined && prior?.[kind] === undefined;
  };
  return mergeCutsByKey(
    local.filter((c) => !changed(c)),
    prepared.filter(changed),
  );
}
