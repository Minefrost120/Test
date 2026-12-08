import * as THREE from 'three';
import type { GraphicsPreset, RoomId } from '../game/types';
import type { MaterialLibrary } from './Materials';
import type { TextureFactory } from './TextureFactory';
import { Restaurant } from './Restaurant';
import { EnvironmentLighting } from './EnvironmentLighting';
import { EnvironmentEffects } from './EnvironmentEffects';
import { MenuBackdrop } from './MenuBackdrop';
import { RoomGraph } from './RoomGraph';

/**
 * Scene ownership for the restaurant. The menu backdrop lives in its own scene
 * so the expensive gameplay scene does not need to be rebuilt when returning to
 * the title screen.
 */
export class World {
  readonly scene = new THREE.Scene();
  readonly restaurant: Restaurant;
  readonly lighting: EnvironmentLighting;
  readonly effects: EnvironmentEffects;
  readonly menu: MenuBackdrop;
  readonly graph = new RoomGraph();

  constructor(
    private readonly materials: MaterialLibrary,
    textures: TextureFactory,
  ) {
    this.scene.name = 'StarlightDinerScene';
    this.restaurant = new Restaurant(materials);
    this.scene.add(this.restaurant.group);
    this.lighting = new EnvironmentLighting(this.scene, materials);
    this.effects = new EnvironmentEffects(this.scene, materials, textures);
    this.menu = new MenuBackdrop(materials);
  }

  update(dt: number, elapsed: number): void {
    this.lighting.update(dt, elapsed);
    this.effects.update(dt, elapsed);
  }

  updateMenu(dt: number): void {
    this.menu.update(dt);
  }

  setFeedBoost(active: boolean): void {
    this.lighting.setFeedBoost(active);
  }

  setBlackout(active: boolean): void {
    this.lighting.setBlackout(active);
    if (active) this.effects.setPreset('LOW');
  }

  setPreset(preset: GraphicsPreset): void {
    this.lighting.setPreset(preset);
    this.effects.setPreset(preset);
  }

  showApparition(roomId: RoomId, duration = 8): void {
    this.effects.showApparition(roomId, duration);
  }

  setMenuAspect(aspect: number): void {
    this.menu.setAspect(aspect);
  }

  dispose(): void {
    this.restaurant.dispose();
    this.lighting.dispose();
    this.effects.dispose();
    this.menu.dispose();
    this.materials.dispose();
  }
}
