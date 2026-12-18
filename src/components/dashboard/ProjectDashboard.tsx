import React, { useCallback, useEffect, useRef, useState } from 'react';
import { C } from '../../lib/designTokens';
import { listProjectSummaries, type ProjectSummaries, type ProjectSummary } from '../../lib/projectApi.dashboard';
import type { DashboardControl } from '../app/useDashboard';
import { SNAPSHOT_SAVED_EVENT } from '../app/useProjectSnapshot';
import { Icon } from '../ui/Icon';
import { DeleteProjectDialog } from './DeleteProjectDialog';
import { DASHBOARD_CSS } from './dashboardStyles';
import { formatBytes } from './dashboardFormat';
import { NewProjectControl } from './NewProjectControl';
import { ProjectCard, ProjectRow } from './ProjectTile';
import { useFlip } from './useFlip';

type ViewMode = 'grid' | 'list';
const VIEW_KEY = 'cast.dashboard.view';

function readView(): ViewMode {
  try { return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid'; } catch { return 'grid'; }
}

// Grid thumbnail height, like REEL's size slider.
const SIZE_KEY = 'cast.dashboard.cardHeight';
const SIZE_MIN = 80, SIZE_MAX = 320, SIZE_DEFAULT = 160;
function readSize(): number {
  try {
    const stored = Number(localStorage.getItem(SIZE_KEY));
    return stored ? Math.min(Math.max(stored, SIZE_MIN), SIZE_MAX) : SIZE_DEFAULT;
  } catch { return SIZE_DEFAULT; }
}

export const ProjectDashboard: React.FC<{ control: DashboardControl }> = ({ control }) => {
  const [data, setData] = useState<ProjectSummaries | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [view, setView] = useState<ViewMode>(readView);
  const [cardHeight, setCardHeight] = useState(readSize);
  const scrollRef = useRef<HTMLDivElement>(null);
  const flip = useFlip(scrollRef);
  const [pendingDelete, setPendingDelete] = useState<ProjectSummary | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);

  const refresh = useCallback(() => {
    listProjectSummaries().then((next) => { setData(next); setLoadError(null); })
      .catch((err) => setLoadError(err instanceof Error ? err.message : 'Could not load projects'));
  }, []);
  useEffect(refresh, [refresh]);
  useEffect(() => {
    if (!data?.projects.some(p => p.processing)) return;
    const timer = setInterval(() => { if (!document.hidden) refresh(); }, 10000);
    return () => clearInterval(timer);
  }, [data, refresh]);
  useEffect(() => {
    window.addEventListener(SNAPSHOT_SAVED_EVENT, refresh);
    return () => window.removeEventListener(SNAPSHOT_SAVED_EVENT, refresh);
  }, [refresh]);

  const canClose = !!control.activeProjectId;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && canClose && !pendingDelete) control.close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canClose, pendingDelete, control]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  // Timings follow REEL: cards glide when resized, thumbnails travel between views.
  const chooseSize = (height: number) => {
    flip(0.32);
    setCardHeight(height);
    try { localStorage.setItem(SIZE_KEY, String(height)); } catch {}
  };

  const chooseView = (mode: ViewMode) => {
    if (mode === view) return;
    flip(0.38);
    setView(mode);
    try { localStorage.setItem(VIEW_KEY, mode); } catch {}
  };

  const open = async (id: string) => {
    if (opening) return;
    setOpening(id);
    try { await control.openProject(id); } finally { setOpening(null); }
  };

  const onDeleted = (project: ProjectSummary, freedBytes: number) => {
    setPendingDelete(null);
    setData((prev) => prev && { ...prev, projects: prev.projects.filter((p) => p.id !== project.id) });
    setNotice(`Deleted “${project.name}” — ${formatBytes(freedBytes)} freed`);
    control.handleDeleted(project.id);
    refresh();
  };

  const projects = data?.projects ?? [];
  const disk = data?.disk;
  const lowDisk = !!disk && disk.freeBytes !== null && disk.freeBytes < disk.reserveBytes;
  const tileProps = (p: ProjectSummary) => ({ project: p, onOpen: open, onDelete: setPendingDelete });

  return (
    <div className="cdash-root" aria-busy={!!opening}>
      <style>{DASHBOARD_CSS}</style>
      <header style={{
        display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: '9px 16px', minHeight: 49,
        borderBottom: `1px solid ${C.line}`, background: C.bg,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginRight: 'auto' }}>
          <span className="wordmark" aria-label="CAST"><i />CAST</span>
          <h1 className="title" tabIndex={-1}>Projects</h1>
          {data && <span style={{ fontSize: 12, color: C.faint }}>{projects.length}</span>}
        </div>
        {notice && <span role="status" style={{ fontSize: 12, color: C.dim }}>{notice}</span>}
        {disk && disk.freeBytes !== null && (lowDisk || view === 'list') && (
          <span
            title={lowDisk ? `Imports and processing need at least ${formatBytes(disk.reserveBytes)} free. Delete a project or free up space.` : 'Free space on this disk'}
            style={{ fontSize: 12, color: lowDisk ? C.red : C.faint, display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            {formatBytes(disk.freeBytes)} free{lowDisk ? ' (low)' : ''}
          </span>
        )}
        {view === 'grid' && (
          <input type="range" className="cdash-size" min={SIZE_MIN} max={SIZE_MAX} step={4} value={cardHeight}
            onChange={(e) => chooseSize(Number(e.target.value))} aria-label="Thumbnail size" title="Thumbnail size" />
        )}
        <div className="cdash-seg" role="group" aria-label="View">
          <button type="button" aria-pressed={view === 'grid'} onClick={() => chooseView('grid')} title="Grid view"><Icon name="grid" size={15} /></button>
          <button type="button" aria-pressed={view === 'list'} onClick={() => chooseView('list')} title="List view"><Icon name="list" size={15} /></button>
        </div>
        <NewProjectControl onCreate={control.createProject} />
        {canClose && <button className="action quiet" title="Close projects (Esc)" aria-label="Close projects" onClick={control.close}>
          <Icon name="close" size={17} />
        </button>}
      </header>

      <div className="cdash-scroll" ref={scrollRef}>
        {loadError && <div role="alert" style={{ color: C.red, fontSize: 13, marginBottom: 16 }}>{loadError}</div>}
        {!data && !loadError && <div style={{ color: C.faint, fontSize: 13 }}>Loading projects…</div>}
        {data && projects.length === 0 && (
          <div style={{ display: 'grid', placeItems: 'center', gap: 14, padding: '80px 0', color: C.faint, textAlign: 'center' }}>
            <Icon name="folder" size={36} color={C.fainter} />
            <div style={{ fontSize: 14, color: C.dim }}>No projects yet</div>
            <div style={{ fontSize: 12 }}>Create one, then add a video or audio file to it.</div>
            <NewProjectControl onCreate={control.createProject} />
          </div>
        )}
        {projects.length > 0 && view === 'grid' && (
          <div className="cdash-grid">{projects.map((p) => <ProjectCard key={p.id} {...tileProps(p)} height={cardHeight} />)}</div>
        )}
        {projects.length > 0 && view === 'list' && (
          <div className="cdash-list">
            {projects.map((p) => <ProjectRow key={p.id} {...tileProps(p)} />)}
          </div>
        )}
      </div>

      {pendingDelete && (
        <DeleteProjectDialog project={pendingDelete} onCancel={() => setPendingDelete(null)} onDeleted={onDeleted} />
      )}
    </div>
  );
};
