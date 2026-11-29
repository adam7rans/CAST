import React from 'react';
import {
  DEFAULT_BACKGROUND, DEFAULT_DITHER,
  type BackgroundParams, type DitherParams,
} from '../../lib/types';
import { PRESETS } from '../../lib/presets';
import { C } from '../../lib/designTokens';

interface Props {
  setBg: React.Dispatch<React.SetStateAction<BackgroundParams>>;
  setBgDither: React.Dispatch<React.SetStateAction<DitherParams>>;
  addToast: (message: string, type?: 'info' | 'success' | 'error' | 'progress') => number;
}

const control: React.CSSProperties = {
  background: C.field, color: C.dim, border: `1px solid ${C.line2}`, borderRadius: 4,
  fontFamily: 'inherit', fontSize: 11, cursor: 'pointer', height: 22,
};

/* Compact preset picker that sits to the right of the "Background" panel title.
   Picking a preset loads its noise + dither look and switches to the Shader mode. */
export const BackgroundPresetPicker: React.FC<Props> = ({ setBg, setBgDither, addToast }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
    <select
      title="Load a background preset"
      value=""
      onChange={(e) => {
        const p = PRESETS.find((x) => x.name === e.target.value);
        if (!p) return;
        setBg((cur) => ({ ...p.background, mode: 'shader', solidColor: cur.solidColor }));
        setBgDither(p.dither);
      }}
      style={{ ...control, padding: '0 6px', maxWidth: 150 }}
    >
      <option value="">Preset…</option>
      {PRESETS.map((p) => <option key={p.name} value={p.name}>{p.name}</option>)}
    </select>
    <button
      title="Reset background to defaults"
      onClick={() => {
        setBg(DEFAULT_BACKGROUND);
        setBgDither(DEFAULT_DITHER);
        addToast('Background reset to defaults', 'success');
      }}
      style={{ ...control, padding: '0 8px', textTransform: 'uppercase', letterSpacing: 0.5, fontSize: 10 }}
    >
      Reset
    </button>
  </div>
);
