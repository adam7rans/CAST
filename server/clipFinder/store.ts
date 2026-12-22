import fs from 'node:fs';
import path from 'node:path';
import { projectDir } from '../helpers.js';

// Proposals live beside the project, apart from settings.json, until the owner
// keeps one. A kept draft becomes an ordinary clip through the editor's autosave.
export type DraftStatus = 'proposed' | 'kept' | 'passed' | 'rejected';
export type RejectReason = 'selection' | 'boundaries' | 'editing' | 'duplicate' | 'other';
export type DraftSkip = { fromWord: number; toWord: number; startMs: number; endMs: number; reason: string };
export type Draft = {
  id: string;
  request: string;
  rank: number;
  title: string;
  rationale: string;
  uncertainty: string;
  confidence: number | null;
  startWord: number;
  endWord: number;
  startMs: number;
  endMs: number;
  opening: string;
  closing: string;
  skips: DraftSkip[];
  status: DraftStatus;
  reason?: RejectReason | null;
  clipId: string;
  proposedAt: string;
  reviewedAt?: string;
};
export type RequestRecord = { id: string; createdAt: string; transcript: string; answeredAt?: string; guidance?: string[] };
/** The last automatic run for a recording (see agent.ts). */
export type AutoRun = {
  importedAt: string;
  state: 'done' | 'failed' | 'signed-out' | 'missing';
  at: string;
  message: string;
  problems?: number;
};
export type Store = { version: 1; requests: RequestRecord[]; drafts: Draft[]; auto?: AutoRun };

const FILE = 'clip-drafts.json';
export const finderDir = (id: string, request: string) => path.join(projectDir(id), 'clip-finder', request);
export const requestFile = (id: string, request: string) => path.join(finderDir(id, request), 'request.md');
export const answerFile = (id: string, request: string) => path.join(finderDir(id, request), 'answer.json');

export function readStore(id: string): Store {
  try {
    const s = JSON.parse(fs.readFileSync(path.join(projectDir(id), FILE), 'utf8'));
    if (s?.version === 1 && Array.isArray(s.requests) && Array.isArray(s.drafts)) return s;
  } catch {}
  return { version: 1, requests: [], drafts: [] };
}

export function writeStore(id: string, store: Store) {
  const file = path.join(projectDir(id), FILE);
  fs.writeFileSync(file + '.tmp', JSON.stringify(store, null, 2));
  fs.renameSync(file + '.tmp', file);
}

export const latestRequest = (s: Store) => s.requests[s.requests.length - 1];
