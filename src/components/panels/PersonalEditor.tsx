import type { EditorProfile } from '../../lib/editorProfile';

function Advice({ lines }: { lines: string[] }) {
  if (!lines.length) return <span>Using your brief alone.</span>;
  return <ul style={{ margin: 0, paddingLeft: 18 }}>{lines.map(line => <li key={line}>{line}</li>)}</ul>;
}

export function PersonalEditor({ profile, previous }: { profile?: EditorProfile; previous?: string[] }) {
  const unchanged = profile && JSON.stringify(previous) === JSON.stringify(profile.guidance);
  return (
    <details style={{ fontSize: 13, lineHeight: 1.5 }}>
      <summary style={{ cursor: 'pointer' }}>Personal editor</summary>
      <div style={{ display: 'grid', gap: 8, paddingTop: 10 }}>
        {profile ? (
          <>
            <span><strong>Selection</strong> · {profile.selection}</span>
            <span><strong>Timing</strong> · {profile.boundaries}</span>
            <span><strong>Cuts</strong> · {profile.editing}</span>
            <strong>{unchanged ? 'Last and next request' : 'Next request'}</strong>
            <span className="muted">Only other recordings inform these suggestions. Your brief comes first.</span>
            <Advice lines={profile.guidance} />
          </>
        ) : <span>Editorial history unavailable. Using your brief alone.</span>}
        {previous && !unchanged && (
          <details>
            <summary style={{ cursor: 'pointer' }}>Last request</summary>
            <Advice lines={previous} />
          </details>
        )}
      </div>
    </details>
  );
}
