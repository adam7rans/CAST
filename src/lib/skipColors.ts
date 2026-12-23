import { skipTypeOfGap } from './skipTypes';

/**
 * One colour per kind of skip, so a glance at the timeline (and later the
 * phone's review strip) says what each cut is removing. The AI's skips inside
 * a suggested clip are kept apart from the owner's own, even though both are
 * stored as manual skips. Colours live in tokens.css / light.css as -rgb
 * triplets, so they follow the theme.
 */
export type SkipColorKind = 'filler' | 'mouth' | 'silence' | 'manual' | 'draft';

export const SKIP_COLOR_ORDER: SkipColorKind[] = ['filler', 'mouth', 'silence', 'manual', 'draft'];

export const SKIP_COLOR_META: Record<SkipColorKind, { label: string; rgbVar: string }> = {
  filler: { label: 'Filler words', rgbVar: '--skip-filler-rgb' },
  mouth: { label: 'Mouth sounds', rgbVar: '--skip-mouth-rgb' },
  silence: { label: 'Silences', rgbVar: '--skip-silence-rgb' },
  manual: { label: 'Your skips', rgbVar: '--skip-manual-rgb' },
  draft: { label: 'AI clip skips', rgbVar: '--skip-draft-rgb' },
};

/** Skips that came from accepting a suggested clip (see draftCuts in clipDrafts.ts). */
export const isDraftSkipKey = (key: string) => key.startsWith('editorial:draft-');

export function skipColorKind(gap: { key: string; kind?: 'silence' | 'custom' }): SkipColorKind {
  if (gap.kind === 'custom' && isDraftSkipKey(gap.key)) return 'draft';
  return skipTypeOfGap(gap);
}

/** `rgba(var(--skip-…-rgb), alpha)` for a kind. */
export const skipRgba = (kind: SkipColorKind, alpha = 1) => `rgba(var(${SKIP_COLOR_META[kind].rgbVar}),${alpha})`;
