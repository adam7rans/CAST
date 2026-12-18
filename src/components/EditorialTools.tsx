import React, { useEffect, useState } from 'react';

// Finding clips lives in Edit → Drafts; Tools only shows whether the history is backed up.
interface Context {
  backup: { state: string; verified: string | null };
}

export function EditorialTools({ project }: { project: string }) {
  const [context, setContext] = useState<Context>();
  const [error, setError] = useState(false);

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
  const { backup } = context;
  return (
    <span
      role="status"
      className="muted"
      title={backup.verified ? 'Last verified ' + new Date(backup.verified).toLocaleString() : undefined}
    >
      Edit history · {backup.state === 'verified' ? 'Backed up' : backup.state}
    </span>
  );
}
