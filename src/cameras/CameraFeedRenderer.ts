import * as THREE from 'three';
import type { SecurityCameraManager } from './SecurityCameraManager';
import type { CameraEffects } from './CameraEffects';

/**
 * Renders the actual 3D scene through the selected CCTV camera into a
 * WebGLRenderTarget. The tablet displays that texture through CameraEffects.
 * Nothing here uses captured frames or static images.
 */
export class CameraFeedRenderer {
  target: THREE.WebGLRenderTarget;
  private renderer: THREE.WebGLRenderer;
  private cameras: SecurityCameraManager;
  private effects: CameraEffects;
  private width: number;
  private height: number;

  constructor(
    renderer: THREE.WebGLRenderer,
    cameras: SecurityCameraManager,
    effects: CameraEffects,
    width: number,
    height: number,
  ) {
    this.renderer = renderer;
    this.cameras = cameras;
    this.effects = effects;
    this.width = width;
    this.height = height;
    this.target = this.createTarget(width, height);
    this.effects.setFeed(this.target.texture);
  }

  private createTarget(width: number, height: number): THREE.WebGLRenderTarget {
    const target = new THREE.WebGLRenderTarget(width, height, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.HalfFloatType,
      depthBuffer: true,
      stencilBuffer: false,
    });
    target.texture.colorSpace = THREE.LinearSRGBColorSpace;
    target.texture.generateMipmaps = false;
    return target;
  }

  setSize(width: number, height: number): void {
    const w = Math.max(320, Math.round(width));
    const h = Math.max(180, Math.round(height));
    if (w === this.width && h === this.height) return;
    this.width = w;
    this.height = h;
    const previous = this.target;
    this.target = this.createTarget(w, h);
    this.effects.setFeed(this.target.texture);
    previous.dispose();
  }

  /**
   * Renders a single surveillance frame. Tone mapping is disabled for this pass
   * so the feed shader receives linear HDR data and the composer applies ACES
   * exactly once for the final tablet surface.
   */
  render(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    hideTablet: () => void,
    restoreTablet: () => void,
  ): void {
    const previousTarget = this.renderer.getRenderTarget();
    const previousToneMapping = this.renderer.toneMapping;
    hideTablet();
    this.renderer.toneMapping = THREE.NoToneMapping;
    camera.aspect = this.width / this.height;
    camera.updateProjectionMatrix();
    this.renderer.setRenderTarget(this.target);
    this.renderer.clear();
    this.renderer.render(scene, camera);
    this.renderer.setRenderTarget(previousTarget);
    this.renderer.toneMapping = previousToneMapping;
    restoreTablet();
  }

  getTexture(): THREE.Texture {
    return this.target.texture;
  }

  dispose(): void {
    this.target.dispose();
  }
}
