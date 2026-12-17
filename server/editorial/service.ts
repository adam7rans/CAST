import type { RequestHandler } from 'express';
import { readProject, hasCaption } from '../helpers.js';
import { backupStatus, syncBackup } from './backup.js';
import { readEntries, seedHistory } from './journal.js';
import { ensureTasteFile, makePrompt } from './prompt.js';

export function startEditorial() {
  try {
    seedHistory();
    ensureTasteFile();
  } catch {
    console.error('[editorial] Could not initialize the full history or editing brief.');
  }
  void syncBackup();
  setInterval(() => void syncBackup(), 60_000).unref();
}

export const editorialTools: RequestHandler = (req, res) => {
  const id = String(req.params.id);
  res.set('Cache-Control', 'no-store');
  const p = /^[a-z0-9-]+$/.test(id) && readProject(id);
  if (!p) {
    res.sendStatus(404);
    return;
  }
  try {
    res.json({ backup: backupStatus(), prompt: hasCaption(id, p) ? makePrompt(id, readEntries()) : null });
  } catch {
    res.status(503).json({ error: 'Editorial history unavailable' });
  }
};
