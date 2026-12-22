import React, { useCallback, useEffect, useRef, useState } from 'react';
import { joinAudioUrl, joinSourceTime, type Join } from '../../lib/joins';
import { InfoTip } from '../ui/InfoTip';

export type JoinStatus = 'loading' | 'playing' | 'error';
export interface CutPlayer {
  /** The cut (row key) now loading or playing, or null. */
  current: string | null;
  status: JoinStatus | null;
  play: (key: string) => void;
  /** Play these cuts in order, as listed. */
  playAll: (keys: string[]) => void;
  stop: () => void;
}

/**
 * Plays a second before and after a cut, rendered by the server exactly as
 * the export will sound (not the editor's playback). Cuts that touch are one
 * join in the export, so they sound the same; "Play all" plays that sound once.
 */
export function useCutPlayer(
  projectId: string | null,
  joins: Join[],
  joinOf: Map<string, number>,
  timeline: {
    /** A cut starts playing: show it (select it, pause the editor). */
    onStart: (key: string) => void;
    /** Where in the source the sound is now, to move the playhead with it. */
    onSourceTime: (sec: number) => void;
  },
): CutPlayer {
  const [current, setCurrent] = useState<string | null>(null);
  const [status, setStatus] = useState<JoinStatus | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const live = useRef({ joins, joinOf, timeline });
  live.current = { joins, joinOf, timeline };
  const frame = useRef(0);

  const stop = useCallback(() => {
    cancelAnimationFrame(frame.current);
    audio.current?.pause();
    audio.current = null;
    setCurrent(null);
    setStatus(null);
  }, []);
  useEffect(() => stop, [projectId, stop]);

  const run = useCallback((queue: string[]) => {
    const [key, ...rest] = queue;
    const join = key === undefined ? undefined : live.current.joins[live.current.joinOf.get(key) ?? -1];
    if (!projectId || !key || !join) { stop(); return; }
    audio.current?.pause();
    const a = new Audio(joinAudioUrl(projectId, join));
    audio.current = a;
    setCurrent(key);
    setStatus('loading');
    live.current.timeline.onStart(key);
    live.current.timeline.onSourceTime(joinSourceTime(join, 0));
    // Move the playhead with the sound, about 15 times a second.
    cancelAnimationFrame(frame.current);
    let last = 0;
    const follow = (now: number) => {
      if (audio.current !== a) return;
      if (!a.paused && now - last > 66) { last = now; live.current.timeline.onSourceTime(joinSourceTime(join, a.currentTime)); }
      frame.current = requestAnimationFrame(follow);
    };
    frame.current = requestAnimationFrame(follow);
    a.onplaying = () => { if (audio.current === a) setStatus('playing'); };
    a.onerror = () => { if (audio.current === a) setStatus('error'); };
    a.onended = () => {
      if (audio.current !== a) return;
      if (rest.length) window.setTimeout(() => { if (audio.current === a) run(rest); }, 400);
      else stop();
    };
    void a.play().catch(() => { if (audio.current === a) setStatus('error'); });
  }, [projectId, stop]);

  const playAll = useCallback((keys: string[]) => {
    // Skip a cut that sounds the same as the one before it (they touch).
    const { joinOf } = live.current;
    const queue = keys.filter((k, i) => joinOf.has(k) && (i === 0 || joinOf.get(k) !== joinOf.get(keys[i - 1])));
    run(queue);
  }, [run]);

  return { current, status, play: (key) => run([key]), playAll, stop };
}

const HELP = 'Press ▶ on a cut to hear a second before and after it, joined the way the export will sound. '
  + 'Normal playback in the editor doesn’t blend cuts yet, so judge them here. '
  + 'Cuts you kept (turned off) have nothing to hear. Cuts that touch are joined as one, so they sound the same.';

/** One fixed-height line above the cut list: Play all / Stop, what's playing, and a help tip. */
export const CutPlayerBar: React.FC<{
  player: CutPlayer;
  /** Keys of the playable cuts in the list, in order. */
  keys: string[];
  /** What the playing cut is, e.g. "silence at 13:44.50". */
  nowLabel: string | null;
}> = ({ player, keys, nowLabel }) => {
  const busy = player.current !== null;
  const text = player.status === 'error' ? 'Couldn’t play that cut. Try again.'
    : busy ? `${player.status === 'loading' ? 'Loading' : 'Playing'} ${nowLabel ?? 'cut'}`
    : 'Hear how your cuts will sound';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, height: 32 }}>
      <button
        className="action"
        style={{ width: 84, flexShrink: 0 }}
        disabled={!busy && keys.length === 0}
        onClick={() => (busy ? player.stop() : player.playAll(keys))}
      >
        {busy ? 'Stop' : 'Play all'}
      </button>
      <span className={busy ? undefined : 'muted'} style={{ flex: 1, minWidth: 0, fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {text}
      </span>
      <InfoTip text={HELP} />
    </div>
  );
};
