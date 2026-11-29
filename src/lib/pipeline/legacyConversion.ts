import type { AnimationRange, VideoShaderParams } from '../types.models';
import { DEFAULT_VIDEO } from '../types.defaults';
import { createStage } from './registry';
import { PIPELINE_VERSION, legacyGradientStage } from './gradientMigration';
import type { PipelineStage } from './types';

const DEG = 180 / Math.PI;

function degRange(range: AnimationRange): AnimationRange {
  return { ...range, from: range.from * DEG, to: range.to * DEG };
}

const scaleRange = (range: AnimationRange, k: number): AnimationRange => ({ ...range, from: range.from * k, to: range.to * k });
const shiftRange = (range: AnimationRange, d: number): AnimationRange => ({ ...range, from: range.from + d, to: range.to + d });

/**
 * Why conversion needs care: the legacy shader rotates/zooms the *video* around the position
 * point and adds the wave in video coordinates, then lays the dither grid in those same
 * coordinates. The pipeline's distort stage instead moves the finished frame around the
 * screen centre. To keep the look:
 *  - static distort rotation/scale is folded into the source position (identical framing),
 *  - the wave amplitude is divided by the total zoom (same ripple on screen),
 *  - dither (and rez cells) are laid in image space ("follows image"), like legacy.
 * Animated distort rotation/scale cannot be folded and stay in the stage (approximate).
 */
function foldable(v: VideoShaderParams): boolean {
  return !v.distortionAnimation.rotation.enabled && !v.distortionAnimation.scale.enabled;
}

/** Builds the stages for a legacy setup. Pass `folded` = true when its rotation/scale went into the source position. */
export function legacyToPipeline(v: VideoShaderParams, folded = foldable(v)): PipelineStage[] {
  const d = v.distortionAnimation;
  // Total zoom of the video on screen (rez cells), and the zoom in force where the wave is added.
  const zoom = Math.max(1e-4, v.positionScale * v.scale);
  const waveZoom = folded ? zoom : Math.max(1e-4, v.positionScale);
  const amp = (a: number) => (v.ditherEnabled ? a / waveZoom : 0);
  return [
    legacyGradientStage(v),
    createStage('distort', {
      params: {
        rotation: folded ? 0 : v.rotation * DEG, scale: folded ? 1 : v.scale,
        waveFreq: v.distortionFrequency, waveAmp: amp(v.distortionAmplitude),
        waveSpeed: v.distortionSpeed, waveAngle: v.distortionAngle * DEG,
      },
      animation: {
        rotation: degRange(d.rotation), scale: d.scale, waveFreq: d.frequency,
        // Legacy only rippled while dither was on.
        waveAmp: v.ditherEnabled ? scaleRange(d.amplitude, 1 / waveZoom) : { ...d.amplitude, enabled: false },
        waveSpeed: d.speed, waveAngle: degRange(d.angle),
      },
    }),
    createStage('image', {
      params: {
        blackPoint: v.blackPoint, whitePoint: v.whitePoint, brightness: v.brightness, contrast: v.contrast,
        shadows: v.shadows, midtones: v.midtones, highlights: v.highlights, exposure: v.exposure, gamma: v.gamma,
        saturation: v.saturation, clarity: v.clarity,
      },
    }),
    createStage('rez', {
      enabled: v.rezEnabled,
      // Legacy cells were measured in zoomed video pixels; the stage measures screen pixels.
      params: { cellWidth: v.rezCellWidth / zoom, cellHeight: v.rezCellHeight / zoom, colorLevels: v.rezColorLevels, mix: v.rezMix, jitter: v.rezJitter },
    }),
    createStage('dither', {
      enabled: v.ditherEnabled,
      params: {
        type: v.ditherType, scale: v.ditherScale, threshold: v.threshold, alphaThreshold: v.alphaThreshold, follow: true,
        gradient: v.ditherGradient, color: v.ditherColor, colorA: v.ditherGradientColorA, colorB: v.ditherGradientColorB,
        angle: v.ditherGradientAngle * DEG, spread: v.ditherGradientScale, offsetX: v.ditherGradientOffsetX, offsetY: v.ditherGradientOffsetY,
      },
    }),
  ];
}

/** Pipeline used by "Restore all": the stock look, in the stock order. */
export function defaultPipeline(): PipelineStage[] {
  return legacyToPipeline(DEFAULT_VIDEO);
}

/** Moves (or, with sign -1, moves back) distort rotation/scale between the legacy fields and the source position. */
function applyFold(v: VideoShaderParams, rotation: number, scale: number, sign: 1 | -1): Pick<VideoShaderParams, 'positionRotation' | 'positionScale' | 'positionAnimation'> {
  const k = sign === 1 ? scale : 1 / Math.max(1e-4, scale);
  const r = sign * rotation;
  const a = v.positionAnimation;
  return {
    positionRotation: v.positionRotation + r,
    positionScale: v.positionScale * k,
    positionAnimation: { ...a, rotation: shiftRange(a.rotation, r), scale: scaleRange(a.scale, k) },
  };
}

/** Switch a legacy video config over to the pipeline engine, keeping its current look. */
export function convertToPipeline(v: VideoShaderParams): VideoShaderParams {
  const fold = foldable(v);
  const pipeline = legacyToPipeline(v, fold);
  if (!fold || (v.rotation === 0 && v.scale === 1)) return { ...v, pipeline, pipelineVersion: PIPELINE_VERSION, legacyFold: undefined };
  return {
    ...v, ...applyFold(v, v.rotation, v.scale, 1),
    pipeline, pipelineVersion: PIPELINE_VERSION, legacyFold: { rotation: v.rotation, scale: v.scale },
  };
}

/** Back to the legacy single-pass shader: its own settings were never touched, only the folded position is undone. */
export function convertToLegacy(v: VideoShaderParams): VideoShaderParams {
  const { pipeline: _p, pipelineVersion: _v, legacyFold, ...rest } = v;
  const base = rest as VideoShaderParams;
  return legacyFold ? { ...base, ...applyFold(base, legacyFold.rotation, legacyFold.scale, -1) } : base;
}

/** Applying a legacy-format preset to a pipeline project converts it instead of dropping the project back to legacy. */
export function keepPipeline(current: VideoShaderParams, incoming: VideoShaderParams): VideoShaderParams {
  return current.pipeline && !incoming.pipeline ? convertToPipeline(incoming) : incoming;
}
