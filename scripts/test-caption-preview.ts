process.env.CAST_AUTO_CLIPS = 'off'; // never start the real Claude Code from a test
// Run with node --import tsx scripts/test-caption-preview.ts
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { useAppDerivedState } from '../src/components/app/useAppDerivedState';
import { DEFAULT_EXPORT } from '../src/lib/types';

const words = ['before', 'hidden', 'kept', 'cut', 'after'].map((text, index) => ({
  text, start: index * 1000, end: index * 1000 + 500,
}));
const transcript = { utterances: [{ start: 0, end: 4500, speaker: null, words }] };
const clip = { id: 'draft', name: 'Draft', startSecond: 1, endSecond: 4, color: '#fff' };

function Check({ time }: { time: number }) {
  const { previewTranscript, effectiveTranscript, activeExportParams } = useAppDerivedState({
    transcript, playheadSecond: time, editorMode: 'clips', microTimelines: [clip],
    selectedClipId: clip.id, captionClipEdits: { draft: { hiddenWords: [words[1]] } },
    selectedFullSegmentId: null, setSelectedFullSegmentId: () => {}, fullChunkOverrides: {},
    jumpCutsEnabled: true, jumpCutGapDisabled: {}, jumpCutGaps: [], selectedGapKey: null,
    jumpCutGapsEffective: [{ key: 'skip', startMs: 3000, endMs: 3500 }],
    baseExportParams: DEFAULT_EXPORT, videoInfo: null, audioInfo: null, previewSize: { w: 640, h: 360 },
  });
  assert.deepEqual(effectiveTranscript?.utterances[0]?.words, [words[2]]);
  assert.equal(activeExportParams.startSecond, 1);
  assert.equal(activeExportParams.endSecond, 4);
  assert.equal(previewTranscript, time < 1 || time > 4 ? transcript : effectiveTranscript);
  return null;
}

for (const time of [0.2, 1, 2.2, 3.2, 4, 4.2]) {
  renderToStaticMarkup(createElement(Check, { time }));
}
console.log('Caption preview follows the playhead. Clip edits and export boundaries are preserved.');
