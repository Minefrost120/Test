import * as THREE from 'three';
import { GAME_CONFIG } from '../game/GameConfig';
import type { GameEvents } from '../game/GameEvents';
import type { MaterialLibrary } from '../world/Materials';

export interface TabletOptions {
  materials: MaterialLibrary;
  screenMaterial: THREE.Material;
  camera: THREE.Camera;
  events: GameEvents;
  onCommand?: (open: boolean) => void;
}

/**
 * The physical security tablet held in front of the player. The screen is a
 * live WebGLRenderTarget-fed shader material supplied by the camera system.
 */
export class TabletController {
  readonly group = new THREE.Group();
  readonly screen: THREE.Mesh;
  private opened = false;
  private progress = 0;
  private locked = false;
  private readonly events: GameEvents;
  private readonly onCommand?: (open: boolean) => void;
  private readonly openPosition = new THREE.Vector3(0, -0.02, -0.6);
  private readonly closedPosition = new THREE.Vector3(0, -0.78, -0.5);
  private readonly materials: MaterialLibrary;
  private time = 0;

  constructor(options: TabletOptions) {
    this.events = options.events;
    this.onCommand = options.onCommand;
    this.materials = options.materials;

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 0.52, 0.032),
      options.materials.plasticBlack,
    );
    this.group.add(body);
    const bezel = new THREE.Mesh(
      new THREE.BoxGeometry(0.74, 0.46, 0.012),
      options.materials.solid(0x2b2e31, 0.5, 0.35),
    );
    bezel.position.z = 0.02;
    this.group.add(bezel);
    this.screen = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.38), options.screenMaterial);
    this.screen.position.z = 0.029;
    this.screen.name = 'tablet-screen';
    this.group.add(this.screen);

    // Physical details: grip rails, screws and a strip of faded tape.
    for (const side of [-1, 1]) {
      const grip = new THREE.Mesh(
        new THREE.BoxGeometry(0.035, 0.46, 0.036),
        options.materials.rubber,
      );
      grip.position.set(side * 0.382, 0, 0);
      this.group.add(grip);
    }
    for (const x of [-0.34, 0.34]) {
      for (const y of [-0.2, 0.2]) {
        const screw = new THREE.Mesh(
          new THREE.SphereGeometry(0.008, 6, 4),
          options.materials.chrome,
        );
        screw.position.set(x, y, 0.028);
        this.group.add(screw);
      }
    }
    const tape = new THREE.Mesh(
      new THREE.PlaneGeometry(0.16, 0.05),
      options.materials.solid(0xcfc3a3, 0.9, 0),
    );
    tape.position.set(-0.18, 0.255, 0.032);
    tape.rotation.z = 0.08;
    this.group.add(tape);
    const led = new THREE.Mesh(
      new THREE.SphereGeometry(0.006, 6, 4),
      options.materials.emissiveGreen,
    );
    led.position.set(0.33, 0.245, 0.033);
    this.group.add(led);

    this.group.visible = false;
    this.group.position.copy(this.closedPosition);
    options.camera.add(this.group);
  }

  open(): boolean {
    if (this.locked || this.opened) return false;
    this.opened = true;
    this.events.emit('TABLET_OPENED', { cameraId: 'CAM01' });
    this.onCommand?.(true);
    return true;
  }

  close(): boolean {
    if (!this.opened) return false;
    this.opened = false;
    this.events.emit('TABLET_CLOSED', { cameraId: 'CAM01' });
    this.onCommand?.(false);
    return true;
  }

  toggle(): boolean {
    return this.opened ? this.close() : this.open();
  }

  update(dt: number): void {
    this.time += dt;
    const target = this.opened ? 1 : 0;
    const speed = GAME_CONFIG.office.tabletOpenSpeed;
    this.progress += (target - this.progress) * Math.min(1, dt * speed);
    if (this.progress < 0.004 && !this.opened) {
      this.progress = 0;
      this.group.visible = false;
      return;
    }
    this.group.visible = true;
    const t = Math.min(1, Math.max(0, this.progress));
    this.group.position.lerpVectors(this.closedPosition, this.openPosition, t);
    this.group.position.x += Math.sin(this.time * 1.4) * 0.0025 * t;
    this.group.position.y += Math.sin(this.time * 2.1) * 0.0018 * t;
    this.group.rotation.x = -0.35 * (1 - t);
    this.group.rotation.z = 0.02 * Math.sin(this.time * 0.9) * t;
    this.group.rotation.y = (1 - t) * 0.25;
  }

  isOpen(): boolean {
    return this.opened;
  }

  isVisible(): boolean {
    return this.group.visible;
  }

  isAnimating(): boolean {
    return Math.abs(this.progress - (this.opened ? 1 : 0)) > 0.02;
  }

  setLocked(locked: boolean): void {
    this.locked = locked;
    if (locked) this.close();
  }

  setScreenMaterial(material: THREE.Material): void {
    this.screen.material = material;
  }

  reset(): void {
    this.opened = false;
    this.progress = 0;
    this.locked = false;
    this.group.visible = false;
    this.group.position.copy(this.closedPosition);
    this.group.rotation.set(0, 0, 0);
    void this.materials;
  }

  getOpenAmount(): number {
    return this.progress;
  }
}
