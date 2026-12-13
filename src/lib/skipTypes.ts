import type { CustomCut } from './fillerDetector';

/**
 * Shared skip-type taxonomy: every skip region belongs to exactly one type.
 *
 * - silence: auto-detected transcript gaps (`start|end` keys)
 * - filler:  transcript filler/stutter cuts (`filler:` / `stutter:` keys)
 * - manual:  hand-placed skips (`editorial:` / `custom:` keys)
 * - mouth:   detected mouth-sound skips (`mouth:` keys)
 */

export type SkipType = 'silence' | 'filler' | 'manual' | 'mouth';

export const SKIP_TYPE_META: Record<SkipType, { label: string }> = {
  silence: { label: 'Skip silence' },
  filler: { label: 'Filler cut' },
  manual: { label: 'Manual skip' },
  mouth: { label: 'Mouth sound' },
};

const CUSTOM_KEY_PREFIXES = ['custom:', 'filler:', 'stutter:', 'editorial:', 'mouth:'];
export const isCustomKey = (k: string) => CUSTOM_KEY_PREFIXES.some((p) => k.startsWith(p));
export const isFillerCutKey = (k: string) => k.startsWith('filler:') || k.startsWith('stutter:');

export function isMouthCutKey(key: string): boolean {
  return key.startsWith('mouth:');
}

export const isManualCutKey = (k: string) => isCustomKey(k) && !isFillerCutKey(k) && !isMouthCutKey(k);

export function skipTypeOfKey(key: string): SkipType {
  if (isMouthCutKey(key)) return 'mouth';
  if (key.startsWith('filler:') || key.startsWith('stutter:')) return 'filler';
  if (key.startsWith('editorial:') || key.startsWith('custom:')) return 'manual';
  // Auto-detected silence gaps use `start|end` keys.
  return 'silence';
}

export function skipTypeOfGap(gap: { kind?: 'silence' | 'custom'; key: string }): SkipType {
  if (gap.kind !== 'custom') return 'silence';
  return skipTypeOfKey(gap.key);
}

/** Mouth sounds offered for detection (must match MOUTH_TARGETS in server/mouthSoundDetect.ts). */
export const MOUTH_SOUND_CLASSES = ['Cough', 'Sneeze', 'Throat clearing', 'Sniff', 'Snort', 'Slurp'];

/** Deterministic key so re-running detection dedupes instead of duplicating. */
export function buildMouthCutKey(startMs: number, endMs: number, label: string): string {
  const r = (v: number) => Math.round(v / 10) * 10;
  const slug = label.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '') || 'sound';
  return `mouth:${r(startMs)}-${r(endMs)}-${slug}`;
}

/** Human label for a timeline gap, e.g. "mouth sound (cough)". */
export function formatGapKind(gap: { kind?: 'silence' | 'custom'; key: string; label?: string }): string {
  if (gap.kind !== 'custom') return 'silence gap';
  if (isMouthCutKey(gap.key)) return `mouth sound${gap.label ? ` (${gap.label})` : ''}`;
  if (gap.key.startsWith('filler:')) return 'filler cut';
  if (gap.key.startsWith('stutter:')) return 'stutter cut';
  if (gap.key.startsWith('editorial:')) return 'manual skip';
  return 'custom cut';
}

/** Merge new cuts into existing ones, deduping by key and sorting by start. */
export function mergeCutsByKey(prev: CustomCut[], cuts: CustomCut[]): CustomCut[] {
  const seen = new Set(prev.map((c) => c.key));
  const merged = [...prev];
  for (const c of cuts) {
    if (!seen.has(c.key)) {
      merged.push(c);
      seen.add(c.key);
    }
  }
  return merged.sort((a, b) => a.startMs - b.startMs);
}
