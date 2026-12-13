import React, { createContext, useRef, useState } from 'react';
import { openExportFolder } from '../../lib/projectApi';
import type { SidebarPanelProps } from '../panels/SidebarPanel.types';
import { alertDialog } from '../ui/Dialog';

type Job = {
  project: string | null;
  label: string;
  done: number;
  total: number;
  state: 'running' | 'stopping' | 'cancelled' | 'complete' | 'error';
  result?: string;
  stage?: string;
};

export function useExportJob(p: SidebarPanelProps) {
  const [job, set] = useState<Job | null>(null);
  const controller = useRef<AbortController | null>(null);
  const start = async (label: string, total: number) => {
    if (controller.current) return;
    const ctrl = new AbortController();
    controller.current = ctrl;
    const current: Job = { project: p.activeProjectId, label, total, done: 0, state: 'running' };
    set(current);
    try {
      const result = await p.exportComposition(
        (done, count, stage) => set((prev) => prev && { ...prev, done, total: count, stage }),
        ctrl.signal,
      );
      set({ ...current, state: 'complete', result });
    } catch (e) {
      set({
        ...current,
        state: ctrl.signal.aborted ? 'cancelled' : 'error',
        result: e instanceof Error ? e.message : String(e),
      });
    } finally {
      controller.current = null;
    }
  };
  const cancel = () => {
    controller.current?.abort();
    set((prev) => prev && { ...prev, state: 'stopping' });
  };
  const busy = job?.state === 'running' || job?.state === 'stopping';
  return { start, cancel, busy, job: job?.project === p.activeProjectId ? job : null, dismiss: () => set(null) };
}

export const ExportContext = createContext<ReturnType<typeof useExportJob> | null>(null);

export function ExportStatus() {
  const value = React.useContext(ExportContext);
  if (!value?.job) return null;
  const { job, cancel, busy, dismiss } = value;
  const finishing = job.done >= job.total;
  return (
    <div className="export-status" role="status">
      <div className="row">
        <span className="truncate">{job.label}</span>
        {busy ? (
          <>
            <span className="muted">
              {job.state === 'stopping'
                ? 'Cancelling…'
                : finishing
                  ? 'Finishing…'
                  : job.done
                    ? Math.floor((job.done * 100) / job.total) + '%'
                    : job.stage ?? 'Preparing…'}
            </span>
            {!finishing && (
              <button className="push action" disabled={job.state === 'stopping'} onClick={cancel}>
                Cancel
              </button>
            )}
          </>
        ) : (
          <>
            {job.state === 'complete' && (
              <>
                <span>Complete</span>
                <button
                  className="action"
                  onClick={() => {
                    const [, project, , folder] = job.result!.split('/');
                    void openExportFolder(project, folder).catch((e) => alertDialog({ title: 'Could not open the export folder', message: e.message }));
                  }}
                >
                  Open folder
                </button>
              </>
            )}
            {job.state === 'cancelled' && <span>Cancelled</span>}
            <button className="push action quiet" onClick={dismiss}>
              Dismiss
            </button>
          </>
        )}
      </div>
      {busy && <progress aria-label="Export" max={job.total} value={job.done} style={{ width: '100%' }} />}
      {job.state === 'error' && (
        <span className="error" role="alert">
          {job.result}
        </span>
      )}
    </div>
  );
}
