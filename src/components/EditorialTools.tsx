import React, { useEffect, useState } from 'react';
import { MenuItem } from './ui/Menu';

interface Context {
  prompt: string | null;
  backup: { state: string; verified: string | null };
}

export function EditorialTools({ project }: { project: string }) {
  const [context, setContext] = useState<Context>();
  const [error, setError] = useState(false);
  const [copy, setCopy] = useState<'idle' | 'copied' | 'manual'>('idle');

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/projects/' + encodeURIComponent(project) + '/editorial', { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw Error();
        setContext(await response.json());
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [project]);

  if (error) return <span role="alert">Editorial history unavailable</span>;
  if (!context) return <span className="muted">Checking edit history…</span>;
  const { prompt, backup } = context;
  const copyPrompt = async () => {
    if (!prompt) return;
    try {
      await navigator.clipboard.writeText(prompt);
      setCopy('copied');
    } catch {
      setCopy('manual');
    }
  };
  return (
    <>
      <MenuItem disabled={!prompt} dismiss={false} onClick={copyPrompt}>
        {copy === 'copied' ? 'Clip prompt copied' : 'Copy clip finder prompt'}
      </MenuItem>
      {!prompt && <span className="muted">Requires a transcript</span>}
      {copy === 'manual' && (
        <textarea
          readOnly
          aria-label="Clip finder prompt"
          rows={5}
          onFocus={(e) => e.currentTarget.select()}
          onKeyDown={(e) => e.stopPropagation()}
          value={prompt ?? ''}
        />
      )}
      <span
        role="status"
        className="muted"
        title={backup.verified ? 'Last verified ' + new Date(backup.verified).toLocaleString() : undefined}
      >
        Edit history · {backup.state === 'verified' ? 'Backed up' : backup.state}
      </span>
    </>
  );
}
