import fs from 'node:fs';
import path from 'node:path';
import { defaultNewProjectSettings, projectDir, slugify, uniqueSlug, writeProject, writeSettings } from '../helpers.js';

// Turns a verified phone recording (PhoneInbox/<id>/recording.mp4) into an
// ordinary CAST project folder. The receiver does this as soon as a recording
// is complete, so it is in CAST even while CAST is closed; CAST does it at
// startup for anything the receiver couldn't. Transcription waits for CAST.
const readJson = (file: string) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };

function projectName(recordedAt: string | null, id: string) {
  const when = recordedAt ? new Date(recordedAt) : null;
  if (!when || Number.isNaN(when.getTime())) return 'iPhone ' + id;
  const day = when.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const time = when.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return `iPhone ${day} ${time}`;
}

/** Returns the new project's id, or null when there is nothing to import. */
export function createPhoneProject(dir: string): string | null {
  const id = path.basename(dir);
  const received = readJson(path.join(dir, 'received.json'));
  const source = path.join(dir, 'recording.mp4');
  if (!received || fs.existsSync(path.join(dir, 'imported.json')) || !fs.existsSync(source)) return null;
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
    videoOptimizationResult: {
      originalBytes: bytes, optimizedBytes: bytes,
      profile: received.videoCodec === 'hevc' ? 'phone-bw-hevc'
        : received.videoCodec === 'h264' ? 'phone-bw-h264' : 'phone-bw',
    },
    phoneRecording: { id, recordedAt: received.recordedAt ?? undefined, seenAt: null },
  });
  writeSettings(project, defaultNewProjectSettings());
  fs.writeFileSync(path.join(dir, 'imported.json'), JSON.stringify({ project, importedAt: now }, null, 2));
  // The joined video now lives in the project; the segments are no longer needed.
  for (const entry of fs.readdirSync(dir)) if (/^(init\.mp4|seg-\d{5}\.m4s)$/.test(entry)) fs.rmSync(path.join(dir, entry));
  console.log(`[phone] Recording ${id} is now project ${project}`);
  return project;
}
