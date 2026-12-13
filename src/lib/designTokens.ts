/* Interface palette. Media, caption, and shader colors are project data. */
export const C = {
  bg: '#191a1c', // panel base
  bar: '#101112', // bars / header strips
  raise: '#212224', // slight raise
  field: '#292a2d', // inputs, selects, raised chips
  chip: '#292a2d', // inactive chips/buttons
  line: '#35373a', // hairline dividers
  line2: '#404145', // control borders
  line3: '#616267', // stronger dividers
  text: '#f2f2f2',
  dim: '#c4c6ca',
  faint: '#b0b2b6',
  fainter: '#96989c',
  red: '#ff918c',
  focus: '#eeeeee',
  font: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
} as const;

export const ACCENT = C.text;

/** Convert a #hex color to an rgba() string at the given alpha. */
export function ALPHA(hex: string, a: number): string {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}
