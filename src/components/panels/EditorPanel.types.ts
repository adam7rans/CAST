import type React from 'react';
import type { TranscriptData } from '../../lib/transcript';
import type { CustomCut } from '../../lib/fillerDetector';
import type { EditorSubTab } from '../../lib/constants';

export type SkipGap = { startMs: number; endMs: number; key: string; kind?: 'silence' | 'custom'; label?: string };

export interface EditorPanelProps {
  editorSubTab: EditorSubTab;
  setEditorSubTab: React.Dispatch<React.SetStateAction<EditorSubTab>>;
  transcript: TranscriptData | null;
  hasMedia: boolean;
  jumpCutGapMs: number;
  setJumpCutGapMs: React.Dispatch<React.SetStateAction<number>>;
  jumpCutPaddingMs: number;
  setJumpCutPaddingMs: React.Dispatch<React.SetStateAction<number>>;
  customCuts: CustomCut[];
  customCutPaddingMs: number;
  setCustomCutPaddingMs: React.Dispatch<React.SetStateAction<number>>;
  showSilenceGaps: boolean;
  setShowSilenceGaps: React.Dispatch<React.SetStateAction<boolean>>;
  showFillerCuts: boolean;
  setShowFillerCuts: React.Dispatch<React.SetStateAction<boolean>>;
  showManualCuts: boolean;
  setShowManualCuts: React.Dispatch<React.SetStateAction<boolean>>;
  showMouthCuts: boolean;
  setShowMouthCuts: React.Dispatch<React.SetStateAction<boolean>>;
  mouthDetectClasses: string[];
  setMouthDetectClasses: React.Dispatch<React.SetStateAction<string[]>>;
  fillerCategories: import('../../lib/fillerDetector').FillerCategoryId[];
  setFillerCategories: React.Dispatch<React.SetStateAction<import('../../lib/fillerDetector').FillerCategoryId[]>>;
  onDetectFillers: () => void;
  onClearFillerCuts: () => void;
  mouthDetecting: boolean;
  mouthDetectError: string | null;
  onDetectMouthSounds: () => void;
  onClearMouthCuts: () => void;
  pendingCustomCutStartMs: number | null;
  selectedGap: SkipGap | null;
  selectedGapDisabled: boolean;
  selectedGapHasOverride: boolean;
  onAdjustSelectedGap: (startMs: number, endMs: number) => void;
  onToggleSelectedGapDisabled: (key: string) => void;
  onResetSelectedGap: (key: string) => void;
  onRemoveSelectedCustomCut: (key: string) => void;
}
