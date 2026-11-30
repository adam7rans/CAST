/**
 * Which saved revision of each project's settings this window is working from.
 *
 * Each save on the server bumps the project's saveRev. This window sends the
 * revision its copy is based on; if another window or tab saved since, the
 * server refuses (409) instead of letting this older copy undo those newer
 * edits. Reloading the project picks up the newest revision.
 */
const revs = new Map<string, number>();

export class SaveConflictError extends Error {
  constructor() {
    super('This project was saved from another window after this one opened it');
    this.name = 'SaveConflictError';
  }
}

export function rememberSettingsRev(projectId: string, rev: unknown) {
  revs.set(projectId, typeof rev === 'number' ? rev : 0);
}

/** The save payload with the revision it's based on (left out if the project wasn't loaded here). */
export function withBaseRev(projectId: string, payload: Record<string, any>): Record<string, any> {
  const baseRev = revs.get(projectId);
  return baseRev === undefined ? payload : { ...payload, baseRev };
}
