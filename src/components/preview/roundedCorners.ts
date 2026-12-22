import { useSyncExternalStore } from 'react';

// How the preview is shown, not part of a project or its export.
const KEY = 'cast.preview.rounded';
const listeners = new Set<() => void>();
function read() {
  try { return localStorage.getItem(KEY) === '1'; } catch { return false; }
}
let rounded = read();

export function setRoundedCorners(next: boolean) {
  rounded = next;
  try { localStorage.setItem(KEY, next ? '1' : '0'); } catch { /* This window only. */ }
  listeners.forEach((listener) => listener());
}

export function useRoundedCorners() {
  return useSyncExternalStore(
    (listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    () => rounded,
  );
}
