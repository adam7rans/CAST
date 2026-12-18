import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
process.env.CAST_AUTO_CLIPS = 'off'; // never start the real Claude Code from a test

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cast-history-'));
process.env.CAST_DATA_DIR = path.join(tmp, 'projects');
process.env.CAST_EDITORIAL_DIR = path.join(tmp, 'editorial');
process.env.CAST_PRESETS_DIR = path.join(tmp, 'presets');
const { writeSettingsGuarded } = await import('../server/settingsGuard.js');
const { projectDir, writeProject, readSettings, writeSettings } = await import('../server/helpers.js');
const { readEntries, recordExport, root, logPath, seedHistory, journalWarning } =
  await import('../server/editorial/journal.js');
const { makePrompt, ensureTasteFile } = await import('../server/editorial/prompt.js');
const { syncBackup, restoreBackup, backupStatus } = await import('../server/editorial/backup.js');

try {
  assert.equal(root, path.join(tmp, 'editorial'));
  const id = 'private-example';
  const date = new Date().toISOString();
  const project = { id, createdAt: date, updatedAt: date, name: 'Secret title' };
  fs.mkdirSync(projectDir(id));
  writeProject(id, project);
  const words = [{ text: 'secret-word', start: 1500, end: 2000 }];
  fs.writeFileSync(path.join(projectDir(id), 'caption.json'), JSON.stringify({ utterances: [{ words }] }));
  const clip = (startSecond: number) => [{ id: 'secret-clip', startSecond, endSecond: 30 }];
  const cut = { key: 'filler:secret', startMs: 1500, endMs: 2000, label: 'secret-phrase' };
  const initial = { customCuts: [cut], jumpCuts: {}, microTimelines: clip(2) };
  writeSettings(id, { ...initial, ui: { presetId: 'secret-preset' } });
  seedHistory();
  seedHistory();
  ensureTasteFile();
  assert.equal(readEntries().length, 1);
  assert.match(readEntries()[0].transcript ?? '', /^[0-9a-f]{16}$/, 'entries carry a transcript fingerprint');
  assert.equal(backupStatus().state, 'local only');

  const adjusted = { ...initial, jumpCuts: { overrides: { [cut.key]: { startMs: 1480, endMs: 1950 } } } };
  const disabled = { ...adjusted, jumpCuts: { ...adjusted.jumpCuts, disabled: { [cut.key]: true } } };
  const frames = [
    { action: 'edit', state: adjusted },
    { action: 'edit', state: disabled },
    { action: 'undo', state: adjusted },
    { action: 'edit', state: { ...adjusted, customCuts: [cut, { key: 'custom:secret', startMs: 3000, endMs: 5000 }] } },
    { action: 'undo', state: adjusted },
  ];
  const edit = { ...adjusted, microTimelines: clip(1), editorialFrames: frames, baseRev: 0 };
  assert.equal(writeSettingsGuarded(id, edit).saveRev, 1);
  assert.equal(writeSettingsGuarded(id, edit).conflict, true);
  assert.ok(!('editorialFrames' in readSettings(id)));
  const save = readEntries().at(-1)!;
  assert.equal(save.mode, 'save');
  assert.deepEqual(
    save.steps.map((s) => s.action),
    ['edit', 'edit', 'undo', 'edit', 'undo', 'saved'],
  );
  assert.equal(save.steps[1].changes[0].to.disabled, true);
  assert.deepEqual(save.steps[2].changes[0].to.override, [1480, 1950]);
  assert.deepEqual(save.steps[5].changes[0].to, [1000, 30000]);
  assert.equal(
    writeSettingsGuarded(id, { customCuts: [], jumpCuts: {}, editorialFrames: frames }).preservedCustomCuts,
    true,
  );
  writeSettingsGuarded(id, { ui: { mainTab: 'editor' } });
  assert.equal(readEntries().length, 2);

  const manifest = {
    completedAt: date,
    duration: 20,
    keptSegments: [{ srcStart: 1, srcEnd: 21 }],
    filename: 'secret.mov',
  };
  recordExport(project, 'secret-export', manifest);
  recordExport(project, 'secret-export', { ...manifest, status: 'complete' });
  recordExport(project, 'secret-export', { ...manifest, status: 'complete' });
  seedHistory();
  assert.equal(readEntries().length, 3);
  assert.deepEqual(readEntries()[2].render?.kept, [[1000, 21000]]);
  assert.equal(journalWarning(), false);
  assert.equal(fs.statSync(logPath).mode & 0o777, 0o600);
  const log = fs.readFileSync(logPath);
  const feed = fs.readFileSync(path.join(root, 'zero.jsonl'), 'utf8');
  assert.doesNotMatch(feed + log.toString(), /private-example|secret/i);
  const observations = feed
    .trim()
    .split('\n')
    .map((s) => JSON.parse(s));
  assert.deepEqual(
    observations.map((o) => o.external_id),
    readEntries().map((e) => e.id),
  );
  assert.ok(observations.every((o) => o.source === 'cast'));
  assert.match(observations[1].text, /filler skip disabled/);
  const prompt = makePrompt(id, readEntries());
  assert.match(prompt, /private-example\/transcript/);
  assert.match(prompt, /\(-1000, 0\)/);
  assert.match(prompt, /-20, -50/);
  assert.doesNotMatch(prompt, /secret/);

  // Simulate an interrupted GitHub response without network access.
  process.env.PATH = tmp;
  const fake = path.join(tmp, 'gh');
  fs.writeFileSync(
    fake,
    `#!${process.execPath}
const fs = require('node:fs');
const dir = __dirname + '/remote/';
const url = process.argv[5];
const name = url.split('/').pop();
const answer = data=>console.log(JSON.stringify(data));
if (url.endsWith('/branches')) answer(fs.readdirSync(dir).length ? [{}] : []);
else if (!url.includes('/contents/') && !url.includes('/git/'))
  answer({id:42,default_branch:'main',full_name:'owner/example',private:true,visibility:fs.existsSync(__dirname+'/public')?'public':'private',size:0});
else if (url.includes('/git/')) answer({tree:fs.readdirSync(dir).map(name=>({path:'journal/'+name}))});
else if (process.argv.includes('PUT')) {
  fs.writeFileSync(dir+name,JSON.parse(fs.readFileSync(0,'utf8')).content,{flag:'wx'});
  process.exit(1);
} else if (fs.existsSync(__dirname+'/offline')) process.exit(1);
else answer({content:fs.readFileSync(dir+name,'utf8')});
`,
    { mode: 0o700 },
  );
  const remote = path.join(tmp, 'remote');
  fs.mkdirSync(remote);
  fs.writeFileSync(path.join(root, 'backup.json'), JSON.stringify({ repo: 'owner/example', id: 42 }));
  const flag = (name: string, on: boolean) =>
    on ? fs.writeFileSync(path.join(tmp, name), '1') : fs.unlinkSync(path.join(tmp, name));
  flag('public', true);
  await syncBackup();
  assert.equal(backupStatus().state, 'retry pending');
  assert.equal(fs.readdirSync(remote).length, 0);
  flag('public', false);
  flag('offline', true);
  await syncBackup();
  assert.equal(backupStatus().state, 'retry pending');
  assert.equal(fs.readdirSync(remote).length, 1);
  flag('offline', false);
  writeSettingsGuarded(id, { microTimelines: clip(0) });
  await syncBackup();
  assert.equal(backupStatus().state, 'verified');
  assert.equal(fs.readdirSync(remote).length, 2);
  fs.unlinkSync(path.join(root, 'verified.json'));
  await syncBackup();
  assert.equal(backupStatus().state, 'verified');
  assert.equal(fs.readdirSync(remote).length, 2);
  const target = path.join(tmp, 'restore');
  await restoreBackup(target);
  assert.deepEqual(fs.readFileSync(target), fs.readFileSync(logPath));
  await assert.rejects(restoreBackup(target), /EEXIST/);
  console.log('Passed journal, privacy, undo, export, Zero feed, prompt and private backup recovery tests.');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
