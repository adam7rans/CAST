/**
 * True while something covers the editor: the project library or a dialog.
 * Every global keyboard shortcut checks this first, so keys like Space, C, I,
 * O or Delete can't act on the editor hidden behind it.
 */
export function shortcutsBlocked(): boolean {
  return !!document.querySelector('.cdash-root, [aria-modal="true"]');
}
