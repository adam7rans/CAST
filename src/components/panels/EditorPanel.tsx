import React from 'react';
import { formatGapKind, isMouthCutKey } from '../../lib/skipTypes';
import { SkipReasonRow } from './SkipReasonRow';
import { useReasonLabels } from '../../lib/skipReasonLabel';
import { TabBar } from '../Tabs';
import { Section, Slider } from '../Controls';
import { MouthSoundsSection } from './MouthSoundsSection';
import { FillerWordsSection } from './FillerWordsSection';
import { fmt } from '../timeline/timelineUtils';
import type { EditorPanelProps } from './EditorPanel.types';
import type { EditorSubTab } from '../../lib/constants';
import { NumberField } from '../ui/NumberField';


export const EditorPanel: React.FC<EditorPanelProps> = ({
  editorSubTab,
  setEditorSubTab,
  transcript, hasMedia,
  jumpCutGapMs, setJumpCutGapMs,
  jumpCutPaddingMs, setJumpCutPaddingMs,
  customCuts, customCutPaddingMs, setCustomCutPaddingMs,
  showSilenceGaps, setShowSilenceGaps,
  showFillerCuts, setShowFillerCuts,
  showManualCuts, setShowManualCuts,
  showMouthCuts, setShowMouthCuts,
  mouthDetectClasses, setMouthDetectClasses,
  fillerCategories, setFillerCategories,
  onDetectFillers, onClearFillerCuts,
  mouthDetecting, mouthDetectError, onDetectMouthSounds, onClearMouthCuts,
  pendingCustomCutStartMs,
  selectedGap, selectedGapDisabled, selectedGapHasOverride,
  onAdjustSelectedGap, onToggleSelectedGapDisabled, onResetSelectedGap, onRemoveSelectedCustomCut,
}) => {
  const reasonLabel = useReasonLabels();
  const selectedStartSec = selectedGap ? selectedGap.startMs / 1000 : 0;
  const selectedEndSec = selectedGap ? selectedGap.endMs / 1000 : 0;
  const fillerCuts = customCuts.filter((cut) => cut.key.startsWith('filler:') || cut.key.startsWith('stutter:'));
  const manualCuts = customCuts.filter((cut) => !cut.key.startsWith('filler:') && !cut.key.startsWith('stutter:') && !isMouthCutKey(cut.key));
  const mouthCuts = customCuts.filter((cut) => isMouthCutKey(cut.key));

  return (
    <>
      <TabBar<EditorSubTab>
        tabs={[
          { value: 'edits', label: 'Edits' },
          { value: 'cuts', label: 'Cuts' },
          { value: 'drafts', label: 'Drafts' },
          { value: 'taste', label: 'Taste' },
        ]}
        value={editorSubTab === 'mode' ? 'edits' : editorSubTab}
        onChange={setEditorSubTab}
        variant="sub"
      />

      {editorSubTab === 'cuts' || editorSubTab === 'drafts' || editorSubTab === 'taste' ? null /* rendered by SidebarContent */ : (
        <>
          <Section title="Skip silence" help="Skip pauses longer than the minimum gap. Trim keeps a little sound on each side." enabled={showSilenceGaps} onToggle={transcript ? setShowSilenceGaps : undefined}>
            <Slider
              label="Min gap (ms)"
              value={jumpCutGapMs}
              min={50}
              max={2000}
              step={50}
              ticks={[150, 300, 600, 1000]}
              onChange={(value) => setJumpCutGapMs(Math.max(50, Math.round(value)))}
            />
            <Slider
              label="Trim (ms)"
              value={jumpCutPaddingMs}
              min={0}
              max={1000}
              step={50}
              ticks={[100, 300, 600]}
              onChange={(value) => setJumpCutPaddingMs(Math.max(0, Math.round(value)))}
            />
          </Section>

          <FillerWordsSection
            hasTranscript={!!transcript}
            fillerCutCount={fillerCuts.length}
            customCutCount={customCuts.length}
            showFillerCuts={showFillerCuts}
            setShowFillerCuts={setShowFillerCuts}
            fillerCategories={fillerCategories}
            setFillerCategories={setFillerCategories}
            onDetectFillers={onDetectFillers}
            onClearFillerCuts={onClearFillerCuts}
            customPaddingMs={customCutPaddingMs}
            setCustomPaddingMs={setCustomCutPaddingMs}
          />

          <Section title={'Manual skips · ' + manualCuts.length} enabled={showManualCuts}
            help="Use Skip below the timeline or press C twice to mark the region. Escape cancels."
            onToggle={customCuts.length > 0 || hasMedia ? setShowManualCuts : undefined}>
            {pendingCustomCutStartMs !== null && <span>Started at {fmt(pendingCustomCutStartMs / 1000)}</span>}
          </Section>

          <MouthSoundsSection
            mouthCutCount={mouthCuts.length}
            hasMedia={hasMedia}
            showMouthCuts={showMouthCuts}
            setShowMouthCuts={setShowMouthCuts}
            mouthDetectClasses={mouthDetectClasses}
            setMouthDetectClasses={setMouthDetectClasses}
            mouthDetecting={mouthDetecting}
            mouthDetectError={mouthDetectError}
            onDetectMouthSounds={onDetectMouthSounds}
            onClearMouthCuts={onClearMouthCuts}
          />

          {selectedGap && <Section title="Selected cut">

                <div style={{ color: 'var(--muted)', fontSize: 12, lineHeight: 1.45 }}>
                  {formatGapKind(selectedGap)}
                  {selectedGap.label && !reasonLabel(selectedGap.key) ? ` · ${selectedGap.label}` : ''}
                  {reasonLabel(selectedGap.key) ? ` · ${reasonLabel(selectedGap.key)}` : ''}
                  {selectedGapDisabled ? ' · disabled' : ''}
                  {selectedGapHasOverride ? ' · edited' : ''}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 4, color: 'var(--muted)', fontSize: 11 }}>
                    Start sec
                    <NumberField icon="startMark" label="Start sec" value={selectedStartSec} min={0} step={0.01}
                      onChange={(sec) => onAdjustSelectedGap(Math.round(sec * 1000), selectedGap.endMs)} />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 4, color: 'var(--muted)', fontSize: 11 }}>
                    End sec
                    <NumberField icon="endMark" label="End sec" value={selectedEndSec} min={0} step={0.01}
                      onChange={(sec) => onAdjustSelectedGap(selectedGap.startMs, Math.round(sec * 1000))} />
                  </label>
                </div>
                <div style={{ color: 'var(--muted)', fontSize: 11 }}>
                  {fmt(selectedStartSec)} → {fmt(selectedEndSec)} ({((selectedGap.endMs - selectedGap.startMs) / 1000).toFixed(2)}s)
                </div>
                <SkipReasonRow gap={selectedGap} disabled={selectedGapDisabled} edited={selectedGapHasOverride} />
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button onClick={() => onToggleSelectedGapDisabled(selectedGap.key)} className="action">
                    {selectedGapDisabled ? 'Skip in video' : 'Keep in video'}
                  </button>
                  {selectedGapHasOverride && (
                    <button onClick={() => onResetSelectedGap(selectedGap.key)} className="action">
                      Reset edit
                    </button>
                  )}
                  {selectedGap.kind === 'custom' && (
                    <button onClick={() => onRemoveSelectedCustomCut(selectedGap.key)} className="action danger">
                      Delete custom skip
                    </button>
                  )}
                </div>
          </Section>}
        </>
      )}
    </>
  );
};
