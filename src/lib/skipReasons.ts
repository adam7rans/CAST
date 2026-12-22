/**
 * Why a skip was added, turned off or resized. Shared by the editor (reason
 * chips) and the server (validation, editing history, Taste page counts).
 *
 * Each reason says which part of CAST learns from it:
 * - detection: what the detectors missed or wrongly flagged
 * - cleanup:   where cut edges should sit
 * - taste:     what you choose to leave out
 */

export type SkipEdit = 'added' | 'disabled' | 'resized';
export type LearnArea = 'detection' | 'cleanup' | 'taste';

export interface SkipReason {
  id: string;
  label: string;
  area: LearnArea;
}

export const SKIP_REASONS: Record<SkipEdit, SkipReason[]> = {
  added: [
    { id: 'missed-um', label: 'Missed um', area: 'detection' },
    { id: 'missed-sound', label: 'Missed cough or sound', area: 'detection' },
    { id: 'breath', label: 'Breath or lip sound', area: 'detection' },
    { id: 'bad-take', label: 'Bad take', area: 'taste' },
    { id: 'repeat', label: 'Repeated myself', area: 'taste' },
    { id: 'not-interesting', label: 'Not interesting', area: 'taste' },
    { id: 'other', label: 'Other', area: 'taste' },
  ],
  disabled: [
    { id: 'real-word', label: 'Real word, not filler', area: 'detection' },
    { id: 'false-alarm', label: 'Nothing there', area: 'detection' },
    { id: 'wanted-pause', label: 'I wanted that pause', area: 'taste' },
    { id: 'other', label: 'Other', area: 'taste' },
  ],
  resized: [
    { id: 'clipped-word', label: 'Cut into my word', area: 'cleanup' },
    { id: 'left-some', label: 'Left part of the sound', area: 'cleanup' },
    { id: 'gap-too-long', label: 'Pause still too long', area: 'cleanup' },
    { id: 'gap-too-short', label: 'Too tight', area: 'cleanup' },
    { id: 'other', label: 'Other', area: 'cleanup' },
  ],
};

export const SKIP_EDIT_QUESTION: Record<SkipEdit, string> = {
  added: 'Why this skip?',
  disabled: 'Why keep it?',
  resized: 'Why move it?',
};

export const isSkipEdit = (v: unknown): v is SkipEdit => v === 'added' || v === 'disabled' || v === 'resized';

export function findSkipReason(edit: SkipEdit, id: unknown): SkipReason | undefined {
  return SKIP_REASONS[edit].find((r) => r.id === id);
}

/** A labelled skip as stored per project. Ranges are source milliseconds. */
export interface SkipReasonRecord {
  edit: SkipEdit;
  reason: string;
  startMs: number;
  endMs: number;
  at: number;
}

/** Keys the editor uses for skips: silence `start|end`, or a prefixed custom key. */
export function isSkipKey(key: unknown): key is string {
  return typeof key === 'string' && key.length <= 160
    && (/^\d+\|\d+$/.test(key) || /^(custom|filler|stutter|editorial|mouth):[\w.:|-]+$/.test(key));
}
