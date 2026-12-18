import fs from 'node:fs';
import { detectFillerCuts } from '../../src/lib/fillerDetector.js';
import { fitCutsToSound } from '../../src/lib/fitCutsToSound.js';
import { buildMouthCutKey, MOUTH_SOUND_CLASSES } from '../../src/lib/skipTypes.js';
import { parseTranscript } from '../../src/lib/transcript.js';
import { CAPTION_FILE, captionPath, emit, projectDir, readProject, readSettings, writeProject } from '../helpers.js';
import { checkSpace, formatGb } from '../diskSpace.js';
import { detectMouthSounds } from '../mouthSoundDetect.js';
import { soundScores } from '../sedScores.js';
import { runTranscriptionPipeline, TRANSCRIBE_SCRATCH_BYTES } from '../transcribe.js';
import { PEAKS_PER_SECOND, waveformPeaks } from '../waveformPeaks.js';
import { setWaiting, updateStage } from './state.js';
import { queueAutoClips } from '../clipFinder/agent.js';

const services = {
  transcribe: runTranscriptionPipeline,
  peaks: waveformPeaks,
  scores: soundScores,
  space: checkSpace,
  wait: () => new Promise<void>((resolve) => setTimeout(resolve, 60_000).unref()),
};

export async function processVideo(id: string, importedAt: string, media: string, api = services) {
  const dir = projectDir(id);
  const current = () => readProject(id)?.importedAt === importedAt;
  const hasTranscript = () => !!readProject(id)?.captionFile && fs.existsSync(captionPath(id));
  const progress = (message: string) => emit(id, { type: 'polling', message, status: message });
  async function waitForRoom() {
    while (current()) {
      const room = api.space(dir, TRANSCRIBE_SCRATCH_BYTES, 'prepare this video');
      setWaiting(id, importedAt, !room.ok);
      if (room.ok) return true;
      progress('Preparation paused. It will resume automatically with ' + formatGb(room.needBytes) + ' free.');
      await api.wait();
    }
    setWaiting(id, importedAt, false);
    return false;
  }
  if (!current()) return;
  const previous = readSettings(id).preparation;
  const stage = previous?.importedAt === importedAt ? previous.stage : null;
  if (stage === 'ready' || stage === 'partial' || stage === 'failed') return;
  if (!stage) updateStage(id, importedAt, 'queued');
  if (!(await waitForRoom())) return;
  if (!fs.existsSync(media)) throw Error('Video source is missing.');
  if (!hasTranscript()) {
    let failure = 'Transcription did not produce captions.';
    await api.transcribe(
      media,
      dir,
      (event) => {
        if (!current()) return;
        if (event.type === 'error') {
          failure = event.message;
          return;
        }
        if (event.type === 'done') {
          const p = readProject(id)!;
          p.captionFile = CAPTION_FILE;
          p.updatedAt = new Date().toISOString();
          writeProject(id, p);
        }
        emit(id, event);
      },
      () => current() && !hasTranscript(),
    );
    if (!current()) return;
    if (!hasTranscript()) throw Error(failure);
  }
  const transcript = () => parseTranscript(JSON.parse(fs.readFileSync(captionPath(id), 'utf8')));
  const words = (data: ReturnType<typeof parseTranscript>) => data.utterances.flatMap((u) => u.words ?? []);
  progress('Reading waveform…');
  const peaks = new Uint8Array(await api.peaks(dir, media));
  if (!current()) return;
  if (stage !== 'mouth') {
    progress('Fitting filler skips to speech…');
    const data = transcript();
    const fillers = fitCutsToSound(detectFillerCuts(data), peaks, PEAKS_PER_SECOND, words(data));
    updateStage(id, importedAt, 'mouth', fillers);
  }
  if (!(await waitForRoom())) return;
  progress('Checking for mouth sounds…');
  const scores = await api.scores(dir, media);
  if (!current()) return;
  const regions = detectMouthSounds(scores, peaks, PEAKS_PER_SECOND, words(transcript()), MOUTH_SOUND_CLASSES);
  const cuts = regions.map(({ startMs, endMs, label }) => ({
    key: buildMouthCutKey(startMs, endMs, label),
    startMs,
    endMs,
    label,
  }));
  updateStage(id, importedAt, 'ready', cuts);
  // Only a recording that has just finished preparing finds clips by itself.
  void queueAutoClips(id);
}

// Keep only one heavy local recognition job active at a time. Compression
// waits for this recording's final reader before it can remove the source.
let tail = Promise.resolve();
const jobs = new Map<string, Promise<void>>();
export function prepareVideo(id: string, media: string) {
  const importedAt = readProject(id)?.importedAt;
  if (!importedAt) return Promise.resolve();
  const key = id + '/' + importedAt;
  const running = jobs.get(key);
  if (running) return running;
  if (readSettings(id).preparation?.importedAt !== importedAt) updateStage(id, importedAt, 'queued');
  const job = tail
    .then(async () => {
      try {
        while (readProject(id)?.importedAt === importedAt) {
          try {
            await processVideo(id, importedAt, media);
            return;
          } catch (error) {
            // A running model can be stopped by the free-space watchdog.
            // Re-enter the normal wait loop with the completed stages intact.
            if (
              error instanceof Error &&
              /free disk space/i.test(error.message) &&
              !checkSpace(projectDir(id), TRANSCRIBE_SCRATCH_BYTES, 'prepare this video').ok
            )
              continue;
            throw error;
          }
        }
      } catch (error) {
        if (readProject(id)?.importedAt !== importedAt) return;
        const message = error instanceof Error ? error.message : 'Video preparation failed';
        updateStage(id, importedAt, readProject(id)?.captionFile ? 'partial' : 'failed');
        emit(id, { type: 'error', message });
      }
    })
    .catch((error) => console.error('[preparation] could not save status', error))
    .finally(() => {
      setWaiting(id, importedAt, false);
      jobs.delete(key);
    });
  tail = job;
  jobs.set(key, job);
  return job;
}
