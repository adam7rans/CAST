import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { gzipSync, gunzipSync } from 'node:zlib';
import { root, logPath, journalWarning } from './journal.js';

const config = path.join(root, 'backup.json');
const cursor = path.join(root, 'verified.json');
const pending = path.join(root, 'pending.json');
const hash = (data: Buffer) => createHash('sha256').update(data).digest('hex');
let running: Promise<void> | null = null;
let failed = false;

export function backupStatus() {
  const size = fs.existsSync(logPath) ? fs.statSync(logPath).size : 0;
  let last: { offset?: number; verified?: string } = {};
  try {
    last = JSON.parse(fs.readFileSync(cursor, 'utf8')) as ReturnType<typeof markVerified>;
  } catch {}
  const state = journalWarning()
    ? 'history warning'
    : !fs.existsSync(config)
      ? 'local only'
      : failed
        ? 'retry pending'
        : running
          ? 'syncing'
          : last.offset === size
            ? 'verified'
            : 'queued';
  return { state, verified: last.verified ?? null };
}

// Only an owner-created, machine-local configuration opts this installation in.
// No tokens in CAST, no shell interpolation and no uploads from a working tree.
function github(route: string, body?: object): Promise<any> {
  return new Promise((resolve, reject) => {
    const args = ['api', '--hostname', 'github.com', route];
    if (body) args.push('--method', 'PUT', '--input', '-');
    const child = execFile('gh', args, { timeout: 45000, maxBuffer: 3_000_000 }, (err, out) => {
      if (err) return reject(new Error('GitHub API unavailable'));
      try {
        resolve(JSON.parse(out));
      } catch {
        reject(new Error('Unexpected GitHub response'));
      }
    });
    child.stdin?.on('error', () => {});
    child.stdin?.end(body ? JSON.stringify(body) : undefined);
  });
}

async function destination() {
  const { repo, id } = JSON.parse(fs.readFileSync(config, 'utf8'));
  if (!/^[\w-]+\/[\w.-]+$/.test(repo) || !Number.isSafeInteger(id)) throw Error('Invalid destination');
  const route = 'repos/' + repo;
  const info = await github(route);
  if (info.id !== id || info.full_name !== repo || info.private !== true || info.visibility !== 'private')
    throw Error('Expected the configured private repository');
  if (info.default_branch !== 'main') throw Error('Expected main');
  return { route, id };
}

async function download(route: string, name: string) {
  const result = await github(route + '/contents/' + name);
  return gunzipSync(Buffer.from(result.content, 'base64'), { maxOutputLength: 12_000_000 });
}

function markVerified(id: number, prefix: Buffer) {
  const verified = { id, offset: prefix.length, checksum: hash(prefix), verified: new Date().toISOString() };
  fs.writeFileSync(cursor + '.tmp', JSON.stringify(verified), { mode: 0o600, flush: true });
  fs.renameSync(cursor + '.tmp', cursor);
  return verified;
}

const pad = (n: number) => String(n).padStart(16, '0');
async function upload() {
  if (!fs.existsSync(config) || !fs.existsSync(logPath) || journalWarning()) return;
  const data = fs.readFileSync(logPath);
  let offset = 0;
  let last: ReturnType<typeof markVerified> | undefined;
  if (fs.existsSync(cursor)) {
    last = JSON.parse(fs.readFileSync(cursor, 'utf8')) as ReturnType<typeof markVerified>;
    offset = last.offset;
    if (
      !Number.isSafeInteger(offset) ||
      offset < 0 ||
      offset > data.length ||
      last.checksum !== hash(data.subarray(0, offset))
    )
      throw Error('Local prefix differs from backup');
  }
  while (offset < data.length) {
    const { route, id } = await destination();
    if (!last && !fs.existsSync(pending) && (await github(route + '/branches')).length) {
      // Rebuild a missing cursor only when a verified restore matches the local prefix.
      const saved = await readRemote(route);
      if (!data.subarray(0, saved.length).equals(saved)) throw Error('Remote history differs');
      last = markVerified(id, saved);
      offset = last.offset;
      if (offset === data.length) break;
    }
    if (last && last.id !== id) throw Error('Backup destination changed');
    // A chunk can cross a JSONL line. Restore concatenates the verified bytes in order.
    let end = Math.min(data.length, offset + 8_000_000);
    if (fs.existsSync(pending)) {
      const job = JSON.parse(fs.readFileSync(pending, 'utf8'));
      if (job.offset === offset) {
        if (job.id !== id || job.end > end || job.end <= offset || job.hash !== hash(data.subarray(offset, job.end)))
          throw Error('Pending job differs');
        end = job.end;
      }
    }
    let compressed = gzipSync(data.subarray(offset, end));
    while (compressed.length > 560_000) {
      end = offset + Math.floor((end - offset) / 2);
      compressed = gzipSync(data.subarray(offset, end));
    }
    const chunk = data.subarray(offset, end);
    const name = 'journal/' + pad(offset) + '-' + hash(chunk) + '.gz';
    fs.writeFileSync(pending + '.tmp', JSON.stringify({ offset, end, id, hash: hash(chunk) }), {
      mode: 0o600,
      flush: true,
    });
    fs.renameSync(pending + '.tmp', pending);
    try {
      await github(route + '/contents/' + name, {
        message: 'Back up CAST decisions',
        content: compressed.toString('base64'),
      });
    } catch {
      // If a previous run pushed but lost its response, the exact file may already exist.
    }
    if (!chunk.equals(await download(route, name))) throw Error('Remote backup differs');
    offset = end;
    last = markVerified(id, data.subarray(0, offset));
    fs.unlinkSync(pending);
  }
}

export function syncBackup() {
  if (!running)
    running = upload()
      .then(
        () => {
          failed = false;
        },
        () => {
          failed = true;
          console.error('[editorial] Backup was not verified. Local edits retained. Will retry.');
        },
      )
      .finally(() => {
        running = null;
      });
  return running;
}

// Restore to a new file only. Never replace a live journal.
export async function restoreBackup(target: string) {
  const { route } = await destination();
  const bytes = await readRemote(route);
  fs.writeFileSync(target, bytes, { mode: 0o600, flag: 'wx' });
}

async function readRemote(route: string) {
  const tree = await github(route + '/git/trees/main?recursive=1');
  const files = tree.tree?.filter((item: any) => item.path.startsWith('journal/'));
  if (tree.truncated || !Array.isArray(files) || !files.length) throw Error('Incomplete file listing');
  const chunks: Buffer[] = [];
  let size = 0;
  for (const name of files.map((f) => f.path.slice(8)).sort()) {
    const match = /^(\d{16})-([a-f0-9]{64})\.gz$/.exec(name);
    if (!match || Number(match[1]) !== size) throw Error('Invalid backup sequence');
    const chunk = await download(route, 'journal/' + name);
    if (hash(chunk) !== match[2]) throw Error('Chunk checksum mismatch');
    chunks.push(chunk);
    size += chunk.length;
  }
  const bytes = Buffer.concat(chunks);
  for (const row of bytes.toString().trimEnd().split('\n')) JSON.parse(row);
  return bytes;
}
