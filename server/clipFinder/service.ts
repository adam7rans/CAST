import fs from 'node:fs';
import { readProject, readSettings } from '../helpers.js';
import { recording } from '../editorial/decisions.js';
import { currentProfile } from '../editorial/currentProfile.js';
import { recordProposals, recordReview } from '../editorial/reviews.js';
import { AnswerError, parseAnswer } from './answer.js';
import { handoffText, writeRequest } from './request.js';
import { answerFile, latestRequest, readStore, requestFile, writeStore, type Store } from './store.js';
import type { DraftStatus, RejectReason } from './store.js';
import { loadTranscript } from './words.js';
import { autoEnabled, autoRunning } from './agent.js';

// A coding agent the owner already uses answers a request file. CAST checks
// the answer against the transcript before showing anything as a draft.
export class DraftError extends Error {
  constructor(readonly status: number, message: string, readonly extra: Record<string, unknown> = {}) {
    super(message);
  }
}
const REASONS: RejectReason[] = ['selection', 'boundaries', 'editing', 'duplicate', 'other'];
const ACTIONS: Record<string, DraftStatus> = { keep: 'kept', pass: 'passed', reject: 'rejected', reopen: 'proposed' };
type Span = { name?: string; startSecond: number; endSecond: number };
const savedClips = (id: string) => (readSettings(id).microTimelines ?? []) as Span[];

function journal(fn: () => void) {
  try {
    fn();
  } catch {
    console.error('[editorial] Could not record clip suggestions. The drafts themselves were saved.');
  }
}

export function draftState(id: string, store = readStore(id), problems?: string[]) {
  const r = latestRequest(store);
  const transcript = loadTranscript(id);
  return {
    transcript: !!transcript,
    profile: currentProfile(id, transcript),
    request: r
      ? {
          id: r.id,
          guidance: r.guidance,
          createdAt: r.createdAt,
          answered: !!r.answeredAt,
          handoff: handoffText(id, r.id),
          requestPath: requestFile(id, r.id),
          answerPath: answerFile(id, r.id),
        }
      : null,
    drafts: store.drafts,
    auto: { enabled: autoEnabled(), running: autoRunning(id), last: store.auto ?? null },
    ...(problems ? { problems } : {}),
  };
}

export function createRequest(id: string) {
  const transcript = loadTranscript(id);
  if (!transcript) throw new DraftError(409, 'This project needs a transcript first.');
  const store = readStore(id);
  store.requests = [...store.requests, writeRequest(id, transcript, savedClips(id), currentProfile(id, transcript, true))].slice(-10);
  writeStore(id, store);
  return draftState(id, store);
}

export function importAnswer(id: string, pasted: string | null) {
  const store: Store = readStore(id);
  const request = latestRequest(store);
  if (!request) throw new DraftError(409, 'Prepare a request first.');
  if (request.answeredAt) throw new DraftError(409, 'This request was already answered. Prepare a new one.');
  const file = answerFile(id, request.id);
  // Polling while the agent works is normal, not an error.
  if (!pasted && !fs.existsSync(file)) return { waiting: true as const };
  const transcript = loadTranscript(id);
  if (!transcript) throw new DraftError(409, 'This project needs a transcript first.');
  const existing = [
    ...savedClips(id).map((c) => ({
      startMs: c.startSecond * 1000,
      endMs: c.endSecond * 1000,
      label: 'saved clip "' + (c.name ?? 'Clip') + '"',
    })),
    ...store.drafts.map((d) => ({ startMs: d.startMs, endMs: d.endMs, label: 'earlier suggestion "' + d.title + '"' })),
  ];
  let result;
  try {
    const raw = pasted ?? fs.readFileSync(file, 'utf8');
    result = parseAnswer(raw, { recording: recording(readProject(id)!), request, transcript, existing });
  } catch (error) {
    if (error instanceof AnswerError) throw new DraftError(422, error.message);
    throw error;
  }
  if (pasted) fs.writeFileSync(file, pasted, { mode: 0o600 });
  request.answeredAt = new Date().toISOString();
  store.drafts = [...store.drafts, ...result.drafts];
  writeStore(id, store);
  journal(() => recordProposals(id, request.id, request.transcript, result.drafts, result.problems.length));
  return draftState(id, store, result.problems);
}

export function reviewDraft(id: string, draftId: string, action: unknown, reason: unknown) {
  const status = ACTIONS[String(action)];
  if (!status) throw new DraftError(400, 'Unknown review action.');
  const store = readStore(id);
  const d = store.drafts.find((x) => x.id === draftId);
  if (!d) throw new DraftError(404, 'Draft not found.');
  const from = d.status;
  if (from === status) return draftState(id, store);
  d.status = status;
  d.reason = status === 'rejected' && REASONS.includes(reason as RejectReason) ? (reason as RejectReason) : null;
  d.reviewedAt = new Date().toISOString();
  writeStore(id, store);
  journal(() => recordReview(id, d, from, String(action), d.reason ?? null));
  return draftState(id, store);
}
