import { C } from '../../lib/designTokens';

/* Hover and focus states can't be expressed with inline styles, so the
   dashboard injects this small sheet. Every class is prefixed `cdash-`. */
export const DASHBOARD_CSS = `
.cdash-root { position: fixed; inset: 0; z-index: 900; background: ${C.bg}; color: ${C.text};
  font-family: ${C.font}; display: flex; flex-direction: column; }
.cdash-scroll { flex: 1; overflow-y: auto; padding: 20px 28px 48px; }
.cdash-btn { display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 12px;
  border-radius: 6px; border: 1px solid ${C.line2}; background: ${C.chip}; color: ${C.dim};
  font: inherit; font-size: 12px; cursor: pointer; white-space: nowrap; }
.cdash-btn:hover { color: ${C.text}; border-color: ${C.line3}; background: var(--hover); }
.cdash-btn:focus-visible, .cdash-del:focus-visible { outline: 2px solid ${C.focus}; outline-offset: 2px; }
.cdash-btn.primary { background: ${C.focus}; border-color: ${C.focus}; color: var(--on-text); }
.cdash-btn.primary:hover { background: var(--text); }
.cdash-btn.danger { background: ${C.red}; border-color: ${C.red}; color: var(--text); }
.cdash-btn.danger:hover { background: var(--danger); }
.cdash-btn:disabled { opacity: .5; cursor: default; }
.cdash-seg { display: inline-flex; border: 1px solid ${C.line2}; border-radius: 6px; overflow: hidden; }
.cdash-seg button { height: 28px; width: 34px; display: grid; place-items: center; border: 0;
  background: ${C.chip}; color: ${C.faint}; cursor: pointer; }
.cdash-seg button[aria-pressed="true"] { background: var(--surface); color: ${C.text}; }
.cdash-grid { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 26px 20px; }
.cdash-card { display: flex; flex-direction: column; gap: 8px; min-width: 0; cursor: pointer; outline: none; }
.cdash-thumb { position: relative; width: 100%; display: grid; place-items: center; overflow: hidden;
  border-radius: 10px; background: linear-gradient(135deg, var(--panel), var(--base));
  box-shadow: 0 4px 5px #00000033; transition: box-shadow .15s ease-out; }
.cdash-thumb img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.cdash-thumb::after { content: ''; position: absolute; inset: 0; border-radius: inherit; pointer-events: none;
  box-shadow: inset 0 0 0 1px #ffffff12; transition: box-shadow .15s ease-out, background .15s ease-out; }
.cdash-play { position: absolute; inset: 0; z-index: 1; display: grid; place-items: center; color: #ffffffeb;
  opacity: 0; transition: opacity .15s ease-out; filter: drop-shadow(0 0 6px #00000066); pointer-events: none; }
.cdash-card:hover .cdash-thumb, .cdash-card:focus-visible .cdash-thumb,
.cdash-row:hover .cdash-thumb, .cdash-row:focus-visible .cdash-thumb { box-shadow: 0 4px 12px #00000073; }
.cdash-card:hover .cdash-thumb::after, .cdash-card:focus-visible .cdash-thumb::after,
.cdash-row:hover .cdash-thumb::after, .cdash-row:focus-visible .cdash-thumb::after {
  background: #00000047; box-shadow: inset 0 0 0 1px #ffffff4d; }
.cdash-card:hover .cdash-play, .cdash-card:focus-visible .cdash-play,
.cdash-row:hover .cdash-play, .cdash-row:focus-visible .cdash-play { opacity: 1; }
.cdash-name { display: flex; align-items: baseline; gap: 6px; min-width: 0; font-size: 12.5px; font-weight: 500;
  color: #ffffffd6; transition: color .15s ease-out; }
.cdash-name > span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cdash-card:hover .cdash-name, .cdash-card:focus-visible .cdash-name,
.cdash-row:hover .cdash-name, .cdash-row:focus-visible .cdash-name { color: #fff; }
/* No ring: the heading takes focus when the dashboard opens, and a focused
   card or row already lights up exactly as it does on hover. */
.cdash-root h1.title:focus-visible, .cdash-card:focus-visible, .cdash-row:focus-visible { outline: none !important; }
.cdash-card .cdash-name > span:first-child { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2;
  -webkit-box-orient: vertical; }
.cdash-sub { margin-top: -3px; font-size: 10px; color: #ffffff66; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cdash-duration { position: absolute; right: 8px; bottom: 8px; z-index: 2; font-size: 11px; padding: 1px 6px;
  border-radius: 4px; background: #000000c0; color: var(--text); font-variant-numeric: tabular-nums; }
.cdash-new { flex-shrink: 0; padding: 1px 6px; border-radius: 999px; font-size: 10px; font-weight: 600;
  letter-spacing: .02em; background: ${C.text}; color: #000; }
.cdash-del { position: absolute; top: 6px; right: 6px; z-index: 2; width: 26px; height: 26px; display: grid;
  place-items: center; border-radius: 6px; border: 0; background: #000000b0; color: var(--text);
  cursor: pointer; opacity: 0; transition: opacity .15s ease-out, background .15s; }
.cdash-card:hover .cdash-del, .cdash-row:hover .cdash-del, .cdash-del:focus-visible { opacity: 1; }
.cdash-del:hover { background: ${C.red}; }
.cdash-row .cdash-del { position: static; flex-shrink: 0; background: transparent; color: ${C.faint}; }
.cdash-row .cdash-del:hover { background: ${C.red}; color: var(--text); }
.cdash-list { display: flex; flex-direction: column; gap: 4px; }
.cdash-row { display: flex; align-items: center; gap: 16px; padding: 10px 18px 10px 10px; border-radius: 20px;
  cursor: pointer; outline: none; transition: background .15s ease-out; }
.cdash-row:hover, .cdash-row:focus-visible { background: #ffffff0e; }
.cdash-row .cdash-name { font-size: 12px; }
.cdash-meta { flex-shrink: 0; font-size: 11px; color: #ffffff73; text-align: right; white-space: nowrap;
  overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
.cdash-size { width: 110px; accent-color: var(--text); animation: cdash-fade .25s ease-out; }
@keyframes cdash-fade { from { opacity: 0; } }
@media (max-width: 860px) {
  .cdash-row .cdash-wide { display: none; }
  .cdash-scroll { padding: 16px; }
}
`;
