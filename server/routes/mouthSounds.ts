import { Router } from 'express';
import * as fs from 'fs';
import * as path from 'path';
import { CAPTION_FILE, projectDir, readProject } from '../helpers.js';
import { detectMouthSounds, MOUTH_TARGETS, type TimedWord } from '../mouthSoundDetect.js';
import { progress, soundScores } from '../sedScores.js';
import { PEAKS_PER_SECOND, waveformPeaks } from '../waveformPeaks.js';

export const mouthSoundsRoutes = Router();

const SAFE_ID = /^[a-z0-9][a-z0-9-]*$/i;

function mediaPath(id: string): string | null {
  const proj = readProject(id);
  if (!proj) return null;
  const dir = projectDir(id);
  const candidates = [
    proj.videoFile && path.join(dir, proj.videoFile),
    proj.linkedSource?.path,
    proj.audioFile && path.join(dir, proj.audioFile),
  ].filter(Boolean) as string[];
  return candidates.find((f) => fs.existsSync(f)) ?? null;
}

function captionWords(dir: string): TimedWord[] {
  try {
    const cap = JSON.parse(fs.readFileSync(path.join(dir, CAPTION_FILE), 'utf8'));
    const utterances = Array.isArray(cap?.utterances) ? cap.utterances : [];
    return utterances.flatMap((u: any) => (Array.isArray(u?.words) ? u.words : []))
      .filter((w: any) => Number.isFinite(w?.start) && Number.isFinite(w?.end));
  } catch {
    return [];
  }
}

// Find mouth sounds (coughs, throat clearing, sniffs…) and return skip regions.
// The client replaces the project's mouth-sound cuts with them, so the normal
// autosave/guard/backup path applies. The sound model runs in its own process
// (about 1.5 min per hour of audio, cached afterwards), so the server stays
// responsive meanwhile.
mouthSoundsRoutes.post('/:id/mouth-sounds', async (req, res) => {
  const id = String(req.params.id);
  if (!SAFE_ID.test(id) || !readProject(id)) {
    res.status(404).json({ error: 'Not found' });
    return;
  }
  const media = mediaPath(id);
  if (!media) {
    res.status(400).json({ error: 'Project has no media to analyze' });
    return;
  }
  const body = (req.body ?? {}) as { classes?: unknown };
  const chips = Array.isArray(body.classes)
    ? body.classes.filter((c): c is string => typeof c === 'string' && c in MOUTH_TARGETS)
    : Object.keys(MOUTH_TARGETS);
  if (chips.length === 0) {
    res.status(400).json({ error: 'Select at least one mouth-sound type' });
    return;
  }
  try {
    const dir = projectDir(id);
    const [scores, peaks] = await Promise.all([soundScores(dir, media), waveformPeaks(dir, media)]);
    const regions = detectMouthSounds(scores, new Uint8Array(peaks), PEAKS_PER_SECOND, captionWords(dir), chips);
    res.json({ ok: true, regions, meta: { model: 'PretrainedSED BEATs (AudioSet Strong)', classes: chips } });
  } catch (e: any) {
    res.status(500).json({ error: e?.message || 'Mouth-sound analysis failed' });
  }
});

// How far the sound analysis has got, for the progress line in the app.
mouthSoundsRoutes.get('/:id/mouth-sounds/progress', (req, res) => {
  const id = String(req.params.id);
  if (!SAFE_ID.test(id)) {
    res.status(404).json({ error: 'Not found' });
    return;
  }
  res.json(progress.get(projectDir(id)) ?? null);
});
