import fs from 'node:fs';
import path from 'node:path';
import { digest } from './decisions.js';
import { CAPTION_FILE, projectDir } from '../helpers.js';
import type { Project } from '../types.js';

// Filler and stutter suggestions are keyed by a word's start in source time, and
// mouth sounds by their detected span. Those keys only stay meaningful for the
// transcript they came from, so every history entry carries a fingerprint of the
// word timings (never the words themselves). A new fingerprint means the
// recording was transcribed again and older keys may point at different words.
const cache = new Map<string, { stamp: string; version: string | null }>();

export function transcriptVersion(p: Project): string | null {
  const file = path.join(projectDir(p.id), p.captionFile || CAPTION_FILE);
  let stat: fs.Stats;
  try {
    stat = fs.statSync(file);
  } catch {
    return null;
  }
  const stamp = `${stat.size}:${stat.mtimeMs}`;
  const hit = cache.get(file);
  if (hit?.stamp === stamp) return hit.version;
  let version: string | null = null;
  try {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    const utterances: any[] = Array.isArray(data?.utterances) ? data.utterances : [];
    const words: unknown[] = utterances.length
      ? utterances.flatMap((u) => (Array.isArray(u?.words) ? u.words : []))
      : Array.isArray(data?.words) ? data.words : [];
    const timings = words.map((w: any) => [Number(w?.start) || 0, Number(w?.end) || 0]);
    version = timings.length ? digest(timings).slice(0, 16) : null;
  } catch {
    version = null;
  }
  cache.set(file, { stamp, version });
  return version;
}
