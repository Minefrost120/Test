import * as THREE from 'three';
import { GAME_CONFIG } from '../game/GameConfig';
import type { GameEvents } from '../game/GameEvents';
import type { Side } from '../game/types';

export interface LightOptions {
  side: Side;
  light: THREE.SpotLight;
  fill?: THREE.PointLight;
  bulb: THREE.MeshStandardMaterial;
  duration?: number;
  events: GameEvents;
  onChanged?: (on: boolean) => void;
}

/**
 * One of the two independent hallway lights. A press illuminates the enemy
 * approach for a bounded time, then automatically shuts off so the player
 * cannot simply hold both lights for free.
 */
export class LightController {
  readonly side: Side;
  private readonly light: THREE.SpotLight;
  private readonly fill?: THREE.PointLight;
  private readonly fillBase: number;
  private readonly bulb: THREE.MeshStandardMaterial;
  private readonly duration: number;
  private readonly events: GameEvents;
  private readonly onChanged?: (on: boolean) => void;
  private on = false;
  private timer = 0;
  private lockedOff = false;
  private powerOut = false;
  private baseIntensity: number;
  private intensity = 0;
  private flickerPhase = Math.random() * Math.PI * 2;

  constructor(options: LightOptions) {
    this.side = options.side;
    this.light = options.light;
    this.fill = options.fill;
    this.fillBase = options.fill?.intensity ?? 0;
    if (this.fill) this.fill.intensity = 0;
    this.bulb = options.bulb;
    this.duration = options.duration ?? GAME_CONFIG.office.lightDuration;
    this.events = options.events;
    this.onChanged = options.onChanged;
    this.baseIntensity = this.light.intensity;
    this.light.intensity = 0;
    this.applyBulb(false);
  }

  toggle(): boolean {
    if (this.lockedOff || this.powerOut) return false;
    return this.on ? this.turnOff() : this.turnOn();
  }

  turnOn(): boolean {
    if (this.lockedOff || this.powerOut || this.on) return false;
    this.on = true;
    this.timer = this.duration;
    this.events.emit('LIGHT_ON', { side: this.side });
    this.onChanged?.(true);
    return true;
  }

  turnOff(): boolean {
    if (!this.on) return false;
    this.on = false;
    this.timer = 0;
    this.events.emit('LIGHT_OFF', { side: this.side });
    this.onChanged?.(false);
    return true;
  }

  update(dt: number, elapsed: number): void {
    if (this.on) {
      this.timer -= dt;
      if (this.timer <= 0) this.turnOff();
    }
    const target = this.on && !this.powerOut ? this.baseIntensity : 0;
    this.intensity += (target - this.intensity) * Math.min(1, dt * 16);
    const flicker = this.on ? 0.94 + 0.06 * Math.sin(elapsed * 52 + this.flickerPhase) : 1;
    this.light.intensity = this.intensity * flicker;
    if (this.fill) {
      // Doorway spill fill so a figure standing at the threshold is readable
      // even when the spotlight is mostly behind it.
      this.fill.intensity = this.baseIntensity > 0
        ? (this.intensity / this.baseIntensity) * this.fillBase * flicker
        : 0;
    }
    this.applyBulb(this.on && this.intensity > 0.05);
  }

  isOn(): boolean {
    return this.on;
  }

  isLocked(): boolean {
    return this.lockedOff;
  }

  getTimeLeft(): number {
    return this.on ? this.timer : 0;
  }

  lockOff(): void {
    this.lockedOff = true;
    this.powerOut = true;
    if (this.on) {
      this.on = false;
      this.events.emit('LIGHT_OFF', { side: this.side });
      this.onChanged?.(false);
    }
    this.intensity = 0;
    this.light.intensity = 0;
    if (this.fill) this.fill.intensity = 0;
    this.applyBulb(false);
  }

  setPowerOut(powerOut: boolean): void {
    this.powerOut = powerOut;
    if (powerOut && this.on) {
      this.on = false;
      this.onChanged?.(false);
    }
    if (powerOut) {
      this.intensity = 0;
      this.light.intensity = 0;
      if (this.fill) this.fill.intensity = 0;
      this.applyBulb(false);
    }
  }

  reset(): void {
    if (this.on) this.onChanged?.(false);
    this.on = false;
    this.timer = 0;
    this.lockedOff = false;
    this.powerOut = false;
    this.intensity = 0;
    this.light.intensity = 0;
    if (this.fill) this.fill.intensity = 0;
    this.applyBulb(false);
  }

  private applyBulb(on: boolean): void {
    this.bulb.emissiveIntensity = on ? 3.2 : 0.05;
  }
}
