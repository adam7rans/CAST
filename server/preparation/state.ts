import type { Settings } from '../types.js';
import type { CustomCut } from '../../src/lib/fillerDetector.js';
import { preparedKind, reconcileCuts, type PreparedUpdate, type Preparation } from '../../src/lib/preparation.js';
import { readSettings, writeSettings, emit, readProject } from '../helpers.js';
import { recordSave } from '../editorial/journal.js';
import { backupSettings } from '../settingsGuard.js';
import { writeLatest } from '../archive.js';

const waiting = new Map<string, string>();
export function setWaiting(id: string, importedAt: string, paused: boolean) {
  if (paused) waiting.set(id, importedAt);
  else if (waiting.get(id) === importedAt) waiting.delete(id);
}
export function preparationLabel(id: string, prep?: Preparation) {
  if (!prep) return;
  if (waiting.get(id) === prep.importedAt) return 'Waiting for disk space';
  if (prep.stage === 'queued') return 'Preparing video';
  if (prep.stage === 'mouth') return 'Checking mouth sounds';
  if (prep.stage === 'partial') return 'Check automatic skips';
  if (prep.stage === 'failed') return 'Transcription failed';
}

export function preparationUpdate(s: Settings, id?: string): PreparedUpdate | null {
  const prep = s.preparation;
  if (!prep) return null;
  const messages = {
    queued: 'Preparing video…',
    mouth: 'Checking for mouth sounds…',
    ready: `Prepared ${prep.fillers ?? 0} filler skips and ${prep.mouth ?? 0} mouth-sound skips`,
    partial: 'Some automatic skips could not be prepared. Retry detection in Edit.',
    failed: 'Transcription failed. Automatic skips need a transcript.',
  };
  return {
    type: 'preparation',
    message:
      id && waiting.get(id) === prep.importedAt
        ? 'Waiting for disk space. Preparation will resume automatically.'
        : messages[prep.stage],
    preparation: prep,
    cuts: (s.customCuts ?? []).filter((c) => preparedKind(c.key)),
    showFiller: !!s.jumpCuts?.showFiller,
    showMouth: !!s.jumpCuts?.showMouth,
    showSilence: !!s.jumpCuts?.showSilence,
  };
}

// The revision belongs to the interactive editor. A separate preparation stamp
// lets older autosaves pick up new suggestions without causing a false conflict.
export function updateStage(id: string, importedAt: string, stage: Preparation['stage'], result?: CustomCut[]) {
  const p = readProject(id);
  if (!p || p.importedAt !== importedAt) return;
  const stored = readSettings(id);
  const old = stored.preparation;
  const initial = stage === 'queued';
  if (!initial && old?.importedAt !== importedAt) return;
  const prep: Preparation = initial
    ? { importedAt, stage, clearedAt: stored.customCutsClearedAt ?? null }
    : { ...old!, stage };
  const next: Settings = { ...stored, preparation: prep };
  if (initial) {
    next.jumpCuts = { ...stored.jumpCuts, enabled: true, showSilence: false, showFiller: true, showMouth: true };
  } else if (result && (stored.customCutsClearedAt ?? null) === prep.clearedAt) {
    const kind = stage === 'mouth' ? 'fillers' : 'mouth';
    prep[kind] = result.length;
    next.customCuts = reconcileCuts(stored.customCuts ?? [], result, prep, old);
  }
  if (initial) backupSettings(id);
  writeSettings(id, next);
  recordSave(id, stored, next, [], false, stage);
  writeLatest(id);
  emit(id, preparationUpdate(next)!);
}
