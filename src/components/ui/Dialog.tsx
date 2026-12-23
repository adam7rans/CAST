import React, { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { announce } from './announce';

/**
 * CAST's dialog, in place of the browser's confirm / prompt / alert boxes.
 * Call `confirmDialog`, `promptDialog` or `alertDialog` from anywhere; they
 * return a promise. `<DialogHost />` (mounted once in main.tsx) shows them.
 */

interface Base {
  title: string; message?: React.ReactNode; confirmLabel?: string; cancelLabel?: string;
  /** Shown as a success toast once confirmed, so you see that it worked. Prompts get the typed value. */
  done?: string | ((value: string) => string);
}
export interface ConfirmOptions extends Base { danger?: boolean }
export interface PromptOptions extends Base { defaultValue?: string; label?: string }

type Request = { id: number } & (
  | { kind: 'confirm'; opts: ConfirmOptions; resolve: (ok: boolean) => void }
  | { kind: 'prompt'; opts: PromptOptions; resolve: (value: string | null) => void }
  | { kind: 'alert'; opts: Base; resolve: () => void });

let queue: Request[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
type NewRequest = Request extends infer R ? (R extends Request ? Omit<R, 'id'> : never) : never;
const push = (r: NewRequest) => { queue = [...queue, { ...r, id: nextId++ } as Request]; emit(); };
const shift = () => { queue = queue.slice(1); emit(); };

export const confirmDialog = (opts: ConfirmOptions) =>
  new Promise<boolean>((resolve) => push({ kind: 'confirm', opts, resolve }));
export const promptDialog = (opts: PromptOptions) =>
  new Promise<string | null>((resolve) => push({ kind: 'prompt', opts, resolve }));
export const alertDialog = (opts: Base) =>
  new Promise<void>((resolve) => push({ kind: 'alert', opts, resolve }));

export const DialogHost: React.FC = () => {
  const current = useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    () => queue[0],
  );
  return current ? <DialogView key={current.id} request={current} /> : null;
};

/** A prompt dialog drawn in place, for the design system page: no scrim, no focus grab, no answer. */
export const DialogPreview: React.FC<{ opts: PromptOptions }> = ({ opts }) => (
  <DialogView inline request={{ id: 0, kind: 'prompt', opts, resolve: () => {} }} />
);

const DialogView: React.FC<{ request: Request; inline?: boolean }> = ({ request, inline }) => {
  const { kind, opts } = request;
  const danger = kind === 'confirm' && !!(opts as ConfirmOptions).danger;
  const [value, setValue] = useState(kind === 'prompt' ? (opts as PromptOptions).defaultValue ?? '' : '');
  const box = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const returnTo = useRef<Element | null>(document.activeElement);
  const tabbed = useRef(false);

  const close = (ok: boolean) => {
    if (inline) return;
    const answer = value.trim();
    const done = opts.done;
    if (ok && done && kind !== 'alert' && (kind !== 'prompt' || answer)) announce(typeof done === 'function' ? done(answer) : done);
    if (request.kind === 'confirm') request.resolve(ok);
    else if (request.kind === 'prompt') request.resolve(ok ? value.trim() || null : null);
    else request.resolve();
    shift();
    (returnTo.current as HTMLElement | null)?.focus?.({ preventScroll: true });
  };

  // Text field first; for risky actions the safe button; otherwise the main button.
  useLayoutEffect(() => {
    if (inline) return;
    const el = box.current;
    const input = el?.querySelector('input');
    if (input) { input.focus(); input.select(); return; }
    el?.querySelector<HTMLButtonElement>(danger ? '[data-cancel]' : '[data-confirm]')?.focus();
  }, [danger, inline]);

  // Keep Tab inside the dialog while it is open.
  useEffect(() => {
    if (inline) return;
    const trap = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || !box.current) return;
      const items = Array.from(box.current.querySelectorAll<HTMLElement>('button, input'));
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', trap, true);
    return () => window.removeEventListener('keydown', trap, true);
  }, [inline]);

  const confirmLabel = opts.confirmLabel ?? (kind === 'alert' ? 'OK' : kind === 'prompt' ? 'Save' : 'Continue');
  return (
    <div className={inline ? undefined : 'dialog-scrim'} onMouseDown={(e) => { if (e.target === e.currentTarget) close(false); }}>
      <div
        ref={box}
        className="dialog"
        role={kind === 'alert' || danger ? 'alertdialog' : 'dialog'}
        // A still preview must not claim to be modal: that switches keyboard shortcuts off.
        aria-modal={inline ? undefined : true}
        aria-labelledby={titleId}
        onKeyDown={(e) => {
          if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(false); }
          // Space means play in CAST, so a reflex press must not answer the dialog.
          // It only presses a button the user moved to with Tab.
          if (e.key === 'Tab') tabbed.current = true;
          if (e.key === ' ' && e.target instanceof HTMLButtonElement && !tabbed.current) e.preventDefault();
        }}
        onKeyUp={(e) => {
          if (e.key === ' ' && e.target instanceof HTMLButtonElement && !tabbed.current) e.preventDefault();
        }}
      >
        <h2 id={titleId}>{opts.title}</h2>
        {opts.message && <p>{opts.message}</p>}
        <form
          onSubmit={(e) => { e.preventDefault(); close(true); }}
          style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}
        >
          {kind === 'prompt' && (
            <input
              aria-label={(opts as PromptOptions).label ?? opts.title}
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
          )}
          <div className="dialog-actions">
            {kind !== 'alert' && (
              <button type="button" data-cancel className="action quiet" onClick={() => close(false)}>
                {opts.cancelLabel ?? 'Cancel'}
              </button>
            )}
            <button type="submit" data-confirm className={'action ' + (danger ? 'danger-solid' : 'primary')}>
              {confirmLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
