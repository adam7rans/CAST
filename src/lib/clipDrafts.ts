import type { EditorProfile } from './editorProfile';
import { BASE, fetchJson } from './projectApi.shared';
import { MICRO_TIMELINE_COLORS } from './types.defaults';
import type { MicroTimeline } from './types.models';
import type { CustomCut } from './fillerDetector';

// Mirrors server/clipFinder/store.ts. Proposals stay out of settings.json until kept.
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
  startMs: number;
  endMs: number;
  opening: string;
  closing: string;
  skips: DraftSkip[];
  status: DraftStatus;
  reason?: RejectReason | null;
  clipId: string;
};
export type DraftState = {
  transcript: boolean;
  profile?: EditorProfile;
  request: { guidance?: string[]; id: string; answered: boolean; handoff: string; requestPath: string; answerPath: string } | null;
  drafts: Draft[];
  problems?: string[];
  /** Claude Code finding clips by itself (server/clipFinder/agent.ts). */
  auto?: {
    enabled: boolean;
    running: boolean;
    last: { state: 'done' | 'failed' | 'signed-out' | 'missing'; at: string; message: string } | null;
  };
};

export const REJECT_REASONS: { value: RejectReason; label: string }[] = [
  { value: 'selection', label: 'Not worth sharing' },
  { value: 'boundaries', label: 'Wrong start or end' },
  { value: 'editing', label: 'Wrong internal cuts' },
  { value: 'duplicate', label: 'Already covered' },
  { value: 'other', label: 'Other' },
];

const root = (id: string) => `${BASE}/projects/${encodeURIComponent(id)}/clip-drafts`;
const post = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

export const getDrafts = (id: string) => fetchJson<DraftState>(root(id), { cache: 'no-store' });
export const prepareRequest = (id: string) => fetchJson<DraftState>(root(id) + '/request', post({}));
export const runAutoClips = (id: string) => fetchJson<DraftState>(root(id) + '/auto', post({}));
export const setAutoClips = (id: string, enabled: boolean) => fetchJson<DraftState>(root(id) + '/auto-setting', post({ enabled }));
export const reviewDraft = (id: string, draft: string, action: 'keep' | 'pass' | 'reject' | 'reopen', reason?: RejectReason) =>
  fetchJson<DraftState>(root(id) + '/' + draft + '/review', post({ action, reason }));

/** Loads the agent's answer from its file, or from pasted text. `null` while none has arrived. */
export async function loadAnswer(id: string, text?: string): Promise<DraftState | null> {
  const res = await fetch(root(id) + '/answer', post(text ? { text } : {}));
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.error ?? 'Could not load the answer');
  return body?.waiting ? null : (body as DraftState);
}

export function draftClip(d: Draft, existing: MicroTimeline[]): MicroTimeline {
  return {
    id: d.clipId,
    name: d.title,
    startSecond: d.startMs / 1000,
    endSecond: d.endMs / 1000,
    color: MICRO_TIMELINE_COLORS[existing.length % MICRO_TIMELINE_COLORS.length],
  };
}

/** Internal skips become ordinary manual skips the owner can adjust or delete. */
export const draftCuts = (d: Draft): CustomCut[] =>
  d.skips.map((s, i) => ({
    key: `editorial:draft-${d.id}-${i}`,
    startMs: s.startMs,
    endMs: s.endMs,
    label: s.reason ? 'draft skip · ' + s.reason : 'draft skip',
  }));
