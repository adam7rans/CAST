import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { inboxDir } from './auth.js';
import { createPhoneProject } from './project.js';

// Each phone recording lands in PhoneInbox/<recording id>/ as the segments the
// phone wrote. Once all of them check out, they are joined into recording.mp4
// and received.json marks it ready for CAST to turn into a project.
const RECORDING = /^\d{8}-\d{6}-[0-9a-f]{4}$/;
const SEGMENT = /^(init\.mp4|seg-\d{5}\.m4s)$/;
export const MAX_SEGMENT = 64 * 1024 * 1024;
const MIN_FREE = 2 * 1024 ** 3;

export class InboxError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export function recordingDir(id: string) {
  if (!RECORDING.test(id)) throw new InboxError(400, 'Bad recording id');
  return path.join(inboxDir, id);
}

const sha256File = (file: string) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const readJson = (file: string) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };

export function status(id: string) {
  const dir = recordingDir(id);
  const files: Record<string, string> = {};
  const sums = readJson(path.join(dir, 'sums.json')) ?? {};
  for (const name of Object.keys(sums)) if (fs.existsSync(path.join(dir, name))) files[name] = sums[name];
  const received = readJson(path.join(dir, 'received.json'));
  const imported = readJson(path.join(dir, 'imported.json'));
  return { files, stored: !!received, project: imported?.project ?? null };
}

/** Streams one segment to disk, checking its size and the SHA-256 the phone signed. */
/** Stores one decrypted segment and remembers its checksum for completion. */
export function saveSegment(id: string, name: string, plain: Buffer) {
  if (!SEGMENT.test(name)) throw new InboxError(400, 'Bad segment name');
  const dir = recordingDir(id);
  if (fs.existsSync(path.join(dir, 'received.json'))) return;
  fs.mkdirSync(dir, { recursive: true });
  if (fs.statfsSync(dir).bavail * fs.statfsSync(dir).bsize < MIN_FREE) throw new InboxError(507, 'The Mac is low on space');
  const temp = path.join(dir, name + '.part');
  try {
    fs.writeFileSync(temp, plain, { mode: 0o600 });
    fs.renameSync(temp, path.join(dir, name));
    const sumsFile = path.join(dir, 'sums.json');
    const sums = readJson(sumsFile) ?? {};
    sums[name] = crypto.createHash('sha256').update(plain).digest('hex');
    fs.writeFileSync(sumsFile + '.tmp', JSON.stringify(sums));
    fs.renameSync(sumsFile + '.tmp', sumsFile);
  } finally {
    fs.rmSync(temp, { force: true });
  }
}

export function saveManifest(id: string, body: Buffer) {
  const manifest = JSON.parse(body.toString('utf8'));
  if (manifest?.format !== 'cast.recording.v1' || manifest.id !== id || !Array.isArray(manifest.segments))
    throw new InboxError(400, 'Bad manifest');
  const dir = recordingDir(id);
  if (fs.existsSync(path.join(dir, 'received.json'))) return;
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2), { mode: 0o600 });
}

const run = (cmd: string, args: string[]) =>
  new Promise<string>((resolve, reject) =>
    execFile(cmd, args, { maxBuffer: 4 << 20 }, (e, out, err) => (e ? reject(new Error(err || e.message)) : resolve(out))),
  );

// One completion at a time per recording: several uploads can finish together.
const finishing = new Map<string, Promise<ReturnType<typeof status>>>();

/** Completes the recording once its manifest and every listed segment are here. */
export async function completeIfReady(id: string) {
  const dir = recordingDir(id);
  const manifest = readJson(path.join(dir, 'manifest.json'));
  const ready = manifest?.segments?.length && manifest.segments.every((s: any) => fs.existsSync(path.join(dir, s.file)));
  if (!ready || fs.existsSync(path.join(dir, 'received.json'))) return status(id);
  const running = finishing.get(id) ?? complete(id).finally(() => finishing.delete(id));
  finishing.set(id, running);
  return running;
}

/** Verifies every listed segment, then joins and tidies them into one MP4. */
export async function complete(id: string) {
  const dir = recordingDir(id);
  if (fs.existsSync(path.join(dir, 'received.json'))) return status(id);
  const manifest = readJson(path.join(dir, 'manifest.json'));
  if (!manifest) throw new InboxError(409, 'Manifest missing');
  const segments: { file: string; sha256: string; bytes: number }[] = manifest.segments;
  if (!segments.length || segments[0].file !== 'init.mp4') throw new InboxError(409, 'Recording has no video');
  for (const s of segments) {
    const file = path.join(dir, s.file);
    if (!SEGMENT.test(s.file) || !fs.existsSync(file)) throw new InboxError(409, 'Missing ' + s.file);
    if (fs.statSync(file).size !== s.bytes || sha256File(file) !== s.sha256) throw new InboxError(409, 'Damaged ' + s.file);
  }
  const joined = path.join(dir, 'joined.mp4');
  fs.writeFileSync(joined, Buffer.concat(segments.map((s) => fs.readFileSync(path.join(dir, s.file)))));
  const output = path.join(dir, 'recording.mp4');
  // Copy without re-encoding; restart timestamps at zero and put the index first.
  await run('ffmpeg', ['-v', 'error', '-y', '-i', joined, '-map', '0', '-c', 'copy', '-avoid_negative_ts', 'make_zero',
    '-movflags', '+faststart', output]);
  // Early HEVC recorders still declared H.264 in their manifest. Use the actual stream.
  const probe = JSON.parse(await run('ffprobe', ['-v', 'error', '-select_streams', 'v:0',
    '-show_entries', 'stream=codec_name:format=duration', '-of', 'json', output]));
  const duration = Number(probe.format?.duration);
  const videoCodec = probe.streams?.[0]?.codec_name;
  const expected = segments.reduce((sum: number, s: any) => sum + (s.durationSeconds ?? 0), 0);
  if (!Number.isFinite(duration) || (expected > 0 && Math.abs(duration - expected) > Math.max(2, expected * 0.02))) {
    fs.rmSync(output, { force: true });
    throw new InboxError(422, `Joined recording is ${duration}s, expected about ${expected}s`);
  }
  fs.rmSync(joined, { force: true });
  const received = { id, receivedAt: new Date().toISOString(), recordedAt: manifest.createdAt ?? null,
    durationSeconds: duration, videoCodec, bytes: fs.statSync(output).size, complete: !!manifest.complete };
  fs.writeFileSync(path.join(dir, 'received.json'), JSON.stringify(received, null, 2));
  try {
    createPhoneProject(dir);
  } catch (error) {
    // CAST creates it at startup instead, e.g. if macOS blocks the projects folder.
    console.error(`[phone] Left ${id} for CAST to import:`, error instanceof Error ? error.message : error);
  }
  return status(id);
}
