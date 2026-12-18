import type React from 'react';
import { useEffect } from 'react';
import { parseTranscript, type TranscriptData } from '../lib/transcript';
import {
  listProjects, getTranscript, openEventStream,
  type ProjectMeta,
} from '../lib/projectApi';
import type { ProjectTaskStatus } from '../lib/constants';
import type { Toast } from '../components/StatusToast';

export interface SSEDeps {
  activeProjectId: string | null;
  activeProjectIdRef: React.MutableRefObject<string | null>;
  setProjectStatus: (s: ProjectTaskStatus) => void;
  setTranscript: React.Dispatch<React.SetStateAction<TranscriptData | null>>;
  setTranscriptName: React.Dispatch<React.SetStateAction<string | null>>;
  setProjects: React.Dispatch<React.SetStateAction<ProjectMeta[]>>;
  addToast: (message: string, type?: Toast['type'], sticky?: boolean) => number;
  updateToast: (id: number, message: string, type: Toast['type']) => void;
  onPreparation: (id:string,event:import('../lib/preparation').PreparedUpdate) => boolean;
  onVideoOptimized?: (id: string) => void;
}

/** SSE stream for transcription progress. */
export function useSSEStream(deps: SSEDeps) {
  const { activeProjectId, activeProjectIdRef, setProjectStatus, setTranscript, setTranscriptName, setProjects, addToast, updateToast, onVideoOptimized } = deps;
  useEffect(() => {
    if (!activeProjectId) return;
    let progressToastId: number | null = null;
    let optimizationToastId: number | null = null;
    let gotTranscript = false;
    const loadTranscript = () => {
      gotTranscript = true;
      getTranscript(activeProjectId).then(data => {
        if (data && activeProjectIdRef.current === activeProjectId) {
          try { setTranscript(parseTranscript(data)); setTranscriptName('caption.json'); } catch {}
        } else gotTranscript = false;
      }).catch(() => { gotTranscript = false; });
    };
    const close = openEventStream(activeProjectId, (event) => {
      if (activeProjectIdRef.current !== activeProjectId) return;
      if (event.type === 'preparation') {
        const update = event as import('../lib/preparation').PreparedUpdate;
        const changed = deps.onPreparation(activeProjectId,update);
        const stage = update.preparation.stage;
        const failed = stage === 'partial' || stage === 'failed';
        if (changed && stage === 'queued') gotTranscript = false;
        // A reconnect may have missed the transcription's done event.
        if (changed && !gotTranscript && stage !== 'queued' && stage !== 'failed') loadTranscript();
        if (!changed && stage === 'ready') return;
        const kind = failed ? 'error' : stage === 'ready' ? 'success' : 'progress';
        setProjectStatus({kind,message:event.message});
        if (progressToastId) updateToast(progressToastId,event.message,kind);
        else if (changed) progressToastId = addToast(event.message,kind,kind==='progress');
        if (kind !== 'progress') progressToastId = null;
        return;
      }
      const statusKind: ProjectTaskStatus['kind'] =
        event.type === 'done' || event.type === 'caption_saved' || event.type === 'video_optimized' ? 'success' :
          event.type === 'error' || event.type === 'video_optimization_failed' ? 'error' :
            event.type === 'video_saved' || event.type === 'audio_extracted' ? 'success' : 'progress';
      setProjectStatus({
        kind: statusKind,
        message: event.message,
        detail: event.type === 'polling' && event.status ? event.status : undefined,
      });

      if (event.type === 'video_saved') {
        addToast(event.message, 'info');
      } else if (event.type === 'video_optimizing') {
        if (optimizationToastId) updateToast(optimizationToastId, event.message, 'progress');
        else optimizationToastId = addToast(event.message, 'progress', true);
      } else if (event.type === 'video_optimized') {
        if (optimizationToastId) updateToast(optimizationToastId, event.message, 'success');
        else addToast(event.message, 'success');
        optimizationToastId = null;
        onVideoOptimized?.(activeProjectId);
        listProjects().then(setProjects);
      } else if (event.type === 'video_optimization_skipped') {
        if (optimizationToastId) updateToast(optimizationToastId, event.message, 'info');
        else addToast(event.message, 'info');
        optimizationToastId = null;
      } else if (event.type === 'video_optimization_failed') {
        if (optimizationToastId) updateToast(optimizationToastId, event.message, 'error');
        else addToast(event.message, 'error');
        optimizationToastId = null;
      } else if (event.type === 'audio_extracting') {
        if (progressToastId) updateToast(progressToastId,event.message,'progress');
        else progressToastId = addToast(event.message, 'progress', true);
      } else if (event.type === 'audio_extracted') {
        if (progressToastId) updateToast(progressToastId, event.message, 'info');
        progressToastId = null;
      } else if (event.type === 'uploading' || event.type === 'submitted') {
        if (progressToastId) updateToast(progressToastId, event.message, 'progress');
        else progressToastId = addToast(event.message, 'progress', true);
      } else if (event.type === 'polling') {
        if (progressToastId) updateToast(progressToastId, event.message, 'progress');
        else progressToastId = addToast(event.message, 'progress', true);
      } else if (event.type === 'done') {
        if (progressToastId) updateToast(progressToastId, event.message, 'success');
        else addToast(event.message, 'success');
        progressToastId = null;
        loadTranscript();
        listProjects().then(setProjects);
      } else if (event.type === 'caption_saved') {
        addToast(event.message, 'success');
      } else if (event.type === 'error') {
        if (progressToastId) updateToast(progressToastId, `Error: ${event.message}`, 'error');
        else addToast(`Error: ${event.message}`, 'error');
        progressToastId = null;
      }
    });
    return () => {
      close();
      if (progressToastId) updateToast(progressToastId,'Preparation continues in the background','info');
      if (optimizationToastId) updateToast(optimizationToastId,'Compression continues in the background','info');
    };
  }, [activeProjectId]);
}

/**
 * Load project list on mount, auto-select from URL, and keep URL in sync
 * with the active project.
 */
export function useProjectRouting(
  activeProjectIdRef: React.MutableRefObject<string | null>,
  activeProjectId: string | null,
  setProjects: React.Dispatch<React.SetStateAction<ProjectMeta[]>>,
  handleSelectProject: (id: string) => Promise<void>,
) {
  useEffect(() => {
    listProjects().then(async (all) => {
      setProjects(all);
      // A recording that arrived from the phone since you last looked opens first.
      const unseen = await fetch('/api/phone-imports/unseen').then((r) => r.json()).catch(() => null);
      if (unseen?.id && all.some((p) => p.id === unseen.id)) {
        handleSelectProject(unseen.id);
        return;
      }
      const slug = decodeURIComponent(window.location.pathname.replace(/^\/+/, '').replace(/\/+$/, ''));
      if (!slug) return;
      const match = all.find((p) => p.id === slug);
      if (match) handleSelectProject(match.id);
      else {
        window.history.replaceState(null, '', '/');
      }
    });
    const onPop = () => {
      const slug = decodeURIComponent(window.location.pathname.replace(/^\/+/, '').replace(/\/+$/, ''));
      if (!slug) return;
      if (slug !== activeProjectIdRef.current) handleSelectProject(slug);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!activeProjectId) return;
    // Opening a phone recording clears its New badge.
    void fetch('/api/phone-imports/seen', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: activeProjectId }),
    }).catch(() => {});
    const target = `/${encodeURIComponent(activeProjectId)}`;
    if (window.location.pathname !== target) {
      window.history.replaceState(null, '', target);
    }
  }, [activeProjectId]);
}
