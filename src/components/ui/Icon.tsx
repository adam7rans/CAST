import React from 'react';

/* Inline single-color SVG icons (20×20 viewbox, 1.6 stroke, currentColor).
   Ported from the Direction-D handoff `cast-kit.jsx` Icon set — no emoji. */

export type IconName =
  | 'play' | 'pause' | 'skipPrev' | 'skipNext'
  | 'vol' | 'mute'
  | 'eye' | 'eyeOff'
  | 'chev' | 'chevR' | 'plus' | 'move'
  | 'crop' | 'layers' | 'sliders' | 'film' | 'type' | 'music' | 'wand'
  | 'scissors' | 'download' | 'search' | 'reset' | 'grip'
  | 'zoomIn' | 'zoomOut' | 'target' | 'info' | 'folder' | 'dot'
  | 'follow' | 'check' | 'close'
  | 'grid' | 'list' | 'trash' | 'wave'
  | 'lines' | 'checkbox' | 'errorX' | 'copy'
  | 'startMark' | 'endMark' | 'width' | 'height';

export const Icon: React.FC<{
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
  style?: React.CSSProperties;
}> = ({ name, size = 14, color = 'currentColor', strokeWidth = 1.6, style }) => {
  // Content Content's 24 px transport glyphs, shared without an icon package.
  if (name === 'play' || name === 'pause') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill={color} stroke={color} strokeWidth={2}
        aria-hidden="true" style={{ display:'block', flexShrink:0, ...style }}>
        {name === 'play'
          ? <polygon points="6 3 20 12 6 21 6 3" strokeLinecap="round" strokeLinejoin="round" />
          : <><rect x="14" y="4" width="4" height="16" rx="1" /><rect x="6" y="4" width="4" height="16" rx="1" /></>}
      </svg>
    );
  }
  const p = { fill: 'none', stroke: color, strokeWidth, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const f = { fill: color, stroke: 'none' };
  const paths: Record<Exclude<IconName, "play" | "pause">, React.ReactNode> = {
    skipPrev: <g {...f}><rect x="4" y="4" width="2.4" height="12" rx="1" /><path d="M16 4.5v11l-8.5-5.5z" /></g>,
    skipNext: <g {...f}><rect x="13.6" y="4" width="2.4" height="12" rx="1" /><path d="M4 4.5v11l8.5-5.5z" /></g>,
    vol: <g {...p}><path d="M4 7.5v5h3l4 3.5V4L7 7.5z" /><path d="M13.5 7.5a3.5 3.5 0 0 1 0 5" /></g>,
    mute: <g {...p}><path d="M4 7.5v5h3l4 3.5V4L7 7.5z" /><path d="M14 8l4 4M18 8l-4 4" /></g>,
    eye: <g {...p}><path d="M2.5 10S5.5 4.5 10 4.5 17.5 10 17.5 10 14.5 15.5 10 15.5 2.5 10 2.5 10z" /><circle cx="10" cy="10" r="2.4" /></g>,
    eyeOff: <g {...p}><path d="M3 3l14 14" /><path d="M7.5 5.2A8.6 8.6 0 0 1 10 4.5c4.5 0 7.5 5.5 7.5 5.5a14 14 0 0 1-2.4 2.9M5 6.4A14 14 0 0 0 2.5 10S5.5 15.5 10 15.5a8 8 0 0 0 2.4-.4" /></g>,
    chev: <path d="M5 7.5l5 5 5-5" {...p} />,
    chevR: <path d="M7.5 5l5 5-5 5" {...p} />,
    plus: <g {...p}><path d="M10 4.5v11M4.5 10h11" /></g>,
    crop: <g {...p}><path d="M5.5 2v12.5H18M2 5.5h12.5V18" /></g>,
    move: <g {...p}><path d="M10 2.5v15M2.5 10h15M8 4.5l2-2 2 2M8 15.5l2 2 2-2M4.5 8l-2 2 2 2M15.5 8l2 2-2 2" /></g>,
    layers: <g {...p}><path d="M10 3l7 4-7 4-7-4 7-4z" /><path d="M3 11l7 4 7-4" /></g>,
    sliders: <g {...p}><path d="M4 6h7M14 6h2M4 14h2M9 14h7" /><circle cx="12.5" cy="6" r="1.6" {...f} /><circle cx="7.5" cy="14" r="1.6" {...f} /></g>,
    film: <g {...p}><rect x="3" y="4" width="14" height="12" rx="1.5" /><path d="M7 4v12M13 4v12M3 8h4m6 0h4M3 12h4m6 0h4" /></g>,
    type: <g {...p}><path d="M4 6V4.5h12V6M10 4.5v11M8 15.5h4" /></g>,
    music: <g {...p}><path d="M7 15V5l8-1.5V13" /><circle cx="5" cy="15" r="2" /><circle cx="13" cy="13" r="2" /></g>,
    wand: <g {...p}><path d="M4 16l8-8M13 3.5l.6 1.6 1.6.6-1.6.6L13 8l-.6-1.6L10.8 5.8l1.6-.6z" /></g>,
    scissors: <g {...p}><circle cx="5.5" cy="5.5" r="2" /><circle cx="5.5" cy="14.5" r="2" /><path d="M7 7l9 7M7 13l9-7" /></g>,
    download: <g {...p}><path d="M10 3v9m0 0l-3.5-3.5M10 12l3.5-3.5M3.5 15.5h13" /></g>,
    search: <g {...p}><circle cx="8.5" cy="8.5" r="4.5" /><path d="M12 12l4 4" /></g>,
    reset: <g {...p}><path d="M3 10a7 7 0 1 0 7-7 7.6 7.6 0 0 0-5.24 2.13L3 6.8" /><path d="M3 3v3.8h3.8" /></g>,
    grip: <g {...f}><circle cx="7" cy="5" r="1.1" /><circle cx="13" cy="5" r="1.1" /><circle cx="7" cy="10" r="1.1" /><circle cx="13" cy="10" r="1.1" /><circle cx="7" cy="15" r="1.1" /><circle cx="13" cy="15" r="1.1" /></g>,
    zoomIn: <g {...p}><circle cx="8.5" cy="8.5" r="4.5" /><path d="M12 12l4 4M8.5 6.5v4M6.5 8.5h4" /></g>,
    zoomOut: <g {...p}><circle cx="8.5" cy="8.5" r="4.5" /><path d="M12 12l4 4M6.5 8.5h4" /></g>,
    target: <g {...p}><circle cx="10" cy="10" r="6.5" /><circle cx="10" cy="10" r="2" /></g>,
    info: <g {...p}><circle cx="10" cy="10" r="7" /><path d="M10 9v4.5M10 6.6v.1" /></g>,
    folder: <path d="M2.5 5.5a1 1 0 0 1 1-1h4l1.5 2h7.5a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1z" {...p} />,
    dot: <circle cx="10" cy="10" r="4" {...f} />,
    follow: <g {...f}><path d="M6 4.5v11l9-5.5z" /></g>,
    check: <path d="M4 10.5l4 4 8-9" {...p} />,
    close: <path d="M5 5l10 10M15 5L5 15" {...p} />,
    grid: <g {...p}><rect x="3.5" y="3.5" width="5.5" height="5.5" rx="1" /><rect x="11" y="3.5" width="5.5" height="5.5" rx="1" /><rect x="3.5" y="11" width="5.5" height="5.5" rx="1" /><rect x="11" y="11" width="5.5" height="5.5" rx="1" /></g>,
    list: <g {...p}><path d="M7 5.5h9.5M7 10h9.5M7 14.5h9.5" /><path d="M3.5 5.5h.1M3.5 10h.1M3.5 14.5h.1" /></g>,
    trash: <g {...p}><path d="M3.5 5.5h13M8 5.5V4h4v1.5M5.5 5.5l.8 10.5a1 1 0 0 0 1 .9h5.4a1 1 0 0 0 1-.9l.8-10.5M8.5 8.5v5.5M11.5 8.5v5.5" /></g>,
    wave: <g {...p}><path d="M2.5 10h1.5M5.5 7v6M8 4.5v11M10.5 7.5v5M13 5.5v9M15.5 8v4M17.5 10h.1" /></g>,
    startMark: <path d="M4 4v12M8 10h9M11 7l-3 3 3 3" {...p} />,
    endMark: <path d="M16 4v12M3 10h9M9 7l3 3-3 3" {...p} />,
    width: <path d="M3 5v10M17 5v10M6 10h8M8 8l-2 2 2 2M12 8l2 2-2 2" {...p} />,
    height: <path d="M5 3h10M5 17h10M10 6v8M8 8l2-2 2 2M8 12l2 2 2-2" {...p} />,
    lines: <path d="M4 5.5h12M4 10h12M4 14.5h8" {...p} />,
    checkbox: <g {...p}><rect x="3" y="3" width="14" height="14" rx="3" /><path d="M6.5 10.3l2.4 2.4 4.6-5" /></g>,
    errorX: <g {...p}><circle cx="10" cy="10" r="7.5" /><path d="M7.3 7.3l5.4 5.4M12.7 7.3l-5.4 5.4" /></g>,
    copy: <g {...p}><rect x="7" y="7" width="10" height="10" rx="2" /><path d="M13 4.5V4a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h.5" /></g>,
  };
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" style={{ display: 'block', flexShrink: 0, ...style }}>
      {paths[name]}
    </svg>
  );
};
