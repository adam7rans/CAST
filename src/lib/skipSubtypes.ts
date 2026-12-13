import { fillerCategoriesOfLabel } from './fillerDetector';
import { MOUTH_SOUND_CLASSES, isFillerCutKey, isMouthCutKey } from './skipTypes';

/** A mouth cut's label ("throat clearing", "slurp") → its chip name ("Throat clearing", "Slurp"). */
export function mouthChipOfLabel(label: string | undefined): string | null {
  if (!label) return null;
  const l = label.toLowerCase();
  return MOUTH_SOUND_CLASSES.find((chip) => chip.toLowerCase() === l) ?? null;
}

type GapLike = { key: string; kind?: 'silence' | 'custom'; label?: string };

/**
 * Is this cut's sub-type switched on? A filler cut needs every category in its
 * label on (older saves can hold "like + i mean"); a mouth cut needs its chip.
 * Cuts without a recognised sub-type are always on.
 */
export function subtypeEnabled(g: GapLike, fillerOn: readonly string[], mouthOn: readonly string[]): boolean {
  if (g.kind !== 'custom') return true;
  if (isFillerCutKey(g.key)) {
    const cats = fillerCategoriesOfLabel(g.label);
    return cats.every((cat) => fillerOn.includes(cat));
  }
  if (isMouthCutKey(g.key)) {
    const chip = mouthChipOfLabel(g.label);
    return !chip || mouthOn.includes(chip);
  }
  return true;
}
