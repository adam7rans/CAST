import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Entry } from '../server/editorial/journal.js';
import { collectExamples } from '../server/editorial/examples.js';
import { editorProfile, evaluateBoundary } from '../server/editorial/profile.js';

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'cast-model-'));
process.env.CAST_DATA_DIR = path.join(temp, 'projects');
process.env.CAST_EDITORIAL_DIR = path.join(temp, 'editorial');
process.env.CAST_SUPPORT_DIR = path.join(temp, 'support');
process.env.CAST_PRESETS_DIR = path.join(temp, 'presets');
process.env.CAST_AUTO_CLIPS = 'off';

let serial = 0;
const range = [5000, 150000];
function event(recording: string, mode: Entry['mode'], data: Record<string, unknown>, transcript = 'timing'): Entry {
  return {
    id: String(serial++), recording, mode, schema: 1, revision: null, timestamp: serial, transcript,
    steps: [{ action: mode, changes: Object.entries(data).map(([key, to]) => ({ key, from: null, to })) }],
  };
}
const verdict = (id: string, status: string, reason?: string) =>
  event(id, 'review', { 'proposal/a': { status, reason, range, clip: 'clip' } });
function keep(id: string, shift: number, version = 'text') {
  return [
    event(id, 'proposal', {
      'request/id': { transcript: version, rejectedByCast: 7 },
      'proposal/a': { range, clip: 'clip', words: [0, 9] },
    }),
    verdict(id, 'kept'),
    event(id, 'save', { 'clip/clip': [range[0] + shift, range[1]] }),
  ];
}

try {
  const history = keep('A', -800);
  const review = (...rows: Entry[]) => collectExamples([...history, ...rows]).reviews[0];
  assert.deepEqual(review().shift, [-800, 0]);
  assert.deepEqual(review(event('A', 'save', { 'clip/clip': range })).shift, [0, 0]);
  assert.equal(review(event('A', 'save', { 'clip/clip': null })).shift, undefined);
  assert.equal(review(event('A', 'save', { 'clip/clip': range }, 'new')).shift, undefined);
  assert.equal(review(verdict('A', 'passed')).verdict, 'passed');
  assert.equal(review(verdict('A', 'rejected', 'boundaries')).verdict, 'boundaries');
  assert.equal(review(verdict('A', 'rejected', 'editing')).verdict, 'editing');
  assert.equal(review(verdict('A', 'rejected', 'selection'), verdict('A', 'proposed')).verdict, 'pending');
  assert.equal(review(verdict('A', 'rejected', 'kept')).verdict, 'other');
  assert.equal(collectExamples([...history, ...history]).reviews.length, 1);
  assert.deepEqual(editorProfile(history, 'A').guidance, []);
  const oldDraft = history.map(e => ({ ...e, transcript: undefined }));
  const laterTrim = event('A', 'save', { 'clip/clip': [4000, 150000] });
  assert.equal(collectExamples([...oldDraft, laterTrim]).reviews[0].shift, undefined);
  const verified = collectExamples([...oldDraft, laterTrim], (id, text, timing) =>
    id === 'A' && text === 'text' && timing === 'timing');
  assert.deepEqual(verified.reviews[0].shift, [-1000, 0]);
  const consistent = [...history, ...keep('B', -850), ...keep('C', -800)];
  assert.equal(evaluateBoundary(collectExamples(consistent).reviews, 0)?.offset, -800);
  assert.match(editorProfile(consistent, 'D').guidance.join(' '), /800 ms earlier/);
  assert.doesNotMatch(editorProfile(consistent, 'C').guidance.join(' '), /earlier/);
  assert.doesNotMatch(editorProfile([...history, ...keep('B', 3000), ...keep('C', -100)], 'D').guidance.join(' '), /earlier/);

  const baseline = event('secret', 'baseline', {
    'filler/1': { proposed: [200, 300], override: [200, 700] },
    'mouth/1': { proposed: [800, 900], disabled: true },
    'mouth/2': { proposed: [150, 300], disabled: true },
    'stutter/1': { proposed: [300, 400], override: [300, 700] },
    'manual/1': { proposed: [100, 200], override: [200, 700] },
    'filler/2': { proposed: [100, 150] },
  });
  const render = event('secret', 'export', {});
  render.render = { kept: [[0, 200], [700, 1000]], start: 0, duration: 500, layers: {} };
  const events = [baseline, render, { ...render, id: 'repeat' }];
  assert.deepEqual(collectExamples(events).edits.map(e => e.after), [500, 0]);
  assert.equal(collectExamples([{ ...baseline, mode: 'snapshot' }, render]).edits.length, 0);
  assert.equal(collectExamples([baseline, { ...render, transcript: 'changed' }]).edits.length, 0);
  assert.deepEqual(editorProfile(events, 'secret').guidance, []);
  assert.doesNotMatch(JSON.stringify(editorProfile(events, 'different')), /secret/);

  const { projectDir, writeProject } = await import('../server/helpers.js');
  const { recording } = await import('../server/editorial/decisions.js');
  const { root, logPath } = await import('../server/editorial/journal.js');
  const { createRequest, draftState } = await import('../server/clipFinder/service.js');
  const { loadTranscript } = await import('../server/clipFinder/words.js');
  fs.mkdirSync(root, { recursive: true });
  const project = (id: string) => {
    fs.mkdirSync(projectDir(id));
    const p = { id, name: id, createdAt: '2026-01-01', updatedAt: '2026-01-01', captionFile: 'caption.json' } as any;
    writeProject(id, p);
    const words = ('a very long run of eight distinct words inside ' + id).split(' ')
      .map((text, i) => ({ text, start: i * 500, end: i * 500 + 400 }));
    fs.writeFileSync(path.join(projectDir(id), p.captionFile), JSON.stringify({ utterances: [{ start: 0, end: 5000, words }] }));
    return recording(p);
  };
  const old = project('private-old-name');
  project('target');
  const file = (rows: Entry[]) => fs.writeFileSync(logPath, rows.map(e => JSON.stringify(e)).join('\n') + '\n');
  const past = keep(old, 0, loadTranscript('private-old-name')!.version);
  file([...past, ...events]);
  const state = createRequest('target');
  const body = fs.readFileSync(state.request!.requestPath, 'utf8');
  assert.match(body, /words 0–8 \(kept\)/);
  assert.match(body, /500 ms removed/);
  assert.doesNotMatch(body, /private-old-name|secret/);
  assert.deepEqual(state.request!.guidance, state.profile!.guidance);
  file([...past, verdict(old, 'rejected', 'selection')]);
  assert.match(draftState('target').profile!.guidance.join(' '), /rejected for the idea/);
  file([...past, verdict(old, 'passed')]);
  assert.deepEqual(draftState('target').profile!.guidance, []);
  assert.deepEqual(draftState('target').request!.guidance, state.request!.guidance);
  file(keep(old, 0, 'old-version'));
  assert.doesNotMatch(draftState('target').profile!.guidance.join(' '), /overlaps/);
  fs.writeFileSync(logPath, 'broken');
  assert.equal(createRequest('target').profile, undefined);
  console.log('Personal editor passed: replay, outcomes, held-out timing, novelty, privacy, request history and fallback.');
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
