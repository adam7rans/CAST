import type { ShaderDefinition } from '../types';
import { DITHER_TYPES, ditherFragmentShader } from '../../../shaders/ditherShader';

const typeOptions = Object.entries(DITHER_TYPES).map(([k, v]) => ({ label: k.replace(/_/g, ' ').toLowerCase(), value: v as number }));

/* Reuses the original background dither GLSL verbatim: its own uniform/varying lines are
   stripped (the stage preamble supplies tInput/uResolution/vUv) and its uniform names are
   mapped onto the stage's u_<param> uniforms, so legacy backgrounds render identically. */
const body = ditherFragmentShader
  .replace(/^\s*uniform [^;]+;\s*(\/\/.*)?$/gm, '')
  .replace(/^\s*varying vec2 vUv;\s*$/m, '');

export const toneDitherStage: ShaderDefinition = {
  type: 'toneDither',
  label: 'Tone dither',
  description: 'Maps brightness onto a ramp between two colors in a few dithered levels (the classic background look).',
  defaults: {
    type: 4, scale: 0.25, contrast: 1, brightness: 1, threshold: 0.5, levels: 2,
    colorA: '#16120f', colorB: '#73809C',
  },
  controls: [
    { kind: 'select', key: 'type', label: 'type', options: typeOptions },
    { kind: 'slider', key: 'scale', label: 'scale', min: 0.1, max: 8, step: 0.05, animatable: true },
    { kind: 'slider', key: 'contrast', label: 'contrast', min: 0, max: 4, step: 0.01, animatable: true },
    { kind: 'slider', key: 'brightness', label: 'brightness', min: 0, max: 2, step: 0.01, animatable: true },
    { kind: 'slider', key: 'threshold', label: 'threshold', min: 0, max: 1, step: 0.01, showIf: (p) => p.type === DITHER_TYPES.THRESHOLD },
    { kind: 'slider', key: 'levels', label: 'levels', min: 2, max: 16, step: 1 },
    { kind: 'color', key: 'colorA', label: 'color A' },
    { kind: 'color', key: 'colorB', label: 'color B' },
  ],
  fragment: `
uniform float u_type, u_scale, u_contrast, u_brightness, u_threshold, u_levels;
uniform vec3 u_colorA, u_colorB;
#define tDiffuse tInput
#define uDitherScale u_scale
#define uContrast u_contrast
#define uBrightness u_brightness
#define uDitherType int(u_type + 0.5)
#define uThreshold u_threshold
#define uColorA u_colorA
#define uColorB u_colorB
#define uLevels u_levels
${body}
`,
};
