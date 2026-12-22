import React, { useEffect, useRef, useState } from 'react';
import { deleteProject, type ProjectSummary } from '../../lib/projectApi.dashboard';
import { formatBytes } from './dashboardFormat';

interface Props {
  project: ProjectSummary;
  onCancel: () => void;
  onDeleted: (project: ProjectSummary, freedBytes: number) => void;
}

function contents(p: ProjectSummary): string {
  const parts: string[] = [];
  if (p.mediaName && !p.linkedFrom) parts.push(`the ${p.mediaType === 'audio' ? 'audio' : 'video'} file (${p.mediaName})`);
  if (p.hasTranscript) parts.push('captions');
  if (p.musicTrackCount > 0) parts.push(`${p.musicTrackCount} music track${p.musicTrackCount === 1 ? '' : 's'}`);
  if (p.cutCount > 0) parts.push(`${p.cutCount} cuts`);
  if (p.exportCount > 0) parts.push(`${p.exportCount} export${p.exportCount === 1 ? '' : 's'}`);
  parts.push('all settings');
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0];
}

export const DeleteProjectDialog: React.FC<Props> = ({ project, onCancel, onDeleted }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => { cancelRef.current?.focus(); }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) { e.stopPropagation(); onCancel(); }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [busy, onCancel]);

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await deleteProject(project.id);
      onDeleted(project, result.freedBytes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
      setBusy(false);
    }
  };

  // Same window, scrim and buttons as ui/Dialog.tsx's confirmDialog. It stays
  // its own component so it can show "Deleting…" and a failure in place.
  return (
    <div className="dialog-scrim" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onCancel(); }}>
      <div
        className="dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="cdash-del-title"
        aria-describedby="cdash-del-body"
      >
        <h2 id="cdash-del-title">Delete “{project.name}”?</h2>
        <div id="cdash-del-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' }}>
          <p>This permanently removes the project folder from disk: {contents(project)}.</p>
          <p style={{ color: 'var(--text)' }}>Frees {formatBytes(project.sizeBytes)}. This can’t be undone.</p>
          {project.linkedFrom && <p>The original video in {project.linkedFrom} is not touched.</p>}
          {project.processing && <p style={{ color: 'var(--danger)' }}>Background processing for this project will be stopped.</p>}
        </div>
        {error && <p role="alert" style={{ color: 'var(--danger)' }}>{error}</p>}
        <div className="dialog-actions">
          <button ref={cancelRef} type="button" className="action quiet" onClick={onCancel} disabled={busy}>Cancel</button>
          <button type="button" className="action danger-solid" onClick={confirm} disabled={busy}>
            {busy ? 'Deleting…' : 'Delete project'}
          </button>
        </div>
      </div>
    </div>
  );
};
