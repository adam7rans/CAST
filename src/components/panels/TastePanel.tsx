import { useEffect, useState } from 'react';
import { SKIP_REASONS } from '../../lib/skipReasons';
import { getTaste, useSkipReasons } from '../../lib/skipReasonsStore';
import type { TasteSection, TasteSummary } from '../../lib/taste';

const LABELS: Record<string, string> = Object.fromEntries(
  Object.values(SKIP_REASONS).flat().map((r) => [r.id, r.label]),
);

/**
 * What CAST is learning from your edits, across every recording: how many
 * labelled examples each part has, and how close it is to a trained model
 * being worth testing. Counts only; the evidence view comes later.
 */
export function TastePanel() {
  const [data, setData] = useState<TasteSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { reasons } = useSkipReasons();

  useEffect(() => {
    let live = true;
    getTaste()
      .then((d) => { if (live) { setData(d); setError(null); } })
      .catch(() => { if (live) setError("Couldn't read your editing history."); });
    return () => { live = false; };
  }, [reasons]);

  if (error) return <p style={{ color: 'var(--muted)', fontSize: 12, padding: '8px 12px' }}>{error}</p>;
  if (!data) return <p style={{ color: 'var(--muted)', fontSize: 12, padding: '8px 12px' }}>Loading…</p>;
  const taste = Object.entries(data.taste).sort((a, b) => b[1] - a[1]);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '8px 12px' }}>
      <p style={{ color: 'var(--muted)', fontSize: 12, lineHeight: 1.5, margin: 0 }}>
        Every reason you give is a labelled example. Each part below learns from a different kind.
        When one fills up, CAST can test a small model trained on your choices against the simple rules it uses now.
      </p>
      {data.sections.map((s) => <Section key={s.id} s={s} />)}
      <div style={{ fontSize: 12 }}>
        <div style={{ fontWeight: 500, marginBottom: 4 }}>What you leave out</div>
        {taste.length
          ? <Breakdown entries={taste} />
          : <span style={{ color: 'var(--muted)' }}>Label a skip "Bad take" or "Not interesting" to start this.</span>}
      </div>
    </div>
  );
}

function Section({ s }: { s: TasteSection }) {
  const pct = Math.min(100, Math.round((s.count / s.target) * 100));
  const entries = Object.entries(s.breakdown).sort((a, b) => b[1] - a[1]);
  return (
    <div style={{ border: '1px solid var(--border, rgba(255,255,255,0.08))', borderRadius: 8, padding: '8px 10px', fontSize: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <span style={{ fontWeight: 500 }}>{s.title}</span>
        <span style={{ color: 'var(--muted)', fontSize: 11 }}>{s.stage === 'ready' ? 'Ready to test a model' : 'Learning'}</span>
      </div>
      <div style={{ height: 4, background: 'rgba(255,255,255,0.08)', borderRadius: 2, margin: '6px 0' }}
        role="progressbar" aria-valuenow={s.count} aria-valuemax={s.target} aria-label={s.title + ' examples'}>
        <div style={{ width: pct + '%', height: 4, background: 'var(--accent, #8ab4f8)', borderRadius: 2 }} />
      </div>
      <div style={{ color: 'var(--muted)', fontSize: 11 }}>{s.count} of about {s.target} examples · {s.detail}</div>
      {entries.length > 0 && <div style={{ marginTop: 6 }}><Breakdown entries={entries} /></div>}
    </div>
  );
}

function Breakdown({ entries }: { entries: [string, number][] }) {
  return (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
      {entries.map(([id, n]) => (
        <span key={id} style={{ fontSize: 11, padding: '1px 6px', borderRadius: 4, background: 'rgba(255,255,255,0.06)' }}>
          {LABELS[id] ?? id} · {n}
        </span>
      ))}
    </div>
  );
}
