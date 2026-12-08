import * as THREE from 'three';
import type { AudioManager } from '../game/AudioManager';
import type { GameEvents } from '../game/GameEvents';
import type { GameSettings, VentStatus } from '../game/types';
import type { MaterialLibrary } from '../world/Materials';
import { addBox, addCylinder, createWallSign } from '../world/Props';

interface VentDeps {
  materials: MaterialLibrary;
  events: GameEvents;
  audio: AudioManager;
}

const GREEN = 0x42ff8a;
const AMBER = 0xffb347;
const RED = 0xff3b2b;

/**
 * Physical central vent above the security desk: metal housing, angled grille,
 * screws, a powered shutter, warning lamps and the guarded VENT SEAL switch.
 * It is built into the office, not painted on top of it.
 */
export class Vent {
  readonly group = new THREE.Group();
  readonly hitboxes: THREE.Mesh[] = [];

  private readonly deps: VentDeps;
  private readonly shutter: THREE.Mesh;
  private readonly grille: THREE.Group;
  private readonly eyes: THREE.Group;
  private readonly lamps: Record<'green' | 'amber' | 'red', THREE.MeshStandardMaterial>;
  private readonly beacon: THREE.PointLight;
  private readonly deskSwitch: THREE.Mesh;
  private deskLamp!: THREE.MeshStandardMaterial;
  private sealed = false;
  private powerOut = false;
  private elapsed = 0;
  private shutterTarget = 0;
  private status: VentStatus = {
    stage: 'dormant',
    level: 0,
    sealed: false,
    alert: 'secure',
    activity: 0,
    canSeal: true,
    moving: false,
  };

  constructor(deps: VentDeps) {
    this.deps = deps;
    this.group.name = 'CentralVentAssembly';
    this.deps.materials.solid(0x101112, 0.8, 0.2);
    this.lamps = {
      green: this.makeLamp(GREEN),
      amber: this.makeLamp(AMBER),
      red: this.makeLamp(RED),
    };
    this.beacon = new THREE.PointLight(GREEN, 2.4, 4.2, 2);

    this.grille = this.buildCeilingVent();
    this.shutter = this.grille.getObjectByName('vent-shutter') as THREE.Mesh;
    this.eyes = this.grille.getObjectByName('vent-eyes') as THREE.Group;
    this.deskSwitch = this.buildDeskControl();
    this.setSealed(false, false);
  }

  private makeLamp(color: number): THREE.MeshStandardMaterial {
    const material = new THREE.MeshStandardMaterial({
      color: 0x1a1410,
      emissive: color,
      emissiveIntensity: 0.22,
      roughness: 0.4,
      metalness: 0.2,
    });
    return material;
  }

  private buildCeilingVent(): THREE.Group {
    const materials = this.deps.materials;
    const root = new THREE.Group();
    root.name = 'ceiling-vent';
    root.position.set(0, 3.42, -0.85);
    // Keep the vent readable from the desk without letting it swallow the room.
    root.scale.setScalar(0.72);

    // Recessed metal bulkhead.
    addBox(root, materials.darkMetal, [2.5, 0.34, 1.5], [0, 0.21, 0]);
    addBox(root, materials.steel, [2.66, 0.06, 1.6], [0, 0.06, 0]);
    for (const x of [-1.12, 1.12]) {
      addBox(root, materials.rustyMetal, [0.1, 0.52, 1.44], [x, -0.04, 0]);
    }
    addBox(root, materials.steel, [2.3, 0.06, 0.1], [0, 0.01, 0.72]);
    addBox(root, materials.steel, [2.3, 0.06, 0.1], [0, 0.01, -0.72]);

    // Angled grille face aimed down at the player's eye line.
    const grille = new THREE.Group();
    grille.name = 'vent-grille';
    grille.position.set(0, -0.14, 0.45);
    grille.rotation.x = 0.52;
    root.add(grille);
    this.group.add(root);

    // Frame and a black throat behind the slats.
    for (const [x, y, w, h] of [
      [0, 0.48, 2.1, 0.1],
      [0, -0.48, 2.1, 0.1],
      [-1.0, 0, 0.1, 1.02],
      [1.0, 0, 0.1, 1.02],
    ] as [number, number, number, number][]) {
      addBox(grille, materials.steel, [w, h, 0.09], [x, y, 0]);
    }
    addBox(grille, materials.solid(0x030405, 0.98, 0), [1.9, 0.88, 0.04], [0, 0, -0.05]);
    addBox(grille, materials.darkMetal, [1.98, 0.96, 0.06], [0, 0, -0.12]);

    // Slats, screws and rust around the opening.
    for (let index = 0; index < 7; index += 1) {
      addBox(grille, materials.steel, [1.84, 0.045, 0.06], [0, 0.33 - index * 0.11, 0.01]);
    }
    for (const x of [-0.92, 0.92]) {
      for (const y of [-0.4, 0.4]) {
        addCylinder(grille, materials.chrome, 0.035, 0.035, 0.03, [x, y, 0.07], 8, [Math.PI / 2, 0, 0]);
      }
    }
    addBox(grille, materials.rustyMetal, [0.22, 0.06, 0.02], [0.55, -0.28, 0.06], 0.2);
    addBox(grille, materials.rustyMetal, [0.13, 0.03, 0.02], [-0.62, 0.22, 0.06], -0.3);

    // Powered shutter slides down behind the slats.
    const shutter = new THREE.Mesh(
      new THREE.BoxGeometry(1.84, 0.9, 0.035),
      materials.darkMetal,
    );
    shutter.name = 'vent-shutter';
    shutter.position.set(0, 0.95, -0.015);
    grille.add(shutter);
    for (let index = 0; index < 4; index += 1) {
      addBox(shutter, materials.hazard, [1.7, 0.035, 0.04], [0, 0.28 - index * 0.19, 0.02]);
    }

    // Two pinprick eyes behind the grille make the threat legible in the office.
    const eyes = new THREE.Group();
    eyes.name = 'vent-eyes';
    for (const x of [-0.19, 0.19]) {
      const eye = new THREE.Mesh(
        new THREE.SphereGeometry(0.035, 8, 6),
        materials.emissive(0xffb347, 2.4),
      );
      eye.position.set(x, 0.01, -0.02);
      eyes.add(eye);
    }
    eyes.visible = false;
    grille.add(eyes);

    // Warning strip above the grille.
    addBox(root, materials.darkMetal, [1.25, 0.16, 0.08], [0, 0.06, 0.78]);
    const lampPositions: [keyof Vent['lamps'], number][] = [
      ['green', -0.32],
      ['amber', 0],
      ['red', 0.32],
    ];
    for (const [key, x] of lampPositions) {
      const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.045, 10), this.lamps[key]);
      lamp.position.set(x, 0.06, 0.825);
      root.add(lamp);
    }
    const label = createWallSign('VENT SEAL', '#ffcf8a', 0.72, 0.12, 'CENTRAL DUCT');
    label.position.set(0, 0.02, 0.826);
    root.add(label);

    this.beacon.position.set(0, 3.02, -0.2);
    this.group.add(this.beacon);
    return grille;
  }

  private buildDeskControl(): THREE.Mesh {
    const materials = this.deps.materials;
    const panel = new THREE.Group();
    panel.position.set(-1.02, 0.843, 0.98);
    panel.rotation.y = 0.18;
    panel.scale.setScalar(0.82);
    this.group.add(panel);

    addBox(panel, materials.darkMetal, [0.64, 0.07, 0.46], [0, 0.035, 0]);
    addBox(panel, materials.steel, [0.6, 0.09, 0.42], [0, 0.1, 0], 0);
    // Hinged guard over a red switch.
    addBox(panel, materials.chrome, [0.34, 0.02, 0.3], [0, 0.158, -0.03]);
    addCylinder(panel, materials.chrome, 0.025, 0.025, 0.34, [0, 0.175, -0.18], 8, [0, 0, Math.PI / 2]);
    const switchMaterial = new THREE.MeshStandardMaterial({
      color: 0x54120d,
      emissive: 0xff3b2b,
      emissiveIntensity: 0.7,
      roughness: 0.4,
    });
    this.deskLamp = switchMaterial;
    const button = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.045, 14), switchMaterial);
    button.rotation.x = Math.PI / 2;
    button.position.set(0, 0.12, 0.06);
    panel.add(button);
    addCylinder(panel, materials.chrome, 0.1, 0.1, 0.025, [0, 0.12, 0.04], 16, [Math.PI / 2, 0, 0]);
    for (let index = 0; index < 3; index += 1) {
      const led = new THREE.Mesh(
        new THREE.CircleGeometry(0.022, 8),
        index === 0 ? this.lamps.green : index === 1 ? this.lamps.amber : this.lamps.red,
      );
      led.position.set(-0.18 + index * 0.18, 0.1, 0.215);
      panel.add(led);
    }
    const label = createWallSign('VENT SEAL', '#ffd08a', 0.54, 0.13, 'HOLD OR TOGGLE');
    label.position.set(0, 0.065, 0.222);
    panel.add(label);

    pageAddBoxHitbox(this, panel, [0.72, 0.26, 0.56], [0, 0.12, 0], 'vent');
    return button;
  }

  /** Adds a raycast hotspot to the panel and exposes it to the office. */
  addHitBox(
    parent: THREE.Object3D,
    size: [number, number, number],
    position: [number, number, number],
    action: string,
  ): THREE.Mesh {
    const material = new THREE.MeshBasicMaterial({ visible: false });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), material);
    mesh.position.set(position[0], position[1], position[2]);
    mesh.userData.action = action;
    parent.add(mesh);
    this.hitboxes.push(mesh);
    return mesh;
  }

  get isSealed(): boolean {
    return this.sealed;
  }

  get isPowered(): boolean {
    return !this.powerOut;
  }

  toggle(): boolean {
    if (this.powerOut) return false;
    this.setSealed(!this.sealed, true);
    return true;
  }

  setSealed(sealed: boolean, playSound = true): void {
    if (this.sealed === sealed) return;
    this.sealed = sealed;
    this.shutterTarget = sealed ? 0 : 0.95;
    if (playSound) {
      this.deps.audio.play(sealed ? 'ventShutter' : 'doorOpen', {
        volume: sealed ? 0.8 : 0.55,
        rate: sealed ? 0.9 : 0.92,
      });
      if (sealed) {
        this.deps.audio.play('ventRattle', { volume: 0.2, bus: 'ambient', delay: 0.12 });
        this.deps.audio.play('ventImpact', { volume: 0.3, delay: 0.58 });
      }
    }
    this.deps.events.emit('VENT_SEAL_CHANGED', { sealed });
  }

  setPowerOut(powerOut: boolean): void {
    this.powerOut = powerOut;
    if (powerOut && this.sealed) {
      this.sealed = false;
      this.shutterTarget = 0.95;
      this.deps.events.emit('VENT_SEAL_CHANGED', { sealed: false });
    }
    if (powerOut) this.eyes.visible = false;
  }

  setStatus(status: VentStatus): void {
    this.status = status;
  }

  getStatus(): VentStatus {
    return this.status;
  }

  update(dt: number, _settings?: GameSettings): void {
    this.elapsed += dt;
    // Shutter travel is mechanical and eased; it must read as a physical door.
    const current = this.shutter.position.y;
    const speed = 1.65;
    if (Math.abs(current - this.shutterTarget) > 0.001) {
      this.shutter.position.y = current + (this.shutterTarget - current) * Math.min(1, dt * 12);
    }
    const alert = this.status.alert;
    const shake = alert === 'alert' && !this.sealed ? 0.018 : alert === 'motion' ? 0.004 : 0;
    this.grille.position.x = Math.sin(this.elapsed * 63) * shake;
    this.grille.rotation.z = Math.sin(this.elapsed * 41) * shake * 0.4;
    this.eyes.visible =
      !this.sealed &&
      !this.powerOut &&
      (this.status.stage === 'grille' || this.status.stage === 'breach');

    const blink = 0.55 + Math.sin(this.elapsed * (alert === 'alert' ? 16 : 3)) * 0.35;
    this.lamps.green.emissiveIntensity = alert === 'secure' ? 1.5 : 0.12;
    this.lamps.amber.emissiveIntensity = alert === 'motion' ? 1.6 : alert === 'secure' ? 0.05 : 0.2;
    this.lamps.red.emissiveIntensity = alert === 'alert' ? 1.2 + blink : 0.08;
    if (this.deskLamp) this.deskLamp.emissiveIntensity = alert === 'alert' ? 1.1 + blink : 0.5;
    this.beacon.color.setHex(alert === 'alert' ? RED : alert === 'motion' ? AMBER : GREEN);
    this.beacon.intensity = this.powerOut
      ? 0
      : alert === 'alert'
        ? 2.8 + Math.sin(this.elapsed * 18) * 1.4
        : alert === 'motion'
          ? 1.7
          : 1.1;
  }

  reset(): void {
    this.powerOut = false;
    this.sealed = false;
    this.shutterTarget = 0.95;
    this.shutter.position.y = 0.95;
    this.status = {
      stage: 'dormant',
      level: 0,
      sealed: false,
      alert: 'secure',
      activity: 0,
      canSeal: true,
      moving: false,
    };
    this.eyes.visible = false;
  }

  dispose(): void {
    for (const material of Object.values(this.lamps)) material.dispose();
    this.beacon.removeFromParent();
  }
}

/** Small indirection so hitboxes are registered on the Vent instance. */
function pageAddBoxHitbox(
  vent: Vent,
  parent: THREE.Object3D,
  size: [number, number, number],
  position: [number, number, number],
  action: string,
): void {
  vent.addHitBox(parent, size, position, action);
}
