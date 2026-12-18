import * as fs from 'fs';
import * as path from 'path';
import { projectDir, readSettings, writeSettings, SETTINGS_FILE } from './helpers.js';
import { reconcileCuts, type Preparation } from '../src/lib/preparation.js';
import { recordSave } from './editorial/journal.js';
import type { Settings } from './types';

const SETTINGS_HISTORY_DIR = 'settings-history';
const SETTINGS_HISTORY_KEEP = 20;
// Write a new history snapshot at most this often so an editing session
// yields depth (hours) instead of 20 copies of the last few minutes.
const SETTINGS_HISTORY_MIN_INTERVAL_MS = 10 * 60 * 1000;

function historyDir(id: string) {
  return path.join(projectDir(id), SETTINGS_HISTORY_DIR);
}

function pruneSettingsHistory(id: string) {
  const dir = historyDir(id);
  let files: string[];
  try {
    files = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
  } catch {
    return;
  }
  while (files.length > SETTINGS_HISTORY_KEEP) {
    const oldest = files.shift()!;
    try { fs.unlinkSync(path.join(dir, oldest)); } catch {}
  }
}

/** Snapshot the current settings.json before overwriting it (time-gated). */
export function backupSettings(id: string) {
  const current = path.join(projectDir(id), SETTINGS_FILE);
  if (!fs.existsSync(current)) return;
  const dir = historyDir(id);
  fs.mkdirSync(dir, { recursive: true });
  let newest = 0;
  try {
    for (const f of fs.readdirSync(dir)) {
      if (!f.endsWith('.json')) continue;
      try {
        const m = fs.statSync(path.join(dir, f)).mtimeMs;
        if (m > newest) newest = m;
      } catch {}
    }
  } catch {}
  if (Date.now() - newest < SETTINGS_HISTORY_MIN_INTERVAL_MS) return;
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  try {
    fs.copyFileSync(current, path.join(dir, `${stamp}.json`));
  } catch {}
  pruneSettingsHistory(id);
}

const CUSTOM_KEY_PREFIXES = ['custom:', 'filler:', 'stutter:', 'editorial:', 'mouth:'];
const isCustomCutKey = (k: string) => CUSTOM_KEY_PREFIXES.some((p) => k.startsWith(p));

export interface GuardedWriteResult {
  preservedCustomCuts: boolean;
  preservedCount: number;
  /** The revision now on disk (after this save, or the newer one that refused it). */
  saveRev: number;
  /** Refused: another window saved after this one loaded the project. */
  conflict?: boolean;
}

/**
 * Write settings with two safety nets:
 * 1. Snapshot the previous settings.json into settings-history/ first.
 * 2. Refuse an accidental wipe: when the incoming payload carries an empty
 *    customCuts array while the stored file has cuts — and the client did not
 *    explicitly mark this save as an intentional clear (customCutsClearedAt
 *    newer than the stored one) — the stored cuts (plus their custom-keyed
 *    jumpCuts overrides/disabled entries) are preserved.
 */
export function writeSettingsGuarded(id: string, rawBody: Record<string, any>): GuardedWriteResult {
  const stored = readSettings(id);
  // Every save bumps saveRev. A window sends the revision its copy is based on
  // (baseRev); if another window saved since, this copy is stale and saving it
  // would silently undo that window's newer edits, so it's refused.
  const { baseRev, saveRev: _ignored, editorialFrames, editorialActiveMs, preparation: seen, ...body } = rawBody;
  const storedRev = typeof (stored as any).saveRev === 'number' ? (stored as any).saveRev : 0;
  if (typeof baseRev === 'number' && baseRev !== storedRev) {
    return { preservedCustomCuts: false, preservedCount: 0, conflict: true, saveRev: storedRev };
  }
  const reconciled = reconcileSave(stored, body, seen);
  const storedCuts = Array.isArray((stored as any).customCuts) ? (stored as any).customCuts : [];
  const incomingCuts = Array.isArray(body.customCuts) ? body.customCuts : undefined;
  const storedClearedAt = typeof (stored as any).customCutsClearedAt === 'number' ? (stored as any).customCutsClearedAt : 0;
  const incomingClearedAt = typeof body.customCutsClearedAt === 'number' ? body.customCutsClearedAt : 0;

  let preservedCustomCuts = false;
  let preservedCount = 0;
  const next: Record<string, any> = { ...(stored as any), ...body };
  if (incomingCuts !== undefined && incomingCuts.length === 0 && storedCuts.length > 0 && incomingClearedAt <= storedClearedAt) {
    // Stale/empty save (e.g. autosave fired before cuts loaded, or a second
    // tab with old state) — keep the stored cuts instead of wiping them.
    next.customCuts = storedCuts;
    next.customCutsClearedAt = (stored as any).customCutsClearedAt ?? null;
    const storedJumpCuts = (stored as any).jumpCuts;
    if (storedJumpCuts && typeof storedJumpCuts === 'object') {
      const incomingJumpCuts = (next.jumpCuts && typeof next.jumpCuts === 'object') ? next.jumpCuts : {};
      const keepIfCustom = (obj: any) => {
        const out: Record<string, any> = {};
        if (obj && typeof obj === 'object') {
          for (const [k, v] of Object.entries(obj)) if (isCustomCutKey(k)) out[k] = v;
        }
        return out;
      };
      const storedOverrides = keepIfCustom(storedJumpCuts.overrides);
      const storedDisabled = keepIfCustom(storedJumpCuts.disabled);
      incomingJumpCuts.overrides = { ...(incomingJumpCuts.overrides ?? {}), ...storedOverrides };
      incomingJumpCuts.disabled = { ...(incomingJumpCuts.disabled ?? {}), ...storedDisabled };
      next.jumpCuts = incomingJumpCuts;
    }
    preservedCustomCuts = true;
    preservedCount = storedCuts.length;
  }

  next.saveRev = storedRev + 1;
  backupSettings(id);
  writeSettings(id, next as Settings);
  recordSave(id, stored, next, editorialFrames, preservedCustomCuts || reconciled, undefined, editorialActiveMs);
  return { preservedCustomCuts, preservedCount, saveRev: next.saveRev };
}

// Protect only results a window hasn't received yet. Acknowledged removals
// and toggle changes still pass through the normal guarded save.
export function reconcileSave(stored:Settings, body:Record<string,any>, seen?:Preparation) {
  const prep = stored.preparation;
  if (!prep || (seen?.importedAt === prep.importedAt && seen.stage === prep.stage)) return false;
  if (body.jumpCuts && seen?.importedAt !== prep.importedAt) {
    const { showSilence,showFiller,showMouth } = stored.jumpCuts ?? {};
    body.jumpCuts = {...body.jumpCuts,showSilence,showFiller,showMouth,
      enabled:!!(showSilence || showFiller || showMouth || body.jumpCuts.showManual)};
  }
  if (Array.isArray(body.customCuts) && !(body.customCutsClearedAt > (stored.customCutsClearedAt ?? 0))) {
    body.customCuts = reconcileCuts(body.customCuts,stored.customCuts ?? [],prep,seen);
  }
  return true;
}
