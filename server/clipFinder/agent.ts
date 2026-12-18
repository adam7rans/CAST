import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readProject } from '../helpers.js';
import { root as editorialDir } from '../editorial/journal.js';
import { createRequest, DraftError, importAnswer } from './service.js';
import { latestRequest, readStore, requestFile, writeStore, type AutoRun } from './store.js';
import { loadTranscript } from './words.js';

// Finds clips without the owner pasting anything: once a recording is
// prepared, CAST hands its clip request to Claude Code, which runs on the
// owner's own subscription. Claude Code gets no tools, no settings, no MCP
// servers and an empty working folder, so it can only read the request and
// reply. Its answer goes through the same checks as a pasted one. The
// transcript (never the video) goes to Anthropic, as with a manual request.
const TIMEOUT_MS = 15 * 60_000;
const settingsFile = () => path.join(editorialDir, 'auto-clips.json');

export function autoEnabled(): boolean {
  if (process.env.CAST_AUTO_CLIPS === 'off') return false; // tests and other tools
  // On by default; a settings file that can't be read keeps it off.
  if (!fs.existsSync(settingsFile())) return true;
  try {
    return JSON.parse(fs.readFileSync(settingsFile(), 'utf8')).enabled === true;
  } catch {
    return false;
  }
}

export function setAutoEnabled(enabled: boolean) {
  fs.mkdirSync(editorialDir, { recursive: true });
  fs.writeFileSync(settingsFile(), JSON.stringify({ enabled }, null, 2));
}

function claudePath(): string | null {
  if (process.env.CAST_CLAUDE_PATH) return fs.existsSync(process.env.CAST_CLAUDE_PATH) ? process.env.CAST_CLAUDE_PATH : null;
  const candidates = [path.join(os.homedir(), '.local/bin/claude'), '/opt/homebrew/bin/claude', '/usr/local/bin/claude'];
  return candidates.find((p) => fs.existsSync(p)) ?? null;
}

// Recordings waiting for or in an automatic run.
const pending = new Set<string>();
export const autoRunning = (id: string) => pending.has(id);

function save(id: string, run: AutoRun) {
  const store = readStore(id);
  store.auto = run;
  writeStore(id, store);
}

/** Runs Claude Code once with the request on stdin and returns its reply text. */
function ask(bin: string, prompt: string): Promise<{ ok: boolean; text: string }> {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'cast-clips-'));
  // A clean environment: the owner's own login, nothing inherited from CAST.
  const env = { HOME: os.homedir(), USER: os.userInfo().username, LOGNAME: os.userInfo().username,
    PATH: '/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin', TMPDIR: os.tmpdir(), LANG: 'en_US.UTF-8' };
  const args = ['-p', '--tools', '', '--strict-mcp-config', '--setting-sources', '', '--no-session-persistence',
    '--disable-slash-commands', '--output-format', 'json'];
  return new Promise((resolve) => {
    const child = spawn(bin, args, { cwd, env, stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    const timer = setTimeout(() => child.kill('SIGTERM'), TIMEOUT_MS);
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (err += d));
    child.on('error', (e) => (err += e.message));
    child.on('close', () => {
      clearTimeout(timer);
      fs.rmSync(cwd, { recursive: true, force: true });
      try {
        const reply = JSON.parse(out);
        resolve({ ok: !reply.is_error, text: String(reply.result ?? '') });
      } catch {
        resolve({ ok: false, text: (err || out || 'Claude Code stopped without an answer.').slice(0, 400) });
      }
    });
    child.stdin.end(prompt + '\n\nYou have no tools in this session: reply with the JSON object only, with no other text.');
  });
}

/** The JSON object in a reply, without code fences or surrounding words. */
const jsonIn = (text: string) => {
  const a = text.indexOf('{');
  const b = text.lastIndexOf('}');
  return a >= 0 && b > a ? text.slice(a, b + 1) : text;
};

/** Asks Claude Code for clips now. `force` runs even if this import was already handled. */
export async function findClipsAutomatically(id: string, force = false) {
  const importedAt = readProject(id)?.importedAt ?? '';
  const previous = readStore(id).auto;
  if (!loadTranscript(id)) return;
  if (!force && (!autoEnabled() || previous?.importedAt === importedAt)) return;
  const bin = claudePath();
  if (!bin) return save(id, { importedAt, state: 'missing', at: new Date().toISOString(), message: 'Claude Code is not installed.' });
  try {
    createRequest(id);
    const request = latestRequest(readStore(id))!;
    const reply = await ask(bin, fs.readFileSync(requestFile(id, request.id), 'utf8'));
    const at = new Date().toISOString();
    if (!reply.ok) {
      // Only fixed messages are stored or shown; Claude Code's own output stays in the server log.
      const signedOut = /authenticat|log ?in|logged|oauth/i.test(reply.text);
      console.error('[clips] Claude Code did not answer:', reply.text.slice(0, 300));
      return save(id, { importedAt, state: signedOut ? 'signed-out' : 'failed', at,
        message: signedOut ? 'Claude Code is not signed in.' : 'Claude Code did not return an answer. Try again.' });
    }
    const result = importAnswer(id, jsonIn(reply.text));
    const found = readStore(id).drafts.filter((d) => d.request === request.id).length;
    save(id, { importedAt, state: 'done', at, message: found ? `Found ${found} clip${found === 1 ? '' : 's'}` : 'No strong clips in this recording', problems: 'problems' in result ? result.problems?.length ?? 0 : 0 });
  } catch (error) {
    // CAST's own answer checks explain themselves; anything else is logged, not shown.
    if (!(error instanceof DraftError)) console.error('[clips] automatic run failed:', error);
    const message = error instanceof DraftError ? error.message : 'Could not find clips. Try again.';
    save(id, { importedAt, state: 'failed', at: new Date().toISOString(), message });
  }
}

// One run at a time, so several recordings arriving together queue up.
let queue = Promise.resolve();
export function queueAutoClips(id: string, force = false) {
  if (pending.has(id)) return queue;
  pending.add(id);
  queue = queue
    .then(() => findClipsAutomatically(id, force))
    .catch((e) => console.error('[clips] automatic run failed', e))
    .finally(() => pending.delete(id));
  return queue;
}
