import React, { useState } from 'react';
import { StatusToast, type Toast } from '../StatusToast';
import { ProjectStatusPanel } from '../ProjectStatusPanel';
import { SaveConflictBanner } from '../SaveConflictBanner';
import { ErrorBoundary } from '../ErrorBoundary';
import { ShortcutsHelp } from '../ShortcutsHelp';
import { ExportContext, ExportStatus } from '../app/exportJob';
import type { ProjectMeta } from '../../lib/projectApi';
import { alertDialog, confirmDialog, promptDialog } from '../ui/Dialog';

/* The real feedback components, fed sample data. Fixed-position ones sit in a
   `.ds-stage` box: its transform makes position:fixed stay inside the box. */

const Caption: React.FC<{ children: React.ReactNode }> = ({ children }) => <p className="ds-caption">{children}</p>;

const SAMPLE_TOASTS: Toast[] = [
  { id: 1, type: 'info', message: 'Transcript ready: 383 caption lines.', sticky: true },
  { id: 2, type: 'success', message: 'Saved preset “Tight focus”.', sticky: true },
  { id: 3, type: 'progress', message: 'Analyzing audio for export…' },
  { id: 4, type: 'error', message: 'Export failed: not enough disk space. Free up 3 GB and try again.' },
];

export function ToastsSection() {
  const [toasts, setToasts] = useState(SAMPLE_TOASTS);
  return (
    <section className="ds-section" id="toasts">
      <h2>Toasts</h2>
      <p>Short messages in the bottom-right corner of the editor. Info and success fade on their own. Progress stays while work runs. Errors are the only red ones and stay until you close them.</p>
      <div className="ds-stage" style={{ height: 300 }}>
        <StatusToast toasts={toasts} onDismiss={(id) => setToasts((t) => t.filter((x) => x.id !== id))} />
      </div>
      <div className="row" style={{ marginBottom: 8 }}>
        <button className="action quiet" onClick={() => setToasts(SAMPLE_TOASTS)}>Show all again</button>
      </div>
      <Caption><code>{'<StatusToast>'}</code> · types <code>info</code>, <code>success</code>, <code>progress</code>, <code>error</code> · sent with <code>addToast(message, type)</code></Caption>
    </section>
  );
}

const job = (state: 'running' | 'complete' | 'error', extra: object) => ({
  start: async () => {}, cancel: () => {}, dismiss: () => {}, busy: state === 'running',
  job: { project: 'demo', label: 'Clip 1', total: 8233, done: 0, state, ...extra },
});

export function StatusSection() {
  const project = {} as ProjectMeta;
  return (
    <section className="ds-section" id="status">
      <h2>Status and progress</h2>
      <p>Lines that sit at the top of the inspector while something is happening. They stay calm: grey text, a small dot, a percentage.</p>
      <div className="ds-inspector" style={{ padding: 0, overflow: 'hidden' }}>
        <ExportContext.Provider value={job('running', { done: 3457 })}><ExportStatus /></ExportContext.Provider>
        <ExportContext.Provider value={job('complete', { done: 8233, result: '/demo/exports/clip-1' })}><ExportStatus /></ExportContext.Provider>
        <ExportContext.Provider value={job('error', { result: 'Encoder stopped: disk full' })}><ExportStatus /></ExportContext.Provider>
        <ProjectStatusPanel project={project} status={{ kind: 'progress', message: 'Compressing video…', detail: 'optimized-041e8df4.mp4', progress: 62 }} />
        <ProjectStatusPanel project={project} status={{ kind: 'error', message: 'Could not read the transcript file.' }} />
      </div>
      <Caption>Export job <code>{'<ExportStatus>'}</code> (running, complete, failed) · Project task <code>{'<ProjectStatusPanel>'}</code> (working, failed)</Caption>
    </section>
  );
}

const Crash: React.FC<{ armed: boolean }> = ({ armed }) => {
  if (armed) throw new Error('Cannot read properties of undefined (reading "words")');
  return null;
};

export function AlertsSection() {
  const [crashed, setCrashed] = useState(false);
  return (
    <section className="ds-section" id="alerts">
      <h2>Alerts</h2>
      <p>For problems that stop work. They take over part or all of the screen and say exactly what to do next.</p>
      <div className="ds-stage" style={{ height: 180 }}>
        <SaveConflictBanner />
      </div>
      <Caption>Out-of-date window <code>{'<SaveConflictBanner>'}</code>: shown when another window saved the project. Its Reload button really reloads this page.</Caption>
      <div className="ds-stage" style={{ height: 300 }}>
        {crashed ? (
          <ErrorBoundary key="crash"><Crash armed /></ErrorBoundary>
        ) : (
          <div style={{ height: '100%', display: 'grid', placeItems: 'center' }}>
            <button className="action" onClick={() => setCrashed(true)}>Show the crash screen</button>
          </div>
        )}
      </div>
      <div className="row" style={{ marginBottom: 8 }}>
        {crashed && <button className="action quiet" onClick={() => setCrashed(false)}>Reset</button>}
      </div>
      <Caption>Crash screen <code>{'<ErrorBoundary>'}</code>: replaces a black screen when something breaks. Not yet on the shared buttons (see Gaps).</Caption>
    </section>
  );
}

export function DialogsSection() {
  const [result, setResult] = useState('Nothing chosen yet.');
  const say = (text: string) => setResult(text);
  return (
    <section className="ds-section" id="dialogs">
      <h2>Dialogs</h2>
      <p>One window for every question CAST asks: confirm, rename, or report a problem. It dims the editor, pauses keyboard shortcuts, and closes with Escape. Risky actions get a red button, and the safe choice is selected first.</p>
      <div className="ds-specimen">
        <button className="action" onClick={() => void confirmDialog({ title: 'Reset 4 adjusted cuts?', message: 'Restores the original timing and turns back on every adjusted cut in Clip 1.', confirmLabel: 'Reset' }).then((ok) => say(ok ? 'Confirmed: Reset' : 'Cancelled'))}>
          Confirm
        </button>
        <button className="action danger" onClick={() => void confirmDialog({ title: 'Delete “Clip 1”?', message: 'Removes this clip from the project. Undo (Cmd+Z) brings it back.', confirmLabel: 'Delete clip', danger: true }).then((ok) => say(ok ? 'Confirmed: Delete' : 'Cancelled'))}>
          Risky confirm
        </button>
        <button className="action" onClick={() => void promptDialog({ title: 'Rename clip', label: 'Clip name', defaultValue: 'Clip 1', confirmLabel: 'Rename' }).then((name) => say(name ? `Renamed to “${name}”` : 'Cancelled'))}>
          Rename
        </button>
        <button className="action" onClick={() => void alertDialog({ title: 'Could not open the export folder', message: 'The folder was moved or deleted.' }).then(() => say('Closed'))}>
          Problem
        </button>
        <span className="muted push">{result}</span>
      </div>
      <Caption><code>confirmDialog()</code>, <code>promptDialog()</code> and <code>alertDialog()</code> from <code>ui/Dialog.tsx</code>. Each returns the answer.</Caption>
      <div className="ds-specimen">
        <button className="action" onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: '?', bubbles: true }))}>
          Open keyboard shortcuts
        </button>
        <span className="muted">or press ? anywhere</span>
      </div>
      <ShortcutsHelp />
      <Caption>Keyboard shortcuts <code>{'<ShortcutsHelp>'}</code>, a larger reading window.</Caption>
    </section>
  );
}
