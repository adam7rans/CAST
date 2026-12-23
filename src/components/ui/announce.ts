// A success message after something finished, shown as a toast by whichever
// page is listening (the editor's useToasts, or the design system page).
export const TOAST_EVENT = 'cast:toast';

export const announce = (message: string) =>
  window.dispatchEvent(new CustomEvent(TOAST_EVENT, { detail: { message, type: 'success' } }));
