import * as THREE from 'three';
import type { GameSettings } from '../game/types';
import type { FreeRoamWorld } from './FreeRoamWorld';

export interface MovementInput {
  forward: number;
  right: number;
  sprint: boolean;
  crouch: boolean;
}

const WALK_SPEED = 3.25;
const SPRINT_SPEED = 5.7;
const CROUCH_SPEED = 1.55;
const ACCELERATION = 11;
const RADIUS = 0.34;
const EYE_HEIGHT = 1.68;
const CROUCH_HEIGHT = 1.08;

/**
 * First-person controller for the free-roam maps. Collision is resolved one
 * axis at a time against the builder's AABBs so sliding along walls, counters
 * and closed doors feels predictable instead of sticky.
 */
export class FreeRoamPlayer {
  readonly position = new THREE.Vector3();
  yaw = 0;
  pitch = 0;
  battery = 1;
  stamina = 1;
  flashlightOn = true;
  infiniteBattery = false;
  hidden = false;
  hidingId: string | null = null;
  hidingLabel: string | null = null;
  sprinting = false;
  crouched = false;
  moving = false;
  noise = 0;

  private velocity = new THREE.Vector2();
  private bob = 0;
  private footstepTimer = 0;
  private stepInterval = 0.5;
  private crouchToggle = false;
  private forcedHide = false;
  private readonly keys = new Set<string>();
  private settings: GameSettings | null = null;
  private enabled = true;
  onFootstep: ((kind: 'walk' | 'sprint' | 'crouch') => void) | null = null;
  onFlashlightToggle: (() => void) | null = null;

  constructor(private readonly world: FreeRoamWorld) {}

  setSettings(settings: GameSettings): void {
    this.settings = settings;
  }

  enable(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.keys.clear();
  }

  get inputEnabled(): boolean {
    return this.enabled;
  }

  get heldKeys(): string[] {
    return [...this.keys];
  }

  get velocityX(): number {
    return this.velocity.x;
  }

  get velocityZ(): number {
    return this.velocity.y;
  }

  get crouchToggled(): boolean {
    return this.crouchToggle;
  }

  handleKey(event: KeyboardEvent, down: boolean): boolean {
    if (!this.enabled) return false;
    const code = event.code;
    if (
      code === 'KeyW' ||
      code === 'KeyA' ||
      code === 'KeyS' ||
      code === 'KeyD' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      if (down) this.keys.add(code);
      else this.keys.delete(code);
      return true;
    }
    if (code === 'ShiftLeft' || code === 'ShiftRight') {
      if (down) this.keys.add('sprint');
      else this.keys.delete('sprint');
      return true;
    }
    if (code === 'ControlLeft' || code === 'ControlRight' || code === 'KeyC') {
      if (down && !event.repeat) this.crouchToggle = !this.crouchToggle;
      return true;
    }
    if (code === 'KeyF' && down && !event.repeat) {
      if (this.battery > 0.02) {
        this.flashlightOn = !this.flashlightOn;
        this.onFlashlightToggle?.();
      }
      return true;
    }
    return false;
  }

  /** Pointer-lock mouse movement. */
  look(dx: number, dy: number, touch = false): void {
    if (!this.enabled) return;
    const sensitivity = (this.settings?.mouseSensitivity ?? 1) * (touch ? 0.0052 : 0.0022);
    this.yaw -= dx * sensitivity;
    this.pitch -= dy * sensitivity;
    this.pitch = Math.max(-1.32, Math.min(1.32, this.pitch));
  }

  addTouchLook(dx: number, dy: number): void {
    if (!this.enabled) return;
    const sensitivity = (this.settings?.mouseSensitivity ?? 1) * 0.0045;
    this.yaw -= dx * sensitivity;
    this.pitch -= dy * sensitivity;
    this.pitch = Math.max(-1.32, Math.min(1.32, this.pitch));
  }

  toggleCrouch(): void {
    this.crouchToggle = !this.crouchToggle;
  }

  toggleFlashlight(): void {
    if (this.battery <= 0.02) return;
    this.flashlightOn = !this.flashlightOn;
    this.onFlashlightToggle?.();
  }

  teleport(x: number, z: number, yaw: number): void {
    this.position.set(x, 0, z);
    this.yaw = yaw;
    this.pitch = 0;
    this.velocity.set(0, 0);
    this.bob = 0;
    this.hidden = false;
    this.hidingId = null;
    this.hidingLabel = null;
  }

  hide(spotId: string, label: string): void {
    this.hidden = true;
    this.hidingId = spotId;
    this.hidingLabel = label;
    this.velocity.set(0, 0);
    this.moving = false;
    this.noise = 0;
  }

  exitHide(): void {
    this.hidden = false;
    this.hidingId = null;
    this.hidingLabel = null;
    this.forcedHide = false;
  }

  setForcedHide(active: boolean): void {
    this.forcedHide = active;
  }

  get eyeHeight(): number {
    return this.crouched ? CROUCH_HEIGHT : EYE_HEIGHT;
  }

  get isMoving(): boolean {
    return this.moving;
  }

  get isSprinting(): boolean {
    return this.sprinting;
  }

  update(dt: number, input: MovementInput): void {
    const settings = this.settings;
    if (!this.enabled || this.hidden) {
      this.velocity.multiplyScalar(Math.max(0, 1 - dt * 12));
      this.moving = false;
      this.sprinting = false;
      this.noise = 0;
      this.drainBattery(dt);
      this.regenerateStamina(dt);
      this.crouched = this.crouchToggle || input.crouch || this.hidden;
      return;
    }

    const forwardKey =
      this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : this.keys.has('KeyS') || this.keys.has('ArrowDown') ? -1 : 0;
    const rightKey =
      this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? -1 : 0;
    const forward = Math.max(-1, Math.min(1, input.forward + forwardKey));
    const right = Math.max(-1, Math.min(1, input.right + rightKey));
    this.crouched = this.crouchToggle || input.crouch;
    const wantSprint =
      (input.sprint || this.keys.has('sprint')) &&
      !this.crouched &&
      forward > 0.1 &&
      this.stamina > 0.04;
    this.sprinting = wantSprint;

    const length = Math.hypot(forward, right);
    if (length > 0.01) {
      const speed = this.crouched ? CROUCH_SPEED : this.sprinting ? SPRINT_SPEED : WALK_SPEED;
      // With the camera looking along +yaw, screen-right is (-cos, +sin).
      const targetX = (Math.sin(this.yaw) * forward - Math.cos(this.yaw) * right) * speed;
      const targetZ = (Math.cos(this.yaw) * forward + Math.sin(this.yaw) * right) * speed;
      const blend = Math.min(1, dt * ACCELERATION);
      this.velocity.x += (targetX - this.velocity.x) * blend;
      this.velocity.y += (targetZ - this.velocity.y) * blend;
      this.moving = true;
    } else {
      this.velocity.multiplyScalar(Math.max(0, 1 - dt * 13));
      this.moving = this.velocity.lengthSq() > 0.02;
    }

    if (this.sprinting) {
      this.stamina = Math.max(0, this.stamina - dt * 0.2);
    } else {
      this.regenerateStamina(dt);
    }

    const dx = this.velocity.x * dt;
    const dz = this.velocity.y * dt;
    const nextX = this.position.x + dx;
    if (!this.world.isBlocked(nextX, this.position.z, RADIUS, true, this.crouched)) {
      this.position.x = nextX;
    } else {
      this.velocity.x = 0;
    }
    const nextZ = this.position.z + dz;
    if (!this.world.isBlocked(this.position.x, nextZ, RADIUS, true, this.crouched)) {
      this.position.z = nextZ;
    } else {
      this.velocity.y = 0;
    }

    const speed = this.velocity.length();
    if (this.moving) {
      this.bob += dt * (this.sprinting ? 11.5 : this.crouched ? 4.2 : 7.6);
      this.footstepTimer -= dt;
      const interval = this.sprinting ? 0.3 : this.crouched ? 0.8 : 0.52;
      this.stepInterval = interval;
      if (this.footstepTimer <= 0) {
        this.footstepTimer = interval;
        this.onFootstep?.(this.sprinting ? 'sprint' : this.crouched ? 'crouch' : 'walk');
      }
    } else {
      this.footstepTimer = Math.min(this.footstepTimer, 0.12);
    }
    this.noise = this.hidden
      ? 0
      : this.moving
        ? this.sprinting
          ? 1
          : this.crouched
            ? 0.16
            : 0.48
        : 0.04;
    this.noise *= Math.min(1, speed / 2.2 + 0.25);
    this.drainBattery(dt);

    if (this.crouchToggle && this.forcedHide) this.crouchToggle = false;
    void settings;
  }

  private regenerateStamina(dt: number): void {
    this.stamina = Math.min(1, this.stamina + dt * 0.13);
  }

  private drainBattery(dt: number): void {
    if (this.infiniteBattery) {
      this.battery = 1;
      return;
    }
    if (this.flashlightOn) {
      // Roughly 55 minutes of continuous light: long chapters should create
      // tension around the beam, not a soft-lock in a pitch-black corridor.
      this.battery = Math.max(0, this.battery - dt * 0.0003);
      if (this.battery <= 0) this.flashlightOn = false;
    } else {
      this.battery = Math.min(1, this.battery + dt * 0.0009);
    }
  }

  applyCamera(camera: THREE.PerspectiveCamera, hiddenPosition?: { x: number; z: number } | null): void {
    const bobAmount = this.moving && !this.hidden ? (this.sprinting ? 0.042 : 0.022) : 0.004;
    const bobY = Math.sin(this.bob * 2) * bobAmount;
    const bobX = Math.cos(this.bob) * bobAmount * 0.7;
    const eye = this.hidden ? 1.05 : this.eyeHeight;
    camera.position.set(
      (hiddenPosition?.x ?? this.position.x) + bobX,
      eye + bobY,
      (hiddenPosition?.z ?? this.position.z) + bobX * 0.4,
    );
    camera.rotation.order = 'YXZ';
    // Level yaw is authored as a movement heading (0 = +Z, PI = -Z). The
    // camera's default forward is -Z, so add PI to keep look and movement in
    // the same direction.
    camera.rotation.y = this.yaw + Math.PI;
    camera.rotation.x = this.pitch;
    camera.rotation.z = Math.sin(this.bob) * (this.sprinting ? 0.012 : 0.005);
  }

  get stepSize(): number {
    return this.stepInterval;
  }
}
