import type { ProjectHandlerSetters } from './useProjectHandlers.types';
import { reconcileCuts, type PreparedUpdate, type Preparation } from '../lib/preparation';

// Capture this stamp when constructing the save payload, before it joins the
// request queue. An older save must never claim to have seen newer suggestions.
const received = new Map<string, Preparation>();
export const preparationFor = (id: string) => received.get(id);
export function rememberPreparation(id: string, stage?: Preparation) {
  if (stage) received.set(id, stage);
  else received.delete(id);
}

export function applyPreparation(id: string, event: PreparedUpdate, setters: Omit<ProjectHandlerSetters, 'addToast'>) {
  const prior = received.get(id);
  const next = event.preparation;
  const same = prior?.importedAt === next.importedAt;
  if (same && prior.stage === next.stage) return false;
  rememberPreparation(id, next);
  if (!same) {
    setters.setShowFillerCuts(event.showFiller);
    setters.setShowMouthCuts(event.showMouth);
    setters.setShowSilenceGaps(event.showSilence);
  }
  if (next.fillers !== undefined || next.mouth !== undefined) {
    setters.setCustomCuts((local) => reconcileCuts(local, event.cuts, next, prior));
  }
  return true;
}
