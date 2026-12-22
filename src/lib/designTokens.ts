/*
 * Interface tokens for inline styles. Each value points at a CSS variable in
 * src/components/ui/tokens.css, so CSS classes and inline styles can't drift.
 * Media, caption and shader colors are project data, not tokens.
 * See docs/design-system.md.
 */
export const C = {
  bar: 'var(--base)',          // app canvas, header strips
  bg: 'var(--panel)',          // inspector, cards
  raise: 'var(--surface)',     // popovers, dialogs
  field: 'var(--raised)',      // inputs, buttons, chips
  chip: 'var(--raised)',
  hover: 'var(--hover)',
  selected: 'var(--selected)',
  line: 'var(--edge)',         // dividers
  line2: 'var(--line-strong)', // control borders
  line3: 'var(--line-strong)',
  text: 'var(--text)',
  dim: 'var(--muted)',
  faint: 'var(--muted)',
  fainter: 'var(--faint)',
  red: 'var(--danger)',
  redBg: 'var(--danger-bg)',
  redLine: 'var(--danger-line)',
  focus: 'var(--text)',
  onText: 'var(--on-text)',
  scrim: 'var(--scrim)',
  font: 'var(--font)',
  mono: 'var(--mono)',
} as const;

export const ACCENT = C.text;

/** Layout moves animated from JS (seconds). Timings follow REEL. Callers skip them under Reduce Motion. */
export const MOTION = {
  resize: 0.32, // cards and panels changing size
  view: 0.38,   // switching between grid and list
  snap: 'cubic-bezier(.22, 1, .36, 1)', // close to SwiftUI's .snappy
} as const;
