import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { inboxDir } from './receiver/auth.js';
import { PROJECTS_DIR, defaultNewProjectSettings, projectDir, readProject, readSettings, slugify, uniqueSlug, writeProject, writeSettings } from './helpers.js';
import { prepareVideo } from './preparation/video.js';

// Turns recordings the phone receiver verified (PhoneInbox/<id>/received.json)
// into ordinary CAST projects, then prepares them like any import. The phone
// already recorded compact black-and-white video, so there is no compression.
const readJson = (file: string) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };

function projectName(recordedAt: string | null, id: string) {
  const when = recordedAt ? new Date(recordedAt) : null;
  if (!when || Number.isNaN(when.getTime())) return 'iPhone ' + id;
  const day = when.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const time = when.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return `iPhone ${day} ${time}`;
}

function importOne(id: string) {
  const dir = path.join(inboxDir, id);
  const received = readJson(path.join(dir, 'received.json'));
  const source = path.join(dir, 'recording.mp4');
  if (!received || fs.existsSync(path.join(dir, 'imported.json')) || !fs.existsSync(source)) return;
  const name = projectName(received.recordedAt, id);
  const project = uniqueSlug(slugify(name));
  const file = `phone-${id}.mp4`;
  fs.mkdirSync(projectDir(project), { recursive: true });
  const target = path.join(projectDir(project), file);
  try {
    fs.renameSync(source, target);
  } catch {
    fs.copyFileSync(source, target);
    fs.rmSync(source);
  }
  const now = new Date().toISOString();
  const bytes = fs.statSync(target).size;
  writeProject(project, {
    id: project, name, createdAt: now, updatedAt: now,
    videoFile: file, originalVideoName: id + '.mp4', mediaType: 'video', importedAt: now,
    videoOptimizationResult: { originalBytes: bytes, optimizedBytes: bytes, profile: 'phone-bw-h264' },
    phoneRecording: { id, recordedAt: received.recordedAt ?? undefined, seenAt: null },
  });
  writeSettings(project, defaultNewProjectSettings());
  fs.writeFileSync(path.join(dir, 'imported.json'), JSON.stringify({ project, importedAt: now }, null, 2));
  // The joined video now lives in the project; the segments are no longer needed.
  for (const entry of fs.readdirSync(dir)) if (/^(init\.mp4|seg-\d{5}\.m4s)$/.test(entry)) fs.rmSync(path.join(dir, entry));
  console.log(`[phone] Imported recording ${id} as project ${project}`);
  void prepareVideo(project, target);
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

/** Marks every phone recording seen, so later launches reopen your last project. */
phoneImportRoutes.post('/seen', (_req, res) => {
  const now = new Date().toISOString();
  for (const p of phoneProjects())
    if (!p.phoneRecording!.seenAt) writeProject(p.id, { ...p, phoneRecording: { ...p.phoneRecording!, seenAt: now } });
  res.json({ ok: true });
});
