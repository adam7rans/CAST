import React, { useEffect, useState } from 'react';
import { C } from '../lib/designTokens';
import { shortcutsBlocked } from '../lib/shortcutsBlocked';

/**
 * Keyboard shortcuts window, opened with Shift + ? (like Gmail).
 * Keep this list in step with the key handlers: usePlayback (playback),
 * usePreviewTimelineState / useTimelineGestures (timeline), useClipHotkey (clips),
 * useSkipHotkey and useWordSelection (cuts), useJumpCuts (Delete), useAppUndoRedo (undo).
 */
type Shortcut = { keys: string[][]; what: string };
const GROUPS: Array<{ title: string; items: Shortcut[] }> = [
  {
    title: 'Playback',
    items: [
      { keys: [['Space']], what: 'Play / pause' },
      { keys: [['←'], ['→']], what: 'Jump back / forward 5 s (tap again quickly for 15 s, then 30 s)' },
      { keys: [[','], ['.']], what: 'Slower / faster playback' },
      { keys: [['M']], what: 'Mute / unmute' },
      { keys: [['F']], what: 'Full-screen preview (F again to exit)' },
      { keys: [['Click video']], what: 'Play / pause' },
    ],
  },
  {
    title: 'Timeline',
    items: [
      { keys: [['='], ['-']], what: 'Zoom in / out' },
      { keys: [['Pinch'], ['⌘', 'scroll']], what: 'Zoom around the cursor' },
      { keys: [['Two-finger swipe'], ['Scroll']], what: 'Pan' },
      { keys: [['Drag playhead']], what: 'Scrub: hear the audio forward or backward' },
    ],
  },
  {
    title: 'Clips',
    items: [
      { keys: [['I']], what: 'Mark a clip start at the playhead (press again to move it)' },
      { keys: [['O']], what: 'Mark the clip end and add the clip' },
      { keys: [['Esc']], what: 'Cancel a started clip' },
    ],
  },
  {
    title: 'Cuts',
    items: [
      { keys: [['C']], what: 'Start a skip at the playhead; press C again to end it' },
      { keys: [['S']], what: 'Skip the words selected in the words track' },
      { keys: [['Esc']], what: 'Cancel a started skip / clear the word selection' },
      { keys: [['Delete']], what: 'Turn the selected cut off or back on' },
    ],
  },
  {
    title: 'Editing & app',
    items: [
      { keys: [['⌘', 'Z']], what: 'Undo' },
      { keys: [['⌘', '⇧', 'Z']], what: 'Redo' },
      { keys: [['⇧', '?']], what: 'Show these shortcuts' },
      { keys: [['Esc']], what: 'Close a window, or go back to the open project from Projects' },
    ],
  },
];

const isTyping = (el: Element | null) => {
  const e = el as HTMLElement | null;
  if (!e) return false;
  if (e.isContentEditable || e.tagName === 'TEXTAREA' || e.tagName === 'SELECT') return true;
  return e.tagName === 'INPUT' && !['range', 'checkbox', 'radio', 'button', 'color', 'file'].includes((e as HTMLInputElement).type);
};

const Key: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <kbd style={{
    display: 'inline-block', minWidth: 22, padding: '2px 7px', borderRadius: 5, textAlign: 'center',
    border: `1px solid ${C.line3}`, borderBottomWidth: 2, background: C.chip, color: C.text,
    fontFamily: 'inherit', fontSize: 11, whiteSpace: 'nowrap',
  }}>{children}</kbd>
);

export const ShortcutsHelp: React.FC = () => {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (shortcutsBlocked()) return;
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
  return (
    <div
      role="presentation"
      onClick={() => setOpen(false)}
      style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'var(--scrim)', display: 'grid', placeItems: 'center', padding: 16 }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Keyboard shortcuts"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(820px, 100%)', maxHeight: '86vh', overflowY: 'auto', background: 'var(--surface)',
          border: `1px solid ${C.line3}`, borderRadius: 12, padding: '18px 22px 22px', color: C.text,
          fontFamily: C.font, boxShadow: '0 24px 60px #000c',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 14 }}>
          <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>Keyboard shortcuts</h2>
          <span style={{ marginLeft: 12, fontSize: 11, color: C.faint }}>Shift + ? to open or close</span>
          <button
            onClick={() => setOpen(false)}
            aria-label="Close"
            style={{ marginLeft: 'auto', background: 'transparent', border: 'none', color: C.dim, fontSize: 18, cursor: 'pointer', lineHeight: 1 }}
          >×</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '18px 28px' }}>
          {GROUPS.map((group) => (
            <section key={group.title}>
              <h3 style={{ margin: '0 0 8px', fontSize: 10, letterSpacing: 1, textTransform: 'uppercase', color: C.faint, fontWeight: 600 }}>{group.title}</h3>
              {group.items.map((item) => (
                <div key={item.what} style={{ display: 'grid', gridTemplateColumns: '150px 1fr', gap: 12, alignItems: 'baseline', padding: '5px 0', borderBottom: `1px solid ${C.line}` }}>
                  <span style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 4 }}>
                    {item.keys.map((combo, i) => (
                      <React.Fragment key={i}>
                        {i > 0 && <span style={{ color: C.fainter, fontSize: 10 }}>/</span>}
                        {combo.map((k) => <Key key={k}>{k}</Key>)}
                      </React.Fragment>
                    ))}
                  </span>
                  <span style={{ fontSize: 12, color: C.dim, lineHeight: 1.5 }}>{item.what}</span>
                </div>
              ))}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
};
