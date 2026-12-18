import React from 'react';
import type { DraftState } from '../../lib/clipDrafts';

/** What Claude Code is doing, or why it couldn't, for the Find clips section. */
export const AutoFinderStatus: React.FC<{ auto: NonNullable<DraftState['auto']>; onToggle: (on: boolean) => void }> = ({ auto, onToggle }) => {
  const last = auto.last;
  let line: React.ReactNode = null;
  if (auto.running) line = <span role="status">Claude Code is reading the transcript and finding clips…</span>;
  else if (last?.state === 'done') line = <span role="status">{last.message}.</span>;
  else if (last?.state === 'signed-out')
    line = (
      <span role="alert">
        Claude Code on this Mac isn't signed in. Open Terminal, run <code>claude auth login</code> and sign in, then press Find clips.
      </span>
    );
  else if (last?.state === 'missing') line = <span role="alert">Claude Code isn't installed on this Mac. Use Copy for a chat instead.</span>;
  else if (last?.state === 'failed') line = <span role="alert">Couldn't find clips: {last.message}</span>;
  return (
    <>
      {line}
      <label className="row" style={{ gap: 6, alignItems: 'center' }}>
        <input type="checkbox" checked={auto.enabled} onChange={(e) => onToggle(e.target.checked)} />
        <span>Find clips automatically for new recordings</span>
      </label>
    </>
  );
};
