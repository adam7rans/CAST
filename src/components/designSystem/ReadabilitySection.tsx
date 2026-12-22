import React, { useEffect, useRef, useState } from 'react';
import './readability.css';

const SAMPLE = 'CAST helps cut the parts of a recording that should not stay. It listens for pauses, filler words and mouth sounds, then marks each one on the timeline. Nothing is removed from the original file. You can switch a whole kind of cut off, drag one edge, or keep a single moment that sounds right to you.';

/** Splits a paragraph into the lines the browser actually drew. */
function drawnLines(el: HTMLElement): number[] {
  const text = el.firstChild;
  if (!text?.textContent) return [];
  const range = document.createRange();
  const lines: number[] = [];
  let top = -Infinity;
  for (let i = 0; i < text.textContent.length; i++) {
    range.setStart(text, i);
    range.setEnd(text, i + 1);
    const box = range.getClientRects()[0];
    if (!box) continue;
    if (box.top > top + box.height / 2) { lines.push(0); top = box.top; }
    lines[lines.length - 1]++;
  }
  return lines;
}

export function ReadabilitySection() {
  const sample = useRef<HTMLParagraphElement>(null);
  const [lines, setLines] = useState<number[]>([]);
  useEffect(() => {
    const el = sample.current;
    if (!el) return;
    const count = () => setLines(drawnLines(el));
    const size = new ResizeObserver(count);
    size.observe(el);
    void document.fonts.ready.then(count);
    return () => size.disconnect();
  }, []);
  return (
    <section className="ds-section" id="readability">
      <h2>Readability</h2>
      <p>Paragraphs run 50 to 70 characters a line, counting spaces. Set their width with <code>--measure</code>.</p>
      <div className="ds-card read">
        <p ref={sample} className="read-sample">{SAMPLE}</p>
        <ol className="read-count" aria-label="Characters on each line">
          {lines.map((n, i) => <li key={i} className="ds-meta">{n}</li>)}
        </ol>
      </div>
      <p className="ds-caption">
        On wider screens, the numbers count each line of the sample live. A last line can be shorter, and so can labels, buttons and
        spaces too narrow to fit 50.
      </p>
    </section>
  );
}
