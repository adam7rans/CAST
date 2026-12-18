import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Automatic clip finding with a stand-in for Claude Code, in temporary folders:
// a good answer becomes drafts, a signed-out reply is reported, the switch is
// respected, each recording runs once, and Claude Code gets no tools.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cast-auto-'));
process.env.CAST_DATA_DIR = path.join(tmp, 'projects');
process.env.CAST_EDITORIAL_DIR = path.join(tmp, 'editorial');
process.env.CAST_PRESETS_DIR = path.join(tmp, 'presets');
fs.mkdirSync(process.env.CAST_DATA_DIR, { recursive: true });

// The stand-in reads the request from stdin, records how it was started, and
// answers like `claude -p --output-format json` would.
const fake = path.join(tmp, 'fake-claude.mjs');
const argsLog = path.join(tmp, 'args.json');
fs.writeFileSync(fake, `#!/usr/bin/env node
import fs from 'node:fs';
let input = '';
for await (const chunk of process.stdin) input += chunk;
fs.writeFileSync(${JSON.stringify(argsLog)}, JSON.stringify({ args: process.argv.slice(2), cwd: process.cwd(), files: fs.readdirSync(process.cwd()), env: Object.keys(process.env), noTools: input.includes('You have no tools') }));
if (process.env.FAKE_MODE === 'signed-out' || fs.existsSync(${JSON.stringify(path.join(tmp, 'signed-out'))})) {
  console.log(JSON.stringify({ type: 'result', is_error: true, result: 'Failed to authenticate: OAuth session expired' }));
  process.exit(1);
}
const request = input.match(/"request": "([^"]+)"/)[1];
const transcript = input.match(/"transcript": "([^"]+)"/)[1];
const words = [...input.matchAll(/(\\d+):(\\S+)/g)].map((m) => m[2]);
const clip = { title: 'Test clip', startWord: 0, endWord: 29, openingWords: words.slice(0, 4).join(' '), closingWords: words.slice(26, 30).join(' '), skips: [], rationale: 'Because.', uncertainty: '', confidence: 0.6 };
console.log(JSON.stringify({ type: 'result', is_error: false, result: 'Here it is:\\n\\x60\\x60\\x60json\\n' + JSON.stringify({ schema: 'cast.clips.v1', request, transcript, clips: [clip] }) + '\\n\\x60\\x60\\x60' }));
`, { mode: 0o755 });
process.env.CAST_CLAUDE_PATH = fake;

const { projectDir, writeProject, writeSettings } = await import('../server/helpers.js');
const { findClipsAutomatically, setAutoEnabled } = await import('../server/clipFinder/agent.js');
const { draftState } = await import('../server/clipFinder/service.js');
const { readStore } = await import('../server/clipFinder/store.js');

const vocabulary = 'so the secret plan was simple we waited and then everything changed at once'.split(' ');
const words = Array.from({ length: 60 }, (_, i) => ({ text: vocabulary[i % vocabulary.length] + (i % 10 === 9 ? '.' : ''), start: i * 500, end: i * 500 + 450 }));
const caption = { utterances: Array.from({ length: 6 }, (_, u) => {
  const w = words.slice(u * 10, u * 10 + 10);
  return { speaker: 'A', start: w[0].start, end: w[9].end, text: w.map((x) => x.text).join(' '), words: w };
}) };
function project(id: string) {
  const date = new Date().toISOString();
  fs.mkdirSync(projectDir(id));
  fs.writeFileSync(path.join(projectDir(id), 'caption.json'), JSON.stringify(caption));
  writeProject(id, { id, name: id, createdAt: date, updatedAt: date, importedAt: date, captionFile: 'caption.json' } as any);
  writeSettings(id, { microTimelines: [], jumpCuts: {}, customCuts: [], saveRev: 0 } as any);
}
const check = (ok: boolean, what: string) => { console.log((ok ? 'PASS ' : 'FAIL ') + what); if (!ok) process.exitCode = 1; };

try {
  project('good');
  await findClipsAutomatically('good');
  const good = draftState('good');
  check(good.drafts.length === 1 && good.drafts[0].title === 'Test clip', 'a good answer becomes a draft');
  check(good.auto.last?.state === 'done' && /Found 1 clip/.test(good.auto.last.message), 'the run is reported as done');
  check(!!good.request?.answered, 'the request is marked answered');
  const run = JSON.parse(fs.readFileSync(argsLog, 'utf8'));
  check(run.args.join(' ').includes("--tools  --strict-mcp-config --setting-sources  --no-session-persistence"), 'Claude Code starts with no tools, MCP servers or settings');
  check(run.files.length === 0 && !run.cwd.startsWith(process.env.CAST_DATA_DIR!), 'it runs in an empty folder outside the projects');
  check(!run.env.some((k: string) => /^CAST_|ANTHROPIC/.test(k)), 'it gets a clean environment');
  check(run.noTools, 'the prompt says it has no tools');

  await findClipsAutomatically('good');
  check(readStore('good').requests.length === 1, 'the same recording does not run twice');
  await findClipsAutomatically('good', true);
  check(readStore('good').requests.length === 2, 'Find clips runs again when asked');

  project('signed-out');
  fs.writeFileSync(path.join(tmp, 'signed-out'), '');
  await findClipsAutomatically('signed-out');
  check(draftState('signed-out').auto.last?.state === 'signed-out', 'a signed-out Claude Code is reported as such');
  check(draftState('signed-out').auto.last?.message === 'Claude Code is not signed in.', 'only a fixed message is stored, not Claude Code output');
  check(draftState('signed-out').drafts.length === 0, 'no drafts appear without an answer');
  fs.rmSync(path.join(tmp, 'signed-out'));

  project('switched-off');
  setAutoEnabled(false);
  await findClipsAutomatically('switched-off');
  check(!readStore('switched-off').requests.length && draftState('switched-off').auto.enabled === false, 'nothing runs when switched off');
  await findClipsAutomatically('switched-off', true);
  check(readStore('switched-off').drafts.length === 1, 'pressing Find clips still works when switched off');
  setAutoEnabled(true);
  fs.writeFileSync(path.join(process.env.CAST_EDITORIAL_DIR!, 'auto-clips.json'), '{ not json');
  check(draftState('good').auto.enabled === false, 'an unreadable setting keeps it off');
  setAutoEnabled(true);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
