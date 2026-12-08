import * as THREE from 'three';
import type { GameEvents } from '../game/GameEvents';
import type { AudioManager } from '../game/AudioManager';
import { GAME_CONFIG } from '../game/GameConfig';
import type { GameSettings, Side } from '../game/types';
import type { MaterialLibrary } from '../world/Materials';
import { OFFICE_BOUNDS, OFFICE_CEILING } from '../world/Room';
import {
  addBox,
  addCylinder,
  createCeilingFixture,
  createPoster,
  createTrashBin,
  createWallSign,
  disposeObjectTree,
} from '../world/Props';
import { DoorController } from './DoorController';
import { LightController } from './LightController';
import { TabletController } from './TabletController';
import { Vent } from './Vent';

interface OfficeDeps {
  materials: MaterialLibrary;
  events: GameEvents;
  audio: AudioManager;
  screenMaterial: THREE.Material;
}

/**
 * The fixed first-person security office: desk, monitor, doors, hall lights,
 * wall clock and the physical tablet. All gameplay-critical electrical objects
 * expose their state through controllers rather than direct mesh access.
 */
export class Office {
  readonly group = new THREE.Group();
  readonly camera: THREE.PerspectiveCamera;
  readonly doors: Record<Side, DoorController>;
  readonly lights: Record<Side, LightController>;
  readonly tablet: TabletController;
  readonly vent: Vent;
  readonly interactives: THREE.Object3D[] = [];

  private readonly deps: OfficeDeps;
  private readonly basePosition = new THREE.Vector3(
    0,
    GAME_CONFIG.office.eyeHeight,
    GAME_CONFIG.office.playerZ,
  );
  private targetLookX = 0;
  private targetLookY = 0;
  private lookX = 0;
  private lookY = 0;
  private elapsed = 0;
  private shakeStrength = 0;
  private shakeTime = 0;
  private cameraLocked = false;
  private powerOut = false;
  private fanBlades: THREE.Group | null = null;
  private fanMotor: THREE.PointLight | null = null;
  private deskLamp: THREE.SpotLight | null = null;
  private ceilingLight: THREE.PointLight | null = null;
  private monitorLight: THREE.PointLight | null = null;
  private emergencyLight: THREE.PointLight | null = null;
  private vexWarningLight: THREE.PointLight | null = null;
  private monitorMaterial: THREE.MeshStandardMaterial;
  private doorButtonMaterials: Record<Side, THREE.MeshStandardMaterial>;
  private lightButtonMaterials: Record<Side, THREE.MeshStandardMaterial>;
  private bulbMaterials: Record<Side, THREE.MeshStandardMaterial>;
  private uniqueMaterials: THREE.Material[] = [];
  private clockHourHand: THREE.Object3D | null = null;
  private clockMinuteHand: THREE.Object3D | null = null;
  private clockHour = 0;
  private clockMinute = 0;
  private audioReady = false;
  private audioSuspended = true;
  private ambientLoops: string[] = [];
  private deviceLabel = '';
  private hitBoxMaterial: THREE.MeshBasicMaterial;

  constructor(deps: OfficeDeps) {
    this.deps = deps;
    this.group.name = 'SecurityOffice';
    this.monitorMaterial = deps.materials.screenMonitor.clone();
    this.monitorMaterial.emissiveIntensity = 0.7;
    this.uniqueMaterials.push(this.monitorMaterial);

    this.camera = new THREE.PerspectiveCamera(
      GAME_CONFIG.office.fov,
      window.innerWidth / Math.max(1, window.innerHeight),
      0.05,
      90,
    );
    this.camera.rotation.order = 'YXZ';
    this.camera.position.copy(this.basePosition);

    this.hitBoxMaterial = new THREE.MeshBasicMaterial({ visible: false });
    this.uniqueMaterials.push(this.hitBoxMaterial);

    this.buildShell();
    this.buildDesk();
    this.buildSecretClippings();
    this.doorButtonMaterials = {
      left: this.makeButtonMaterial(0xffa63d),
      right: this.makeButtonMaterial(0xffa63d),
    };
    this.lightButtonMaterials = {
      left: this.makeButtonMaterial(0xd6e4d4),
      right: this.makeButtonMaterial(0xd6e4d4),
    };
    this.bulbMaterials = {
      left: this.makeBulbMaterial(),
      right: this.makeBulbMaterial(),
    };
    const doors = this.buildDoors();
    const lights = this.buildHallLights();
    this.doors = doors;
    this.lights = lights;
    this.tablet = new TabletController({
      materials: this.deps.materials,
      screenMaterial: this.deps.screenMaterial,
      camera: this.camera,
      events: this.deps.events,
              onCommand: (open) => {
        this.deps.audio.play('buttonPress', { volume: 0.3, bus: 'effects' });
        this.deps.audio.play(open ? 'monitorOpen' : 'monitorClose', {
          volume: open ? 0.55 : 0.4,
          rate: open ? 1 : 0.92,
        });
      },
    });
    this.vent = new Vent({
      materials: this.deps.materials,
      events: this.deps.events,
      audio: this.deps.audio,
    });
    this.group.add(this.vent.group);
    this.interactives.push(...this.vent.hitboxes);
    this.buildDecor();
    this.buildClock();
    this.buildEmergencyLight();
  }

  /* ------------------------------------------------------------------ */
  /* Construction                                                        */
  /* ------------------------------------------------------------------ */

  private buildShell(): void {
    const width = OFFICE_BOUNDS.maxX - OFFICE_BOUNDS.minX;
    const depth = OFFICE_BOUNDS.maxZ - OFFICE_BOUNDS.minZ;
    const floorGeometry = new THREE.PlaneGeometry(width, depth);
    this.scaleUV(floorGeometry, width / 2.6, depth / 2.6);
    const floor = new THREE.Mesh(floorGeometry, this.deps.materials.floorOffice);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0.005, 0);
    floor.receiveShadow = true;
    this.group.add(floor);

    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), this.deps.materials.ceiling);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, OFFICE_CEILING, 0);
    this.group.add(ceiling);

    const fixture = createCeilingFixture(this.deps.materials, 1.8);
    fixture.position.set(0, OFFICE_CEILING - 0.08, 0.7);
    this.group.add(fixture);

    this.ceilingLight = new THREE.PointLight(0xb9c4b6, 14, 11, 2);
    this.ceilingLight.position.set(0, OFFICE_CEILING - 0.35, 0.35);
    this.group.add(this.ceilingLight);

    // Rug under the desk
    const rug = new THREE.Mesh(
      new THREE.PlaneGeometry(4.6, 2.9),
      this.deps.materials.solid(0x2b2b26, 0.98, 0),
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.012, 0.4);
    this.group.add(rug);

    // Wall detail on the front wall.
    const posterSafety = createPoster(this.deps.materials, 'safety');
    posterSafety.position.set(-2.9, 1.95, -3.36);
    this.group.add(posterSafety);
    const posterMissing = createPoster(this.deps.materials, 'missing');
    posterMissing.position.set(2.9, 1.95, -3.36);
    this.group.add(posterMissing);
    const vent = new THREE.Group();
    addBox(vent, this.deps.materials.darkMetal, [0.95, 0.45, 0.04], [0, 0, 0]);
    for (let i = 0; i < 5; i += 1) {
      addBox(vent, this.deps.materials.steel, [0.85, 0.03, 0.05], [0, 0.15 - i * 0.07, 0.02]);
    }
    vent.position.set(0.9, 2.85, -3.37);
    this.group.add(vent);

    const sign = createWallSign('NIGHT GUARD', '#e7c98b', 1.5, 0.4, 'STARLIGHT SECURITY');
    sign.position.set(-1.25, 2.72, -3.4);
    this.group.add(sign);

    const cabinet = new THREE.Group();
    addBox(cabinet, this.deps.materials.rustyMetal, [1.0, 1.2, 0.55], [0, 0.6, 0]);
    for (let drawer = 0; drawer < 3; drawer += 1) {
      addBox(cabinet, this.deps.materials.darkMetal, [0.9, 0.02, 0.02], [0, 0.35 + drawer * 0.32, 0.28]);
      addBox(cabinet, this.deps.materials.chrome, [0.18, 0.02, 0.02], [0, 0.35 + drawer * 0.32, 0.3]);
    }
    cabinet.position.set(3.82, 0, 0.45);
    cabinet.rotation.y = -Math.PI / 2;
    this.group.add(cabinet);

    const shelf = new THREE.Group();
    for (const x of [-1.2, 1.2]) {
      addBox(shelf, this.deps.materials.darkMetal, [0.06, 1.8, 0.3], [x, 0.9, 0]);
    }
    for (let i = 0; i < 3; i += 1) {
      addBox(shelf, this.deps.materials.stageWood, [2.5, 0.05, 0.4], [0, 0.55 + i * 0.6, 0]);
    }
    for (let i = 0; i < 5; i += 1) {
      addBox(shelf, this.deps.materials.solid(0x6f5c3e, 0.9, 0), [0.34, 0.22, 0.1], [-0.9 + i * 0.42, 0.68, 0]);
    }
    shelf.position.set(-4.08, 0, 1.95);
    shelf.rotation.y = Math.PI / 2;
    this.group.add(shelf);

    const cables = new THREE.Group();
    for (let i = 0; i < 4; i += 1) {
      const cable = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.012, 3.4, 5),
        this.deps.materials.cable,
      );
      cable.rotation.z = Math.PI / 2;
      cable.rotation.y = 0.1 * i;
      cable.position.set(0.4 + i * 0.06, 3.35, -2.2 - i * 0.1);
      cables.add(cable);
    }
    this.group.add(cables);

    const trash = createTrashBin(this.deps.materials);
    trash.position.set(3.4, 0, 1.9);
    this.group.add(trash);

    for (const [x, z, rotation] of [
      [-3.9, 2.6, 0.3],
      [-3.3, 2.2, -0.2],
      [3.8, 2.8, 0.1],
    ] as [number, number, number][]) {
      const box = addBox(
        this.group,
        this.deps.materials.solid(0x6b5636, 0.9, 0),
        [0.6, 0.5, 0.6],
        [x, 0.25, z],
        rotation,
      );
      box.castShadow = true;
    }
  }

  private buildDesk(): void {
    const desk = new THREE.Group();
    addBox(desk, this.deps.materials.deskWood, [3.6, 0.08, 1.25], [0, 0.78, 0.85]);
    addBox(desk, this.deps.materials.deskWood, [3.6, 0.7, 0.06], [0, 0.42, 1.45]);
    for (const x of [-1.65, 1.65]) {
      addBox(desk, this.deps.materials.darkMetal, [0.08, 0.76, 0.8], [x, 0.38, 0.85]);
    }
    // Drawer stack
    addBox(desk, this.deps.materials.deskWood, [0.75, 0.72, 0.9], [1.3, 0.36, 0.82]);
    for (let i = 0; i < 3; i += 1) {
      addBox(desk, this.deps.materials.chrome, [0.22, 0.02, 0.02], [1.3, 0.58 - i * 0.2, 1.28]);
    }
    // Monitor
    addBox(desk, this.deps.materials.plasticBlack, [0.6, 0.04, 0.35], [-0.3, 0.84, 0.45]);
    addBox(desk, this.deps.materials.darkMetal, [0.07, 0.35, 0.07], [-0.3, 1.02, 0.42]);
    addBox(desk, this.deps.materials.plasticBlack, [1.22, 0.72, 0.08], [-0.3, 1.38, 0.4]);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 0.59), this.monitorMaterial);
    screen.position.set(-0.3, 1.39, 0.445);
    screen.name = 'office-monitor-screen';
    desk.add(screen);
    addBox(desk, this.deps.materials.darkMetal, [0.08, 0.08, 0.03], [-0.3, 0.98, 0.45]);
    // Sticky notes on the monitor bezel
    for (const [x, y, color] of [
      [0.08, 1.52, 0xc9b74a],
      [0.2, 1.46, 0xb5a844],
      [-0.62, 1.49, 0x8fae86],
    ] as [number, number, number][]) {
      const note = new THREE.Mesh(
        new THREE.PlaneGeometry(0.1, 0.1),
        this.deps.materials.solid(color, 0.95, 0),
      );
      note.position.set(x - 0.3, y, 0.442);
      note.rotation.z = (x * 7) % 0.2;
      desk.add(note);
    }
    // Keyboard
    addBox(desk, this.deps.materials.plasticBlack, [1.16, 0.03, 0.36], [-0.25, 0.83, 1.08]);
    for (let row = 0; row < 3; row += 1) {
      addBox(desk, this.deps.materials.darkMetal, [1.04, 0.012, 0.04], [-0.25, 0.85, 1.0 + row * 0.06]);
    }
    addBox(desk, this.deps.materials.solid(0x222426, 0.7, 0.05), [0.2, 0.02, 0.14], [0.52, 0.815, 1.06]);
    // Fan
    const fan = new THREE.Group();
    addCylinder(fan, this.deps.materials.darkMetal, 0.15, 0.18, 0.05, [0, 0.03, 0], 18);
    addCylinder(fan, this.deps.materials.chrome, 0.025, 0.025, 0.34, [0, 0.2, 0], 8);
    addCylinder(fan, this.deps.materials.darkMetal, 0.09, 0.09, 0.12, [0, 0.4, -0.02], 14, [Math.PI / 2, 0, 0]);
    const cage = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.012, 6, 26), this.deps.materials.chrome);
    cage.position.set(0, 0.4, 0.08);
    fan.add(cage);
    for (let i = 0; i < 6; i += 1) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.5, 0.006), this.deps.materials.chrome);
      spoke.rotation.z = (i / 6) * Math.PI;
      spoke.position.set(0, 0.4, 0.08);
      fan.add(spoke);
    }
    const blades = new THREE.Group();
    blades.position.set(0, 0.4, 0.04);
    for (let i = 0; i < 3; i += 1) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.2, 0.012), this.deps.materials.steel);
      blade.position.y = 0.1;
      blade.rotation.z = (i / 3) * Math.PI * 2;
      blade.rotation.y = 0.4;
      blades.add(blade);
    }
    const hub = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), this.deps.materials.chrome);
    blades.add(hub);
    fan.add(blades);
    this.fanBlades = blades;
    fan.position.set(1.38, 0.82, 0.62);
    desk.add(fan);
    this.fanMotor = new THREE.PointLight(0xffc88a, 1.1, 1.8, 2);
    this.fanMotor.position.set(1.38, 1.2, 0.62);
    desk.add(this.fanMotor);

    // Desk lamp
    const lamp = new THREE.Group();
    addCylinder(lamp, this.deps.materials.darkMetal, 0.14, 0.16, 0.04, [0, 0.02, 0], 16);
    addCylinder(lamp, this.deps.materials.chrome, 0.018, 0.018, 0.52, [0, 0.28, 0.02], 8, [0.18, 0, 0]);
    addCylinder(lamp, this.deps.materials.chrome, 0.018, 0.018, 0.32, [0.08, 0.56, 0.13], 8, [0.7, 0, 0.3]);
    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.24, 16, 1, true),
      this.deps.materials.darkMetal,
    );
    shade.position.set(0.16, 0.68, 0.22);
    shade.rotation.x = 0.45;
    lamp.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), this.deps.materials.emissiveWarm);
    bulb.position.set(0.16, 0.64, 0.26);
    lamp.add(bulb);
    lamp.position.set(-1.55, 0.82, 0.45);
    desk.add(lamp);

    const lampLight = new THREE.SpotLight(0xffd2a0, 34, 8, 0.78, 0.55, 1.6);
    lampLight.position.set(-1.4, 1.5, 0.72);
    lampLight.target.position.set(-0.6, 0.78, 0.9);
    lampLight.castShadow = true;
    lampLight.shadow.mapSize.set(1024, 1024);
    lampLight.shadow.bias = -0.0006;
    lampLight.shadow.camera.near = 0.4;
    lampLight.shadow.camera.far = 7;
    desk.add(lampLight);
    desk.add(lampLight.target);
    this.deskLamp = lampLight;

    this.monitorLight = new THREE.PointLight(0x8fc5da, 3.4, 4.5, 2);
    this.monitorLight.position.set(-0.3, 1.34, 0.7);
    desk.add(this.monitorLight);

    // Documents and papers
    const papers: [number, number, number, number, number][] = [
      [-1.0, 0.825, 1.05, -0.2, 0.02],
      [-0.82, 0.83, 0.98, 0.12, 0.03],
      [0.42, 0.825, 0.9, 0.3, 0.01],
      [-1.35, 0.826, 0.7, -0.6, 0.02],
    ];
    for (const [x, y, z, rotation, tilt] of papers) {
      const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.7), this.deps.materials.paper);
      paper.rotation.x = -Math.PI / 2 + tilt;
      paper.rotation.z = rotation;
      paper.position.set(x, y, z);
      desk.add(paper);
    }
    // Notebook
    addBox(desk, this.deps.materials.solid(0x2f3a36, 0.9, 0), [0.42, 0.035, 0.55], [0.55, 0.83, 0.5]);
    addBox(desk, this.deps.materials.paper, [0.38, 0.005, 0.5], [0.55, 0.85, 0.5]);
    // Coffee cup
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.05, 0.13, 14, 1, true),
      this.deps.materials.solid(0xd8cdb5, 0.8, 0),
    );
    cup.position.set(1.0, 0.89, 0.98);
    desk.add(cup);
    const coffee = new THREE.Mesh(
      new THREE.CircleGeometry(0.058, 14),
      this.deps.materials.solid(0x241408, 0.35, 0.1),
    );
    coffee.rotation.x = -Math.PI / 2;
    coffee.position.set(1.0, 0.925, 0.98);
    desk.add(coffee);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 5, 12), this.deps.materials.solid(0xd8cdb5, 0.8, 0));
    handle.position.set(1.075, 0.89, 0.98);
    handle.rotation.y = Math.PI / 2;
    desk.add(handle);
    // Pencil cup
    addCylinder(desk, this.deps.materials.rustyMetal, 0.05, 0.06, 0.16, [-1.9, 0.9, 1.15], 10);
    for (let i = 0; i < 4; i += 1) {
      addCylinder(desk, this.deps.materials.solid(0xc7a53a, 0.7, 0), 0.006, 0.006, 0.24, [-1.9 + i * 0.014, 1.05, 1.15], 4, [0.08, 0, 0.05 * i]);
    }
    // Telephone
    addBox(desk, this.deps.materials.plasticBlack, [0.32, 0.09, 0.22], [-2.0, 0.85, 0.72]);
    addBox(desk, this.deps.materials.darkMetal, [0.28, 0.05, 0.06], [-2.0, 0.92, 0.7]);
    addBox(desk, this.deps.materials.plasticBlack, [0.1, 0.045, 0.05], [-2.0, 0.89, 0.82]);
    // Security monitor on the right
    const sideMonitor = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.36), this.deps.materials.screenTerminal);
    sideMonitor.position.set(1.52, 1.22, 0.36);
    sideMonitor.rotation.y = -0.2;
    desk.add(sideMonitor);
    addBox(desk, this.deps.materials.darkMetal, [0.7, 0.44, 0.04], [1.52, 1.22, 0.33]).rotation.y = -0.2;
    // Tablet dock
    addBox(desk, this.deps.materials.darkMetal, [0.6, 0.05, 0.4], [0.24, 0.825, 0.55]);
    this.addHitBox(desk, [0.65, 0.12, 0.45], [0.24, 0.88, 0.55], 'tablet');
    const dockLed = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 4), this.deps.materials.emissiveGreen);
    dockLed.position.set(0.5, 0.86, 0.5);
    desk.add(dockLed);
    // Desk cable
    for (let i = 0; i < 3; i += 1) {
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.9, 4), this.deps.materials.cable);
      cable.rotation.z = Math.PI / 2;
      cable.rotation.x = 0.2 * i;
      cable.position.set(-1.0 + i * 0.12, 0.76, 0.2);
      desk.add(cable);
    }
    this.group.add(desk);
  }

  private buildDoors(): Record<Side, DoorController> {
    const build = (side: Side): DoorController => {
      const x = side === 'left' ? -4.5 : 4.5;
      const sign = side === 'left' ? -1 : 1;
      const doorGroup = new THREE.Group();
      doorGroup.name = `security-door-${side}`;
      const panel = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 2.78, 2.02),
        this.deps.materials.steel,
      );
      panel.castShadow = true;
      panel.receiveShadow = true;
      doorGroup.add(panel);
      for (let rib = 0; rib < 5; rib += 1) {
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(0.05, 0.06, 1.9),
          this.deps.materials.darkMetal,
        );
        bar.position.set(sign * -0.13, -1.0 + rib * 0.5, 0);
        doorGroup.add(bar);
      }
      const hazard = new THREE.Mesh(
        new THREE.BoxGeometry(0.03, 0.28, 1.92),
        this.deps.materials.hazard,
      );
      hazard.position.set(sign * -0.13, -1.25, 0);
      doorGroup.add(hazard);
      doorGroup.position.set(x, GAME_CONFIG.office.doorOpenY, -2.0);
      this.group.add(doorGroup);

      // Track above the door.
      addBox(
        this.group,
        this.deps.materials.darkMetal,
        [0.4, 0.14, 2.3],
        [x, 2.96, -2.0],
      );
      addBox(this.group, this.deps.materials.steel, [0.14, 0.1, 2.24], [x, 2.86, -2.0]);

      // Heavy steel jambs make the two exits legible from the desk.
      for (const jambZ of [-3.04, -0.96]) {
        addBox(
          this.group,
          this.deps.materials.steel,
          [0.16, 2.88, 0.1],
          [x, 1.44, jambZ],
        );
        addBox(
          this.group,
          this.deps.materials.hazard,
          [0.17, 0.26, 0.11],
          [x, 0.29, jambZ],
        );
      }
      const threshold = addBox(
        this.group,
        this.deps.materials.hazard,
        [0.32, 0.03, 1.95],
        [x, 0.015, -2.0],
      );
      threshold.receiveShadow = true;

      // Door status lamp inside the office.
      addBox(this.group, this.deps.materials.darkMetal, [0.06, 0.16, 0.22], [x + sign * 0.14, 2.24, -0.72]);
      const lensMaterial = new THREE.MeshStandardMaterial({
        color: 0x1b0c0c,
        emissive: 0x44ff88,
        emissiveIntensity: 1.1,
        roughness: 0.45,
      });
      this.uniqueMaterials.push(lensMaterial);
      const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.1), lensMaterial);
      lens.position.set(x + sign * 0.11, 2.24, -0.72);
      lens.rotation.y = sign > 0 ? -Math.PI / 2 : Math.PI / 2;
      this.group.add(lens);

      // Control panel and buttons.
      addBox(
        this.group,
        this.deps.materials.darkMetal,
        [0.05, 0.5, 0.32],
        [x + sign * 0.12, 1.16, -0.72],
      );
      const buttonMaterial = this.doorButtonMaterials[side];
      const lightMaterial = this.lightButtonMaterials[side];
      const doorButton = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.14), buttonMaterial);
      doorButton.position.set(x + sign * 0.09, 1.25, -0.72);
      doorButton.userData.action = 'door';
      doorButton.userData.side = side;
      this.group.add(doorButton);
      this.interactives.push(doorButton);
      const lightBtn = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.1, 0.12), lightMaterial);
      lightBtn.position.set(x + sign * 0.09, 1.06, -0.72);
      lightBtn.userData.action = 'light';
      lightBtn.userData.side = side;
      this.group.add(lightBtn);
      this.interactives.push(lightBtn);
      this.addHitBox(this.group, [0.18, 0.34, 0.34], [x + sign * 0.12, 1.16, -0.72], 'door', side);

      // Warning plaque beside the door.
      const plaque = createWallSign('SECURITY', '#d9b068', 0.62, 0.18);
      plaque.position.set(x + sign * 0.13, 2.55, 0.1);
      plaque.rotation.y = sign > 0 ? -Math.PI / 2 : Math.PI / 2;
      this.group.add(plaque);

      const controller = new DoorController({
        side,
        mesh: doorGroup,
        closedY: GAME_CONFIG.office.doorClosedY,
        openY: GAME_CONFIG.office.doorOpenY,
        events: this.deps.events,
        indicator: lensMaterial,
        onCommand: (kind) => {
          this.deps.audio.play('buttonPress', { volume: 0.34, bus: 'effects' });
          this.deps.audio.play(kind === 'open' ? 'doorOpen' : 'doorClose', {
            volume: 0.8,
          });
          if (kind === 'close') {
            this.deps.audio.play('doorSlam', { volume: 0.36, delay: 0.52 });
          }
        },
      });
      return controller;
    };
    return { left: build('left'), right: build('right') };
  }

  private buildHallLights(): Record<Side, LightController> {
    const make = (side: Side): LightController => {
      const sign = side === 'left' ? -1 : 1;
      const fixture = new THREE.Group();
      addBox(fixture, this.deps.materials.darkMetal, [0.26, 0.08, 0.4], [0, 0, 0]);
      addCylinder(fixture, this.deps.materials.chrome, 0.014, 0.014, 0.34, [0, -0.18, 0], 6);
      const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.26, 10, 1, true), this.deps.materials.chrome);
      cage.position.y = -0.4;
      fixture.add(cage);
      const bulbMaterial = this.bulbMaterials[side];
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), bulbMaterial);
      bulb.position.y = -0.4;
      fixture.add(bulb);
      fixture.position.set(sign * 5.9, 3.16, -2.0);
      this.group.add(fixture);

      const light = new THREE.SpotLight(0xffd9a4, 90, 11, 1.05, 0.55, 1.8);
      light.position.set(sign * 5.8, 3.05, -2.0);
      light.target.position.set(sign * 5.3, 0.4, -2.0);
      light.castShadow = true;
      light.shadow.mapSize.set(1024, 1024);
      light.shadow.bias = -0.0008;
      light.shadow.camera.near = 0.4;
      light.shadow.camera.far = 10;
      this.group.add(light);
      this.group.add(light.target);

      const fill = new THREE.PointLight(0xffd9a4, 20, 6, 2);
      fill.position.set(sign * 5.15, 1.85, -1.95);
      this.group.add(fill);

      const controller = new LightController({
        side,
        light,
        fill,
        bulb: bulbMaterial,
        events: this.deps.events,
        onChanged: (on) => {
          const loopId = `hall-buzz-${side}`;
          if (on) {
            this.deps.audio.play('lightOn', { volume: 0.7 });
            if (this.audioReady && !this.deps.audio.isLoopPlaying(loopId)) {
              this.deps.audio.startLoop('buzz', {
                id: loopId,
                volume: 0.25,
                bus: 'ambient',
              });
            }
          } else {
            this.deps.audio.play('lightOff', { volume: 0.5 });
            this.deps.audio.stopLoop(loopId, 0.15);
          }
        },
      });
      return controller;
    };
    return { left: make('left'), right: make('right') };
  }

  private buildDecor(): void {
    const tape = this.deps.materials.solid(0xd4c6a5, 0.95, 0);
    for (const [x, y, z, rotation] of [
      [-3.9, 2.5, -3.34, 0.1],
      [3.9, 2.65, -3.34, -0.08],
    ] as [number, number, number, number][]) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.06), tape);
      strip.position.set(x, y, z);
      strip.rotation.z = rotation;
      this.group.add(strip);
    }
    const extinguisher = new THREE.Group();
    addCylinder(extinguisher, this.deps.materials.solid(0x8a1f1f, 0.4, 0.3), 0.1, 0.12, 0.52, [0, 0.3, 0], 12);
    addCylinder(extinguisher, this.deps.materials.darkMetal, 0.03, 0.03, 0.08, [0, 0.6, 0], 8);
    extinguisher.position.set(-4.24, 0, 1.2);
    extinguisher.rotation.y = Math.PI / 2;
    this.group.add(extinguisher);
    const poster2 = createPoster(this.deps.materials, 'hiring');
    poster2.position.set(3.5, 1.9, -3.34);
    this.group.add(poster2);
    const poster3 = createPoster(this.deps.materials, 'star');
    poster3.position.set(-3.3, 1.9, -3.34);
    this.group.add(poster3);

    // Low amber sconces beside each doorway. They keep the two exits readable
    // without turning the office into a brightly lit room.
    for (const side of [-1, 1] as const) {
      const sconce = new THREE.Group();
      addBox(sconce, this.deps.materials.darkMetal, [0.16, 0.1, 0.28], [0, 0, 0]);
      const lens = new THREE.Mesh(
        new THREE.PlaneGeometry(0.2, 0.07),
        this.deps.materials.emissiveAmber,
      );
      lens.position.set(0, 0, 0.15);
      sconce.add(lens);
      sconce.position.set(side * 4.29, 2.72, -0.52);
      sconce.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      this.group.add(sconce);
      const glow = new THREE.PointLight(0xffc27a, 4.5, 4.2, 2);
      glow.position.set(side * 3.95, 2.55, -0.7);
      this.group.add(glow);
    }
    // --- Party clutter from the reference office -------------------------
    const banner = createWallSign('CELEBRATE!', '#f4b54d', 3.6, 0.46, 'STARLIGHT FAMILY DINER');
    banner.position.set(0, 3.04, -3.39);
    this.group.add(banner);
    addBox(this.group, this.deps.materials.darkMetal, [3.9, 0.06, 0.05], [0, 3.28, -3.4]);
    const ink = this.deps.materials.solid(0x3a3028, 0.9, 0);
    const paperColors = [0xc4775c, 0xd7c58e, 0x7fa39a, 0x9a7ba8, 0xc9a54f, 0xb8d0c2];
    const drawings: [number, number, number, number][] = [
      [-3.82, 2.18, 0.22, 0],
      [-3.42, 2.05, -0.34, 1],
      [-3.68, 1.58, 0.12, 2],
      [3.48, 2.18, 0.3, 3],
      [3.86, 1.92, -0.18, 4],
      [3.2, 1.55, 0.16, 5],
      [-2.28, 2.48, 0.08, 1],
      [2.34, 2.43, -0.1, 3],
    ];
    for (const [x, y, rotation, colorIndex] of drawings) {
      const drawing = new THREE.Mesh(
        new THREE.PlaneGeometry(0.3, 0.4),
        this.deps.materials.solid(paperColors[colorIndex % paperColors.length], 0.94, 0),
      );
      drawing.position.set(x, y, -3.34);
      drawing.rotation.z = rotation;
      this.group.add(drawing);
      for (let line = 0; line < 3; line += 1) {
        const scribble = new THREE.Mesh(new THREE.PlaneGeometry(0.2 - line * 0.035, 0.014), ink);
        scribble.position.set(x, y + 0.1 - line * 0.07, -3.331);
        scribble.rotation.z = rotation + (line - 1) * 0.2;
        this.group.add(scribble);
      }
    }

    // Streamers and pennants strung above the two doors.
    const streamerColors = [0xc25b45, 0xc8a949, 0x4f8c83];
    for (const side of [-1, 1]) {
      for (let index = 0; index < 3; index += 1) {
        const streamer = addBox(
          this.group,
          this.deps.materials.solid(streamerColors[index], 0.82, 0),
          [0.04, 0.04, 2.2],
          [side * (3.75 + index * 0.12), 3.06 - index * 0.07, -2.2],
        );
        streamer.rotation.x = 0.04 * index;
      }
      for (let index = 0; index < 5; index += 1) {
        const pennant = new THREE.Mesh(
          new THREE.ConeGeometry(0.08, 0.22, 3),
          this.deps.materials.solid(streamerColors[index % 3], 0.85, 0),
        );
        pennant.position.set(side * (3.7 - index * 0.32), 2.5, -3.33);
        pennant.rotation.z = Math.PI;
        this.group.add(pennant);
      }
    }

    const addHat = (x: number, z: number, color: number): void => {
      const hat = new THREE.Mesh(
        new THREE.ConeGeometry(0.11, 0.32, 12),
        this.deps.materials.solid(color, 0.72, 0),
      );
      hat.position.set(x, 1.0, z);
      hat.rotation.z = 0.12;
      this.group.add(hat);
      const pom = new THREE.Mesh(
        new THREE.SphereGeometry(0.035, 8, 6),
        this.deps.materials.solid(0xe9dfc8, 0.9, 0),
      );
      pom.position.set(x + 0.02, 1.17, z);
      this.group.add(pom);
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.09, 0.012, 4, 12),
        this.deps.materials.solid(0xf0e6cc, 0.8, 0),
      );
      band.rotation.x = Math.PI / 2;
      band.position.set(x, 0.86, z);
      this.group.add(band);
    };
    addHat(-1.85, 1.24, 0x9c3d3a);
    addHat(1.02, 1.26, 0x3d6b8a);

    // Paper plates and cups left from a party that never really ended.
    for (let index = 0; index < 4; index += 1) {
      addCylinder(
        this.group,
        this.deps.materials.paper,
        0.13,
        0.13,
        0.012,
        [0.36, 0.842 + index * 0.014, 1.27],
        16,
      );
    }
    for (const [x, z, color] of [
      [1.64, 1.1, 0xb06a45],
      [1.74, 1.02, 0x7d8d63],
    ] as [number, number, number][]) {
      addCylinder(
        this.group,
        this.deps.materials.solid(color, 0.8, 0),
        0.045,
        0.036,
        0.13,
        [x, 0.88, z],
        10,
      );
    }

    // Black-and-cream checker tile in front of the desk, matching the diner.
    const darkTile = this.deps.materials.solid(0x1b1a17, 0.9, 0.02);
    const lightTile = this.deps.materials.solid(0xbfb49e, 0.86, 0.02);
    for (let row = 0; row < 3; row += 1) {
      for (let column = 0; column < 8; column += 1) {
        const tile = new THREE.Mesh(
          new THREE.PlaneGeometry(0.5, 0.5),
          (row + column) % 2 === 0 ? lightTile : darkTile,
        );
        tile.rotation.x = -Math.PI / 2;
        tile.position.set(-1.9 + column * 0.51, 0.016, 1.12 + row * 0.51);
        tile.receiveShadow = true;
        this.group.add(tile);
      }
    }

    this.deviceLabel = 'STARLIGHT SECURITY';
  }

  private buildClock(): void {
    const face = new THREE.Mesh(
      new THREE.CircleGeometry(0.42, 28),
      this.deps.materials.solid(0xd9d3bd, 0.8, 0.05),
    );
    face.position.set(0, 2.55, -3.37);
    this.group.add(face);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.025, 6, 30), this.deps.materials.darkMetal);
    rim.position.copy(face.position);
    this.group.add(rim);
    for (let i = 0; i < 12; i += 1) {
      const angle = (i / 12) * Math.PI * 2;
      const tick = new THREE.Mesh(
        new THREE.BoxGeometry(0.012, i % 3 === 0 ? 0.08 : 0.045, 0.008),
        this.deps.materials.solid(0x2a2823, 0.8, 0),
      );
      tick.position.set(Math.sin(angle) * 0.33, 2.55 + Math.cos(angle) * 0.33, -3.36);
      tick.rotation.z = -angle;
      this.group.add(tick);
    }
    const hourPivot = new THREE.Group();
    hourPivot.position.set(0, 2.55, -3.355);
    const hourHand = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.22, 0.01),
      this.deps.materials.solid(0x181512, 0.6, 0.1),
    );
    hourHand.position.y = 0.11;
    hourPivot.add(hourHand);
    this.group.add(hourPivot);
    this.clockHourHand = hourPivot;
    const minutePivot = new THREE.Group();
    minutePivot.position.set(0, 2.55, -3.35);
    const minuteHand = new THREE.Mesh(
      new THREE.BoxGeometry(0.018, 0.32, 0.01),
      this.deps.materials.solid(0x181512, 0.6, 0.1),
    );
    minuteHand.position.y = 0.16;
    minutePivot.add(minuteHand);
    this.group.add(minutePivot);
    this.clockMinuteHand = minutePivot;
    this.setClock(0, 0);
  }

  private buildEmergencyLight(): void {
    const housing = new THREE.Group();
    addBox(housing, this.deps.materials.darkMetal, [0.3, 0.16, 0.1], [0, 0, 0]);
    const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.1), this.deps.materials.emissiveRed);
    lens.position.z = 0.055;
    housing.add(lens);
    housing.position.set(0, 3.25, -3.1);
    this.group.add(housing);
    this.emergencyLight = new THREE.PointLight(0xff3524, 0, 8, 2);
    this.emergencyLight.position.set(0, 2.95, -2.9);
    this.group.add(this.emergencyLight);

    this.vexWarningLight = new THREE.PointLight(0xff2a18, 0, 6, 2);
    this.vexWarningLight.position.set(-4.1, 2.4, -1.2);
    this.group.add(this.vexWarningLight);
  }

  private addHitBox(
    parent: THREE.Object3D,
    size: [number, number, number],
    position: [number, number, number],
    action: string,
    side?: Side,
    rotationY = 0,
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), this.hitBoxMaterial);
    mesh.position.set(position[0], position[1], position[2]);
    mesh.rotation.y = rotationY;
    mesh.userData.action = action;
    if (side) mesh.userData.side = side;
    parent.add(mesh);
    this.interactives.push(mesh);
    return mesh;
  }

  private scaleUV(geometry: THREE.BufferGeometry, u: number, v: number): void {
    const uv = geometry.attributes.uv as THREE.BufferAttribute | undefined;
    if (!uv) return;
    for (let i = 0; i < uv.count; i += 1) {
      uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v);
    }
    uv.needsUpdate = true;
  }

  private makeButtonMaterial(emissive: number): THREE.MeshStandardMaterial {
    const material = new THREE.MeshStandardMaterial({
      color: 0x1a1b1c,
      emissive,
      emissiveIntensity: 0.5,
      roughness: 0.42,
      metalness: 0.3,
    });
    this.uniqueMaterials.push(material);
    return material;
  }

  private makeBulbMaterial(): THREE.MeshStandardMaterial {
    const material = new THREE.MeshStandardMaterial({
      color: 0x5e594c,
      emissive: 0xffe0a8,
      emissiveIntensity: 0.05,
      roughness: 0.4,
    });
    this.uniqueMaterials.push(material);
    return material;
  }

  /**
   * Recoverable paper props. Three clippings unlock the sixth shift; three
   * company documents feed the evidence archive. They are real clickable
   * desk/wall props, not menu entries; the raycast in OfficeControls resolves
   * userData.action = 'secret'.
   */
  private buildSecretClippings(): void {
    const add = (
      id: string,
      position: THREE.Vector3Tuple,
      rotation: THREE.Vector3Tuple,
      width: number,
      height: number,
    ) => {
      const group = new THREE.Group();
      const paper = new THREE.Mesh(
        new THREE.PlaneGeometry(width, height),
        this.deps.materials.paper,
      );
      group.add(paper);
      const ink = new THREE.MeshBasicMaterial({ color: 0x2a2620 });
      this.uniqueMaterials.push(ink);
      for (let i = 0; i < 6; i += 1) {
        const line = new THREE.Mesh(
          new THREE.PlaneGeometry(width * (0.4 + Math.random() * 0.5), height * 0.035),
          ink,
        );
        line.position.set(width * 0.04, height * 0.3 - i * height * 0.095, 0.001);
        group.add(line);
      }
      group.position.set(position[0], position[1], position[2]);
      group.rotation.set(rotation[0], rotation[1], rotation[2]);
      group.traverse((child) => {
        child.userData.action = 'secret';
        child.userData.secretId = id;
      });
      this.group.add(group);
      this.interactives.push(paper);
    };
    add('clipping_1987', [-1.38, 0.866, 1.02], [-Math.PI / 2, 0, 0.18], 0.26, 0.34);
    add('clipping_memo', [1.02, 0.866, 1.17], [-Math.PI / 2, 0, -0.3], 0.24, 0.3);
    add('clipping_photo', [4.43, 1.42, -0.15], [0, -Math.PI / 2, 0.06], 0.22, 0.3);
    // Archive documents. These sit beside the clippings so a player who reads
    // the desk carefully is rewarded, and they are gated by night in StoryManager.
    add('file_work_order', [-2.08, 0.867, 0.98], [-Math.PI / 2, 0, 0.12], 0.24, 0.32);
    add('file_complaint', [2.16, 0.867, 1.06], [-Math.PI / 2, 0, 0.4], 0.22, 0.28);
    add('file_booking', [4.43, 1.16, 0.32], [0, -Math.PI / 2, 0.05], 0.22, 0.3);
  }

  /* ------------------------------------------------------------------ */
  /* Public API                                                          */
  /* ------------------------------------------------------------------ */

  toggleDoor(side: Side): boolean {
    const ok = this.doors[side].toggle();
    if (ok) this.addShake(0.05, 0.18);
    return ok;
  }

  toggleLight(side: Side): boolean {
    return this.lights[side].toggle();
  }

  toggleTablet(): boolean {
    return this.tablet.toggle();
  }

  toggleVent(): boolean {
    return this.vent.toggle();
  }

  isVentSealed(): boolean {
    return this.vent.isSealed;
  }

  setVentStatus(status: import('../game/types').VentStatus): void {
    this.vent.setStatus(status);
  }

  getVentStatus(): import('../game/types').VentStatus {
    return this.vent.getStatus();
  }

  closeTablet(): void {
    this.tablet.close();
  }

  isDoorBlocking(side: Side): boolean {
    return this.doors[side].isBlocking();
  }

  isDoorClosed(side: Side): boolean {
    return this.doors[side].isClosed();
  }

  isLightOn(side: Side): boolean {
    return this.lights[side].isOn();
  }

  addLook(dx: number, dy: number, sensitivity: number): void {
    if (this.cameraLocked) return;
    const scale = 0.00135 * sensitivity;
    this.targetLookX = THREE.MathUtils.clamp(
      this.targetLookX - dx * scale,
      -GAME_CONFIG.office.lookYawLimit,
      GAME_CONFIG.office.lookYawLimit,
    );
    this.targetLookY = THREE.MathUtils.clamp(
      this.targetLookY - dy * scale,
      -GAME_CONFIG.office.lookPitchLimit,
      GAME_CONFIG.office.lookPitchLimit,
    );
  }

  addShake(strength: number, duration: number): void {
    this.shakeStrength = Math.max(this.shakeStrength, strength);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  setCameraLocked(locked: boolean): void {
    this.cameraLocked = locked;
  }

  setClock(hour: number, minuteFraction: number): void {
    this.clockHour = hour % 12;
    this.clockMinute = Math.min(1, Math.max(0, minuteFraction));
    if (this.clockHourHand) {
      this.clockHourHand.rotation.z = -((this.clockHour + this.clockMinute) / 12) * Math.PI * 2;
    }
    if (this.clockMinuteHand) {
      this.clockMinuteHand.rotation.z = -this.clockMinute * Math.PI * 2;
    }
  }

  setVexAlert(active: boolean): void {
    if (!this.vexWarningLight) return;
    this.vexWarningLight.userData.active = active;
    if (!active) this.vexWarningLight.intensity = 0;
  }

  setPowerOut(active: boolean): void {
    this.powerOut = active;
    if (active) {
      this.doors.left.forceOpen();
      this.doors.right.forceOpen();
      this.lights.left.setPowerOut(true);
      this.lights.right.setPowerOut(true);
      this.vent.setPowerOut(true);
      this.tablet.setLocked(true);
      this.setFanPower(false);
      this.stopAmbientAudio();
      this.deps.audio.stopLoop('hall-buzz-left', 0.18);
      this.deps.audio.stopLoop('hall-buzz-right', 0.18);
      if (this.ceilingLight) this.ceilingLight.intensity = 0;
      if (this.deskLamp) this.deskLamp.intensity = 0;
      if (this.monitorLight) this.monitorLight.intensity = 0;
      if (this.fanMotor) this.fanMotor.intensity = 0;
      if (this.emergencyLight) this.emergencyLight.intensity = 1.25;
      this.monitorMaterial.emissiveIntensity = 0.018;
    } else {
      this.doors.left.reset();
      this.doors.right.reset();
      this.lights.left.reset();
      this.lights.right.reset();
      this.vent.setPowerOut(false);
      this.tablet.setLocked(false);
      this.tablet.reset();
      this.setFanPower(true);
      this.startAmbientAudio();
      if (this.ceilingLight) this.ceilingLight.intensity = 14;
      if (this.deskLamp) this.deskLamp.intensity = 31;
      if (this.monitorLight) this.monitorLight.intensity = 3.4;
      if (this.fanMotor) this.fanMotor.intensity = 1.1;
      if (this.emergencyLight) this.emergencyLight.intensity = 0;
      this.monitorMaterial.emissiveIntensity = 0.7;
    }
  }

  setFanPower(on: boolean): void {
    if (this.fanMotor) this.fanMotor.intensity = on ? 1.1 : 0;
    if (this.fanBlades) this.fanBlades.userData.power = on;
  }

  setAudioReady(): void {
    this.audioReady = true;
    this.startAmbientAudio();
  }

  /** Menu / death / victory screens must not inherit the office sound bed. */
  setAudioSuspended(suspended: boolean): void {
    this.audioSuspended = suspended;
    if (suspended) {
      this.stopAmbientAudio();
      this.deps.audio.stopLoop('hall-buzz-left', 0.18);
      this.deps.audio.stopLoop('hall-buzz-right', 0.18);
    } else {
      this.startAmbientAudio();
    }
  }

  private startAmbientAudio(): void {
    if (!this.audioReady || this.audioSuspended || this.powerOut || this.ambientLoops.length > 0) return;
    const fan = this.deps.audio.startLoop('fan', {
      id: 'office-fan',
      volume: 0.5,
      bus: 'ambient',
    });
    const hum = this.deps.audio.startLoop('hum', { id: 'office-hum', volume: 0.22, bus: 'ambient' });
    const ambience = this.deps.audio.startLoop('ambience', {
      id: 'office-ambience',
      volume: 0.32,
      bus: 'ambient',
    });
    this.ambientLoops = [fan, hum, ambience].filter(Boolean);
  }

  private stopAmbientAudio(): void {
    for (const id of this.ambientLoops) this.deps.audio.stopLoop(id, 0.25);
    this.ambientLoops = [];
  }

  update(dt: number, settings: GameSettings): void {
    this.elapsed += dt;
    this.doors.left.update(dt);
    this.doors.right.update(dt);
    this.lights.left.update(dt, this.elapsed);
    this.lights.right.update(dt, this.elapsed);
    this.tablet.update(dt);
    this.vent.update(dt, settings);
    if (this.fanBlades && !this.powerOut) this.fanBlades.rotation.z += dt * 11;
    if (this.deskLamp && !this.powerOut) {
      this.deskLamp.intensity = 32.5 + Math.sin(this.elapsed * 6.3) * 0.8;
    }
    if (this.monitorLight && !this.powerOut) {
      this.monitorLight.intensity = 3.2 + Math.sin(this.elapsed * 3.1) * 0.2;
    }
    if (this.emergencyLight) {
      this.emergencyLight.intensity = this.powerOut
        ? 1.1 + Math.sin(this.elapsed * 2.2) * 0.2
        : 0;
    }
    if (this.vexWarningLight && this.vexWarningLight.userData.active) {
      this.vexWarningLight.intensity = 1.1 + Math.sin(this.elapsed * 14) * 0.7;
    }

    // Button and control feedback
    this.doorButtonMaterials.left.emissiveIntensity = this.doors.left.isDrawingPower() ? 1.5 : 0.4;
    this.doorButtonMaterials.right.emissiveIntensity = this.doors.right.isDrawingPower() ? 1.5 : 0.4;
    this.lightButtonMaterials.left.emissiveIntensity = this.lights.left.isOn() ? 1.4 : 0.35;
    this.lightButtonMaterials.right.emissiveIntensity = this.lights.right.isOn() ? 1.4 : 0.35;

    this.updateCamera(dt, settings);
    // The wall clock is synced from the authoritative GameClock via syncClock().
  }

  private updateCamera(dt: number, settings: GameSettings): void {
    const motionScale = settings.reducedMotion ? 0.25 : 1;
    if (!this.cameraLocked) {
      const smooth = Math.min(1, dt * GAME_CONFIG.office.mouseSmoothing);
      this.lookX += (this.targetLookX - this.lookX) * smooth;
      this.lookY += (this.targetLookY - this.lookY) * smooth;
      const breatheX = Math.sin(this.elapsed * 0.85) * 0.007 * motionScale;
      const breatheY = Math.sin(this.elapsed * 1.15) * 0.005 * motionScale;
      const tabletTilt = this.tablet.isOpen() ? -0.035 : 0;
      this.camera.position.set(
        this.basePosition.x + breatheX,
        this.basePosition.y + breatheY,
        this.basePosition.z,
      );
      this.camera.rotation.set(
        this.lookY + tabletTilt,
        this.lookX,
        Math.sin(this.elapsed * 0.5) * 0.002 * motionScale,
        'YXZ',
      );
    }
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      const amp = this.shakeStrength * (this.shakeTime + 0.1) * motionScale;
      this.camera.position.x += Math.sin(this.elapsed * 87) * amp * 0.35;
      this.camera.position.y += Math.cos(this.elapsed * 73) * amp * 0.4;
      this.camera.rotation.z += Math.sin(this.elapsed * 61) * amp * 0.12;
      this.shakeStrength *= Math.max(0, 1 - dt * 7);
    }
  }

  /** Keeps the physical clock synced with the authoritative GameClock. */
  syncClock(hour: number, progressInHour: number): void {
    this.clockHour = hour % 12;
    this.clockMinute = Math.min(1, Math.max(0, progressInHour));
    if (this.clockHourHand) {
      this.clockHourHand.rotation.z = -((this.clockHour + this.clockMinute) / 12) * Math.PI * 2;
    }
    if (this.clockMinuteHand) {
      this.clockMinuteHand.rotation.z = -this.clockMinute * Math.PI * 2;
    }
  }

  reset(): void {
    this.powerOut = false;
    this.cameraLocked = false;
    this.targetLookX = 0;
    this.targetLookY = 0;
    this.lookX = 0;
    this.lookY = 0;
    this.shakeStrength = 0;
    this.shakeTime = 0;
    this.doors.left.reset();
    this.doors.right.reset();
    this.lights.left.reset();
    this.lights.right.reset();
    this.tablet.reset();
    this.vent.reset();
    this.setFanPower(true);
    if (this.ceilingLight) this.ceilingLight.intensity = 14;
    if (this.deskLamp) this.deskLamp.intensity = 31;
    if (this.monitorLight) this.monitorLight.intensity = 3.4;
    if (this.emergencyLight) this.emergencyLight.intensity = 0;
    if (this.vexWarningLight) {
      this.vexWarningLight.userData.active = false;
      this.vexWarningLight.intensity = 0;
    }
    this.monitorMaterial.emissiveIntensity = 0.7;
    this.camera.position.copy(this.basePosition);
    this.camera.rotation.set(0, 0, 0);
    this.setClock(0, 0);
  }

  dispose(): void {
    this.ambientLoops.forEach((id) => this.deps.audio.stopLoop(id, 0.1));
    this.ambientLoops = [];
    disposeObjectTree(this.group);
    for (const material of this.uniqueMaterials) material.dispose();
    this.uniqueMaterials = [];
    this.group.clear();
    this.tablet.group.removeFromParent();
  }

  getDeviceLabel(): string {
    return this.deviceLabel;
  }
}
