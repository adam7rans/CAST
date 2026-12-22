import { useEffect } from 'react';
import { SKIP_EDIT_QUESTION, SKIP_REASONS } from '../../lib/skipReasons';
import { setSkipReason, showReasonPrompt, useSkipReasons } from '../../lib/skipReasonsStore';
import { shortcutsBlocked } from '../../lib/shortcutsBlocked';

const HIDE_AFTER_MS = 12_000;

/**
 * One row of reason chips under the preview, right after you add, turn off or
 * resize a skip. Tap a chip or press its number; ignoring it is fine.
 */
export function SkipReasonPrompt() {
  const { prompt, error } = useSkipReasons();

  useEffect(() => {
    if (!prompt) return;
    const timer = window.setTimeout(() => showReasonPrompt(null), HIDE_AFTER_MS);
    const choices = SKIP_REASONS[prompt.edit];
    const onKey = (e: KeyboardEvent) => {
      if (shortcutsBlocked() || e.metaKey || e.ctrlKey || e.altKey) return;
      const ae = document.activeElement;
      if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || (ae as HTMLElement).isContentEditable)) return;
      if (e.key === 'Escape') { showReasonPrompt(null); return; }
      const n = Number(e.key);
      if (!Number.isInteger(n) || n < 1 || n > choices.length) return;
      e.preventDefault();
      e.stopPropagation();
      void setSkipReason(prompt, choices[n - 1].id);
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [prompt]);

  if (!prompt && !error) return null;
  return (
    <div className="skip-reason-prompt" role="group" aria-label="Reason for this skip"
      style={{
        display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap',
        padding: '6px 12px', borderTop: '1px solid var(--border, rgba(255,255,255,0.08))',
        fontSize: 12, background: 'var(--panel, transparent)',
      }}>
      {error && !prompt && <span style={{ color: 'var(--danger, #e66)' }}>{error}</span>}
      {prompt && (
        <>
          <span style={{ color: 'var(--muted)', marginRight: 4 }}>{SKIP_EDIT_QUESTION[prompt.edit]}</span>
          {SKIP_REASONS[prompt.edit].map((r, i) => (
            <button key={r.id} className="action" style={{ fontSize: 12, padding: '2px 8px' }}
              onClick={() => void setSkipReason(prompt, r.id)}>
              <span style={{ color: 'var(--muted)', marginRight: 5 }}>{i + 1}</span>{r.label}
            </button>
          ))}
          <button className="action" aria-label="Skip the reason" title="Skip (Esc)"
            style={{ fontSize: 12, padding: '2px 8px', marginLeft: 'auto' }}
            onClick={() => showReasonPrompt(null)}>
            Not now
          </button>
        </>
      )}
    </div>
  );
}
