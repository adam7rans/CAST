import * as THREE from 'three';
import { pipelineVertexShader } from '../../shaders/pipeline/common';
import { sourceFragmentShader, sourceUvFragmentShader } from '../../shaders/pipeline/sourceShader';
import type { VideoShaderParams } from '../types';
import { resolveAnimationValue } from '../videoPositionAnimation';
import { getShaderDefinition } from './registry';
import { StageChain } from './StageChain';

/**
 * Runs the video through: source pass (position) -> each enabled stage in order -> present to canvas.
 * Stage execution is shared with the background pipeline via StageChain.
 */
export class PipelineRenderer {
  private chain: StageChain;
  private source: THREE.ShaderMaterial;
  private sourceUv: THREE.ShaderMaterial;

  constructor(renderer: THREE.WebGLRenderer) {
    this.chain = new StageChain(renderer);
    const uniforms = () => ({
      uResolution: { value: this.chain.resolution }, uTime: { value: 0 }, tInput: { value: null }, tUv: { value: null },
      uUvScale: { value: new THREE.Vector2(1, 1) },
      uPositionX: { value: 0 }, uPositionY: { value: 0 }, uPositionRotation: { value: 0 }, uPositionScale: { value: 1 },
    });
    const make = (fragmentShader: string) => new THREE.ShaderMaterial({
      vertexShader: pipelineVertexShader, fragmentShader, blending: THREE.NoBlending, depthTest: false, uniforms: uniforms(),
    });
    this.source = make(sourceFragmentShader);
    this.sourceUv = make(sourceUvFragmentShader);
  }

  setSize(width: number, height: number) {
    this.chain.setSize(width, height);
  }

  render(params: VideoShaderParams, video: THREE.Texture, uvScale: THREE.Vector2, time: number) {
    // The Shader switch bypasses everything except gradients, matching the legacy behaviour.
    const all = params.pipeline ?? [];
    const stages = all.filter((s) => s.enabled && getShaderDefinition(s.type) && (params.shaderEnabled || s.type === 'gradient'));
    this.applySource(this.source, params, video, uvScale, time);
    this.chain.draw(this.source, this.chain.sourceTarget);
    const withUv = this.chain.needsUv(stages);
    if (withUv) {
      this.applySource(this.sourceUv, params, video, uvScale, time);
      this.chain.draw(this.sourceUv, this.chain.uvSourceTarget);
    }
    this.chain.run(stages, all, time, null, withUv);
  }

  private applySource(material: THREE.ShaderMaterial, p: VideoShaderParams, video: THREE.Texture, uvScale: THREE.Vector2, time: number) {
    const u = material.uniforms;
    u.tInput.value = video;
    u.uTime.value = time;
    (u.uUvScale.value as THREE.Vector2).copy(uvScale);
    const a = p.positionAnimation;
    u.uPositionX.value = resolveAnimationValue(a.horizontal, p.positionX, time);
    u.uPositionY.value = resolveAnimationValue(a.vertical, p.positionY, time);
    u.uPositionRotation.value = resolveAnimationValue(a.rotation, p.positionRotation, time);
    u.uPositionScale.value = resolveAnimationValue(a.scale, p.positionScale, time);
  }

  dispose() {
    this.chain.dispose();
    this.source.dispose();
    this.sourceUv.dispose();
  }
}
