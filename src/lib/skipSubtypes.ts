import { fillerCategoriesOfLabel, type FillerCategoryId } from './fillerDetector';
import { isFillerCutKey, isMouthCutKey } from './skipTypes';

/**
 * Sub-types inside the filler and mouth-sound skip types: each has its own
 * color on the timeline (the edge handles keep the type's color), and its chip
 * in the Editor switches its cuts on and off live.
 */
type Color = { hex: string; rgb: string };
const c = (hex: string): Color => {
  const n = parseInt(hex.slice(1), 16);
  return { hex, rgb: `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}` };
};

export const FILLER_COLORS: Record<FillerCategoryId, Color> = {
  interjection: c('#30d158'), // um / uh: the filler green
  like: c('#64d2ff'),
  hedge: c('#ffd60a'),
  phrase: c('#bf5af2'),
  stutter: c('#00c7be'),
};

/** Keyed by chip name (MOUTH_SOUND_CLASSES). */
export const MOUTH_COLORS: Record<string, Color> = {
  Cough: c('#ff6e82'), // the mouth-sound pink
  'Throat clearing': c('#ff453a'),
  Sneeze: c('#ff9f0a'),
  Sniff: c('#ac8e68'),
  Snort: c('#5e5ce6'),
  Slurp: c('#409cff'),
};

/** A mouth cut's label ("throat clearing", "slurp") → its chip name ("Throat clearing", "Slurp"). */
export function mouthChipOfLabel(label: string | undefined): string | null {
  if (!label) return null;
  const l = label.toLowerCase();
  return Object.keys(MOUTH_COLORS).find((chip) => chip.toLowerCase() === l) ?? null;
}

type GapLike = { key: string; kind?: 'silence' | 'custom'; label?: string };

/** The sub-type color for a gap, or null for types without sub-types. */
export function subtypeColor(g: GapLike): Color | null {
  if (g.kind !== 'custom') return null;
  if (isFillerCutKey(g.key)) {
    const cats = fillerCategoriesOfLabel(g.label);
    return cats.length ? FILLER_COLORS[cats[0]] : null;
  }
  if (isMouthCutKey(g.key)) {
    const chip = mouthChipOfLabel(g.label);
    return chip ? MOUTH_COLORS[chip] : null;
  }
  return null;
}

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
