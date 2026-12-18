import { trackJob } from './transcribe.api.js';
import { guardChildDiskSpace } from './diskSpace.js';
import { spawn } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { APP_ROOT } from './helpers.js';
import { resolvePython } from './pythonEnv.js';
import type { SoundScores } from './mouthSoundDetect.js';

/**
 * Frame-level sound scores for a project's media (scripts/sed_scores.py),
 * cached in the project folder and rebuilt when the media changes. Running the
 * model takes about 1.5 minutes per hour of audio; it runs as a separate
 * process, so the server keeps answering meanwhile. Re-running detection with
 * other choices reuses the cache and is instant.
 */
const SCRIPT = path.join(APP_ROOT, 'scripts', 'sed_scores.py');
const CACHE_FILE = '.sed-scores.bin';
const VERSION = 1;

type Meta = { key?: string; version?: number; classes: string[]; frameMs: number; frames: number };

function mediaKey(file: string): string {
  const stat = fs.statSync(file);
  return `${path.basename(file)}:${stat.size}:${Math.round(stat.mtimeMs)}`;
}

function readCache(dir: string, key: string): SoundScores | null {
  try {
    const file = path.join(dir, CACHE_FILE);
    const meta = JSON.parse(fs.readFileSync(`${file}.json`, 'utf8')) as Meta;
    if (meta.key !== key || meta.version !== VERSION) return null;
    const data = new Uint8Array(fs.readFileSync(file));
    if (data.length !== meta.frames * meta.classes.length) return null;
    return { classes: meta.classes, frameMs: meta.frameMs, frames: meta.frames, data };
  } catch {
    return null;
  }
}

function run(media: string, out: string, onProgress?: (done: number, total: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    let python: string;
    try { python = resolvePython(); } catch (e) { reject(e); return; }
    const proc = spawn(python, [SCRIPT, media, out], { stdio: ['ignore', 'ignore', 'pipe'] });
    trackJob(proc,path.dirname(out));
    const stopped = guardChildDiskSpace(proc, path.dirname(out), 'Mouth-sound detection');
    let tail = '';
    proc.stderr.on('data', (chunk: Buffer) => {
      const text = chunk.toString();
      tail = (tail + text).slice(-2000);
      for (const m of text.matchAll(/progress (\d+) (\d+)/g)) onProgress?.(Number(m[1]), Number(m[2]));
    });
    proc.on('error', reject);
    proc.on('close', (code) => {
      if (stopped()) return reject(new Error(stopped()!));
      if (code === 0) return resolve();
      const lines = tail.trim().split('\n').filter((l) => !l.startsWith('progress'));
      const last = lines.slice(-2).join(' ');
      reject(new Error(code === 3
        ? 'The sound model is not installed. Run: zsh scripts/setup-sed.sh'
        : `Sound analysis failed${last ? `: ${last}` : ''}`));
    });
  });
}

const jobs = new Map<string, { key:string; job:Promise<SoundScores> }>();
export const progress = new Map<string, { done: number; total: number }>();

/** Scores for `media`, cached in `dir`. One analysis per project at a time. */
export function soundScores(dir: string, media: string): Promise<SoundScores> {
  const key = mediaKey(media);
  const cached = readCache(dir, key);
  if (cached) return Promise.resolve(cached);
  const running = jobs.get(dir);
  if (running) return running.key === key ? running.job : running.job.catch(() => null).then(() => soundScores(dir, media));
  const file = path.join(dir, CACHE_FILE);
  const job = run(media, file, (done, total) => progress.set(dir, { done, total }))
    .then(() => {
      const meta = JSON.parse(fs.readFileSync(`${file}.json`, 'utf8')) as Meta;
      fs.writeFileSync(`${file}.json`, JSON.stringify({ ...meta, key, version: VERSION }));
      const scores = readCache(dir, key);
      if (!scores) throw new Error('Sound analysis produced an unreadable result');
      return scores;
    })
    .finally(() => { jobs.delete(dir); progress.delete(dir); });
  jobs.set(dir, {key, job});
  return job;
}
