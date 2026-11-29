import * as THREE from 'three';
import { pipelineVertexShader, stagePreamble, presentFragmentShader, identityUvFragmentShader } from '../../shaders/pipeline/common';
import { MAX_VIDEO_GRADIENT_STOPS, type VideoGradientStop } from '../types';
import { resolveAnimationValue } from '../videoPositionAnimation';
import { getShaderDefinition } from './registry';
import type { PipelineStage, StageParamValue } from './types';

const rtOptions: THREE.RenderTargetOptions = {
  minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat,
  depthBuffer: false, stencilBuffer: false,
};

const uvTargetOptions: THREE.RenderTargetOptions = { ...rtOptions, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };

interface StageMaterial { type: string; material: THREE.ShaderMaterial }

/**
 * Shared stage runner for the video and background pipelines. The caller draws its source
 * into `sourceTarget`, then `run` applies each stage in order (ping-ponging between two
 * targets with blending off so alpha is carried through) and presents the result.
 */
export class StageChain {
  readonly resolution = new THREE.Vector2(1, 1);
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private targets: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget];
  private uvTargets: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget];
  private present: THREE.ShaderMaterial;
  private identityUv: THREE.ShaderMaterial;
  private stageMaterials = new Map<string, StageMaterial>();
  private warpMaterials = new Map<string, StageMaterial>();

  constructor(private renderer: THREE.WebGLRenderer) {
    this.targets = [new THREE.WebGLRenderTarget(1, 1, rtOptions), new THREE.WebGLRenderTarget(1, 1, rtOptions)];
    this.uvTargets = [new THREE.WebGLRenderTarget(1, 1, uvTargetOptions), new THREE.WebGLRenderTarget(1, 1, uvTargetOptions)];
    this.scene.add(this.quad);
    this.identityUv = new THREE.ShaderMaterial({
      vertexShader: pipelineVertexShader, fragmentShader: identityUvFragmentShader, blending: THREE.NoBlending, depthTest: false,
      uniforms: { uResolution: { value: this.resolution }, uTime: { value: 0 }, tInput: { value: null }, tUv: { value: null } },
    });
    // Transparent blending so exports/preview composite the same way the legacy shaders did.
    this.present = new THREE.ShaderMaterial({
      vertexShader: pipelineVertexShader, fragmentShader: presentFragmentShader, transparent: true, depthTest: false,
      uniforms: { tInput: { value: null } },
    });
  }

  get sourceTarget(): THREE.WebGLRenderTarget { return this.targets[0]; }
  /** Where a caller writes its own starting image-space map (see `run`'s `uvProvided`). */
  get uvSourceTarget(): THREE.WebGLRenderTarget { return this.uvTargets[0]; }

  /** True when some stage reads the image-space map, so the caller should fill `uvSourceTarget`. */
  needsUv(stages: PipelineStage[]): boolean {
    return stages.some((s) => getShaderDefinition(s.type)?.usesUv?.(s.params));
  }

  setSize(width: number, height: number) {
    this.resolution.set(width, height);
    this.targets.forEach((t) => t.setSize(width, height));
    this.uvTargets.forEach((t) => t.setSize(width, height));
  }

  /**
   * `stages` are the ones to run (already filtered); `all` is the full list, used to free materials of removed stages.
   * `uvProvided`: the caller already drew its starting image-space map into `uvSourceTarget`; otherwise screen space is used.
   */
  run(stages: PipelineStage[], all: PipelineStage[], time: number, out: THREE.WebGLRenderTarget | null = null, uvProvided = false) {
    this.pruneMaterials(all);
    const withUv = this.needsUv(stages);
    if (withUv && !uvProvided) this.draw(this.identityUv, this.uvTargets[0]);
    let read = 0;
    let uvRead = 0;
    for (const stage of stages) {
      const mat = this.materialFor(stage, this.stageMaterials, false);
      mat.uniforms.tInput.value = this.targets[read].texture;
      mat.uniforms.tUv.value = this.uvTargets[uvRead].texture;
      mat.uniforms.uTime.value = time;
      this.applyStageParams(mat, stage, time);
      const write = 1 - read;
      this.draw(mat, this.targets[write]);
      read = write;
      if (withUv && getShaderDefinition(stage.type)?.warpFragment) {
        const warp = this.materialFor(stage, this.warpMaterials, true);
        warp.uniforms.tUv.value = this.uvTargets[uvRead].texture;
        warp.uniforms.uTime.value = time;
        this.applyStageParams(warp, stage, time);
        this.draw(warp, this.uvTargets[1 - uvRead]);
        uvRead = 1 - uvRead;
      }
    }
    this.present.uniforms.tInput.value = this.targets[read].texture;
    this.renderer.setClearColor(0x000000, 0);
    this.draw(this.present, out, true);
  }

  draw(material: THREE.Material, target: THREE.WebGLRenderTarget | null, clear = false) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    if (clear) this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
  }

  private materialFor(stage: PipelineStage, cache: Map<string, StageMaterial>, warp: boolean): THREE.ShaderMaterial {
    const cached = cache.get(stage.id);
    if (cached && cached.type === stage.type) return cached.material;
    cached?.material.dispose();
    const def = getShaderDefinition(stage.type)!;
    const uniforms: Record<string, THREE.IUniform> = {
      tInput: { value: null }, tUv: { value: null }, uResolution: { value: this.resolution }, uTime: { value: 0 },
    };
    for (const [key, value] of Object.entries(def.defaults)) {
      if (Array.isArray(value)) {
        // Gradient stops: parallel arrays so GLSL can index them.
        uniforms[`u_${key}Count`] = { value: 2 };
        uniforms[`u_${key}Colors`] = { value: Array.from({ length: MAX_VIDEO_GRADIENT_STOPS }, () => new THREE.Color()) };
        uniforms[`u_${key}Opacities`] = { value: new Array(MAX_VIDEO_GRADIENT_STOPS).fill(1) };
        uniforms[`u_${key}Positions`] = { value: new Array(MAX_VIDEO_GRADIENT_STOPS).fill(1) };
      } else {
        uniforms[`u_${key}`] = { value: typeof value === 'string' ? new THREE.Color(value) : value };
      }
    }
    const material = new THREE.ShaderMaterial({
      vertexShader: pipelineVertexShader, fragmentShader: stagePreamble + (warp ? def.warpFragment! : def.fragment),
      uniforms, blending: THREE.NoBlending, depthTest: false,
    });
    cache.set(stage.id, { type: stage.type, material });
    return material;
  }

  private applyStageParams(material: THREE.ShaderMaterial, stage: PipelineStage, time: number) {
    for (const [key, raw] of Object.entries(stage.params)) {
      if (Array.isArray(raw)) { this.applyStops(material, key, raw); continue; }
      const uniform = material.uniforms[`u_${key}`];
      if (!uniform) continue;
      let value: StageParamValue = raw;
      const range = stage.animation?.[key];
      if (typeof raw === 'number' && range) value = resolveAnimationValue(range, raw, time);
      if (typeof value === 'string') (uniform.value as THREE.Color).set(value);
      else uniform.value = value;
    }
  }

  private applyStops(material: THREE.ShaderMaterial, key: string, stops: VideoGradientStop[]) {
    const u = material.uniforms;
    if (!u[`u_${key}Count`] || stops.length === 0) return;
    u[`u_${key}Count`].value = Math.min(MAX_VIDEO_GRADIENT_STOPS, stops.length);
    for (let i = 0; i < MAX_VIDEO_GRADIENT_STOPS; i += 1) {
      const stop = stops[Math.min(i, stops.length - 1)];
      (u[`u_${key}Colors`].value as THREE.Color[])[i].set(stop.color);
      u[`u_${key}Opacities`].value[i] = stop.opacity;
      u[`u_${key}Positions`].value[i] = stop.position;
    }
  }

  private pruneMaterials(stages: PipelineStage[]) {
    const live = new Set(stages.map((s) => s.id));
    for (const cache of [this.stageMaterials, this.warpMaterials]) {
      if (cache.size <= stages.length) continue;
      for (const [id, entry] of cache) {
        if (!live.has(id)) { entry.material.dispose(); cache.delete(id); }
      }
    }
  }

  dispose() {
    this.targets.forEach((t) => t.dispose());
    this.uvTargets.forEach((t) => t.dispose());
    this.present.dispose();
    this.identityUv.dispose();
    for (const cache of [this.stageMaterials, this.warpMaterials]) {
      cache.forEach((e) => e.material.dispose());
      cache.clear();
    }
    this.quad.geometry.dispose();
  }
}
