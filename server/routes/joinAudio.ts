import { Router } from 'express';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { projectDir, readProject } from '../helpers.js';
import { XF_RATE, crossfadeFilter } from './exportRoutes.crossfade.js';
import { JOIN_CONTEXT_SEC } from '../../src/lib/joins.js';

// "Listen to joins": renders about two seconds around one join exactly as the
// export will (same crossfade), so you hear the real result, not the preview.
export const joinAudioRoutes = Router();

const CONTEXT_SEC = JOIN_CONTEXT_SEC;

function pair(v: unknown): [number, number] | null {
  if (typeof v !== 'string') return null;
  const [a, b] = v.split(',').map(Number);
  return Number.isFinite(a) && Number.isFinite(b) && a >= 0 && b > a && b - a < 36_000 ? [a, b] : null;
}

joinAudioRoutes.get('/:id/join-audio', (req, res) => {
  const id = String(req.params.id);
  const p = /^[a-z0-9-]+$/.test(id) ? readProject(id) : null;
  const before = pair(req.query.before);
  const after = pair(req.query.after);
  if (!p || !before || !after || after[0] < before[1]) {
    res.status(400).json({ error: 'Unknown join' });
    return;
  }
  const media = (p as any).audioFile || (p as any).videoFile;
  const file = media ? path.join(projectDir(id), media) : '';
  if (!file || !fs.existsSync(file)) {
    res.status(404).json({ error: 'No audio' });
    return;
  }
  const keep = [
    { srcStart: Math.max(before[0], before[1] - CONTEXT_SEC), srcEnd: before[1] },
    { srcStart: after[0], srcEnd: Math.min(after[1], after[0] + CONTEXT_SEC) },
  ];
  // Seek close to the join (accurate seek) and work in times relative to it.
  const t0 = Math.max(0, keep[0].srcStart - 0.5);
  const local = keep.map((k) => ({ srcStart: k.srcStart - t0, srcEnd: k.srcEnd - t0 }));
  const graph = crossfadeFilter('[0:a]', local, 'joined');
  const ff = spawn('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-ss', t0.toFixed(3), '-i', file, '-filter_complex', graph,
    '-map', '[joined]', '-ac', '1', '-ar', String(XF_RATE), '-c:a', 'pcm_s16le', '-f', 'wav', 'pipe:1',
  ], { stdio: ['ignore', 'pipe', 'ignore'] });
  res.set({ 'Content-Type': 'audio/wav', 'Cache-Control': 'no-store' });
  ff.stdout.pipe(res);
  ff.on('error', () => { if (!res.headersSent) res.status(500).end(); else res.end(); });
  // Stop rendering if the listener moved on before it finished.
  res.on('close', () => { if (ff.exitCode === null) ff.kill('SIGKILL'); });
});
