import React, { createContext, useContext, useLayoutEffect, useState } from 'react';
import './comparison.css';

type Interface = 'before' | 'after';
type Preference = { version: Interface; choose: (next: Interface) => void };
const Comparison = createContext<Preference>({ version: 'after', choose: () => {} });
const key = 'cast.interface';

function initial(persist: boolean): Interface {
  const requested = new URLSearchParams(location.search).get('ui');
  if (requested === 'before' || requested === 'after') return requested;
  if (!persist) return 'after';
  try {
    if (localStorage.getItem(key) === 'before') return 'before';
  } catch {
    /* The switch still works without persistent storage. */
  }
  return 'after';
}

// Keep the entire project, playhead and rendering tree mounted when swapping views.
export function InterfaceProvider({ children, persist = true }: { children: React.ReactNode; persist?: boolean }) {
  const [version, setVersion] = useState<Interface>(() => initial(persist));
  useLayoutEffect(() => {
    document.documentElement.dataset.interface = version;
  }, [version]);

  function choose(next: Interface) {
    setVersion(next);
    const url = new URL(location.href);
    if (url.searchParams.has('ui')) {
      url.searchParams.set('ui', next);
      history.replaceState(history.state, '', url);
    }
    if (!persist) return;
    try {
      localStorage.setItem(key, next);
    } catch {
      /* Window-only preference. */
    }
  }
  return <Comparison.Provider value={{ version, choose }}>{children}</Comparison.Provider>;
}

export function useBefore() {
  return useContext(Comparison).version === 'before';
}

export function InterfaceComparison() {
  const { version, choose } = useContext(Comparison);
  return (
    <div className="interface-comparison" role="group" aria-label="Compare editor designs">
      <span aria-hidden>UI</span>
      {(['before', 'after'] as const).map((value) => (
        <button
          key={value}
          type="button"
          aria-pressed={version === value}
          onClick={() => choose(value)}
          title={value === 'before' ? 'Previous CAST interface' : 'Content Content redesign'}
        >
          {value === 'before' ? 'Before' : 'After'}
        </button>
      ))}
    </div>
  );
}
