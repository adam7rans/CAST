import { useSyncExternalStore } from 'react';
import { BASE, fetchJson } from './projectApi.shared';
import type { SkipEdit, SkipReasonRecord } from './skipReasons';
import type { TasteSummary } from './taste';

/**
 * Reasons for the open project's skips, shared by the timeline prompt, the
 * Selected cut panel and the skip tooltips without threading props through
 * the app. Saved per project on the server, outside settings.json.
 */
export interface ReasonPrompt {
  key: string;
  edit: SkipEdit;
  startMs: number;
  endMs: number;
}

type State = {
  projectId: string | null;
  reasons: Record<string, SkipReasonRecord>;
  prompt: ReasonPrompt | null;
  error: string | null;
};

let state: State = { projectId: null, reasons: {}, prompt: null, error: null };
const listeners = new Set<() => void>();
const emit = (next: Partial<State>) => {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useSkipReasons = () => useSyncExternalStore(subscribe, () => state);

const url = (id: string) => `${BASE}/projects/${encodeURIComponent(id)}/skip-reasons`;

export async function loadSkipReasons(projectId: string | null) {
  if (state.projectId === projectId) return;
  emit({ projectId, reasons: {}, prompt: null, error: null });
  if (!projectId) return;
  try {
    const { reasons } = await fetchJson<{ reasons: Record<string, SkipReasonRecord> }>(url(projectId), { cache: 'no-store' });
    if (state.projectId === projectId) emit({ reasons });
  } catch {
    // No reasons yet, or the server is older: the editor keeps working.
  }
}

export const showReasonPrompt = (prompt: ReasonPrompt | null) => emit({ prompt });

/** A just-made skip was snapped to the sound: the open prompt keeps its final range. */
export function moveReasonPrompt(key: string, startMs: number, endMs: number) {
  if (state.prompt?.key === key) emit({ prompt: { ...state.prompt, startMs, endMs } });
}

/** Label a skip (or clear its label with null). Optimistic; reverts on failure. */
export async function setSkipReason(p: ReasonPrompt, reason: string | null) {
  const projectId = state.projectId;
  if (!projectId) return;
  const before = state.reasons;
  const reasons = { ...before };
  if (reason) reasons[p.key] = { edit: p.edit, reason, startMs: p.startMs, endMs: p.endMs, at: Date.now() };
  else delete reasons[p.key];
  emit({ reasons, prompt: state.prompt?.key === p.key ? null : state.prompt, error: null });
  try {
    const saved = await fetchJson<{ reasons: Record<string, SkipReasonRecord> }>(url(projectId), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ key: p.key, edit: p.edit, reason, startMs: p.startMs, endMs: p.endMs }),
    });
    if (state.projectId === projectId) emit({ reasons: saved.reasons });
  } catch {
    if (state.projectId === projectId) emit({ reasons: before, error: "Couldn't save that reason. Try again." });
  }
}

export const getTaste = () => fetchJson<TasteSummary>(`${BASE}/taste`, { cache: 'no-store' });
