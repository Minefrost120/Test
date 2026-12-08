import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { GAME_CONFIG } from '../game/GameConfig';
import type { GraphicsPreset } from '../game/types';
import { GrainEffect } from './GrainEffect';

/**
 * Composer pipeline: render -> restrained bloom -> grain/vignette/CA -> output.
 * Tone mapping and color space conversion happen once, in OutputPass.
 */
export class PostProcessing {
  readonly composer: EffectComposer;
  readonly grain = new GrainEffect();
  private renderPass: RenderPass;
  private bloom: UnrealBloomPass;
  private output: OutputPass;
  private preset: GraphicsPreset = 'HIGH';
  private width = 1920;
  private height = 1080;

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
    this.composer = new EffectComposer(renderer);
    this.renderPass = new RenderPass(scene, camera);
    this.composer.addPass(this.renderPass);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.32, 0.6, 0.88);
    this.composer.addPass(this.bloom);
    this.composer.addPass(this.grain.pass);
    this.output = new OutputPass();
    this.composer.addPass(this.output);
    this.setPreset('HIGH');
  }

  setScene(scene: THREE.Scene, camera: THREE.Camera): void {
    this.renderPass.scene = scene;
    this.renderPass.camera = camera;
  }

  setPreset(preset: GraphicsPreset): void {
    this.preset = preset;
    const config = GAME_CONFIG.graphics.presets[preset];
    this.bloom.enabled = config.bloom;
    this.grain.configure({
      grain: config.grain,
      aberration: config.chromatic,
      vignette: preset === 'LOW' ? 0.28 : 0.42,
      brightness: 1,
    });
  }

  getPreset(): GraphicsPreset {
    return this.preset;
  }

  setSize(width: number, height: number, pixelRatio: number): void {
    this.width = width;
    this.height = height;
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(width, height);
    this.grain.setSize(width * pixelRatio, height * pixelRatio);
    this.bloom.setSize(width, height);
  }

  setBrightness(brightness: number): void {
    this.grain.setBrightness(brightness);
  }

  setGlitch(amount: number): void {
    this.grain.setGlitch(amount);
  }

  render(dt: number): void {
    this.grain.update(dt);
    this.composer.render(dt);
  }

  dispose(): void {
    this.composer.dispose();
    this.bloom.dispose();
    this.grain.dispose();
  }
}
