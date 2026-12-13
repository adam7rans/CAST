import type { NoiseType } from '../shaders/backgroundShader';
import type { DitherType } from '../shaders/ditherShader';
import type { PipelineStage } from './pipeline/types';

export interface DitherParams {
  enabled: boolean;
  ditherType: DitherType;
  ditherScale: number;
  contrast: number;
  brightness: number;
  threshold: number;
  levels: number;
  colorA: string;
  colorB: string;
}

export interface VideoGradientStop {
  id: string;
  color: string;
  opacity: number;
  position: number;
}

export interface AnimationRange {
  enabled: boolean;
  from: number;
  to: number;
  loop: number;
}

export interface VideoPositionAnimationParams {
  horizontal: AnimationRange;
  vertical: AnimationRange;
  rotation: AnimationRange;
  scale: AnimationRange;
}

export interface VideoDistortionAnimationParams {
  rotation: AnimationRange;
  scale: AnimationRange;
  frequency: AnimationRange;
  amplitude: AnimationRange;
  speed: AnimationRange;
  angle: AnimationRange;
}

export interface VideoShaderParams {
  gradientEnabled: boolean;
  gradientType: number;
  gradientStops: VideoGradientStop[];
  gradientGuideVisible: boolean;
  gradientColorA: string;
  gradientOpacityA: number;
  gradientColorB: string;
  gradientOpacityB: number;
  gradientOpacity: number;
  gradientBlendMode: number;
  gradientAngle: number;
  gradientScale: number;
  gradientOffsetX: number;
  gradientOffsetY: number;
  shaderEnabled: boolean;
  blackPoint: number;
  whitePoint: number;
  brightness: number;
  contrast: number;
  shadows: number;
  midtones: number;
  highlights: number;
  exposure: number;
  gamma: number;
  saturation: number;
  clarity: number;
  rezEnabled: boolean;
  rezCellWidth: number;
  rezCellHeight: number;
  rezColorLevels: number;
  rezMix: number;
  rezJitter: number;
  positionX: number;
  positionY: number;
  positionRotation: number;
  positionScale: number;
  positionAnimation: VideoPositionAnimationParams;
  rotation: number;
  scale: number;
  distortionFrequency: number;
  distortionAmplitude: number;
  distortionSpeed: number;
  distortionAngle: number;
  distortionAnimation: VideoDistortionAnimationParams;
  ditherEnabled: boolean;
  ditherType: number;
  ditherScale: number;
  threshold: number;
  alphaThreshold: number;
  ditherGradient: boolean;
  ditherColor: string;
  ditherGradientColorA: string;
  ditherGradientColorB: string;
  ditherGradientAngle: number;
  ditherGradientScale: number;
  ditherGradientOffsetX: number;
  ditherGradientOffsetY: number;
  /**
   * Opt-in multi-pass shader pipeline. When present, the stages here replace the legacy
   * single-pass image/rez/distort/dither chain. Absent = legacy behaviour, unchanged.
   */
  pipeline?: PipelineStage[];
  /** 2 = gradient is a pipeline stage (1 = gradient was drawn in the source pass). */
  pipelineVersion?: number;
  /**
   * Set when a legacy setup was converted: the distort rotation (radians) and scale that were
   * moved into the source position so the framing matched. Switching back to legacy undoes it.
   */
  legacyFold?: { rotation: number; scale: number };
}

export interface BackgroundParams {
  noiseType: NoiseType;
  complexity: number;
  speed: number;
  scale: number;
  warp: number;
  contrast: number;
  bias: number;
  rotation: number;
  autoRotate: boolean;
  autoRotateSpeed: number;
  colorA: string;
  colorB: string;
  /** 'color' paints a flat solidColor; 'shader' (default, also when missing in older saves) runs noise + dither. */
  mode?: 'shader' | 'color';
  solidColor?: string;
  /** Shader mode with the noise source switched off: the stages below run on a flat solidColor instead. */
  noiseOff?: boolean;
  /** Stages run after the noise source. Missing = derived from the legacy dither params (see backgroundPipeline.ts). */
  pipeline?: PipelineStage[];
}

export interface AudioReactivityParams {
  enabled: boolean;
  attack: number;
  release: number;
  gain: number;
  modSpeed: number;
  modBrightness: number;
}

export type CompositionMode = 'video' | 'audio';
export type AudioVisualizerStyle = 'spectrum' | 'mel';
export type AudioVisualizerPlacement = 'bottom' | 'top' | 'frame';

export interface AudioVisualizerParams {
  enabled: boolean;
  style: AudioVisualizerStyle;
  placement: AudioVisualizerPlacement;
  sensitivity: number;
  height: number;
  thickness: number;
  opacity: number;
  colorLow: string;
  colorHigh: string;
}

export interface ExportParams {
  width: number;
  height: number;
  fps: number;
  duration: number;
  filenamePrefix: string;
  exportMode?: 'master' | 'web';
  invertFinalOutput?: boolean;
  startSecond: number;
  endSecond?: number;
  outroEnabled?: boolean;
}

export interface CaptionStyle {
  fontFamily: string;
  lineFontSize: number;
  wordFontSize: number;
  fontWeight: number;
  letterSpacing: number;
  lineHeight: number;
  horizontalPosition: number;
  verticalPosition: number;
  lineMaxWidth: number;
  textAlign: 'left' | 'center' | 'right';
  underlineMode: 'off' | 'draw' | 'fade';
  underlineEnabled?: boolean;
  underlineFadeMs: number;
  wordHighlightEnabled: boolean;
  lineSplitMode: 'sentence' | 'words' | 'chars' | 'duration' | 'balanced';
  lineMaxWords: number;
  lineMaxChars: number;
  lineMaxSeconds: number;
  lineTargetWords: number;
  color: string;
  dimColor: string;
  colorOpacity?: number;
  dimColorOpacity?: number;
  shadowEnabled?: boolean;
}

export interface MicroTimeline {
  id: string;
  name: string;
  startSecond: number;
  endSecond: number;
  color: string;
}

export interface MusicAsset {
  id: string;
  filename: string;
  originalName: string;
}

export interface MusicTimelineClip {
  id: string;
  assetId: string;
  trackIndex: 0 | 1;
  startSecond: number;
  durationSecond: number;
  sourceOffsetSecond: number;
  fadeInSecond: number;
  fadeOutSecond: number;
  color: string;
}

export type CaptionShaderWaveType = 'sine' | 'triangle' | 'sawtooth' | 'square' | 'pulse' | 'noise';

export interface CaptionShaderAnimationParams {
  speed: AnimationRange;
  frequency: AnimationRange;
  amplitude: AnimationRange;
  angle: AnimationRange;
  pulseWidth: AnimationRange;
}

export interface CaptionShaderParams {
  enabled: boolean;
  waveType: CaptionShaderWaveType;
  frequency: number;
  speed: number;
  amplitude: number;
  angleDeg: number;
  /** Duty cycle for pulse wave (0..1). Ignored for other wave types. */
  pulseWidth: number;
  animation: CaptionShaderAnimationParams;
}
