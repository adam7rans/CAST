import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { digest, differences, exportOutcome, projectDecisions, recording, type Snapshot } from './decisions.js';
import { APP_ROOT, PROJECTS_DIR, readProject, readSettings } from '../helpers.js';
import { transcriptVersion } from './transcriptVersion.js';
import type { Project } from '../types.js';

export const root =
  process.env.CAST_EDITORIAL_DIR ||
  (process.env.CAST_DATA_DIR
    ? path.join(PROJECTS_DIR, '.editorial')
    : path.join(os.homedir(), 'Library', 'Application Support', 'CAST', 'Editorial'));
export const logPath = path.join(root, 'decisions.jsonl');
const feed = path.join(root, 'zero.jsonl');
const stamp = (value: string) => Date.parse(value) || Date.now();
const ids = new Set<string>();
let loaded = false;
let warning = false;
export const journalWarning = () => warning;
type Data = Record<string, any>;
type Mode = 'baseline' | 'snapshot' | 'save' | 'preparation' | 'export' | 'proposal' | 'review' | 'reason';
export type Entry = {
  schema: 1;
  id: string;
  recording: string;
  timestamp: number;
  mode: Mode;
  revision: number | null;
  steps: { action: string; changes: ReturnType<typeof differences> }[];
  render?: ReturnType<typeof exportOutcome>;
  /** Hands-on editing time since the previous recorded save, in ms. */
  activeMs?: number;
  /** Fingerprint of the word timings these decisions were made against. */
  transcript?: string;
};

export function readEntries(): Entry[] {
  if (!fs.existsSync(logPath)) return [];
  return fs
    .readFileSync(logPath, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

// Zero's Archive.ingest envelope. CAST is a distinct source requiring owner opt-in in Zero.
export function observation(e: Entry) {
  const counts: Record<string, number> = {};
  for (const step of e.steps)
    for (const change of step.changes) {
      const category = change.key.split('/')[0];
      counts[category] = (counts[category] || 0) + 1;
    }
  const summary = Object.entries(counts)
    .map(([k, n]) => n + ' ' + k)
    .join(', ');
  const action = e.mode === 'preparation' ? 'Automatic suggestions, review unknown' : e.mode === 'save' ? 'Saved timeline changes' : 'Historical settings, review unknown';
  const examples: string[] = [];
  if (e.mode === 'save')
    for (const step of e.steps)
      for (const { key, from, to } of step.changes) {
        if (examples.length >= 5) break;
        const type = key.split('/')[0];
        const range = (v: any) => (Array.isArray(v) ? v.join('–') + ' ms' : 'absent');
        if (type === 'clip' || type === 'part') examples.push(type + ' ' + range(from) + ' → ' + range(to));
        else if (['mouth', 'filler', 'manual', 'stutter', 'silence'].includes(type)) {
          if (from && to && from.disabled !== to.disabled)
            examples.push(type + ' skip ' + (to.disabled ? 'disabled' : 're-enabled'));
          else if (from?.override || to?.override || type === 'manual')
            examples.push(
              type + ' ' + range(from?.override ?? from?.proposed) + ' → ' + range(to?.override ?? to?.proposed),
            );
        }
      }
  const review = e.mode === 'review' ? e.steps[0] : null;
  const verdict = review?.changes[0]?.to?.reason ? ' (' + review.changes[0].to.reason + ')' : '';
  const labelled = e.mode === 'reason' ? e.steps[0]?.changes[0]?.to : null;
  const text = e.render
    ? 'Completed a CAST export lasting ' + e.render.duration + ' ms.'
    : e.mode === 'reason'
      ? 'CAST · Skip ' + (e.steps[0]?.action ?? 'edited') + (labelled?.reason ? ' · reason: ' + labelled.reason : ' · reason cleared')
    : e.mode === 'proposal'
      ? 'CAST · Clip suggestions from a coding agent · ' + (counts.proposal ?? 0) + ' proposed, review pending'
      : review
        ? 'CAST · Clip suggestion ' + review.action + verdict
        : 'CAST · ' + action + ' · ' + [summary, ...examples].join(' · ');
  return {
    source: 'cast',
    external_id: e.id,
    timestamp_ms: e.timestamp,
    project: 'CAST',
    text,
    metadata: {
      recording: e.recording,
      revision: e.revision,
      eventKind: e.mode,
      counts,
      ...(e.activeMs ? { activeMs: e.activeMs } : {}),
      evidence: 'cast:decision:' + e.id,
    },
  };
}

function load() {
  if (loaded) return;
  fs.mkdirSync(root, { recursive: true, mode: 0o700 });
  const entries = readEntries();
  for (const e of entries) ids.add(e.id);
  loaded = true;
  // The canonical journal must keep working if the derived feed is unavailable.
  safely(() => {
    fs.writeFileSync(feed + '.tmp', entries.map((e) => JSON.stringify(observation(e)) + '\n').join(''), { mode: 0o600 });
    fs.renameSync(feed + '.tmp', feed);
  });
}

function append(e: Entry) {
  load();
  if (ids.has(e.id)) return;
  fs.appendFileSync(logPath, JSON.stringify(e) + '\n', { mode: 0o600, flush: true });
  ids.add(e.id);
  safely(() => fs.appendFileSync(feed, JSON.stringify(observation(e)) + '\n', { mode: 0o600 }));
}

function safely(fn: () => void) {
  try {
    fn();
  } catch {
    warning = true;
    console.error('[editorial] History incomplete. Check free space and the local journal.');
  }
}
export function record(
  p: Project,
  mode: Mode,
  timestamp: number,
  tag: string,
  revision: number | null,
  steps: Entry['steps'],
  render?: Entry['render'],
  activeMs?: number,
) {
  const source = recording(p);
  const transcript = transcriptVersion(p);
  append({
    schema: 1,
    id: digest([source, mode, tag]),
    recording: source,
    mode,
    timestamp,
    revision: Number.isSafeInteger(revision) ? revision : null,
    steps,
    render,
    ...(activeMs ? { activeMs } : {}),
    ...(transcript ? { transcript } : {}),
  });
}

// Hands-on time from saves that changed nothing editorial waits for the next entry.
const idle = new Map<string, number>();
function activeTime(p: Project, ms: unknown) {
  const key = recording(p);
  const add = typeof ms === 'number' && ms > 0 && ms < 3_600_000 ? Math.round(ms) : 0;
  const total = (idle.get(key) ?? 0) + add;
  idle.delete(key);
  return total;
}
const keep = (p: Project, ms: number) => ms && idle.set(recording(p), ms);

export function recordSave(
  id: string,
  stored: Data,
  next: Data,
  frames: unknown,
  protectedCuts: boolean,
  automatic?: string,
  activeMs?: unknown,
) {
  safely(() => {
    const p = readProject(id);
    if (!p) return;
    load();
    if (!ids.has(digest([recording(p), 'baseline', 'initial']))) baseline(p, stored, Date.now());
    let previous = projectDecisions(stored);
    const steps: Entry['steps'] = [];
    function step(action: string, state: Snapshot) {
      const changes = differences(previous, state);
      if (changes.length) steps.push({ action, changes });
      previous = state;
    }
    // Only intermediate edits to the timeline travel with the save. The committed
    // state, including server-side cut protection, always supplies the last step.
    const history = !protectedCuts && Array.isArray(frames) ? frames.slice(-100) : [];
    for (const frame of history) {
      if (!frame?.state || !Array.isArray(frame.state.microTimelines) || !frame.state.jumpCuts) continue;
      const { microTimelines, jumpCuts, captionClipEdits, musicTimelineClips, customCuts, fullChunkOverrides } =
        frame.state;
      const state = projectDecisions({
        ...next,
        microTimelines,
        jumpCuts,
        captionClipEdits,
        musicTimelineClips,
        customCuts: customCuts ?? next.customCuts,
        ui: { fullChunkOverrides: fullChunkOverrides ?? next.ui?.fullChunkOverrides },
      });
      step(['undo', 'redo', 'draft'].includes(frame.action) ? frame.action : 'edit', state);
    }
    step('saved', projectDecisions(next));
    const active = activeTime(p, activeMs);
    if (steps.length && automatic) {
      keep(p, active);
      record(p, 'preparation', Date.now(), automatic, next.saveRev ?? null, steps);
    } else if (steps.length) record(p, 'save', Date.now(), String(next.saveRev), next.saveRev, steps, undefined, active);
    else keep(p, active);
  });
}

export function recordExport(p: Project, eid: string, data: Data) {
  safely(() => {
    if (data.status !== 'complete' || !data.completedAt) return;
    record(p, 'export', stamp(data.completedAt), eid, null, [], exportOutcome(data));
  });
}

function baseline(p: Project, s: Data, time: number) {
  record(p, 'baseline', time, 'initial', s.saveRev ?? null, [
    { action: 'observed', changes: differences({}, projectDecisions(s)) },
  ]);
}

// Import historical state once. Never infer clicks or acceptance from backups.
export function seedHistory() {
  safely(load);
  if (!loaded) return;
  for (const dir of fs.readdirSync(PROJECTS_DIR, { withFileTypes: true }))
    safely(() => {
      if (!dir.isDirectory() || dir.name.startsWith('zz-') || dir.name.startsWith('.')) return;
      const p = readProject(dir.name);
      if (!p) return;
      const folder = path.join(PROJECTS_DIR, dir.name);
      const settings = readSettings(dir.name);
      const history = path.join(folder, 'settings-history');
      if (!ids.has(digest([recording(p), 'baseline', 'initial']))) {
        let previous: Snapshot = {};
        if (fs.existsSync(history))
          for (const file of fs.readdirSync(history).sort()) {
            if (!file.endsWith('.json')) continue;
            safely(() => {
              const location = path.join(history, file);
              const time = Math.trunc(fs.statSync(location).mtimeMs);
              if (p.importedAt && time < stamp(p.importedAt)) return;
              const s = JSON.parse(fs.readFileSync(location, 'utf8'));
              const state = projectDecisions(s);
              const changes = differences(previous, state);
              if (changes.length)
                record(p, 'snapshot', time, file, s.saveRev ?? null, [{ action: 'observed', changes }]);
              previous = state;
            });
          }
        baseline(p, settings, Date.now());
      }
      const exports = path.join(folder, 'exports');
      if (fs.existsSync(exports))
        for (const name of fs.readdirSync(exports))
          safely(() => {
            const file = path.join(exports, name, 'manifest.json');
            if (!fs.existsSync(file)) return;
            const m = JSON.parse(fs.readFileSync(file, 'utf8'));
            if (!p.importedAt || stamp(m.completedAt) >= stamp(p.importedAt)) recordExport(p, name, m);
          });
    });
  const archive = path.join(APP_ROOT, 'archive');
  if (process.env.CAST_DATA_DIR || !fs.existsSync(archive)) return;
  for (const name of fs.readdirSync(archive))
    safely(() => {
      const file = path.join(archive, name, 'latest.json');
      if (name.startsWith('zz-') || fs.existsSync(path.join(PROJECTS_DIR, name)) || !fs.existsSync(file)) return;
      const a = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (a.project && a.settings) baseline(a.project, a.settings, stamp(a.archivedAt));
    });
}
