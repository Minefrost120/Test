import * as THREE from 'three';
import { GAME_CONFIG } from '../game/GameConfig';
import type { GameEvents } from '../game/GameEvents';
import type { DoorState, Side } from '../game/types';

export interface DoorOptions {
  side: Side;
  mesh: THREE.Object3D;
  closedY: number;
  openY: number;
  travelSeconds?: number;
  events: GameEvents;
  indicator?: THREE.MeshStandardMaterial;
  onCommand?: (kind: 'open' | 'close') => void;
}

/**
 * Mechanical security door with an explicit four-state animation. Requests in
 * an invalid direction are rejected rather than snapping the mesh, and a power
 * failures locks the door permanently open.
 */
export class DoorController {
  readonly side: Side;
  private readonly mesh: THREE.Object3D;
  private readonly closedY: number;
  private readonly openY: number;
  private readonly speed: number;
  private readonly events: GameEvents;
  private readonly indicator?: THREE.MeshStandardMaterial;
  private readonly onCommand?: (kind: 'open' | 'close') => void;
  private progress = 0;
  state: DoorState = 'OPEN';
  lockedOpen = false;

  constructor(options: DoorOptions) {
    this.side = options.side;
    this.mesh = options.mesh;
    this.closedY = options.closedY;
    this.openY = options.openY;
    this.events = options.events;
    this.indicator = options.indicator;
    this.onCommand = options.onCommand;
    const seconds = options.travelSeconds ?? GAME_CONFIG.office.doorTravelSeconds;
    this.speed = 1 / Math.max(0.1, seconds);
    this.applyVisual();
    this.updateIndicator();
  }

  open(): boolean {
    if (this.lockedOpen) return false;
    if (this.state === 'OPEN' || this.state === 'OPENING') return false;
    this.state = 'OPENING';
    this.onCommand?.('open');
    this.updateIndicator();
    return true;
  }

  close(): boolean {
    if (this.lockedOpen) return false;
    if (this.state === 'CLOSED' || this.state === 'CLOSING') return false;
    this.state = 'CLOSING';
    this.onCommand?.('close');
    this.updateIndicator();
    return true;
  }

  toggle(): boolean {
    if (this.lockedOpen) return false;
    return this.isClosedOrClosing() ? this.open() : this.close();
  }

  update(dt: number): void {
    if (this.state === 'OPENING') {
      this.progress = Math.max(0, this.progress - this.speed * dt);
      if (this.progress <= 0.001) {
        this.progress = 0;
        this.state = 'OPEN';
        this.events.emit('DOOR_OPENED', { side: this.side });
        this.updateIndicator();
      }
    } else if (this.state === 'CLOSING') {
      this.progress = Math.min(1, this.progress + this.speed * dt);
      if (this.progress >= 0.999) {
        this.progress = 1;
        this.state = 'CLOSED';
        this.events.emit('DOOR_CLOSED', { side: this.side });
        this.updateIndicator();
      }
    }
    this.applyVisual();
  }

  isClosed(): boolean {
    return this.state === 'CLOSED';
  }

  /** Physically low enough to stop an animatronic. */
  isBlocking(): boolean {
    return this.progress > 0.62;
  }

  isOpen(): boolean {
    return this.state === 'OPEN' && this.progress === 0;
  }

  isAnimating(): boolean {
    return this.state === 'CLOSING' || this.state === 'OPENING';
  }

  isDrawingPower(): boolean {
    return this.state === 'CLOSED' || this.state === 'CLOSING';
  }

  getProgress(): number {
    return this.progress;
  }

  /** Power failure: the door is forced open and can no longer be operated. */
  forceOpen(): void {
    this.lockedOpen = true;
    if (this.state !== 'OPEN' || this.progress > 0) {
      this.state = 'OPENING';
      this.onCommand?.('open');
    }
    this.updateIndicator();
  }

  reset(): void {
    this.lockedOpen = false;
    this.state = 'OPEN';
    this.progress = 0;
    this.applyVisual();
    this.updateIndicator();
  }

  private applyVisual(): void {
    this.mesh.position.y = this.openY + (this.closedY - this.openY) * this.progress;
  }

  private updateIndicator(): void {
    if (!this.indicator) return;
    if (this.lockedOpen) {
      this.indicator.emissive.setHex(0x772211);
      this.indicator.emissiveIntensity = 0.45;
      return;
    }
    if (this.state === 'CLOSED' || this.state === 'CLOSING') {
      this.indicator.emissive.setHex(0xff2f1f);
      this.indicator.emissiveIntensity = 1.5;
    } else {
      this.indicator.emissive.setHex(0x42ff88);
      this.indicator.emissiveIntensity = 1.1;
    }
  }

  private isClosedOrClosing(): boolean {
    return this.state === 'CLOSED' || this.state === 'CLOSING';
  }
}
