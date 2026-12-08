import * as THREE from 'three';
import type { MaterialLibrary } from './Materials';
import { VENT_CAMERAS } from '../cameras/VentCameras';

interface Point3 {
  x: number;
  y: number;
  z: number;
}

const DUCT_W = 0.98;
const DUCT_H = 0.76;

/**
 * The physical ventilation network Grimble travels through. Every duct is a
 * real interior volume (BackSide boxes) with ribs, cables, grime and caged
 * lamps, so the vent cameras render actual geometry instead of a fake texture.
 * The tubes sit in the ceiling void and are invisible from the restaurant.
 */
export class VentNetwork {
  readonly group = new THREE.Group();
  private readonly insideMaterial: THREE.MeshStandardMaterial;
  private readonly ribMaterial: THREE.Material;
  private readonly grimeMaterial: THREE.MeshStandardMaterial;
  private readonly lampMaterial: THREE.Material;
  private readonly cableMaterial: THREE.Material;
  private readonly disposables: THREE.Material[] = [];
  private readonly lights: THREE.PointLight[] = [];

  constructor(private readonly materials: MaterialLibrary) {
    this.group.name = 'CeilingVentNetwork';
    this.insideMaterial = new THREE.MeshStandardMaterial({
      color: 0x6d7472,
      map: materials.steel.map,
      bumpMap: materials.steel.bumpMap ?? undefined,
      bumpScale: 0.02,
      roughness: 0.82,
      metalness: 0.55,
      side: THREE.BackSide,
    });
    this.ribMaterial = materials.darkMetal;
    this.grimeMaterial = new THREE.MeshStandardMaterial({
      color: 0x151410,
      roughness: 0.98,
      metalness: 0.1,
      transparent: true,
      opacity: 0.7,
      side: THREE.DoubleSide,
    });
    this.lampMaterial = materials.emissive(0xffd39a, 1.4);
    this.cableMaterial = materials.cable;
    this.disposables.push(this.insideMaterial, this.grimeMaterial);

    // Long east-west kitchen run.
    this.tube({ x: 11.0, y: 4.5, z: -13.3 }, { x: 16.1, y: 4.5, z: -13.3 });
    // Kitchen elbow dropping south.
    this.tube({ x: 12.4, y: 4.5, z: -13.3 }, { x: 12.4, y: 4.5, z: -8.6 });
    // Junction cross-run.
    this.tube({ x: 12.4, y: 4.5, z: -8.6 }, { x: 7.0, y: 4.5, z: -8.6 });
    // Junction to east hall ceiling.
    this.tube({ x: 7.0, y: 4.5, z: -8.6 }, { x: 7.0, y: 4.5, z: -4.2 });
    // East hall to above the office.
    this.tube({ x: 7.0, y: 4.5, z: -4.2 }, { x: 1.2, y: 4.5, z: -4.2 });
    this.tube({ x: 1.2, y: 4.5, z: -4.2 }, { x: 1.2, y: 4.5, z: -2.4 });
    // Drop shaft into the office ceiling void.
    this.tube({ x: 1.2, y: 4.5, z: -2.4 }, { x: 1.2, y: 3.38, z: -2.4 });
    // Low approach run and the final turn above the desk.
    this.tube({ x: 1.2, y: 3.38, z: -2.4 }, { x: 1.2, y: 3.38, z: -0.9 });
    this.tube({ x: 1.2, y: 3.38, z: -0.9 }, { x: 0.2, y: 3.38, z: -0.9 });

    this.addKitchenGrille({ x: 16.08, y: 4.5, z: -13.3 });
    this.addJunctionDetails();
    this.addLamp({ x: 13.7, y: 4.72, z: -13.3 }, 0.5);
    this.addLamp({ x: 9.8, y: 4.72, z: -8.6 }, 0.36);
    this.addLamp({ x: 3.6, y: 4.7, z: -4.2 }, 0.28);
    this.addLamp({ x: 1.2, y: 3.58, z: -1.55 }, 0.42);
    this.addLamp({ x: 0.5, y: 3.58, z: -0.92 }, 0.38);

    // Small service tags so the feeds read as a real building, not a tube.
    this.addGrime({ x: 14.2, y: 4.14, z: -13.05 }, 0.9);
    this.addGrime({ x: 8.2, y: 4.14, z: -8.35 }, 0.7);
    this.addGrime({ x: 1.2, y: 3.03, z: -1.4 }, 0.55);
  }

  private tube(a: Point3, b: Point3): void {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    const length = Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz));
    if (length < 0.02) return;
    const horizontalX = Math.abs(dx) > Math.abs(dz);
    const vertical = Math.abs(dy) > 0.01;
    const size: [number, number, number] = vertical
      ? [DUCT_W, length, DUCT_W]
      : horizontalX
        ? [length, DUCT_H, DUCT_W]
        : [DUCT_W, DUCT_H, length];
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), this.insideMaterial);
    mesh.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    // The interior must not cast shadows onto itself.
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    this.group.add(mesh);

    const count = Math.max(1, Math.floor(length / 0.72));
    for (let index = 1; index < count; index += 1) {
      const t = index / count;
      const x = a.x + dx * t;
      const y = a.y + dy * t;
      const z = a.z + dz * t;
      if (vertical) {
        this.rib([DUCT_W, 0.045, DUCT_W], [x, y, z]);
      } else if (horizontalX) {
        this.rib([0.045, 0.045, DUCT_W], [x, y + DUCT_H / 2 - 0.02, z]);
        this.rib([0.045, 0.045, DUCT_W], [x, y - DUCT_H / 2 + 0.02, z]);
        this.rib([0.045, DUCT_H, 0.05], [x, y, z + DUCT_W / 2 - 0.02]);
        this.rib([0.045, DUCT_H, 0.05], [x, y, z - DUCT_W / 2 + 0.02]);
      } else {
        this.rib([DUCT_W, 0.045, 0.045], [x, y + DUCT_H / 2 - 0.02, z]);
        this.rib([DUCT_W, 0.045, 0.045], [x, y - DUCT_H / 2 + 0.02, z]);
        this.rib([0.05, DUCT_H, 0.045], [x + DUCT_W / 2 - 0.02, y, z]);
        this.rib([0.05, DUCT_H, 0.045], [x - DUCT_W / 2 + 0.02, y, z]);
      }
    }

    // A loose cable clipped to one edge of every horizontal run.
    if (!vertical && length > 1.4) {
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, length * 0.9, 5), this.cableMaterial);
      cable.rotation.z = Math.PI / 2;
      if (!horizontalX) cable.rotation.y = Math.PI / 2;
      cable.position.set(
        (a.x + b.x) / 2 + (horizontalX ? 0 : DUCT_W / 2 - 0.07),
        (a.y + b.y) / 2 + DUCT_H / 2 - 0.07,
        (a.z + b.z) / 2 + (horizontalX ? -DUCT_W / 2 + 0.07 : 0),
      );
      this.group.add(cable);
    }
  }

  private rib(size: [number, number, number], position: [number, number, number]): void {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), this.ribMaterial);
    mesh.position.set(position[0], position[1], position[2]);
    this.group.add(mesh);
  }

  private addLamp(position: Point3, intensity: number): void {
    const cage = new THREE.Group();
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.18), this.ribMaterial);
    cage.add(housing);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), this.lampMaterial);
    bulb.position.y = -0.055;
    cage.add(bulb);
    for (let index = 0; index < 3; index += 1) {
      const wire = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.012, 0.012), this.ribMaterial);
      wire.position.set(0, -0.09, -0.06 + index * 0.06);
      cage.add(wire);
    }
    cage.position.set(position.x, position.y - 0.16, position.z);
    this.group.add(cage);
    const light = new THREE.PointLight(0xffc487, intensity, 3.1, 2);
    light.position.set(position.x, position.y - 0.22, position.z);
    this.group.add(light);
    this.lights.push(light);
  }

  private addGrime(position: Point3, scale: number): void {
    const patch = new THREE.Mesh(new THREE.CircleGeometry(0.35 * scale, 12), this.grimeMaterial);
    patch.rotation.x = -Math.PI / 2;
    patch.position.set(position.x, position.y + 0.006, position.z);
    patch.scale.set(1.6, 0.7, 1);
    this.group.add(patch);
  }

  private addKitchenGrille(position: Point3): void {
    const grille = new THREE.Group();
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.04), this.materials.darkMetal);
    grille.add(plate);
    for (let index = 0; index < 7; index += 1) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.035, 0.035), this.materials.steel);
      slat.position.set(0, 0.26 - index * 0.086, 0.04);
      grille.add(slat);
    }
    grille.position.set(position.x, position.y, position.z);
    grille.rotation.y = -Math.PI / 2;
    this.group.add(grille);
  }

  private addJunctionDetails(): void {
    // Scratched access plate and a hanging service tag at the junction.
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.4, 0.02), this.materials.rustyMetal);
    plate.position.set(7.0, 4.33, -8.12);
    this.group.add(plate);
    const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.28), this.materials.paper);
    tag.position.set(7.01, 4.12, -8.1);
    tag.rotation.x = 0.06;
    this.group.add(tag);
    for (let index = 0; index < 5; index += 1) {
      const scratch = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.24, 0.012), this.grimeMaterial);
      scratch.position.set(6.82 + index * 0.035, 4.25, -8.1);
      scratch.rotation.z = 0.3 - index * 0.13;
      this.group.add(scratch);
    }
  }

  /** Small visual pulse used by the tablet feeds when Grimble scrapes past. */
  setActivity(activity: number): void {
    for (const light of this.lights) {
      light.intensity = (1.6 + activity * 2.1) * (0.9 + Math.sin(performance.now() * 0.004) * 0.1);
    }
  }

  getCameraMounts(): typeof VENT_CAMERAS {
    return VENT_CAMERAS;
  }

  dispose(): void {
    this.group.traverse((child) => {
      if (child instanceof THREE.Mesh) child.geometry.dispose();
    });
    for (const material of this.disposables) material.dispose();
    this.group.clear();
  }
}
