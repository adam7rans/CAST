import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import { FIT_VERSION } from '../src/lib/fitCutsToSound.js';
import { reconcileCuts, type PreparedUpdate } from '../src/lib/preparation.js';
import { buildCustomCutGaps, filterByVisibility } from '../src/hooks/useSkipGaps.js';
process.env.CAST_AUTO_CLIPS = 'off'; // never start the real Claude Code from a test

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cast-preparation-'));
// Force the import integration check to stay paused even on a large disk.
process.env.CAST_MIN_FREE_GB = '100000000';
process.env.CAST_DATA_DIR = path.join(root, 'projects');
process.env.CAST_EDITORIAL_DIR = path.join(root, 'editorial');
process.env.CAST_PRESETS_DIR = path.join(root, 'presets');
const { writeSettingsGuarded } = await import('../server/settingsGuard.js');
const { projectDir, writeProject, readProject, readSettings, writeSettings, sseClients } =
  await import('../server/helpers.js');
const { processVideo } = await import('../server/preparation/video.js');
const { updateStage } = await import('../server/preparation/state.js');
const { readEntries } = await import('../server/editorial/journal.js');

const stamp = new Date().toISOString();
const manual = { key: 'editorial:manual', startMs: 1500, endMs: 1600 };
const base = {
  saveRev: 5,
  customCuts: [manual],
  microTimelines: [{ id: 'one', startSecond: 1, endSecond: 2 }],
  jumpCuts: { showSilence: true, showManual: true, overrides: { [manual.key]: { startMs: 1510, endMs: 1600 } } },
};
const media = (id: string) => path.join(projectDir(id), 'source.mp4');
function create(id: string) {
  fs.mkdirSync(projectDir(id));
  fs.writeFileSync(media(id), 'placeholder');
  writeProject(id, {
    id,
    name: id,
    createdAt: stamp,
    updatedAt: stamp,
    importedAt: stamp,
    mediaType: 'video',
    videoFile: 'source.mp4',
  });
  writeSettings(id, base);
}
const operations: string[] = [];
const api: NonNullable<Parameters<typeof processVideo>[3]> = {
  space: () => ({ ok: true, freeBytes: 20e9, needBytes: 10e9 }),
  wait: async () => {
    throw Error('Unexpected delay');
  },
  transcribe: async (_file, dir, send, current) => {
    assert.ok(current?.());
    operations.push('transcribe');
    const words = [
      { start: 200, end: 400, text: 'um' },
      { start: 500, end: 700, text: 'Hello' },
    ];
    fs.writeFileSync(path.join(dir, 'caption.json'), JSON.stringify({ utterances: [{ start: 200, end: 700, words }] }));
    send({ type: 'done', message: 'ready' });
  },
  peaks: async () => {
    operations.push('peaks');
    return Buffer.alloc(200).fill(200, 20, 40).fill(230, 96, 123);
  },
  scores: async () => {
    operations.push('scores');
    return { classes: ['Cough'], frames: 50, frameMs: 40, data: new Uint8Array(50).fill(200, 24, 31) };
  },
};
try {
  create('first');
  const events: PreparedUpdate[] = [];
  sseClients.set(
    'first',
    new Set([
      (event) => {
        if (event.type === 'preparation') events.push(event);
      },
    ]),
  );
  let space = false;
  await processVideo('first', stamp, media('first'), {
    ...api,
    space: () => ({ ...api.space(root, 1, 'test'), ok: space }),
    wait: async () => {
      assert.deepEqual(operations, []);
      space = true;
    },
    scores: async (...args) => {
      const s = readSettings('first');
      assert.equal(s.preparation?.stage, 'mouth');
      assert.equal(s.customCuts?.[0].fitted, FIT_VERSION);
      // A stale autosave with a manual cut must retain unseen suggestions.
      const res = writeSettingsGuarded('first', { ...base, baseRev: 5 });
      assert.equal(res.saveRev, 6);
      assert.equal(readSettings('first').customCuts?.length, 2);
      assert.equal(readSettings('first').jumpCuts?.showSilence, false);
      return api.scores(...args);
    },
  });
  assert.deepEqual(operations, ['transcribe', 'peaks', 'scores']);
  const settings = readSettings('first');
  assert.equal(settings.preparation?.stage, 'ready');
  assert.equal(settings.preparation.fillers, 1);
  assert.equal(settings.preparation.mouth, 1);
  assert.equal(settings.jumpCuts?.showMouth, true);
  assert.equal(settings.jumpCuts?.showFiller, true);
  assert.equal(settings.jumpCuts?.showSilence, false);
  assert.deepEqual(settings.jumpCuts?.overrides, base.jumpCuts.overrides);
  assert.deepEqual(settings.microTimelines, base.microTimelines);
  assert.deepEqual(
    events.map((e) => e.preparation.stage),
    ['queued', 'mouth', 'ready'],
  );
  const last = events.at(-1)!;
  const cuts = reconcileCuts([manual], last.cuts, last.preparation);
  assert.deepEqual(cuts, settings.customCuts);
  const visible = filterByVisibility(
    [...buildCustomCutGaps(cuts), { key: '700|950', startMs: 700, endMs: 950, kind: 'silence' }],
    {
      showFillerCuts: last.showFiller,
      showMouthCuts: last.showMouth,
      showManualCuts: true,
      showSilenceGaps: last.showSilence,
    },
  );
  assert.equal(visible.length, 3);
  assert.equal(
    visible.some((g) => g.kind === 'silence'),
    false,
  );
  assert.ok(readEntries().some((e) => e.mode === 'preparation'));
  assert.ok(
    !readEntries().some(
      (e) => e.mode === 'save' && e.steps.some((s) => s.changes.some((c) => c.key.startsWith('filler/'))),
    ),
  );
  assert.equal(writeSettingsGuarded('first', { baseRev: 5 }).conflict, true);
  const edited = {
    ...settings,
    baseRev: 6,
    customCuts: [manual],
    customCutsClearedAt: Date.now(),
    jumpCuts: { ...settings.jumpCuts, showSilence: true, showMouth: false },
  };
  writeSettingsGuarded('first', edited);
  await processVideo('first', stamp, media('first'), api);
  assert.deepEqual(operations, ['transcribe', 'peaks', 'scores']);
  assert.deepEqual(readSettings('first').customCuts, [manual]);
  assert.equal(readSettings('first').jumpCuts?.showSilence, true);

  create('resume');
  await assert.rejects(
    processVideo('resume', stamp, media('resume'), {
      ...api,
      scores: async () => {
        throw Error('interrupted');
      },
    }),
  );
  assert.equal(readSettings('resume').preparation?.stage, 'mouth');
  assert.ok(readProject('resume')?.captionFile);
  operations.length = 0;
  await processVideo('resume', stamp, media('resume'), api);
  assert.deepEqual(operations, ['peaks', 'scores']);
  assert.equal(readSettings('resume').customCuts?.length, 3);

  create('replace');
  await processVideo('replace', stamp, media('replace'), {
    ...api,
    scores: async (...args) => {
      writeProject('replace', { ...readProject('replace')!, importedAt: 'replacement' });
      updateStage('replace', 'replacement', 'queued');
      return api.scores(...args);
    },
  });
  assert.equal(readSettings('replace').preparation?.importedAt, 'replacement');
  assert.equal(readSettings('replace').preparation?.stage, 'queued');
  assert.ok(!readSettings('replace').customCuts?.some((c) => c.key.startsWith('mouth:')));
  const { finalizeVideoImport } = await import('../server/routes/mediaRoutes.shared.js');
  const { preparationLabel } = await import('../server/preparation/state.js');
  create('upload');
  const source = media('upload');
  let accepted = false;
  finalizeVideoImport(
    'upload',
    readProject('upload')!,
    { path: source, filename: 'source.mp4', originalname: 'fixture.mp4' },
    {
      json: () => {
        accepted = true;
      },
    } as unknown as import('express').Response,
  );
  assert.equal(accepted, true);
  await new Promise((resolve) => setImmediate(resolve));
  const pending = readSettings('upload');
  assert.equal(preparationLabel('upload', pending.preparation), 'Waiting for disk space');
  assert.equal(pending.jumpCuts?.showSilence, false);
  assert.equal(readProject('upload')?.videoOptimization?.status, 'pending');
  assert.ok(fs.existsSync(source));
  console.log(
    'Passed background transcription, waveform fitting, mouth detection, silence defaults, stale saves, low disk, restart and replacement.',
  );
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}
