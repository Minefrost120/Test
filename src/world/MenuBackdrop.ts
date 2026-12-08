import * as THREE from 'three';
import type { MaterialLibrary } from './Materials';
import { buildAnimatronic } from '../enemies/AnimatronicBuilder';
import { addBox, createTable } from './Props';

/**
 * A separate, cheap Three.js scene for the main menu: an abandoned dining room
 * with a single animatronic silhouette on the stage, a swinging practical lamp
 * and slow camera drift. It is rendered directly, not through the game composer.
 */
export class MenuBackdrop {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  private materials: MaterialLibrary;
  private mixer: THREE.AnimationMixer | null = null;
  private lamp: THREE.PointLight;
  private lampBulb: THREE.Mesh;
  private elapsed = 0;
  private baseCamera = new THREE.Vector3(0, 1.72, 6.4);
  private look = new THREE.Vector3(0, 1.25, -5.2);

  constructor(materials: MaterialLibrary) {
    this.materials = materials;
    this.scene.background = new THREE.Color(0x05080c);
    this.scene.fog = new THREE.FogExp2(0x05080c, 0.032);
    this.camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 60);
    this.camera.position.copy(this.baseCamera);
    this.camera.lookAt(this.look);

    this.buildRoom();
    this.buildStage();
    const lamp = this.buildLamp();
    this.lamp = lamp.light;
    this.lampBulb = lamp.bulb;
    this.buildTables();
    this.buildDust();

    const hemi = new THREE.HemisphereLight(0x3c4f58, 0x080605, 0.52);
    this.scene.add(hemi);
  }

  private buildRoom(): void {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 26), this.materials.floorDining);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, -5);
    this.scene.add(floor);

    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(18, 26), this.materials.ceiling);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, 4.05, -5);
    this.scene.add(ceiling);

    for (const side of [-1, 1]) {
      addBox(this.scene, this.materials.wallCream, [0.24, 4.1, 26], [side * 8.6, 2.05, -5]);
      addBox(this.scene, this.materials.wallTrim, [0.3, 0.18, 26], [side * 8.6, 1.0, -5]);
    }
    addBox(this.scene, this.materials.wallTeal, [18, 4.2, 0.3], [0, 2.1, -17.6]);
    addBox(this.scene, this.materials.wallTrimRed, [18, 0.22, 0.35], [0, 0.42, -17.5]);

    // Framed posters and the 'missing' notice.
    for (const [x, material] of [
      [-6.2, this.materials.posterStar],
      [-6.2, this.materials.posterHiring],
      [6.2, this.materials.posterMissing],
      [6.2, this.materials.posterSafety],
    ] as [number, THREE.Material][]) {
      const poster = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.78), material);
      poster.position.set(x, 2.2, -17.42);
      this.scene.add(poster);
    }

    // Stage curtain wall.
    const curtain = new THREE.Mesh(new THREE.PlaneGeometry(12.5, 4.0), this.materials.curtain);
    curtain.position.set(0, 2.0, -15.8);
    this.scene.add(curtain);
  }

  private buildStage(): void {
    addBox(this.scene, this.materials.stageWood, [12, 0.5, 5.6], [0, 0.25, -13.4]);
    addBox(this.scene, this.materials.darkMetal, [12, 0.1, 0.16], [0, 0.52, -10.62]);

    // Original bear silhouette: dark suit, exposed joints, two amber eyes.
    const silhouette = {
      ...{
        id: 'menu_bear',
        species: 'bear' as const,
        height: 2.55,
        colors: {
          fur: 0x161311,
          furDark: 0x0b0908,
          belly: 0x221b16,
          muzzle: 0x2b2119,
          innerEar: 0x1a100d,
          metal: 0x2d3033,
          cloth: 0x0b0b0e,
          bowTie: 0x050506,
          eye: 0xffa53d,
          eyeDim: 0x080604,
        },
        vest: true,
        bowTie: true,
        cracked: true,
      },
    };
    const model = buildAnimatronic(this.materials, silhouette);
    model.root.position.set(0, 0.5, -13.4);
    model.root.rotation.y = 0;
    this.scene.add(model.root);

    const eyes = new THREE.PointLight(0xffa53d, 5, 7, 2);
    eyes.position.set(0, 2.1, -12.5);
    this.scene.add(eyes);

    this.mixer = new THREE.AnimationMixer(model.root);
    const idle = model.clips.find((clip) => clip.name === 'Idle') ?? model.clips[0];
    if (idle) {
      const action = this.mixer.clipAction(idle);
      action.setLoop(THREE.LoopRepeat, Infinity);
      action.play();
    }

    const spot = new THREE.SpotLight(0xffc68a, 52, 17, 0.56, 0.8, 1.5);
    spot.position.set(-1.5, 6.2, -9.5);
    spot.target.position.set(0, 1.2, -13.4);
    this.scene.add(spot);
    this.scene.add(spot.target);
  }

  private buildLamp(): { light: THREE.PointLight; bulb: THREE.Mesh } {
    const group = new THREE.Group();
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.2, 6), this.materials.cable);
    cable.position.y = 0.6;
    group.add(cable);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.34, 18, 1, true), this.materials.darkMetal);
    shade.rotation.x = Math.PI;
    shade.position.y = -0.05;
    group.add(shade);
    const bulbMaterial = this.materials.emissiveWarm.clone();
    bulbMaterial.emissiveIntensity = 1.4;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8), bulbMaterial);
    bulb.position.y = -0.2;
    group.add(bulb);
    group.position.set(0.4, 3.25, -2.2);
    this.scene.add(group);

    const light = new THREE.PointLight(0xffb066, 24, 16, 2);
    light.position.set(0.4, 2.95, -2.2);
    this.scene.add(light);
    return { light, bulb };
  }

  private buildTables(): void {
    const chair = this.materials.solid(0x3a2a22, 0.82, 0.02);
    for (const [x, z, rot] of [
      [-3.4, 1.8, 0.3],
      [3.2, 0.6, -0.2],
      [-1.8, -4.2, 0.6],
      [4.6, -5.4, -0.4],
      [-5.8, -7.2, 0.2],
    ] as [number, number, number][]) {
      const table = createTable(this.materials);
      table.scale.setScalar(0.92);
      table.position.set(x, 0, z);
      table.rotation.y = rot;
      this.scene.add(table);
      for (const side of [-1, 1]) {
        const chairMesh = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 0.45), chair);
        chairMesh.position.set(side * 1.05, 0.46, 0);
        this.scene.add(chairMesh);
        const back = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.55, 0.06), chair);
        back.position.set(side * 1.05, 0.73, 0.22);
        this.scene.add(back);
      }
    }
    // Confetti and abandoned party hats.
    const hatMaterial = this.materials.solid(0xc23b2b, 0.7, 0.1);
    for (let i = 0; i < 7; i += 1) {
      const hat = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.24, 12), hatMaterial);
      hat.position.set(-6 + Math.random() * 12, 0.12, -8 + Math.random() * 10);
      hat.rotation.z = (Math.random() - 0.5) * 0.8;
      this.scene.add(hat);
    }
  }

  private buildDust(): void {
    const count = 220;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 16;
      positions[i * 3 + 1] = Math.random() * 4;
      positions[i * 3 + 2] = -16 + Math.random() * 24;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
      color: 0x9aa79e,
      size: 0.018,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const points = new THREE.Points(geometry, material);
    points.name = 'menu-dust';
    this.scene.add(points);
  }

  update(dt: number): void {
    this.elapsed += dt;
    this.mixer?.update(dt);
    const breathe = Math.sin(this.elapsed * 0.55) * 0.06;
    this.camera.position.set(
      this.baseCamera.x + Math.sin(this.elapsed * 0.11) * 0.35,
      this.baseCamera.y + breathe,
      this.baseCamera.z + Math.cos(this.elapsed * 0.08) * 0.18,
    );
    this.camera.lookAt(this.look.x + Math.sin(this.elapsed * 0.14) * 0.22, this.look.y, this.look.z);

    const flicker = 0.82 + 0.18 * Math.sin(this.elapsed * 31.7) * Math.sin(this.elapsed * 7.3);
    const dropout = Math.sin(this.elapsed * 15.1) > 0.94 ? 0.25 : 1;
    this.lamp.intensity = 22 * flicker * dropout;
    const bulbMaterial = this.lampBulb.material as THREE.MeshStandardMaterial;
    bulbMaterial.emissiveIntensity = 1.35 * flicker * dropout;
    this.lampBulb.visible = dropout > 0.5;
  }

  setAspect(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  dispose(): void {
    this.scene.traverse((child) => {
      if (child instanceof THREE.Mesh) child.geometry.dispose();
    });
    (this.lampBulb.material as THREE.Material).dispose();
  }
}
