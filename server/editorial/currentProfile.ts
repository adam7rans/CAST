import fs from 'node:fs';
import { readProject } from '../helpers.js';
import { comparePhrases, priorProjects } from './novelty.js';
import type { TimedTranscript } from '../clipFinder/words.js';
import { recording } from './decisions.js';
import { logPath, readEntries } from './journal.js';
import { editorProfile } from './profile.js';
import type { EditorProfile } from '../../src/lib/editorProfile.js';

// Draft review polls while the agent runs. Reuse the last result until the
// journal changes. A damaged history must never block the ordinary clip finder.
let cached: { key: string; profile: EditorProfile } | undefined;
export function currentProfile(id: string, transcript: TimedTranscript | null, refresh = false) {
  try {
    const project = readProject(id);
    if (!project) return;
    const target = recording(project);
    const stat = fs.statSync(logPath, { throwIfNoEntry: false });
    const key = [target, transcript?.version, stat?.ino, stat?.size, stat?.mtimeMs].join('/');
    if (!refresh && cached?.key === key) return cached.profile;
    const { history, verifiedLegacy } = priorProjects();
    const profile = editorProfile(readEntries(), target, {
      verifiedLegacy,
      compare: sources => transcript ? comparePhrases(transcript, history(target, sources)) : [],
    });
    cached = { key, profile };
    return profile;
  } catch {
    return undefined;
  }
}
