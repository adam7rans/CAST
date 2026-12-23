import React, { useLayoutEffect, useRef, useState } from 'react';

export type MarkKind = 'space' | 'radius' | 'height';

/** What to measure on the live component. The guide is drawn from its computed style, never typed in. */
export interface Note {
  token: string;
  use: string;
  side: 'left' | 'right';
  el: string;
  /** pad: the element's top padding. margin: its top margin. gap: the space between it and `to`. */
  measure: 'pad' | 'margin' | 'gap' | 'radius' | 'height';
  to?: string;
  corner?: 'tl' | 'tr' | 'bl' | 'br';
  /** Join the line at the bottom of the mark, to pass under neighbouring text. */
  low?: boolean;
}

const KIND: Record<Note['measure'], MarkKind> = { pad: 'space', margin: 'space', gap: 'space', radius: 'radius', height: 'height' };
const LABEL_STEP = 52;
/** How far a line stops short of a corner or a spacing block, so it points without covering it. */
const STOP = 5;
/** Puts a 1px stroke on the pixel grid. */
const crisp = (v: number) => Math.round(v) + 0.5;

interface Mark { note: Note; px: number; x: number; y: number; w: number; h: number; ax: number; ay: number; top: number; axis: 'x' | 'y' }
interface Layout { marks: Mark[]; wide: boolean; left: number; right: number; width: number; height: number }

function measure(stage: HTMLElement, specimen: HTMLElement, notes: Note[]): Layout {
  const base = stage.getBoundingClientRect();
  const rect = (el: Element) => {
    const r = el.getBoundingClientRect();
    return { l: r.left - base.left, t: r.top - base.top, r: r.right - base.left, b: r.bottom - base.top, w: r.width, h: r.height };
  };
  const marks: Mark[] = [];
  for (const note of notes) {
    const el = specimen.querySelector(note.el);
    if (!el) continue;
    const a = rect(el), css = getComputedStyle(el), num = (v: string) => parseFloat(v) || 0;
    let px = 0, x = a.l, y = a.t, w = a.w, h = a.h, axis: Mark['axis'] = 'y';
    if (note.measure === 'pad') {
      px = num(css.paddingTop); x = a.l + num(css.borderLeftWidth); y = a.t + num(css.borderTopWidth);
      w = a.w - num(css.borderLeftWidth) - num(css.borderRightWidth); h = px;
    } else if (note.measure === 'margin') {
      px = num(css.marginTop); y = a.t - px; h = px;
    } else if (note.measure === 'gap') {
      const to = note.to && specimen.querySelector(note.to);
      if (!to) continue;
      const b = rect(to);
      if (b.l >= a.r) { axis = 'x'; px = b.l - a.r; x = a.r; w = px; y = Math.min(a.t, b.t); h = Math.max(a.b, b.b) - y; }
      else { px = b.t - a.b; y = a.b; h = px; x = Math.min(a.l, b.l); w = Math.max(a.r, b.r) - x; }
    } else if (note.measure === 'radius') {
      const c = note.corner ?? 'tl';
      px = num(css.borderTopLeftRadius);
      w = h = px + 3;
      x = c[1] === 'l' ? a.l : a.r - w; y = c[0] === 't' ? a.t : a.b - h;
    } else {
      px = a.h; w = 8; x = note.side === 'left' ? a.l - 12 : a.r + 4;
    }
    let ax = note.side === 'left' ? x : x + w, ay = note.low ? y + h - 1 : y + h / 2;
    if (note.measure === 'radius') {
      // The middle of the curve itself.
      const inset = px * 0.29, c = note.corner ?? 'tl';
      ax = c[1] === 'l' ? x + inset : x + w - inset; ay = c[0] === 't' ? y + inset : y + h - inset;
    }
    marks.push({ note, px: Math.round(px * 10) / 10, x, y, w, h, ax, ay, top: 0, axis });
  }
  const box = rect(specimen);
  const wide = base.width >= 640;
  let bottom = box.b;
  for (const side of ['left', 'right']) {
    let next = 0;
    marks.filter((m) => m.note.side === side).sort((p, q) => p.ay - q.ay).forEach((m) => {
      m.top = Math.max(next, m.ay - 20);
      next = m.top + LABEL_STEP;
      if (wide) bottom = Math.max(bottom, next);
    });
  }
  return { marks, wide, left: box.l, right: box.r, width: base.width, height: bottom };
}

/** A live component with its spacing, corners and heights marked on it. */
export function Annotated({ notes, guides, values, children }: {
  notes: Note[]; guides: boolean; values: Record<string, string>; children: React.ReactNode;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const specimen = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<Layout | null>(null);

  useLayoutEffect(() => {
    const s = stage.current, c = specimen.current;
    if (!s || !c) return;
    let frame = 0;
    const update = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => setLayout(measure(s, c, notes))); };
    const watch = new ResizeObserver(update);
    watch.observe(s); watch.observe(c);
    document.fonts.ready.then(update);
    update();
    return () => { cancelAnimationFrame(frame); watch.disconnect(); };
  }, [notes]);

  // Each side staggers its bends, so two lines never share a vertical run.
  const path = (m: Mark, i: number) => {
    const l = layout!, left = m.note.side === 'left';
    const from = left ? l.left - 44 : l.right + 44;
    const bend = left ? l.left - 16 - (i % 3) * 8 : l.right + 16 + (i % 3) * 8;
    // A height band is itself the measurement, so its line runs right into it.
    const end = m.note.measure === 'height' ? m.ax : m.ax + (left ? -STOP : STOP);
    return `M${from},${crisp(m.top + 20)} H${crisp(bend)} V${crisp(m.ay)} H${end}`;
  };
  const show = guides && layout;
  const sorted = layout ? [...layout.marks].sort((a, b) => a.ay - b.ay) : [];
  const text = (m: Mark) => (
    <>
      <span className="ds-token">{m.note.token}</span>
      <span className="ds-meta">{values[m.note.token]} · {m.note.use}</span>
    </>
  );

  return (
    <>
      <div className="anat-stage" ref={stage} style={show && layout.wide ? { minHeight: layout.height } : undefined}>
        {/* Still on purpose: clicking here must not rename, delete or change a setting. */}
        <div className="anat-specimen" ref={specimen} {...{ inert: '' }}>{children}</div>
        {show && sorted.map((m, i) => (
          <React.Fragment key={m.note.token + m.note.el + m.note.measure}>
            <span aria-hidden="true" data-px={m.px} data-token={m.note.token}
              className={`anat-mark ${KIND[m.note.measure]} ${m.axis} ${m.note.measure === 'radius' ? m.note.corner ?? 'tl' : ''} ${m.note.side}`}
              style={{ left: m.x, top: m.y, width: m.w, height: m.h, ...(m.note.measure === 'radius' ? cornerStyle(m) : null) }} />
            {layout.wide ? (
              <div className={`anat-label ${KIND[m.note.measure]} ${m.note.side}`}
                style={{ top: m.top, width: (m.note.side === 'left' ? layout.left : layout.width - layout.right) - 44 }}>
                {text(m)}
              </div>
            ) : (
              <span className={`anat-badge ${KIND[m.note.measure]}`} style={badgeAt(m)}>{i + 1}</span>
            )}
          </React.Fragment>
        ))}
        {show && layout.wide && (
          <svg aria-hidden="true" className="anat-lines" width={layout.width} height={layout.height}>
            {sorted.map((m, i) => (
              <path key={i} className={KIND[m.note.measure]} d={path(m, i)} />
            ))}
          </svg>
        )}
      </div>
      {show && !layout.wide && (
        <ol className="anat-list">
          {sorted.map((m, i) => <li key={i} className={KIND[m.note.measure]}><span className="anat-badge">{i + 1}</span>{text(m)}</li>)}
        </ol>
      )}
    </>
  );
}

/** A number sits 8px beside its guide, never on it: outside a corner, beside a band, under a gap. */
const GAP = 8, R = 8.5;
function badgeAt(m: Mark): React.CSSProperties {
  const off = GAP + R, left = m.note.side === 'left';
  if (m.note.measure === 'radius') {
    const c = m.note.corner ?? 'tl', d = off * 0.75;
    return { left: c[1] === 'l' ? m.x - d : m.x + m.w + d, top: c[0] === 't' ? m.y - d : m.y + m.h + d };
  }
  // A gap between two controls: off its lower corner, clear of the row underneath.
  if (m.axis === 'x') return { left: m.x + m.w + R + 3, top: m.y + m.h + R + 3 };
  return { left: left ? m.x - off : m.x + m.w + off, top: m.y + m.h / 2 };
}

function cornerStyle(m: Mark): React.CSSProperties {
  const c = m.note.corner ?? 'tl';
  const key = { tl: 'borderTopLeftRadius', tr: 'borderTopRightRadius', bl: 'borderBottomLeftRadius', br: 'borderBottomRightRadius' }[c];
  return { [key]: m.px };
}
