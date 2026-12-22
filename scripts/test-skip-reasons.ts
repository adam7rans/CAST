import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Reasons on skips: validation, the per-project file, the editing history entry,
// the Taste counts, and that reason entries never disturb cut replay.
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'cast-reasons-'));
process.env.CAST_DATA_DIR = path.join(temp, 'projects');
process.env.CAST_EDITORIAL_DIR = path.join(temp, 'editorial');
process.env.CAST_SUPPORT_DIR = path.join(temp, 'support');
process.env.CAST_PRESETS_DIR = path.join(temp, 'presets');
process.env.CAST_AUTO_CLIPS = 'off';

const { writeProject, projectDir } = await import('../server/helpers.js');
const { saveSkipReason, readSkipReasons, ReasonError } = await import('../server/editorial/skipReasons.js');
const { readEntries, observation } = await import('../server/editorial/journal.js');
const { tasteSummary } = await import('../server/editorial/taste.js');
const { collectExamples } = await import('../server/editorial/examples.js');
const { isSkipKey } = await import('../src/lib/skipReasons.js');

try {
  const id = 'reasons-test';
  fs.mkdirSync(projectDir(id), { recursive: true });
  writeProject(id, { id, name: 'Secret talk title', createdAt: '2026-12-01T00:00:00Z' } as any);

  // Keys the editor really uses pass; anything else is refused.
  for (const k of ['1200|1800', 'editorial:100-400-m1x', 'filler:5120', 'mouth:100-300-cough', 'editorial:draft-a1-0'])
    assert.ok(isSkipKey(k), k);
  for (const k of ['../x', 'other:1', '', 'filler:<script>', 'a'.repeat(200)]) assert.ok(!isSkipKey(k), k);

  const bad = (body: Record<string, unknown>) => assert.throws(() => saveSkipReason(id, body), ReasonError);
  bad({ key: 'editorial:1-2-x', edit: 'added', reason: 'made-up', startMs: 100, endMs: 400 });
  bad({ key: 'editorial:1-2-x', edit: 'deleted', reason: 'other', startMs: 100, endMs: 400 });
  bad({ key: 'editorial:1-2-x', edit: 'added', reason: 'clipped-word', startMs: 100, endMs: 400 }); // wrong edit's reason
  bad({ key: 'editorial:1-2-x', edit: 'added', reason: 'missed-um', startMs: 400, endMs: 100 });
  bad({ key: '../../etc', edit: 'added', reason: 'missed-um', startMs: 100, endMs: 400 });
  assert.throws(() => saveSkipReason('no-such', { key: 'filler:1', edit: 'disabled', reason: 'real-word', startMs: 1, endMs: 2 }), ReasonError);
  assert.equal(readEntries().length, 0, 'refused reasons write nothing');

  saveSkipReason(id, { key: 'editorial:100-400-a', edit: 'added', reason: 'missed-um', startMs: 100, endMs: 400 });
  saveSkipReason(id, { key: 'editorial:900-1500-b', edit: 'added', reason: 'not-interesting', startMs: 900, endMs: 1500 });
  saveSkipReason(id, { key: 'filler:5120', edit: 'disabled', reason: 'real-word', startMs: 5120, endMs: 5400 });
  saveSkipReason(id, { key: 'mouth:7000-7300-cough', edit: 'resized', reason: 'clipped-word', startMs: 6980, endMs: 7300 });
  // Relabel, then clear: the latest wins and a cleared reason drops out.
  saveSkipReason(id, { key: 'editorial:100-400-a', edit: 'added', reason: 'missed-sound', startMs: 100, endMs: 400 });
  saveSkipReason(id, { key: 'editorial:900-1500-b', edit: 'added', reason: null, startMs: 900, endMs: 1500 });

  const stored = readSkipReasons(id);
  assert.deepEqual(Object.keys(stored).sort(), ['editorial:100-400-a', 'filler:5120', 'mouth:7000-7300-cough']);
  assert.equal(stored['editorial:100-400-a'].reason, 'missed-sound');
  const mode = fs.statSync(path.join(projectDir(id), 'skip-reasons.json')).mode & 0o777;
  assert.equal(mode, 0o600);

  const entries = readEntries().filter((e) => e.mode === 'reason');
  assert.equal(entries.length, 6);
  const raw = fs.readFileSync(path.join(temp, 'editorial', 'decisions.jsonl'), 'utf8');
  assert.ok(!raw.includes('Secret talk title'), 'no project text in history');
  assert.ok(!raw.includes('editorial:100-400-a'), 'skip keys are hashed in history');
  const first = entries[0].steps[0].changes[0];
  assert.match(first.key, /^manual\/[0-9a-f]{24}$/);
  assert.deepEqual(first.to, { reason: 'missed-um', edit: 'added', area: 'detection', range: [100, 400] });
  assert.match(observation(entries[0]).text, /^CAST · Skip added · reason: missed-um$/);

  const taste = tasteSummary();
  const section = (sid: string) => taste.sections.find((s) => s.id === sid)!;
  assert.equal(taste.labelled, 3);
  assert.deepEqual(section('detection').breakdown, { 'missed-sound': 1, 'real-word': 1 });
  assert.deepEqual(section('cleanup').breakdown, { 'clipped-word': 1 });
  assert.equal(section('cleanup').count, 1);
  assert.deepEqual(taste.taste, {}, 'cleared taste reason drops out');
  assert.equal(section('selection').count, 0);

  // A reason entry on a detected cut must not erase that cut during replay.
  const cut = {
    id: 'c', recording: 'R', mode: 'save' as const, schema: 1 as const, revision: 1, timestamp: 1,
    steps: [{ action: 'saved', changes: [{ key: 'filler/abc', from: null, to: { proposed: [100, 300], override: null, disabled: false } }] }],
  };
  const label = { ...cut, id: 'd', mode: 'reason' as const, steps: [{ action: 'disabled', changes: [{ key: 'filler/abc', from: null, to: { reason: 'real-word', edit: 'disabled', area: 'detection', range: [100, 300] } }] }] };
  assert.equal(collectExamples([cut, label] as any).sources.get('R')!.cuts.size, 1);

  console.log('PASS skip reasons: validation, storage, history, Taste counts, replay');
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
