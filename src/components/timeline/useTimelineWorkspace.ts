import { useEffect, useRef, useState } from 'react';
import { clamp, MIN_VIEW_SEC, type PreviewTimelineProps } from './timelineUtils';

type Position = { s: number; e: number; time: number; follow: boolean };
export type TrackMode = 'auto' | 'both' | 'hidden';

function readPosition(key: string): Position | undefined {
  try {
    const p = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (p && [p.s, p.e, p.time].every(Number.isFinite) && p.e > p.s) return p;
  } catch {}
}

// PreviewTimeline remounts when the source changes, after its metadata arrives.
export function useTimelineWorkspace(p: PreviewTimelineProps, duration: number) {
  const viewKey = 'cast.view.' + p.projectId + '.' + p.mediaKey;
  const laneKey = 'cast.tracks.' + p.projectId;
  const [tracks, setTracks] = useState<TrackMode>(() => {
    try {
      const mode = localStorage.getItem(laneKey);
      if (mode === 'auto' || mode === 'both' || mode === 'hidden') return mode;
    } catch {}
    return p.legacyTracksVisible === false ? 'hidden' : 'auto';
  });
  const lanes = ([0, 1] as const).filter(
    (n) => tracks === 'both' || (tracks === 'auto' && p.musicTimelineClips?.some((c) => c.trackIndex === n)),
  );
  const [initial] = useState<Position>(() => {
    const stored = p.mediaKey && readPosition(viewKey);
    if (stored && stored.s >= 0 && stored.s < duration && stored.e <= duration + 0.1) return stored;
    const clip = p.microTimelines.find((c) => c.id === p.selectedId);
    if (!clip) return { s: 0, e: duration, time: p.playhead, follow: true };
    const pad = (clip.endSecond - clip.startSecond) * 0.1;
    return {
      s: Math.max(0, clip.startSecond - pad),
      e: Math.min(duration, clip.endSecond + pad),
      time: clip.startSecond,
      follow: true,
    };
  });
  const [view, setView] = useState({ s: initial.s, e: initial.e });
  const [followPlayhead, setFollowPlayhead] = useState(initial.follow);
  const position = useRef(initial);
  useEffect(() => {
    setView((prev) => (prev.s < duration && prev.e <= duration ? prev : { s: 0, e: duration }));
  }, [duration]);
  useEffect(() => {
    if (!p.mediaKey || !p.projectId) return;
    if (Math.abs(initial.time - p.playhead) > 0.001) p.onPlayheadChange(clamp(initial.time, 0, p.duration));
    const save = () => {
      try {
        localStorage.setItem(viewKey, JSON.stringify(position.current));
      } catch {}
    };
    window.addEventListener('pagehide', save);
    return () => {
      window.removeEventListener('pagehide', save);
      save();
    };
  }, [viewKey]);
  useEffect(() => {
    if (view.e - view.s >= MIN_VIEW_SEC) position.current = { ...view, time: p.playhead, follow: followPlayhead };
  }, [view, p.playhead, followPlayhead]);
  useEffect(() => {
    if (p.projectId && p.mediaKey) {
      try {
        localStorage.setItem(laneKey, tracks);
      } catch {}
    }
  }, [laneKey, p.mediaKey, tracks]);
  return { view, setView, followPlayhead, setFollowPlayhead, lanes, tracks, setTracks };
}
