import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { PersonalEditor } from './PersonalEditor';
import { Section } from '../Controls';
import { DraftCard } from './DraftCard';
import { mergeCutsByKey } from '../../lib/skipTypes';
import type { EditorMode } from '../../lib/constants';
import type { CustomCut } from '../../lib/fillerDetector';
import type { MicroTimeline } from '../../lib/types.models';
import {
  draftClip, draftCuts, getDrafts, loadAnswer, prepareRequest, reviewDraft, runAutoClips, setAutoClips,
  type Draft, type DraftState, type RejectReason,
} from '../../lib/clipDrafts';
import { AutoFinderStatus } from './AutoFinderStatus';
import { Disclosure } from '../ui/Disclosure';
import { getDraftPreview, startDraftPreview, stopDraftPreview, subscribeDraftPreview } from '../../lib/draftPreview';

type Setter<T> = React.Dispatch<React.SetStateAction<T>>;
export interface ClipDraftsPanelProps {
  projectId: string;
  setMicroTimelines: Setter<MicroTimeline[]>;
  setCustomCuts: Setter<CustomCut[]>;
  setSelectedClipId: Setter<string | null>;
  setEditorMode: Setter<EditorMode>;
  showManualCuts: boolean;
  setShowManualCuts: Setter<boolean>;
  playing: boolean;
  togglePlay: () => void;
  onSeekMs: (ms: number) => void;
}

/** Suggested clips from the owner's own coding agent, reviewed before they touch the timeline. */
export const ClipDraftsPanel: React.FC<ClipDraftsPanelProps> = (p) => {
  const [state, setState] = useState<DraftState>();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pasting, setPasting] = useState(false);
  const [pasted, setPasted] = useState('');
  const [copied, setCopied] = useState(false);
  // The copy-into-a-chat route, shown only after choosing it.
  const [manual, setManual] = useState(false);
  const id = p.projectId;

  useEffect(() => {
    getDrafts(id).then(setState, (e: Error) => setError(e.message));
  }, [id]);

  // Follow Claude Code while it works.
  const autoRunning = !!state?.auto?.running;
  useEffect(() => {
    if (!autoRunning) return;
    const timer = window.setInterval(() => getDrafts(id).then(setState, () => {}), 4000);
    return () => window.clearInterval(timer);
  }, [id, autoRunning]);

  // Pick up the answer file as soon as the agent writes it.
  const waiting = !!state?.request && !state.request.answered && !autoRunning;
  useEffect(() => {
    if (!waiting) return;
    let live = true;
    const check = () =>
      loadAnswer(id).then(
        (next) => live && next && (setState(next), setError(null)),
        (e: Error) => live && setError(e.message),
      );
    const timer = window.setInterval(check, 4000);
    return () => {
      live = false;
      window.clearInterval(timer);
    };
  }, [id, waiting, state?.request?.id]);

  async function run(task: () => Promise<DraftState | null>) {
    setBusy(true);
    setError(null);
    try {
      const next = await task();
      if (next) setState(next);
      return next;
    } catch (e) {
      setError((e as Error).message);
      return null;
    } finally {
      setBusy(false);
    }
  }

  // Play only the draft: first word to last, without its skips. Starts after the
  // render that clears any selected timeline clip, so play doesn't jump to that clip.
  const previewing = useSyncExternalStore(subscribeDraftPreview, () => getDraftPreview()?.draftId ?? null);
  const [pendingPlay, setPendingPlay] = useState<Draft | null>(null);
  useEffect(() => {
    if (!pendingPlay) return;
    setPendingPlay(null);
    startDraftPreview(pendingPlay);
    p.onSeekMs(pendingPlay.startMs);
    if (!p.playing) p.togglePlay();
  }, [pendingPlay]);
  const play = (d: Draft) => {
    if (previewing === d.id) {
      stopDraftPreview();
      if (p.playing) p.togglePlay();
      return;
    }
    p.setSelectedClipId(null);
    setPendingPlay(d);
  };
  const open = (d: Draft) => {
    p.setEditorMode('clips');
    p.setSelectedClipId(d.clipId);
    p.onSeekMs(d.startMs);
  };
  async function keep(d: Draft) {
    if (!(await run(() => reviewDraft(id, d.id, 'keep')))) return;
    // Mark the next timeline change as coming from an accepted draft.
    window.dispatchEvent(new CustomEvent('cast:history', { detail: 'draft' }));
    p.setMicroTimelines((prev) => (prev.some((c) => c.id === d.clipId) ? prev : [...prev, draftClip(d, prev)]));
    if (d.skips.length) {
      p.setCustomCuts((prev) => mergeCutsByKey(prev, draftCuts(d)));
      if (!p.showManualCuts) p.setShowManualCuts(true);
    }
    open(d);
  }

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  // One click: write a fresh request with the current brief and copy the message for the agent.
  // The clipboard write starts inside the click, so the browser still counts it
  // as the user's action while the request is being written.
  async function copyForChat() {
    setManual(true);
    setCopied(false);
    const pending = run(() => prepareRequest(id));
    const text = pending.then((next) => {
      if (!next?.request) throw Error('No request');
      return next.request.handoff;
    });
    try {
      const blob = text.then((t) => new Blob([t], { type: 'text/plain' }));
      await navigator.clipboard.write([new ClipboardItem({ 'text/plain': blob })]);
      setCopied(true);
    } catch {
      const handoff = await text.catch(() => null);
      if (handoff) await copy(handoff);
    }
  }

  if (!state) return <span className="muted">{error ?? 'Loading drafts…'}</span>;
  const { request } = state;
  // Newest answer first, strongest suggestion first within an answer.
  const order = new Map(state.drafts.map((d, i) => [d.request, i]));
  const drafts = [...state.drafts].sort((a, b) => order.get(b.request)! - order.get(a.request)! || a.rank - b.rank);
  const active = drafts.filter((d) => d.status === 'proposed' || d.status === 'kept');
  const done = drafts.filter((d) => d.status === 'passed' || d.status === 'rejected');
  const card = (d: Draft) => (
    <DraftCard
      key={d.id}
      draft={d}
      busy={busy}
      onPlay={() => play(d)}
      playing={previewing === d.id}
      onKeep={() => void keep(d)}
      onOpen={() => open(d)}
      onPass={() => void run(() => reviewDraft(id, d.id, 'pass'))}
      onReject={(reason: RejectReason) => void run(() => reviewDraft(id, d.id, 'reject', reason))}
      onReopen={() => void run(() => reviewDraft(id, d.id, 'reopen'))}
    />
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Section
        title="Find clips"
        help="CAST writes a request with the timed transcript, your editing brief and what it has learned from your edits. Claude Code on this Mac answers with up to three clips, using your subscription. The agent can send the transcript, brief and editing examples to its provider. CAST checks every range against the transcript before showing it."
      >
        {!state.transcript && <span className="muted">Needs a transcript first.</span>}
        {state.transcript && (
          <div className="row" style={{ gap: 6 }}>
            <button className="action" disabled={busy || autoRunning} onClick={() => void run(() => runAutoClips(id))}>
              {autoRunning ? 'Finding clips…' : 'Find clips'}
            </button>
            <button className="action quiet" disabled={busy || autoRunning} onClick={() => void copyForChat()}>Copy for a chat instead</button>
          </div>
        )}
        {state.auto && <AutoFinderStatus auto={state.auto} onToggle={(on) => void run(() => setAutoClips(id, on))} />}
        <PersonalEditor profile={state.profile} previous={request?.guidance} />
        {waiting && manual && request && (
          <>
            <span role="status">
              {copied
                ? 'Copied. Paste it into a new Claude Code or Codex chat. The clips appear here when it finishes.'
                : 'Copy this message and paste it into a new Claude Code or Codex chat:'}
            </span>
            {!copied && (
              <textarea readOnly rows={4} value={request.handoff} aria-label="Message for your coding agent"
                onFocus={(e) => e.currentTarget.select()} onKeyDown={(e) => e.stopPropagation()} />
            )}
            <div className="row" style={{ gap: 6 }}>
              <button className="action quiet" onClick={() => void copy(request.handoff)}>{copied ? 'Copy again' : 'Copy'}</button>
              <button className="action quiet" aria-expanded={pasting} onClick={() => setPasting(!pasting)}>Paste answer instead</button>
            </div>
            <span className="muted">Waiting for the answer. Finding clips again replaces this request. The agent can send the transcript to its provider.</span>
            {pasting && (
              <>
                <textarea rows={6} value={pasted} aria-label="Agent's answer" placeholder='{"schema": "cast.clips.v1", …}'
                  onChange={(e) => setPasted(e.target.value)} onKeyDown={(e) => e.stopPropagation()} />
                <button className="action" disabled={busy || !pasted.trim()}
                  onClick={() => void run(() => loadAnswer(id, pasted)).then((ok) => ok && (setPasted(''), setPasting(false)))}>
                  Load answer
                </button>
              </>
            )}
          </>
        )}
        {error && <span role="alert">{error}</span>}
        {state.problems?.map((problem) => <span key={problem} className="muted">Not shown · {problem}</span>)}
      </Section>

      <Section title={'Drafts · ' + active.length}>
        {!active.length && <span className="muted">{request?.answered ? 'No clips to review from the latest answer.' : 'No drafts yet.'}</span>}
        {active.map(card)}
        {done.length > 0 && (
          <Disclosure title={<>Passed and rejected · {done.length}</>}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>{done.map(card)}</div>
          </Disclosure>
        )}
      </Section>
    </div>
  );
};
