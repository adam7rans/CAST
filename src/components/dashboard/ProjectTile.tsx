import React, { useState } from 'react';
import { C } from '../../lib/designTokens';
import { projectThumbnailUrl, type ProjectSummary } from '../../lib/projectApi.dashboard';
import { Icon } from '../ui/Icon';
import { formatBytes, formatDuration, formatRelative, projectFacts, type Fact } from './dashboardFormat';

// Grid and list follow REEL's library: every grid card is the same height and
// as wide as its video's shape, so rows wrap like masonry; hover dims the
// picture and shows a play mark. Nothing stays selected, and no lines divide items.

interface TileProps {
  project: ProjectSummary;
  onOpen: (id: string) => void;
  onDelete: (project: ProjectSummary) => void;
}

const FACT_COLORS: Record<NonNullable<Fact['tone']> | 'default', string> = {
  default: C.dim, muted: C.fainter, good: C.dim, warn: C.red,
};

/** Card and row are divs with role=button so the delete button isn't nested in another button. */
function activate(e: React.KeyboardEvent, run: () => void) {
  if (e.target !== e.currentTarget) return;
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); run(); }
}

export const FactChips: React.FC<{ project: ProjectSummary }> = ({ project }) => (
  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
    {projectFacts(project).map((fact) => {
      const color = FACT_COLORS[fact.tone ?? 'default'];
      return (
        <span key={fact.label} style={{
          fontSize: 10, lineHeight: '16px', padding: '0 6px', borderRadius: 4, whiteSpace: 'nowrap',
          color, background: `color-mix(in srgb, ${color} 8%, transparent)`, border: `1px solid color-mix(in srgb, ${color} 20%, transparent)`,
        }}>{fact.label}</span>
      );
    })}
  </div>
);

/** The video's own shape (width / height), kept sensible for odd sizes. */
export function projectAspect(p: ProjectSummary, min = 0.3, max = 4): number {
  const raw = p.width && p.height ? p.width / p.height : 16 / 9;
  return Math.min(Math.max(raw, min), max);
}

/** Status first (preparing, processing), otherwise when it was last edited. */
function subtitle(p: ProjectSummary): string {
  if (p.preparationLabel) return p.preparationLabel;
  if (p.processing) return p.linkedFrom ? 'Compressing' : 'Processing';
  if (!p.mediaType) return 'No media yet';
  return `Edited ${formatRelative(p.updatedAt || p.createdAt)}`;
}

const Thumb: React.FC<{ project: ProjectSummary; aspect: number; height?: number; children?: React.ReactNode }> = ({ project, aspect, height, children }) => {
  const [failed, setFailed] = useState(false);
  const url = projectThumbnailUrl(project);
  const placeholder: 'wave' | 'film' | 'plus' = project.mediaType === 'audio' ? 'wave' : project.mediaType ? 'film' : 'plus';
  return (
    <div className="cdash-thumb" data-flip={`t:${project.id}`} style={{ aspectRatio: String(aspect), height, width: height ? Math.round(height * aspect) : undefined }}>
      {url && !failed ? (
        <img src={url} alt="" loading="lazy" onError={() => setFailed(true)} />
      ) : (
        <Icon name={placeholder} size={height ? 18 : 26} color={C.fainter} />
      )}
      <span className="cdash-play" aria-hidden><Icon name="play" size={height ? 16 : 24} /></span>
      {children}
    </div>
  );
};

const DeleteButton: React.FC<{ project: ProjectSummary; onDelete: TileProps['onDelete'] }> = ({ project, onDelete }) => (
  <button
    type="button"
    className="cdash-del"
    title={`Delete ${project.name}`}
    aria-label={`Delete ${project.name}`}
    onClick={(e) => { e.stopPropagation(); onDelete(project); }}
  >
    <Icon name="trash" size={14} />
  </button>
);

const NewBadge: React.FC<{ project: ProjectSummary }> = ({ project }) =>
  project.isNew ? <span className="cdash-new">New</span> : null;

/** A grid card: `height` is the size slider's thumbnail height. */
export const ProjectCard: React.FC<TileProps & { height: number }> = ({ project, height, onOpen, onDelete }) => {
  const aspect = projectAspect(project);
  const duration = formatDuration(project.durationSec);
  return (
    <div
      role="button"
      tabIndex={0}
      className="cdash-card"
      style={{ width: `min(${Math.round(height * aspect)}px, 100%)` }}
      onClick={() => onOpen(project.id)}
      onKeyDown={(e) => activate(e, () => onOpen(project.id))}
      aria-label={`Open ${project.name}`}
      title={project.name}
    >
      <Thumb project={project} aspect={aspect}>
        {duration && <span className="cdash-duration">{duration}</span>}
        <DeleteButton project={project} onDelete={onDelete} />
      </Thumb>
      <div data-flip={`cg:${project.id}`} data-flip-move="" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div className="cdash-name"><span>{project.name}</span><NewBadge project={project} /></div>
        <div className="cdash-sub">{subtitle(project)}</div>
      </div>
    </div>
  );
};

const ROW_THUMB = 60;
const ROW_MAX_ASPECT = 16 / 9;

/** A list row: the thumbnail keeps the video's own shape, right-aligned in a
    column as wide as a 16:9 thumbnail, so titles line up and tall phone videos
    show as they are. */
export const ProjectRow: React.FC<TileProps> = ({ project, onOpen, onDelete }) => (
  <div
    role="button"
    tabIndex={0}
    className="cdash-row"
    onClick={() => onOpen(project.id)}
    onKeyDown={(e) => activate(e, () => onOpen(project.id))}
    aria-label={`Open ${project.name}`}
    title={project.name}
  >
    <div style={{ width: ROW_THUMB * ROW_MAX_ASPECT, flexShrink: 0, display: 'flex', justifyContent: 'flex-end' }}>
      <Thumb project={project} aspect={projectAspect(project, 0.3, ROW_MAX_ASPECT)} height={ROW_THUMB} />
    </div>
    <div data-flip={`cl:${project.id}`} style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 16 }}>
      <div className="cdash-name" style={{ flex: 1 }}><span>{project.name}</span><NewBadge project={project} /></div>
      {/* As wide as the date itself, so the space before it goes to the title first. */}
      <span className="cdash-meta cdash-wide">{subtitle(project)}</span>
      <span className="cdash-meta cdash-wide" style={{ width: 56 }}>{formatDuration(project.durationSec) ?? ''}</span>
      <span className="cdash-meta" style={{ width: 56 }}>{formatBytes(project.sizeBytes)}</span>
      <DeleteButton project={project} onDelete={onDelete} />
    </div>
  </div>
);
