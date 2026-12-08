import * as THREE from 'three';
import type { RoomId } from '../game/types';
import type { GraphicsPreset } from '../game/types';
import type { MaterialLibrary } from './Materials';
import { ROOMS } from './Room';
import type { TextureFactory } from './TextureFactory';

/**
 * Cheap, convincing environmental atmosphere: floating dust, additive light
 * shafts and a rare shadow figure used by the secret-event system.
 */
export class EnvironmentEffects {
  private dust: THREE.Points | null = null;
  private dustPositions: Float32Array | null = null;
  private dustSpeeds: Float32Array | null = null;
  private cones: THREE.Mesh[] = [];
  private apparition: THREE.Group;
  private apparitionTimer = 0;
  private apparitionSway = 0;
  private preset: GraphicsPreset = 'HIGH';

  constructor(
    private scene: THREE.Scene,
    private materials: MaterialLibrary,
    private textures: TextureFactory,
  ) {
    this.buildDust();
    this.buildCones();
    this.apparition = this.buildApparition();
    scene.add(this.apparition);
  }

  private buildDust(): void {
    const count = 720;
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = -19 + Math.random() * 36;
      positions[i * 3 + 1] = 0.3 + Math.random() * 3.3;
      positions[i * 3 + 2] = -25 + Math.random() * 28;
      speeds[i] = 0.02 + Math.random() * 0.07;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    let map: THREE.Texture | undefined;
    if (ctx) {
      const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      gradient.addColorStop(0, 'rgba(255,255,255,0.9)');
      gradient.addColorStop(0.35, 'rgba(255,255,255,0.25)');
      gradient.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 64, 64);
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      map = texture;
    }
    const material = new THREE.PointsMaterial({
      color: 0xb8c6bd,
      size: 0.065,
      map,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    this.dust = new THREE.Points(geometry, material);
    this.dust.frustumCulled = false;
    this.scene.add(this.dust);
    this.dustPositions = positions;
    this.dustSpeeds = speeds;
  }

  private buildCones(): void {
    const material = new THREE.MeshBasicMaterial({
      color: 0xffc78c,
      transparent: true,
      opacity: 0.022,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    material.userData.disposeMaterial = true;
    const specs: { x: number; y: number; z: number; r: number; h: number }[] = [
      { x: -4.2, y: 3.4, z: -23.0, r: 2.6, h: 3.6 },
      { x: 4.2, y: 3.4, z: -23.0, r: 2.6, h: 3.6 },
      { x: -8.5, y: 3.4, z: -7.0, r: 1.8, h: 3.2 },
      { x: 8.5, y: 3.4, z: -7.0, r: 1.8, h: 3.2 },
    ];
    for (const spec of specs) {
      const geometry = new THREE.ConeGeometry(spec.r, spec.h, 18, 1, true);
      const cone = new THREE.Mesh(geometry, material);
      cone.position.set(spec.x, spec.y, spec.z);
      cone.renderOrder = 2;
      this.scene.add(cone);
      this.cones.push(cone);
    }
  }

  private buildApparition(): THREE.Group {
    const group = new THREE.Group();
    const dark = this.materials.solid(0x050506, 0.98, 0);
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 1.1, 6, 10), dark);
    body.position.y = 1.05;
    group.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), dark);
    head.position.y = 1.85;
    head.scale.set(0.9, 1.15, 0.9);
    group.add(head);
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.9, 4, 6), dark);
      arm.position.set(side * 0.3, 1.15, 0);
      arm.rotation.z = side * 0.08;
      group.add(arm);
      const eye = new THREE.Mesh(
        new THREE.SphereGeometry(0.022, 6, 4),
        this.materials.emissive(0xd83a26, 1.3),
      );
      eye.position.set(side * 0.08, 1.9, 0.21);
      group.add(eye);
    }
    group.visible = false;
    group.name = 'apparition';
    return group;
  }

  update(dt: number, elapsed: number): void {
    if (this.dust && this.dustPositions && this.dustSpeeds) {
      const positions = this.dustPositions;
      for (let i = 0; i < this.dustSpeeds.length; i += 1) {
        const index = i * 3;
        positions[index + 1] -= this.dustSpeeds[i] * dt;
        positions[index] += Math.sin(elapsed * 0.3 + i) * dt * 0.03;
        if (positions[index + 1] < 0.1) {
          positions[index + 1] = 3.6;
          positions[index] = -19 + Math.random() * 36;
          positions[index + 2] = -25 + Math.random() * 28;
        }
      }
      (this.dust.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    }
    if (this.apparition.visible) {
      this.apparitionTimer -= dt;
      this.apparitionSway += dt;
      this.apparition.position.y = Math.sin(this.apparitionSway * 1.2) * 0.02;
      this.apparition.rotation.y = Math.sin(this.apparitionSway * 0.7) * 0.12;
      if (this.apparitionTimer <= 0) this.apparition.visible = false;
    }
    for (let i = 0; i < this.cones.length; i += 1) {
      const material = this.cones[i].material as THREE.MeshBasicMaterial;
      material.opacity = 0.016 + 0.008 * Math.sin(elapsed * 0.6 + i);
    }
  }

  showApparition(roomId: RoomId, duration = 8): void {
    const room = ROOMS[roomId];
    const x = (room.bounds.minX + room.bounds.maxX) / 2;
    const z = (room.bounds.minZ + room.bounds.maxZ) / 2;
    this.apparition.position.set(x, 0, z);
    this.apparition.rotation.set(0, 0, 0);
    this.apparition.visible = true;
    this.apparitionTimer = duration;
    this.apparitionSway = 0;
  }

  hideApparition(): void {
    this.apparition.visible = false;
    this.apparitionTimer = 0;
  }

  setPreset(preset: GraphicsPreset): void {
    this.preset = preset;
    if (this.dust) this.dust.visible = preset !== 'LOW';
    for (const cone of this.cones) cone.visible = preset !== 'LOW';
    if (preset === 'LOW') this.apparition.visible = false;
    void this.textures;
  }

  getPreset(): GraphicsPreset {
    return this.preset;
  }

  dispose(): void {
    this.dust?.geometry.dispose();
    if (this.dust) {
      const material = this.dust.material as THREE.PointsMaterial;
      material.map?.dispose();
      material.dispose();
      this.dust.removeFromParent();
    }
    for (const cone of this.cones) {
      cone.geometry.dispose();
      (cone.material as THREE.Material).dispose();
      cone.removeFromParent();
    }
    this.cones = [];
    this.dust = null;
    this.dustPositions = null;
    this.dustSpeeds = null;
    this.apparition.removeFromParent();
  }
}
