import React from 'react';
import { FILLER_CATEGORIES } from '../../lib/fillerDetector';
import { Section, Slider } from '../Controls';
import type { FillerCategoryId } from '../../lib/fillerDetector';
import { confirmDialog } from '../ui/Dialog';

interface Props {
  hasTranscript: boolean;
  fillerCutCount: number;
  customCutCount: number;
  showFillerCuts: boolean;
  setShowFillerCuts: React.Dispatch<React.SetStateAction<boolean>>;
  fillerCategories: FillerCategoryId[];
  setFillerCategories: React.Dispatch<React.SetStateAction<FillerCategoryId[]>>;
  onDetectFillers: () => void;
  onClearFillerCuts: () => void;
  customPaddingMs: number;
  setCustomPaddingMs: React.Dispatch<React.SetStateAction<number>>;
}

export const FillerWordsSection: React.FC<Props> = ({
  hasTranscript, fillerCutCount, customCutCount,
  showFillerCuts, setShowFillerCuts,
  fillerCategories, setFillerCategories,
  onDetectFillers, onClearFillerCuts,
  customPaddingMs, setCustomPaddingMs,
}) => {
  const toggle = (id: FillerCategoryId) => {
    const on = fillerCategories.includes(id);
    if (on && fillerCategories.length === 1) return; // keep at least one selected
    setFillerCategories((prev) => (prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]));
  };

  return (
    <Section
      title="Skip filler words"
      help="Select which words to skip. Trim also affects manual and mouth sound cuts."
      enabled={showFillerCuts}
      onToggle={customCutCount > 0 || hasTranscript ? setShowFillerCuts : undefined}
    >
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        {FILLER_CATEGORIES.map((cat) => {
          const on = fillerCategories.includes(cat.id);
          const isLast = on && fillerCategories.length === 1;
          return (
            <button
              key={cat.id}
              onClick={() => toggle(cat.id)}
              title={isLast ? 'Keep at least one filler type selected' : `${cat.hint}\n${on ? 'Skipped' : 'Kept'}; click to ${on ? 'keep' : 'skip'} them.`}
              className="action quiet" aria-pressed={on}
            >
              {cat.label}
            </button>
          );
        })}
      </div>
      <div data-row="detect" style={{ display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap', alignItems: 'center' }}>
        <button
          onClick={onDetectFillers}
          disabled={!hasTranscript || fillerCategories.length === 0}
          className="action"
        >
          Detect fillers
        </button>
        <span style={{ color: 'var(--muted)', fontSize: 12 }}>
          {fillerCutCount > 0 ? `${fillerCutCount} filler skip${fillerCutCount === 1 ? '' : 's'}` : 'no filler skips yet'}
        </span>
        {fillerCutCount > 0 && (
          <button onClick={() => { void confirmDialog({ title: 'Clear filler cuts?', message: `Removes all ${fillerCutCount} filler cuts across this project. Manual and mouth-sound cuts stay. Undo (Cmd+Z) brings them back.`, confirmLabel: 'Clear filler cuts', danger: true, done: 'Filler cuts cleared.' }).then((ok) => ok && onClearFillerCuts()); }} className="action quiet">
            Clear filler cuts
          </button>
        )}
      </div>
      {customCutCount > 0 && (
        <Slider
          label="Trim (ms)"
          value={customPaddingMs}
          min={0}
          max={500}
          step={10}
          ticks={[50, 100, 200, 300]}
          onChange={(value: number) => setCustomPaddingMs(Math.max(0, Math.round(value)))}
        />
      )}
    </Section>
  );
};
