import * as THREE from 'three';
import { GAME_CONFIG } from '../game/GameConfig';
import type { GraphicsPreset } from '../game/types';
import type { MaterialLibrary } from './Materials';
import { ROOMS, ROOM_ORDER } from './Room';

interface FlickerLight {
  light: THREE.PointLight;
  base: number;
  amount: number;
  phase: number;
}

/**
 * Atmospheric restaurant lighting: one practical per room, a handful of accent
 * lights, and low emergency lamps. Only the office/hall practicals cast shadows.
 */
export class EnvironmentLighting {
  private scene: THREE.Scene;
  private flickers: FlickerLight[] = [];
  private emergencyLights: THREE.PointLight[] = [];
  private accentLights: THREE.Light[] = [];
  private fixtures: THREE.Object3D[] = [];
  readonly feedAmbient: THREE.AmbientLight;
  private blackout = false;
  private preset: GraphicsPreset = 'HIGH';

  constructor(scene: THREE.Scene, private materials: MaterialLibrary) {
    this.scene = scene;
    scene.background = new THREE.Color(0x030509);
    scene.fog = new THREE.FogExp2(0x04070b, 0.018);

    const hemisphere = new THREE.HemisphereLight(0x3d5059, 0x090706, 0.48);
    scene.add(hemisphere);
    this.feedAmbient = new THREE.AmbientLight(0xc5dbd4, 0);
    scene.add(this.feedAmbient);

    for (const id of ROOM_ORDER) {
      const room = ROOMS[id];
      const centerX = (room.bounds.minX + room.bounds.maxX) / 2;
      const centerZ = (room.bounds.minZ + room.bounds.maxZ) / 2;
      const light = new THREE.PointLight(
        room.light.color,
        room.light.intensity * 2.6,
        room.light.distance,
        2,
      );
      light.position.set(centerX, room.light.height, centerZ);
      scene.add(light);
      this.flickers.push({
        light,
        base: room.light.intensity * 2.6,
        amount: room.light.flicker,
        phase: (id.length * 7.13) % 10,
      });
    }

    // Stage spotlights (no shadows: the office shadows are the important ones).
    for (const x of [-4.2, 4.2]) {
      const spot = new THREE.SpotLight(0xffd1a0, 64, 18, 0.68, 0.7, 1.6);
      spot.position.set(x, 3.7, -23.4);
      spot.target.position.set(x * 0.5, 0.6, -21.8);
      scene.add(spot);
      scene.add(spot.target);
      this.accentLights.push(spot);
    }

    // Arcade neon glow.
    const arcadeGlow = new THREE.PointLight(0x6f7cff, 14, 12, 2);
    arcadeGlow.position.set(-13.8, 2.9, -15.6);
    scene.add(arcadeGlow);
    this.accentLights.push(arcadeGlow);

    // Party room string lights.
    const partyGlow = new THREE.PointLight(0xffa36b, 12, 12, 2);
    partyGlow.position.set(13.2, 3.0, -21);
    scene.add(partyGlow);
    this.accentLights.push(partyGlow);

    // Emergency fixtures in the approach corridors.
    this.addEmergency(-10.7, 2.35, -3.7, false);
    this.addEmergency(10.7, 2.35, -3.7, false);
    this.addEmergency(-10.72, 2.35, -5.3, true);
    this.addEmergency(10.72, 2.35, -5.3, true);
  }

  private addEmergency(x: number, y: number, z: number, side: boolean): void {
    const group = new THREE.Group();
    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.36, 0.06),
      this.materials.darkMetal,
    );
    group.add(housing);
    const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.26), this.materials.emissiveRed);
    lens.position.z = 0.035;
    group.add(lens);
    group.position.set(x, y, z);
    group.rotation.y = side ? (x < 0 ? Math.PI / 2 : -Math.PI / 2) : x < 0 ? Math.PI / 2 : -Math.PI / 2;
    this.scene.add(group);
    this.fixtures.push(group);

    const light = new THREE.PointLight(0xff351f, 1.15, 5.5, 2);
    light.position.set(x + (x < 0 ? 0.1 : -0.1), y, z + 0.14);
    this.scene.add(light);
    this.emergencyLights.push(light);
  }

  update(_dt: number, elapsed: number): void {
    if (this.blackout) {
      for (const flicker of this.flickers) flicker.light.intensity = 0;
      for (const accent of this.accentLights) accent.intensity = 0;
      return;
    }
    for (const flicker of this.flickers) {
      const { light, base, amount, phase } = flicker;
      if (amount <= 0) {
        light.intensity = base;
        continue;
      }
      // Cheap deterministic fluorescent stutter.
      const wobble =
        Math.sin(elapsed * (9.5 + phase) + phase) * Math.sin(elapsed * 23.7 + phase * 2.1);
      const dropout = wobble > 0.86 - amount * 0.16;
      const breathe = 0.94 + 0.06 * Math.sin(elapsed * 1.7 + phase);
      light.intensity = base * (dropout ? 0.18 : breathe);
    }
    for (let index = 0; index < this.emergencyLights.length; index += 1) {
      const light = this.emergencyLights[index];
      light.intensity = 1.0 + Math.sin(elapsed * 1.3 + index * 2.2) * 0.18;
    }
    for (const accent of this.accentLights) {
      if (accent instanceof THREE.SpotLight) {
        accent.intensity = 60 + Math.sin(elapsed * 2.2) * 5;
      }
    }
  }

  setFeedBoost(active: boolean): void {
    this.feedAmbient.intensity = active ? 0.55 : 0;
  }

  setBlackout(active: boolean): void {
    this.blackout = active;
    for (const light of this.emergencyLights) light.visible = active || true;
    if (active) {
      for (const flicker of this.flickers) flicker.light.intensity = 0;
      for (const accent of this.accentLights) accent.intensity = 0;
    }
  }

  setPreset(preset: GraphicsPreset): void {
    this.preset = preset;
    const low = preset === 'LOW';
    for (const accent of this.accentLights) accent.visible = !low;
    if (low) {
      for (const flicker of this.flickers) {
        flicker.amount = Math.min(flicker.amount, 0.3);
      }
    }
    void GAME_CONFIG;
  }

  getPreset(): GraphicsPreset {
    return this.preset;
  }

  dispose(): void {
    for (const fixture of this.fixtures) {
      fixture.traverse((child) => {
        if (child instanceof THREE.Mesh) child.geometry.dispose();
      });
      fixture.removeFromParent();
    }
    for (const flicker of this.flickers) flicker.light.removeFromParent();
    for (const light of this.emergencyLights) light.removeFromParent();
    for (const light of this.accentLights) light.removeFromParent();
    this.feedAmbient.removeFromParent();
    this.flickers = [];
    this.emergencyLights = [];
    this.accentLights = [];
    this.fixtures = [];
  }
}
