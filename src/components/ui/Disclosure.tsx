import React, { useId, useState } from 'react';
import './disclosure.css';

/** A heading that opens and closes what's under it: the triangle turns, the height eases, the content fades. */
export function Disclosure({ title, children, className = '' }: { title: React.ReactNode; children: React.ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  const body = useId();
  return (
    <div className={'disclosure ' + className} data-open={open}>
      <button type="button" className="disclosure-head" aria-expanded={open} aria-controls={body} onClick={() => setOpen(!open)}>
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 1l7 4-7 4z" fill="currentColor" /></svg>
        <span>{title}</span>
      </button>
      {/* Stays mounted so it can animate; hidden from the keyboard and screen readers while closed. */}
      <div id={body} className="disclosure-body">
        <div><div className="disclosure-content">{children}</div></div>
      </div>
    </div>
  );
}
