import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { inboxDir } from './receiver/auth.js';
import { createPhoneProject } from './receiver/project.js';
import { PROJECTS_DIR, projectDir, readProject, readSettings, writeProject } from './helpers.js';
import { prepareVideo } from './preparation/video.js';

// Prepares phone recordings like any import: the receiver normally creates the
// project folder itself, and CAST creates any it couldn't. The phone already
// recorded compact black-and-white video, so there is no compression.
function importOne(id: string) {
  const project = createPhoneProject(path.join(inboxDir, id));
  if (project) void prepareVideo(project, path.join(projectDir(project), readProject(project)!.videoFile!));
}

function phoneProjects() {
  if (!fs.existsSync(PROJECTS_DIR)) return [];
  return fs.readdirSync(PROJECTS_DIR).flatMap((id) => {
    const p = readProject(id);
    return p?.phoneRecording ? [p] : [];
  });
}

export function scanPhoneInbox() {
  if (fs.existsSync(inboxDir))
    for (const id of fs.readdirSync(inboxDir)) {
      try { importOne(id); } catch (error) { console.error(`[phone] Import of ${id} failed:`, error); }
    }
  // Resume preparation interrupted by a restart, or never started because CAST was closed.
  for (const p of phoneProjects()) {
    const prep = readSettings(p.id).preparation;
    const done = prep?.importedAt === p.importedAt && ['ready', 'partial', 'failed'].includes(prep.stage);
    if (!done && p.videoFile) void prepareVideo(p.id, path.join(projectDir(p.id), p.videoFile));
  }
}

export function startPhoneImports() {
  scanPhoneInbox();
  setInterval(() => {
    try { scanPhoneInbox(); } catch (error) { console.error('[phone]', error); }
  }, 10_000).unref();
}

export const phoneImportRoutes = Router();

/** The newest phone recording you haven't opened yet, so CAST can open it at launch. */
phoneImportRoutes.get('/unseen', (_req, res) => {
  const unseen = phoneProjects().filter((p) => !p.phoneRecording!.seenAt)
    .sort((a, b) => (b.phoneRecording!.recordedAt ?? b.createdAt).localeCompare(a.phoneRecording!.recordedAt ?? a.createdAt));
  res.json({ id: unseen[0]?.id ?? null, count: unseen.length });
});

/** Marks a phone recording opened, which clears its New badge. */
phoneImportRoutes.post('/seen', (req, res) => {
  const id = String(req.body?.id ?? '');
  // A plain project folder name only, never a path.
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(id)) return res.status(400).json({ error: 'Bad project id' });
  const p = readProject(id);
  if (p?.phoneRecording && !p.phoneRecording.seenAt)
    writeProject(p.id, { ...p, phoneRecording: { ...p.phoneRecording, seenAt: new Date().toISOString() } });
  res.json({ ok: true });
});
