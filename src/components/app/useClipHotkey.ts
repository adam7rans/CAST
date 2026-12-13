import { useEffect, useRef } from 'react';
import { shortcutsBlocked } from '../../lib/shortcutsBlocked';

interface Options {
  enabled: boolean;
  playheadSecond: number;
  pendingStartSecond: number | null;
  /** Undefined when the editor isn't in Clips mode. */
  onStart?: () => void;
  onEnd?: () => void;
  onCancel?: () => void;
  addToast: (message: string, type?: 'info' | 'success' | 'error' | 'progress') => number;
}

const fmt = (sec: number) => {
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
};

function isTextEntry(el: Element | null): boolean {
  const ae = el as HTMLElement | null;
  if (!ae) return false;
  if (ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT' || ae.isContentEditable) return true;
  return ae.tagName === 'INPUT' && !['range', 'checkbox', 'radio', 'button', 'color', 'file'].includes((ae as HTMLInputElement).type);
}

/**
 * Clip hotkeys, the In/Out keys of most video editors: I marks the clip start
 * at the playhead (again to move it), O marks the end and adds the clip, Esc
 * drops a started clip. Same as the timeline's "+ Start" / "+ End" buttons.
 */
export function useClipHotkey(o: Options) {
  const latest = useRef(o);
  latest.current = o;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (shortcutsBlocked()) return;
      const cur = latest.current;
      if (!cur.enabled || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (isTextEntry(document.activeElement)) return;
      const key = e.key.toLowerCase();
      if (key === 'i' || key === 'o') {
        e.preventDefault();
        if (!cur.onStart || !cur.onEnd) {
          cur.addToast('Choose Clips in Export to create clips.', 'error');
          return;
        }
        if (key === 'i') {
          cur.onStart();
          cur.addToast(`Clip start @ ${fmt(cur.playheadSecond)}. Press O at the end.`, 'info');
        } else if (cur.pendingStartSecond === null) {
          cur.addToast('Press I to mark the clip start first.', 'error');
        } else if (Math.abs(cur.playheadSecond - cur.pendingStartSecond) < 0.1) {
          cur.addToast('Move the playhead before ending the clip.', 'error');
        } else {
          const [a, b] = [cur.pendingStartSecond, cur.playheadSecond].sort((x, y) => x - y);
          cur.onEnd();
          cur.addToast(`Clip added ${fmt(a)} – ${fmt(b)}`, 'success');
        }
      } else if (e.key === 'Escape' && cur.pendingStartSecond !== null && cur.onCancel) {
        cur.onCancel();
        cur.addToast('Clip cancelled', 'info');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
