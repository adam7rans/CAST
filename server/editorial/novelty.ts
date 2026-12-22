import fs from 'node:fs';
import { PROJECTS_DIR, readProject } from '../helpers.js';
import { loadTranscript, normalize, type TimedTranscript } from '../clipFinder/words.js';
import { recording } from './decisions.js';
import { transcriptVersion } from './transcriptVersion.js';
import type { Source } from './examples.js';

// Compare locally. No prior words, project identifiers or titles go in the
// request. Exact runs are a prompt to compare the idea, never an exclusion.
const WIDTH = 8;
function phrases(t: TimedTranscript, first: number, last: number, visit: (key: string, i: number) => void) {
  const words = t.words.slice(first, last + 1).map(w => normalize(w.text));
  for (let i = 0; i + WIDTH <= words.length; i++) {
    const run = words.slice(i, i + WIDTH);
    if (run.every(Boolean) && new Set(run).size >= 5) visit(run.join('\t'), i + first);
  }
}

export function comparePhrases(t: TimedTranscript, history: Iterable<{ source: Source; transcript: TimedTranscript }>) {
  const index = new Map<string, Set<string>>();
  for (const { source, transcript } of history) {
    for (const { verdict, words, textVersion } of source.proposals.values()) {
      if (!words || words[1] >= transcript.words.length || textVersion !== transcript.version || textVersion === t.version) continue;
      if (verdict !== 'kept' && verdict !== 'selection') continue;
      phrases(transcript, words[0], words[1], key => {
        const labels = index.get(key) ?? new Set();
        labels.add(verdict);
        index.set(key, labels);
      });
    }
  }
  if (!index.size) return [];
  const matches: { first: number; last: number; label: string }[] = [];
  phrases(t, 0, t.words.length - 1, (key, first) => {
    const labels = index.get(key);
    if (!labels) return;
    const label = labels.size > 1 ? 'mixed reviews' : labels.has('kept') ? 'kept' : 'rejected for the idea';
    const prev = matches.at(-1);
    if (prev && prev.last >= first && prev.label === label) prev.last = first + WIDTH - 1;
    else matches.push({ first, last: first + WIDTH - 1, label });
  });
  if (!matches.length) return [];
  const ranges = matches.sort((a, b) => (b.last - b.first) - (a.last - a.first)).slice(0, 3);
  return ['Wording overlaps previously reviewed drafts at words ' +
    ranges.map(m => m.first + '–' + m.last + ' (' + m.label + ')').join(', ') +
    '. Check for a fresh angle. Repeated wording alone says nothing about the value of the new idea.'];
}

// Keep transcript reads bounded even as the journal grows. Only the matching
// ranges are indexed, and one prior transcript is resident at a time.
export function priorProjects() {
  const projects = new Map<string, NonNullable<ReturnType<typeof readProject>>>();
  for (const dir of fs.readdirSync(PROJECTS_DIR, { withFileTypes: true })) {
    if (!dir.isDirectory() || !/^[a-z0-9][a-z0-9-]*$/.test(dir.name)) continue;
    try {
      const project = readProject(dir.name);
      if (project?.id === dir.name) projects.set(recording(project), project);
    } catch { /* A damaged older project should not block a request. */ }
  }

  // Some drafts predate timing fingerprints. Bridge those only if the
  // original request bytes AND the timing hash of the later save still match.
  function verifiedLegacy(key: string, version: string, timing: string) {
    const project = projects.get(key);
    try {
      return !!project && transcriptVersion(project) === timing && loadTranscript(project.id)?.version === version;
    } catch { return false; }
  }

  function* history(target: string, sources: Map<string, Source>) {
    let remaining = 12;
    for (const [key, source] of [...sources].reverse()) {
      if (key === target || ![...source.proposals.values()].some(p => ['kept', 'selection'].includes(p.verdict))) continue;
      const project = projects.get(key);
      if (!project) continue;
      if (!remaining--) return;
      try {
        const transcript = loadTranscript(project.id);
        if (transcript) yield { source, transcript };
      } catch { /* The transcript may have been archived. */ }
    }
  }
  return { verifiedLegacy, history };
}
