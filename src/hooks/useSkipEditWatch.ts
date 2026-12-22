import { useEffect, useRef } from 'react';
import type { CustomCut } from '../lib/fillerDetector';
import { isManualCutKey } from '../lib/skipTypes';
import { loadSkipReasons, moveReasonPrompt, setSkipReason, showReasonPrompt, type ReasonPrompt } from '../lib/skipReasonsStore';
import type { SkipReasonRecord } from '../lib/skipReasons';

type Range = { startMs: number; endMs: number };
type Snap = {
  project: string | null;
  manual: Map<string, Range>;
  disabled: Set<string>;
  overrides: Record<string, Range>;
};

// After switching projects, settings arrive in several renders: none of that
// is an edit of yours.
const SETTLE_MS = 1500;

/**
 * Watches the skip state for a single hand edit (one skip added, turned off or
 * resized) and offers the reason chips for it. Bulk changes (detection runs,
 * loading, clearing, kept drafts) change several skips at once and are ignored.
 */
export function useSkipEditWatch(args: {
  projectId: string | null;
  customCuts: CustomCut[];
  disabled: Record<string, boolean>;
  overrides: Record<string, Range>;
  gaps: { key: string; startMs: number; endMs: number }[];
  reasons: Record<string, SkipReasonRecord>;
}) {
  const { projectId, customCuts, disabled, overrides, gaps, reasons } = args;
  const prev = useRef<Snap | null>(null);
  const since = useRef(0);
  const gapsRef = useRef(gaps);
  gapsRef.current = gaps;
  const reasonsRef = useRef(reasons);
  reasonsRef.current = reasons;

  useEffect(() => { void loadSkipReasons(projectId); }, [projectId]);

  useEffect(() => {
    const next: Snap = {
      project: projectId,
      manual: new Map(customCuts.filter((c) => isManualCutKey(c.key) && !c.key.startsWith('editorial:draft-'))
        .map((c) => [c.key, { startMs: c.startMs, endMs: c.endMs }])),
      disabled: new Set(Object.keys(disabled).filter((k) => disabled[k])),
      overrides,
    };
    const before = prev.current;
    prev.current = next;
    if (!before || before.project !== next.project) {
      since.current = Date.now();
      showReasonPrompt(null);
      return;
    }
    if (Date.now() - since.current < SETTLE_MS) return;
    // Snapping a new skip to the sound moves it without being an edit of yours.
    for (const [key, r] of next.manual) {
      const p = before.manual.get(key);
      if (p && (p.startMs !== r.startMs || p.endMs !== r.endMs)) moveReasonPrompt(key, r.startMs, r.endMs);
    }

    const found: ReasonPrompt[] = [];
    let removed = 0;
    for (const [key, r] of next.manual) if (!before.manual.has(key)) found.push({ key, edit: 'added', ...r });
    for (const key of before.manual.keys()) if (!next.manual.has(key)) removed++;
    for (const key of next.disabled) {
      if (before.disabled.has(key)) continue;
      const g = gapsRef.current.find((x) => x.key === key);
      if (g) found.push({ key, edit: 'disabled', startMs: g.startMs, endMs: g.endMs });
    }
    for (const [key, o] of Object.entries(next.overrides)) {
      const p = before.overrides[key];
      if (!p || p.startMs !== o.startMs || p.endMs !== o.endMs) found.push({ key, edit: 'resized', ...o });
    }
    // Undoing one edit (deleting a skip, or turning a cut back on) drops its reason.
    const undone = [...new Set([
      ...[...before.manual.keys()].filter((k) => !next.manual.has(k)),
      ...[...before.disabled].filter((k) => !next.disabled.has(k)),
    ])];
    if (!found.length && undone.length === 1) {
      const saved = reasonsRef.current[undone[0]];
      const wasDelete = !next.manual.has(undone[0]) && before.manual.has(undone[0]);
      if (saved && (wasDelete || saved.edit === 'disabled')) void setSkipReason({ key: undone[0], ...saved }, null);
      return;
    }
    if (found.length !== 1 || removed > 0) return;
    const edit = found[0];
    // Already labelled for this kind of edit: keep the label, don't ask again.
    if (reasonsRef.current[edit.key]?.edit === edit.edit) return;
    showReasonPrompt(edit);
  }, [projectId, customCuts, disabled, overrides]);
}
