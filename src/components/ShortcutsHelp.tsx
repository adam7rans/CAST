import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import './shortcuts.css';
import { Icon } from './ui/Icon';
import { shortcutsBlocked } from '../lib/shortcutsBlocked';

/**
 * Keyboard shortcuts window, opened with Shift + ? (like Gmail).
 * Keep this list in step with the key handlers: usePlayback (playback),
 * usePreviewTimelineState / useTimelineGestures (timeline), useClipHotkey (clips),
 * useSkipHotkey and useWordSelection (cuts), useJumpCuts (Delete), useAppUndoRedo (undo).
 */
/* `keys` is what's printed on one keycap: a space between keys that go together, "/" between alternatives. */
const GROUPS: Array<{ title: string; items: [keys: string, what: string][] }> = [
  { title: 'While a video plays', items: [
    ['space', 'Play or pause (or click the video)'],
    ['← →', 'Back or forward 5 s; tap again quickly for 15 s, then 30 s'],
    [', .', 'Slower or faster'],
    ['m', 'Mute or unmute'],
    ['f', 'Full-screen preview, and back'],
  ] },
  { title: 'Timeline', items: [
    ['= −', 'Zoom in or out'],
    ['pinch', 'Zoom around the cursor (or ⌘ + scroll)'],
    ['swipe', 'Pan along the timeline (or scroll)'],
    ['drag', 'Drag the playhead to scrub and hear the audio'],
  ] },
  { title: 'Clips', items: [
    ['i', 'Mark a clip start; press again to move it'],
    ['o', 'Mark the end and add the clip'],
    ['esc', 'Cancel a started clip'],
  ] },
  { title: 'Cuts', items: [
    ['c', 'Start a skip; press again to end it'],
    ['s', 'Skip the selected words'],
    ['delete', 'Turn the selected cut off or back on'],
    ['esc', 'Cancel a started skip, or clear the word selection'],
  ] },
  { title: 'Editing and app', items: [
    ['⌘ z', 'Undo'],
    ['⇧ ⌘ z', 'Redo'],
    ['⇧ ?', 'Show or hide these shortcuts'],
    ['esc', 'Close a window, or leave Projects'],
  ] },
];

const isTyping = (el: Element | null) => {
  const e = el as HTMLElement | null;
  if (!e) return false;
  if (e.isContentEditable || e.tagName === 'TEXTAREA' || e.tagName === 'SELECT') return true;
  return e.tagName === 'INPUT' && !['range', 'checkbox', 'radio', 'button', 'color', 'file'].includes((e as HTMLInputElement).type);
};

export const ShortcutsHelp: React.FC = () => {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Only checked while closed: this window is itself modal, and must still hear Escape.
      if (!open && shortcutsBlocked()) return;
      // "?" on any layout; Shift + the "/" key as a fallback where "?" isn't reported directly.
      const question = e.key === '?' || (e.shiftKey && (e.key === '/' || e.code === 'Slash'));
      if (question && !e.metaKey && !e.ctrlKey && !e.altKey && !isTyping(document.activeElement)) {
        e.preventDefault();
        setOpen((v) => !v);
      } else if (e.key === 'Escape' && open) {
        e.stopImmediatePropagation();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open]);

  if (!open) return null;
  // Drawn on the body, so no page or panel styles reach into it.
  return createPortal(
    <div role="presentation" className="keys-scrim" onClick={() => setOpen(false)}>
      <div role="dialog" aria-modal="true" aria-label="Keyboard shortcuts" className="keys" onClick={(e) => e.stopPropagation()}>
        <div className="keys-head">
          <h2>Keyboard shortcuts</h2>
          <button type="button" className="action quiet" autoFocus onClick={() => setOpen(false)} aria-label="Close"><Icon name="close" /></button>
        </div>
        <div className="keys-columns">
          {GROUPS.map((group) => (
            <section key={group.title}>
              <h3>{group.title}</h3>
              <dl>
                {group.items.map(([keys, what]) => (
                  <React.Fragment key={keys + what}>
                    <dt><kbd>{keys}</kbd></dt>
                    <dd>{what}</dd>
                  </React.Fragment>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
};
