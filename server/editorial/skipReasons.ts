import fs from 'node:fs';
import path from 'node:path';
import { PROJECTS_DIR, readProject } from '../helpers.js';
import { ref } from './decisions.js';
import { record } from './journal.js';
import {
  findSkipReason, isSkipEdit, isSkipKey, type SkipReasonRecord,
} from '../../src/lib/skipReasons.js';

// One reason per skip, kept beside the project's settings so the editor can show
// it again, and journaled so every labelled edit becomes a training example.
// Only fixed reason ids and source milliseconds are stored: never words or text.

const file = (id: string) => path.join(PROJECTS_DIR, id, 'skip-reasons.json');
const validId = (id: string) => /^[a-z0-9-]+$/.test(id);

export function readSkipReasons(id: string): Record<string, SkipReasonRecord> {
  if (!validId(id)) return {};
  try {
    const data = JSON.parse(fs.readFileSync(file(id), 'utf8'));
    return data && typeof data.reasons === 'object' ? data.reasons : {};
  } catch {
    return {};
  }
}

function typeOf(key: string) {
  if (/^\d+\|\d+$/.test(key)) return 'silence';
  const prefix = key.split(':')[0];
  return prefix === 'editorial' || prefix === 'custom' ? 'manual' : prefix;
}

export class ReasonError extends Error {}

/** Save a reason (or clear it with reason null) and journal it. */
export function saveSkipReason(id: string, body: Record<string, unknown>) {
  const p = validId(id) && readProject(id);
  if (!p) throw new ReasonError('Unknown project');
  const { key, edit, reason } = body;
  if (!isSkipKey(key)) throw new ReasonError('Unknown skip');
  if (!isSkipEdit(edit)) throw new ReasonError('Unknown edit');
  if (reason !== null && !findSkipReason(edit, reason)) throw new ReasonError('Unknown reason');
  const start = Math.round(Number(body.startMs));
  const end = Math.round(Number(body.endMs));
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end <= start || end - start > 600_000)
    throw new ReasonError('Bad range');

  const reasons = readSkipReasons(id);
  const before = reasons[key] ?? null;
  const at = Date.now();
  if (reason === null) delete reasons[key];
  else reasons[key] = { edit, reason: reason as string, startMs: start, endMs: end, at };
  const target = file(id);
  fs.writeFileSync(target + '.tmp', JSON.stringify({ schema: 1, reasons }, null, 2), { mode: 0o600 });
  fs.renameSync(target + '.tmp', target);

  const label = reason === null ? null : findSkipReason(edit, reason)!;
  record(p, 'reason', at, 'reason:' + key + ':' + at, null, [
    {
      action: edit,
      changes: [
        {
          key: typeOf(key) + '/' + ref(key),
          from: before ? { reason: before.reason, edit: before.edit } : null,
          to: label ? { reason: label.id, edit, area: label.area, range: [start, end] } : null,
        },
      ],
    },
  ]);
  return reasons;
}
