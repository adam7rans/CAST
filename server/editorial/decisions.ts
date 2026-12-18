import { createHash } from 'node:crypto';
import { fillerCategoriesOfLabel, DEFAULT_FILLER_CATEGORIES } from '../../src/lib/fillerDetector.js';
import { MOUTH_SOUND_CLASSES } from '../../src/lib/skipTypes.js';
import { mouthChipOfLabel } from '../../src/lib/skipSubtypes.js';
import type { Project } from '../types.js';

type Data = Record<string, any>;
export const digest = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex');
export const recording = (p: Project) => digest([p.id, p.createdAt, p.importedAt ?? p.createdAt]);
export const ref = (id: unknown) => digest([id]).slice(0, 24);
const array = (v: unknown): any[] => (Array.isArray(v) ? v : []);
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const ms = (v: unknown) => (num(v) === null ? null : Math.round((v as number) * 1000));
const span = (v: Data) => [num(v?.startMs), num(v?.endMs)];
const seconds = (v: Data) => [ms(v?.startSecond), ms(v?.endSecond)];
const flags = (fields: string[], v: Data) =>
  Object.fromEntries(fields.map((k) => [k, typeof v?.[k] === 'boolean' ? v[k] : null]));
const numbers = (fields: string[], v: Data) => Object.fromEntries(fields.map((k) => [k, num(v?.[k])]));
const skips = ['enabled', 'showSilence', 'showFiller', 'showManual', 'showMouth'];
const categories = (allowed: readonly string[], selected: unknown) =>
  Array.isArray(selected) ? allowed.filter((v) => selected.includes(v)) : null;

// No passthrough of project text, captions, labels, asset paths or arbitrary keys.
// Ranges use source milliseconds even when the editor displays output time.
export function projectDecisions(s: Data) {
  const out: Data = {};
  const j = s.jumpCuts ?? {};
  const overrides = j.overrides ?? {};
  const disabled = j.disabled ?? {};
  const items = new Map<string, Data>();
  for (const cut of array(s.customCuts)) if (typeof cut?.key === 'string') items.set(cut.key, cut);
  for (const key of new Set([...items.keys(), ...Object.keys(overrides), ...Object.keys(disabled)])) {
    const cut = items.get(key);
    const label = typeof cut?.label === 'string' ? cut.label : undefined;
    const silence = /^(\d+)\|(\d+)$/.exec(key);
    const type = silence
      ? 'silence'
      : key.startsWith('filler:')
        ? 'filler'
        : key.startsWith('stutter:')
          ? 'stutter'
          : key.startsWith('mouth:')
            ? 'mouth'
            : 'manual';
    out[type + '/' + ref(key)] = {
      proposed: cut ? span(cut) : silence ? [Number(silence[1]), Number(silence[2])] : null,
      override: overrides[key] ? span(overrides[key]) : null,
      disabled: disabled[key] === true,
      category: type === 'mouth' ? mouthChipOfLabel(label) : type === 'filler' ? fillerCategoriesOfLabel(label) : null,
      fit: num(cut?.fitted),
    };
  }
  for (const clip of array(s.microTimelines)) if (clip?.id) out['clip/' + ref(clip.id)] = seconds(clip);
  for (const [id, chunk] of Object.entries(s.ui?.fullChunkOverrides ?? {}))
    out['part/' + ref(id)] = seconds(chunk as Data);
  for (const clip of array(s.musicTimelineClips))
    if (clip?.id)
      out['music/' + ref(clip.id)] = numbers(
        ['startSecond', 'durationSecond', 'fadeInSecond', 'fadeOutSecond', 'trackIndex'],
        clip,
      );
  for (const [id, edit] of Object.entries<Data>(s.captionClipEdits ?? {})) {
    out['caption/' + ref(id)] = {
      hidden: array(edit?.hiddenWords).map((w) => [num(w?.start), num(w?.end)]),
      end: num(edit?.maxWordEndMs),
    };
  }
  out.skipSettings = {
    ...flags(skips, j),
    ...numbers(['gapMs', 'paddingMs', 'customPaddingMs'], j),
    filler: categories(DEFAULT_FILLER_CATEGORIES, j.fillerCategories),
    mouth: categories(MOUTH_SOUND_CLASSES, j.mouthClasses),
  };
  out.presentation = {
    ...flags(['background', 'video', 'captions', 'music'], s.layers),
    ...flags(['cropToGuide'], s),
    guide: s.activeGuide ? ref(s.activeGuide) : null,
    captionMode: ['line', 'word'].includes(s.captionMode) ? s.captionMode : null,
    ...numbers(
      [
        'lineFontSize',
        'wordFontSize',
        'fontWeight',
        'letterSpacing',
        'lineHeight',
        'horizontalPosition',
        'verticalPosition',
        'lineMaxWidth',
      ],
      s.captionStyle,
    ),
  };
  return out;
}

export type Snapshot = ReturnType<typeof projectDecisions>;
export function differences(before: Snapshot, after: Snapshot) {
  const changes = [];
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const from = before[key] ?? null;
    const to = after[key] ?? null;
    if (JSON.stringify(from) !== JSON.stringify(to)) changes.push({ key, from, to });
  }
  return changes;
}

export function exportOutcome(m: Data) {
  return {
    ...numbers(['width', 'height', 'fps'], m),
    start: ms(m.startTime),
    duration: ms(m.baseDuration ?? m.duration),
    kept: array(m.keptSegments).map((v) => [ms(v?.srcStart), ms(v?.srcEnd)]),
    layers: flags(['video', 'background', 'captions', 'music'], m.layers),
  };
}
