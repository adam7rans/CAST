import type { ProjectData, ProjectMeta } from './projectApi.types';
import { BASE, fetchJson } from './projectApi.shared';
import { rememberSettingsRev, SaveConflictError, withBaseRev } from './settingsRev';

export async function listProjects(): Promise<ProjectMeta[]> {
  const res = await fetch(`${BASE}/projects`);
  if (!res.ok) return [];
  return res.json();
}

export async function createProject(name: string): Promise<{ id: string; name: string }> {
  return fetchJson(`${BASE}/projects`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name }),
  }, 'Failed to create project');
}

export async function getProject(id: string): Promise<ProjectData> {
  return fetchJson(`${BASE}/projects/${id}`, undefined, 'Project not found');
}

export interface SaveSettingsResult {
  ok: boolean;
  preservedCustomCuts?: boolean;
  preservedCount?: number;
  saveRev?: number;
}

export interface MouthSoundRegion {
  startMs: number;
  endMs: number;
  label: string;
  score?: number;
}

export interface QualityTestSource {
  exportId: string;
  name: string;
  size: number;
  /** The clip's length; test start times are inside it. */
  durationSec?: number;
}

export interface QualityTestResult {
  key: string;
  label: string;
  detail: string;
  file: string;
  sizeBytes: number;
  gbPerHour: number;
  ssim: number | null;
}

export async function listQualityTestSources(id: string): Promise<{ sources: QualityTestSource[] }> {
  return fetchJson(`${BASE}/projects/${id}/quality-tests/sources`, undefined, 'Failed to list test sources');
}

export async function runQualityTests(
  id: string,
  opts: { name?: string; offsetSec?: number; lengthSec?: number },
): Promise<{ exportId: string; folder: string; source: { name: string; offsetSec: number; lengthSec: number }; results: QualityTestResult[] }> {
  return fetchJson(`${BASE}/projects/${id}/quality-tests`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(opts),
  }, 'Quality test failed');
}

export async function detectMouthSounds(id: string, classes?: string[]): Promise<{ regions: MouthSoundRegion[] }> {
  return fetchJson<{ regions: MouthSoundRegion[] }>(`${BASE}/projects/${id}/mouth-sounds`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(classes ? { classes } : {}),
  }, 'Mouth-sound analysis failed');
}

/** How far the running sound analysis has got (null when none is running). */
export async function mouthSoundProgress(id: string): Promise<{ done: number; total: number } | null> {
  return fetchJson<{ done: number; total: number } | null>(`${BASE}/projects/${id}/mouth-sounds/progress`, {}, 'Progress check failed');
}

/** Saves run one after another per project, so each sends the revision the previous one left. */
const saveQueues = new Map<string, Promise<unknown>>();

export function saveSettings(id: string, settings: Record<string, any>): Promise<SaveSettingsResult> {
  const run = (saveQueues.get(id) ?? Promise.resolve()).catch(() => {}).then(async () => {
    const res = await fetch(`${BASE}/projects/${id}/settings`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(withBaseRev(id, settings)),
    });
    if (res.status === 409) throw new SaveConflictError();
    if (!res.ok) throw new Error('Failed to save settings');
    const out = await res.json() as SaveSettingsResult;
    rememberSettingsRev(id, out.saveRev);
    return out;
  });
  saveQueues.set(id, run);
  return run;
}
