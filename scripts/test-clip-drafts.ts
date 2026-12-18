import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
process.env.CAST_AUTO_CLIPS = 'off'; // never start the real Claude Code from a test

// Clip finder round trip with temporary fixtures: request file, answer checks,
// review outcomes, journal privacy and hands-on time. No agent or network.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cast-drafts-'));
process.env.CAST_DATA_DIR = path.join(tmp, 'projects');
process.env.CAST_EDITORIAL_DIR = path.join(tmp, 'editorial');
process.env.CAST_PRESETS_DIR = path.join(tmp, 'presets');
fs.mkdirSync(process.env.CAST_DATA_DIR, { recursive: true });
const { writeSettingsGuarded } = await import('../server/settingsGuard.js');
const { projectDir, writeProject, writeSettings } = await import('../server/helpers.js');
const { readEntries, root } = await import('../server/editorial/journal.js');
const { ref } = await import('../server/editorial/decisions.js');
const { evidence } = await import('../server/editorial/prompt.js');
const { DraftError, createRequest, draftState, importAnswer, reviewDraft } = await import('../server/clipFinder/service.js');
const { readStore } = await import('../server/clipFinder/store.js');

const fails = (fn: () => unknown, status: number, pattern?: RegExp) =>
  assert.throws(fn, (e: unknown) => e instanceof DraftError && e.status === status && (!pattern || pattern.test(e.message)));

// 60 words, one every 500 ms (450 ms long), ten words per utterance.
const vocabulary = 'so the secret plan was simple we waited and then everything changed at once'.split(' ');
const words = Array.from({ length: 60 }, (_, i) => ({ text: vocabulary[i % vocabulary.length] + (i % 10 === 9 ? '.' : ''), start: i * 500, end: i * 500 + 450 }));
const caption = (list = words) => ({
  utterances: Array.from({ length: 6 }, (_, u) => {
    const w = list.slice(u * 10, u * 10 + 10);
    return { speaker: 'A', start: w[0].start, end: w[9].end, text: w.map((x) => x.text).join(' '), words: w };
  }),
});
const phrase = (a: number, b: number) => words.slice(a, b + 1).map((w) => w.text).join(' ');

try {
  const id = 'draft-example';
  const date = new Date().toISOString();
  fs.mkdirSync(projectDir(id));
  writeProject(id, { id, name: 'Secret title', createdAt: date, updatedAt: date } as any);
  writeSettings(id, { microTimelines: [{ id: 'saved', name: 'Saved', startSecond: 24, endSecond: 29, color: '#fff' }], jumpCuts: {}, customCuts: [], saveRev: 0 } as any);
  fails(() => createRequest(id), 409, /transcript/);

  fs.writeFileSync(path.join(projectDir(id), 'caption.json'), JSON.stringify(caption()));
  writeProject(id, { id, name: 'Secret title', createdAt: date, updatedAt: date, captionFile: 'caption.json' } as any);
  fails(() => importAnswer(id, null), 409, /request first/);
  const state = createRequest(id);
  const request = state.request!;
  assert.equal(state.transcript, true);
  assert.match(request.handoff, /request\.md.*answer\.json/);
  const body = fs.readFileSync(request.requestPath, 'utf8');
  assert.match(body, /\[0\.0\] 0:so 1:the 2:secret/);
  assert.match(body, /\[5\.0\] 10:/);
  assert.match(body, new RegExp('"request": "' + request.id + '"'));
  assert.match(body, /24\.0–29\.0 s, about words 48–58/);
  assert.deepEqual(importAnswer(id, null), { waiting: true });

  const version = readStore(id).requests[0].transcript;
  const answer = (clips: unknown[], extra = {}) =>
    'Here is my answer:\n```json\n' + JSON.stringify({ schema: 'cast.clips.v1', request: request.id, transcript: version, clips, ...extra }) + '\n```';
  const clip = (a: number, b: number, more = {}) => ({
    title: 'Secret clip ' + a, startWord: a, endWord: b, openingWords: phrase(a, a + 3), closingWords: phrase(b - 2, b),
    rationale: 'secret rationale', uncertainty: '', confidence: 0.6, skips: [], ...more,
  });
  fails(() => importAnswer(id, 'nonsense'), 422, /no JSON/);
  fails(() => importAnswer(id, answer([], { request: 'other' })), 422, /different request/);
  fails(() => importAnswer(id, answer([], { transcript: 'stale' })), 422, /transcript changed/);
  fails(() => importAnswer(id, answer([clip(0, 9), clip(10, 19), clip(20, 29), clip(30, 39)])), 422, /more than three/);

  const reply = answer([
    clip(2, 21, { skips: [{ fromWord: 5, toWord: 7, reason: 'false start' }] }),
    { ...clip(22, 40), openingWords: 'invented opening words' },
    clip(47, 58),
  ]);
  const imported = importAnswer(id, reply);
  assert.equal(imported.drafts.length, 1);
  assert.equal(imported.problems?.length, 2);
  assert.match(imported.problems![0], /Clip 2: opening words do not match/);
  assert.match(imported.problems![1], /Clip 3: repeats saved clip/);
  const [d] = imported.drafts;
  // Air around the clip, never reaching into the neighbouring words.
  assert.equal(d.startMs, 1 * 500 + 450);
  assert.equal(d.endMs, 21 * 500 + 450 + 50);
  assert.deepEqual(d.skips.map((s) => [s.startMs, s.endMs]), [[2500, 3950]]);
  assert.equal(d.status, 'proposed');
  assert.equal(fs.readFileSync(request.answerPath, 'utf8'), reply);
  fails(() => importAnswer(id, reply), 409, /already answered/);
  fails(() => reviewDraft(id, d.id, 'delete', null), 400);
  fails(() => reviewDraft(id, 'missing', 'keep', null), 404);

  // Skips must stay inside the clip and keep its first and last word.
  createRequest(id);
  const second = readStore(id).requests[1];
  const bad = (skips: unknown) =>
    JSON.stringify({ schema: 'cast.clips.v1', request: second.id, transcript: version, clips: [clip(30, 45, { skips })] });
  assert.match(importAnswer(id, bad([{ fromWord: 30, toWord: 32 }])).problems![0], /inside the clip/);
  const reviewOrder = readStore(id);
  reviewOrder.requests[1].answeredAt = undefined;
  fs.writeFileSync(path.join(projectDir(id), 'clip-drafts.json'), JSON.stringify(reviewOrder));
  assert.match(importAnswer(id, bad([{ fromWord: 36, toWord: 38 }, { fromWord: 33, toWord: 34 }])).problems![0], /in order/);

  // Keep, then the editor's autosave adds the clip and marks the change as a draft.
  const kept = reviewDraft(id, d.id, 'keep', null).drafts[0];
  assert.equal(kept.status, 'kept');
  const clipState = {
    microTimelines: [{ id: 'saved', name: 'Saved', startSecond: 24, endSecond: 29, color: '#fff' }, { id: d.clipId, name: d.title, startSecond: d.startMs / 1000, endSecond: d.endMs / 1000, color: '#fff' }],
    jumpCuts: {},
    customCuts: [{ key: 'editorial:draft-' + d.id + '-0', startMs: 2500, endMs: 3950, label: 'draft skip' }],
  };
  writeSettingsGuarded(id, { ui: { mainTab: 'editor' }, editorialActiveMs: 4000, baseRev: 0 });
  writeSettingsGuarded(id, { ...clipState, editorialFrames: [{ action: 'draft', state: clipState }], editorialActiveMs: 6000, baseRev: 1 });
  const entries = readEntries();
  const save = entries.at(-1)!;
  const review = entries.find((e) => e.mode === 'review')!;
  assert.equal(save.mode, 'save');
  assert.equal(save.activeMs, 10000);
  assert.equal(save.steps[0].action, 'draft');
  assert.ok(save.steps[0].changes.some((c) => c.key === 'clip/' + ref(d.clipId)));
  assert.equal(review.steps[0].changes[0].to.clip, ref(d.clipId));
  assert.equal(review.steps[0].changes[0].to.status, 'kept');

  // Reject with a reason, reopen, pass.
  assert.equal(reviewDraft(id, d.id, 'reject', 'boundaries').drafts[0].reason, 'boundaries');
  assert.equal(reviewDraft(id, d.id, 'reopen', null).drafts[0].status, 'proposed');
  assert.equal(reviewDraft(id, d.id, 'pass', null).drafts[0].status, 'passed');
  assert.equal(reviewDraft(id, d.id, 'pass', null).drafts[0].status, 'passed');
  assert.equal(readEntries().filter((e) => e.mode === 'review').length, 4);
  const proposal = readEntries().find((e) => e.mode === 'proposal')!;
  assert.deepEqual(proposal.steps[0].changes[1].to.words, [2, 21]);
  assert.equal(proposal.steps[0].changes[0].to.rejectedByCast, 2);

  const summary = evidence(readEntries());
  assert.match(summary, /Earlier clip suggestions: kept 0, passed 1, rejected 0\./);
  assert.match(summary, /Recorded hands-on editing time 0 min\./);

  // A transcript edit makes an open request stale.
  createRequest(id);
  fs.writeFileSync(path.join(projectDir(id), 'caption.json'), JSON.stringify(caption(words.map((w, i) => (i === 3 ? { ...w, text: 'changed' } : w)))));
  const third = readStore(id).requests.at(-1)!;
  fails(
    () => importAnswer(id, JSON.stringify({ schema: 'cast.clips.v1', request: third.id, transcript: third.transcript, clips: [] })),
    422,
    /transcript changed/,
  );
  assert.equal(draftState(id).drafts.length, 1);

  // The journal and Zero feed carry ranges and outcomes, never titles or words.
  const log = fs.readFileSync(path.join(root, 'decisions.jsonl'), 'utf8');
  const feed = fs.readFileSync(path.join(root, 'zero.jsonl'), 'utf8');
  assert.doesNotMatch(log + feed, /secret|draft-example|rationale/i);
  assert.match(feed, /Clip suggestions from a coding agent · 1 proposed/);
  assert.match(feed, /Clip suggestion reject \(boundaries\)/);
  console.log('Passed clip request, answer checks, review outcomes, draft saves, hands-on time and journal privacy tests.');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
