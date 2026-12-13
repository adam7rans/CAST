import React from 'react';

/**
 * Shown when this window's copy of the project is out of date: another window
 * or tab saved it after this one opened it. This window stops saving so it
 * can't undo those newer edits; reloading loads the newest version.
 */
export const SaveConflictBanner: React.FC = () => (
  <div
    role="alert"
    style={{
      position: 'fixed', top: 12, left: '50%', transform: 'translateX(-50%)', zIndex: 10000,
      maxWidth: 'calc(100vw - 32px)', display: 'flex', alignItems: 'center', gap: 12,
      background: 'var(--danger-bg)', border: '1px solid var(--danger)', color: 'var(--danger)',
      borderRadius: 6, padding: '10px 14px', fontSize: 12, boxShadow: '0 6px 24px rgba(0,0,0,0.5)',
    }}
  >
    <span>
      <strong style={{ color: 'var(--text)' }}>This window is out of date and has stopped saving.</strong>{' '}
      The project was saved from another CAST window or tab after this one opened it. Reload to get the newest version.
      Changes made here since then won't be kept.
    </span>
    <button
      onClick={() => window.location.reload()}
      style={{ background: 'var(--danger)', color: 'var(--on-text)', border: 'none', borderRadius: 4, padding: '6px 12px', fontWeight: 700, cursor: 'pointer', flexShrink: 0 }}
    >
      Reload
    </button>
  </div>
);
