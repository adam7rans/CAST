import { SKIP_EDIT_QUESTION, SKIP_REASONS, type SkipEdit } from '../../lib/skipReasons';
import { isManualCutKey } from '../../lib/skipTypes';
import { setSkipReason, useSkipReasons } from '../../lib/skipReasonsStore';

type Props = {
  gap: { key: string; startMs: number; endMs: number };
  disabled: boolean;
  edited: boolean;
};

/** Which edit the selected skip carries, if any: a detected cut you haven't touched has none. */
function editOf(key: string, disabled: boolean, edited: boolean): SkipEdit | null {
  if (disabled) return 'disabled';
  if (edited) return 'resized';
  if (isManualCutKey(key)) return 'added';
  return null;
}

/** Reason chips for the selected skip. Tap the chosen one again to clear it. */
export function SkipReasonRow({ gap, disabled, edited }: Props) {
  const { reasons } = useSkipReasons();
  const edit = editOf(gap.key, disabled, edited);
  if (!edit) return null;
  const saved = reasons[gap.key];
  const current = saved?.edit === edit ? saved.reason : null;
  const target = { key: gap.key, edit, startMs: gap.startMs, endMs: gap.endMs };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <span style={{ color: 'var(--muted)', fontSize: 11 }}>{SKIP_EDIT_QUESTION[edit]}</span>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {SKIP_REASONS[edit].map((r) => (
          <button key={r.id} className={current === r.id ? 'action active' : 'action'} aria-pressed={current === r.id}
            style={{ fontSize: 11, padding: '2px 8px', ...(current === r.id ? { outline: '1px solid var(--accent, #8ab4f8)' } : {}) }}
            onClick={() => void setSkipReason(target, current === r.id ? null : r.id)}>
            {r.label}
          </button>
        ))}
      </div>
    </div>
  );
}
