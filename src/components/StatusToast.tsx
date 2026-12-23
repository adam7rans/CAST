import React, { useEffect, useRef, useState } from 'react';
import { Icon } from './ui/Icon';

/** One icon per kind, so a message can be told apart without colour. */
const ICONS = { info: 'lines', success: 'checkbox', error: 'errorX' } as const;

export interface Toast {
  id: number;
  type: 'info' | 'success' | 'error' | 'progress';
  message: string;
  /** If true, won't auto-dismiss */
  sticky?: boolean;
  /** Technical text (a command's output) that Copy includes for an agent. */
  detail?: string;
}

interface Props {
  toasts: Toast[];
  onDismiss: (id: number) => void;
}

const ToastItem: React.FC<{ toast: Toast; onDismiss: () => void }> = ({ toast, onDismiss }) => {
  const c = toast.type === 'error'
    ? {bg:'var(--danger-bg)',border:'var(--danger-line)',text:'var(--danger)',icon:'var(--danger)'}
    : {bg:'var(--raised)',border:'var(--edge)',text:'var(--text)',icon:'var(--muted)'};
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [copied, setCopied] = useState(false);
  const copy = () => {
    const text = toast.detail ? `${toast.message}\n\n${toast.detail}` : toast.message;
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }).catch(() => {});
  };

  useEffect(() => {
    // Errors stay until closed (×) so a long message can be read in full.
    if (!toast.sticky && toast.type !== 'progress' && toast.type !== 'error') {
      timerRef.current = setTimeout(onDismiss, toast.type === 'success' ? 4000 : 6000);
    }
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [toast.id, toast.type, toast.sticky]);

  return (
    <div style={{
      background: c.bg,
      border: `1px solid ${c.border}`,
      borderRadius: 6,
      padding: '9px 12px',
      display: 'flex',
      alignItems: 'flex-start',
      gap: 10,
      boxShadow: 'var(--shadow)',
      minWidth: 260,
      maxWidth: 360,
      animation: 'toast-in var(--motion-fast) var(--ease)',
    }}>
      {toast.type === 'progress' ? (
        <div style={{ marginTop: 2, flexShrink: 0 }}>
          <svg width="14" height="14" viewBox="0 0 14 14" style={{ animation: 'spin 1s linear infinite', display: 'block' }}>
            <circle cx="7" cy="7" r="5.5" fill="none" stroke={c.icon} strokeWidth="1" strokeDasharray="20 14" />
          </svg>
        </div>
      ) : (
        // 20 units drawn at 14px, so this stroke width is one screen pixel.
        <Icon name={ICONS[toast.type]} size={14} strokeWidth={20 / 14} color={c.icon} style={{ marginTop: 2 }} />
      )}
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {/* Long text wraps and scrolls inside the box, and can be selected. */}
        <span style={{
          fontSize: 12, color: c.text, lineHeight: 1.5, overflowWrap: 'anywhere', userSelect: 'text',
          maxHeight: 160, overflowY: 'auto',
        }}>{toast.message}</span>
        {toast.type === 'error' && (
          <button type="button" className="toast-copy" onClick={copy}>
            <Icon name={copied ? 'check' : 'copy'} />
            {copied ? 'Copied' : toast.detail ? 'Copy error and details' : 'Copy error'}
          </button>
        )}
      </div>
      <button
        type="button"
        aria-label="Close"
        onClick={onDismiss}
        style={{
          background: 'none', border: 'none', color: c.text, cursor: 'pointer',
          opacity: 0.5, fontSize: 16, lineHeight: 1, padding: 0, marginTop: -1, flexShrink: 0,
        }}
      >×</button>
    </div>
  );
};

export const StatusToast: React.FC<Props> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;
  return (
    <>
      <style>{`
        @keyframes toast-in { from { opacity:0; transform:translateY(8px); } to { opacity:1; transform:translateY(0); } }
        @keyframes spin { from { transform:rotate(0deg); } to { transform:rotate(360deg); } }
      `}</style>
      <div style={{
        position: 'absolute', bottom: 16, right: 16,
        display: 'flex', flexDirection: 'column', gap: 8,
        zIndex: 200, pointerEvents: 'none',
      }}>
        {toasts.map(t => (
          <div key={t.id} style={{ pointerEvents: 'auto' }}>
            <ToastItem toast={t} onDismiss={() => onDismiss(t.id)} />
          </div>
        ))}
      </div>
    </>
  );
};
