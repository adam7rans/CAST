import { useEffect, useRef } from 'react';
import { shortcutsBlocked } from '../../lib/shortcutsBlocked';

interface Options {
  enabled: boolean;
  playheadSecond: number;
  pendingStartMs: number | null;
  onStart: (playheadMs: number) => void;
  onFinish: (playheadMs: number) => void;
  onCancel: () => void;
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
 * Manual skip hotkey: C marks the skip start at the playhead, C again marks the end
 * (same as Editor › Edits › Manual skip areas). Esc drops a started skip.
 */
export function useSkipHotkey(o: Options) {
  const latest = useRef(o);
  latest.current = o;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (shortcutsBlocked()) return;
      const cur = latest.current;
      if (!cur.enabled || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (isTextEntry(document.activeElement)) return;
      const ms = cur.playheadSecond * 1000;
      if (e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        if (cur.pendingStartMs === null) {
          cur.onStart(ms);
          cur.addToast(`Skip start @ ${fmt(cur.playheadSecond)}. Press C again to end it.`, 'info');
        } else if (Math.abs(ms - cur.pendingStartMs) < 20) {
          cur.addToast('Move the playhead before ending the skip.', 'error');
        } else {
          cur.onFinish(ms);
          const [a, b] = [cur.pendingStartMs, ms].sort((x, y) => x - y);
          cur.addToast(`Skip added ${fmt(a / 1000)} – ${fmt(b / 1000)}`, 'success');
        }
      } else if (e.key === 'Escape' && cur.pendingStartMs !== null) {
        cur.onCancel();
        cur.addToast('Skip cancelled', 'info');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
