import React, { useState } from 'react';
import { C } from '../../lib/designTokens';
import { REJECT_REASONS, type Draft, type RejectReason } from '../../lib/clipDrafts';
import { fmt } from '../timeline/timelineUtils';

type Props = {
  draft: Draft;
  busy: boolean;
  /** True while this draft is being previewed. */
  playing?: boolean;
  onPlay: () => void;
  onKeep: () => void;
  onOpen: () => void;
  onPass: () => void;
  onReject: (reason: RejectReason) => void;
  onReopen: () => void;
};

const removed = (d: Draft) => d.skips.reduce((sum, s) => sum + (s.endMs - s.startMs), 0) / 1000;

/** One suggested clip: what it says, why it was picked, and the review choices. */
export const DraftCard: React.FC<Props> = ({ draft: d, busy, playing, onPlay, onKeep, onOpen, onPass, onReject, onReopen }) => {
  const [rejecting, setRejecting] = useState(false);
  const length = (d.endMs - d.startMs) / 1000;
  const open = d.status === 'proposed';
  return (
    <article
      aria-label={d.title}
      style={{ border: `1px solid ${C.line}`, borderRadius: 6, padding: 10, display: 'flex', flexDirection: 'column', gap: 6, opacity: open || d.status === 'kept' ? 1 : 0.7 }}
    >
      <div className="row" style={{ alignItems: 'baseline', gap: 8 }}>
        <strong style={{ color: C.text, fontSize: 12, flex: 1 }}>{d.title}</strong>
        <span className="muted" style={{ fontVariantNumeric: 'tabular-nums' }}>
          {fmt(d.startMs / 1000)} · {fmt(length - removed(d))}
        </span>
      </div>
      <div style={{ color: C.dim, fontSize: 11, lineHeight: 1.45 }}>
        “{d.opening} … {d.closing}”
      </div>
      {d.rationale && <div style={{ fontSize: 11, lineHeight: 1.45 }}>{d.rationale}</div>}
      {d.skips.length > 0 && (
        <div className="muted">
          {d.skips.length} internal skip{d.skips.length === 1 ? '' : 's'} · {fmt(removed(d))} removed
        </div>
      )}
      {d.uncertainty && <div className="muted">Listen for: {d.uncertainty}</div>}
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        <button
          type="button"
          className="action quiet"
          aria-pressed={!!playing}
          title="Plays just this clip, without its skips, and stops at its last word"
          onClick={onPlay}
        >
          {playing ? 'Stop' : 'Play'}
        </button>
        {open && (
          <>
            <button className="action" disabled={busy} onClick={onKeep}>Keep</button>
            <button className="action quiet" disabled={busy} onClick={onPass} title="Not now. Doesn't count against the idea.">
              Pass
            </button>
            <button className="action quiet" disabled={busy} aria-expanded={rejecting} onClick={() => setRejecting(!rejecting)}>
              Reject
            </button>
          </>
        )}
        {d.status === 'kept' && <button className="action quiet" onClick={onOpen}>Open clip</button>}
        {(d.status === 'passed' || d.status === 'rejected') && (
          <>
            <span className="muted">
              {d.status === 'passed' ? 'Passed' : 'Rejected · ' + (REJECT_REASONS.find((r) => r.value === d.reason)?.label ?? 'no reason')}
            </span>
            <button className="action quiet" disabled={busy} onClick={onReopen}>Reopen</button>
          </>
        )}
        {d.status === 'kept' && <span className="muted">Kept · trim it on the timeline</span>}
      </div>
      {open && rejecting && (
        <div role="group" aria-label="Why reject" className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          {REJECT_REASONS.map((r) => (
            <button key={r.value} className="action quiet" disabled={busy} onClick={() => onReject(r.value)}>
              {r.label}
            </button>
          ))}
        </div>
      )}
    </article>
  );
};
