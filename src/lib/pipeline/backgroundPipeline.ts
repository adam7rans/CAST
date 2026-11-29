import type { BackgroundParams, DitherParams } from '../types.models';
import { createStage, normalizePipeline } from './registry';
import type { PipelineStage } from './types';

/** Stable id so the derived (not-yet-edited) background pipeline keeps its GPU material and UI selection. */
export const LEGACY_TONE_DITHER_ID = 'toneDither-legacy';

/** An older project's single background dither pass, as one pipeline stage. */
export function toneDitherFromLegacy(d: DitherParams, id = LEGACY_TONE_DITHER_ID): PipelineStage {
  return createStage('toneDither', {
    id,
    enabled: d.enabled,
    params: {
      type: d.ditherType, scale: d.ditherScale, contrast: d.contrast, brightness: d.brightness,
      threshold: d.threshold, levels: d.levels, colorA: d.colorA, colorB: d.colorB,
    },
  });
}

/**
 * The stages that run after the noise source. Projects saved before the background
 * pipeline existed (and presets) have no `pipeline` yet: theirs is derived from the saved
 * dither settings until the first edit writes a real list into `bg.pipeline`.
 */
export function backgroundStages(bg: BackgroundParams, dither: DitherParams): PipelineStage[] {
  return bg.pipeline ?? [toneDitherFromLegacy(dither)];
}

/** Load-time cleanup for saved backgrounds: drops unknown shader types and fills missing stage params. */
export function normalizeBackground(bg: BackgroundParams): BackgroundParams {
  if (bg.pipeline === undefined) return bg;
  return { ...bg, pipeline: normalizePipeline(bg.pipeline) };
}
