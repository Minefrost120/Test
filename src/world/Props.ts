import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MaterialLibrary } from './Materials';

/** Utility: quickly add a box mesh to a group. */
export function addBox(
  parent: THREE.Object3D,
  material: THREE.Material,
  size: [number, number, number],
  position: [number, number, number],
  rotationY = 0,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), material);
  mesh.position.set(position[0], position[1], position[2]);
  mesh.rotation.y = rotationY;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function addCylinder(
  parent: THREE.Object3D,
  material: THREE.Material,
  radiusTop: number,
  radiusBottom: number,
  height: number,
  position: [number, number, number],
  segments = 14,
  rotation: [number, number, number] = [0, 0, 0],
): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments),
    material,
  );
  mesh.position.set(position[0], position[1], position[2]);
  mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

let chairGeometryCache: THREE.BufferGeometry | null = null;
let crateGeometryCache: THREE.BufferGeometry | null = null;

function mergeBoxes(parts: { size: [number, number, number]; pos: [number, number, number] }[]): THREE.BufferGeometry {
  const geometries = parts.map(({ size, pos }) => {
    const geometry = new THREE.BoxGeometry(size[0], size[1], size[2]);
    geometry.translate(pos[0], pos[1], pos[2]);
    return geometry;
  });
  const merged = mergeGeometries(geometries, false);
  geometries.forEach((geometry) => geometry.dispose());
  if (!merged) throw new Error('geometry merge failed');
  return merged;
}

export function getChairGeometry(): THREE.BufferGeometry {
  if (chairGeometryCache) return chairGeometryCache;
  chairGeometryCache = mergeBoxes([
    { size: [0.46, 0.055, 0.44], pos: [0, 0.46, 0] },
    { size: [0.44, 0.5, 0.05], pos: [0, 0.72, -0.19] },
    { size: [0.04, 0.46, 0.04], pos: [-0.19, 0.23, -0.18] },
    { size: [0.04, 0.46, 0.04], pos: [0.19, 0.23, -0.18] },
    { size: [0.04, 0.46, 0.04], pos: [-0.19, 0.23, 0.18] },
    { size: [0.04, 0.46, 0.04], pos: [0.19, 0.23, 0.18] },
  ]);
  return chairGeometryCache;
}

export function getCrateGeometry(): THREE.BufferGeometry {
  if (crateGeometryCache) return crateGeometryCache;
  crateGeometryCache = mergeBoxes([
    { size: [0.62, 0.52, 0.62], pos: [0, 0.26, 0] },
    { size: [0.66, 0.04, 0.06], pos: [0, 0.42, 0.28] },
    { size: [0.66, 0.04, 0.06], pos: [0, 0.1, 0.28] },
    { size: [0.66, 0.04, 0.06], pos: [0, 0.42, -0.28] },
    { size: [0.66, 0.04, 0.06], pos: [0, 0.1, -0.28] },
  ]);
  return crateGeometryCache;
}

export function createTable(materials: MaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const cloth = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.86, 0.74, 20), materials.tablecloth);
  cloth.position.y = 0.4;
  cloth.castShadow = true;
  cloth.receiveShadow = true;
  group.add(cloth);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 0.03, 20), materials.tablecloth);
  top.position.y = 0.785;
  top.receiveShadow = true;
  group.add(top);
  // Place settings
  for (const angle of [0.4, 2.5, 4.4]) {
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.015, 12), materials.plasticWhite);
    plate.position.set(Math.cos(angle) * 0.5, 0.81, Math.sin(angle) * 0.5);
    group.add(plate);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.1, 10), materials.paper);
    cup.position.set(Math.cos(angle + 0.3) * 0.66, 0.85, Math.sin(angle + 0.3) * 0.66);
    group.add(cup);
  }
  return group;
}

export function createArcadeCabinet(materials: MaterialLibrary, tint: number, screen: THREE.Material): THREE.Group {
  const group = new THREE.Group();
  const bodyMat = materials.solid(tint, 0.55, 0.15);
  addBox(group, bodyMat, [0.84, 1.72, 0.68], [0, 0.96, 0]);
  addBox(group, materials.darkMetal, [0.7, 0.16, 0.3], [0, 1.02, 0.4]);
  addBox(group, materials.plasticBlack, [0.72, 0.52, 0.06], [0, 1.36, 0.35], 0);
  const display = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.4), screen);
  display.position.set(0, 1.38, 0.386);
  group.add(display);
  addBox(group, materials.emissive(tint, 0.9), [0.68, 0.18, 0.05], [0, 1.82, 0.33]);
  addBox(group, materials.plasticBlack, [0.76, 0.06, 0.34], [0, 0.94, 0.5]);
  addCylinder(group, materials.chrome, 0.018, 0.018, 0.16, [0.18, 1.0, 0.5], 8, [0.2, 0, 0]);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), materials.solid(0xaa2222, 0.4, 0.2));
  ball.position.set(0.18, 1.09, 0.5);
  group.add(ball);
  // Coin slot glow
  addBox(group, materials.emissive(0xffaa33, 0.6), [0.1, 0.02, 0.01], [0, 1.02, 0.57]);
  group.userData.tint = tint;
  return group;
}

export function createShelf(materials: MaterialLibrary, width = 1.8, height = 2.1, depth = 0.5): THREE.Group {
  const group = new THREE.Group();
  for (const x of [-width / 2 + 0.04, width / 2 - 0.04]) {
    for (const z of [-depth / 2 + 0.03, depth / 2 - 0.03]) {
      addBox(group, materials.darkMetal, [0.05, height, 0.05], [x, height / 2, z]);
    }
  }
  for (let i = 0; i < 4; i += 1) {
    addBox(group, materials.steel, [width, 0.04, depth], [0, 0.32 + i * (height - 0.4) / 3, 0]);
  }
  return group;
}

export function createCeilingFixture(materials: MaterialLibrary, width = 2.2, glow = true): THREE.Group {
  const group = new THREE.Group();
  addBox(group, materials.darkMetal, [width, 0.09, 0.44], [0, 0, 0]);
  const tubeMat = glow ? materials.emissiveWhite : materials.solid(0x8f938d, 0.9, 0);
  for (const z of [-0.12, 0.12]) {
    const tube = new THREE.Mesh(new THREE.BoxGeometry(width * 0.82, 0.035, 0.09), tubeMat);
    tube.position.set(0, -0.06, z);
    group.add(tube);
  }
  return group;
}

export function createVent(materials: MaterialLibrary, width = 0.9, height = 0.5): THREE.Group {
  const group = new THREE.Group();
  addBox(group, materials.darkMetal, [width, height, 0.04], [0, 0, 0]);
  for (let i = 0; i < 5; i += 1) {
    addBox(group, materials.steel, [width * 0.9, 0.035, 0.05], [0, height * 0.32 - i * (height * 0.16), 0.02]);
  }
  return group;
}

export function createPoster(materials: MaterialLibrary, kind: 'star' | 'safety' | 'hiring' | 'missing'): THREE.Group {
  const group = new THREE.Group();
  const material =
    kind === 'star'
      ? materials.posterStar
      : kind === 'safety'
        ? materials.posterSafety
        : kind === 'hiring'
          ? materials.posterHiring
          : materials.posterMissing;
  const poster = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 1.1), material);
  poster.position.z = 0.012;
  group.add(poster);
  const tape = materials.solid(0xd6cba2, 0.9, 0);
  addBox(group, tape, [0.16, 0.05, 0.008], [-0.3, 0.52, 0.02]);
  addBox(group, tape, [0.16, 0.05, 0.008], [0.3, 0.52, 0.02]);
  return group;
}

const signTextureCache = new Map<string, THREE.CanvasTexture>();

export function createWallSign(
  text: string,
  color: string,
  width = 1.6,
  height = 0.4,
  sub = '',
): THREE.Mesh {
  const key = `${text}|${color}|${sub}`;
  let texture = signTextureCache.get(key);
  if (!texture) {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas unavailable');
    ctx.clearRect(0, 0, 1024, 256);
    ctx.textAlign = 'center';
    ctx.shadowColor = color;
    ctx.shadowBlur = 26;
    ctx.fillStyle = color;
    ctx.font = '700 118px "Trebuchet MS", sans-serif';
    ctx.fillText(text, 512, sub ? 130 : 156, 960);
    if (sub) {
      ctx.shadowBlur = 8;
      ctx.font = '500 40px "Courier New", monospace';
      ctx.fillText(sub, 512, 200, 960);
    }
    texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    signTextureCache.set(key, texture);
  }
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
  mesh.userData.disposeMaterial = true;
  return mesh;
}

export function createCameraHousing(materials: MaterialLibrary, lookAt: THREE.Vector3): THREE.Group {
  const group = new THREE.Group();
  addBox(group, materials.darkMetal, [0.16, 0.16, 0.12], [0, 0, -0.12]);
  addBox(group, materials.steel, [0.05, 0.05, 0.16], [0, 0.12, -0.14]);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.24, 12), materials.plasticBlack);
  body.rotation.x = Math.PI / 2;
  body.position.z = 0.02;
  group.add(body);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.03, 12), materials.glassDark);
  lens.rotation.x = Math.PI / 2;
  lens.position.z = 0.15;
  group.add(lens);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 4), materials.emissiveRed);
  led.position.set(0.055, 0.055, 0.14);
  group.add(led);
  group.lookAt(lookAt);
  return group;
}

export function createBalloonCluster(materials: MaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const colors = [0xa83b3b, 0xc9a83a, 0x3d6b8a, 0x8a5a9c];
  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * Math.PI * 2;
    const bob = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 10, 8),
      materials.solid(colors[i % colors.length], 0.32, 0.05),
    );
    bob.scale.y = 1.25;
    bob.position.set(Math.cos(angle) * 0.16, 1.7 + Math.sin(i * 2) * 0.16, Math.sin(angle) * 0.16);
    group.add(bob);
    const string = new THREE.Mesh(
      new THREE.CylinderGeometry(0.004, 0.004, 1.55, 3),
      materials.solid(0xd8d2bd, 0.9, 0),
    );
    string.position.set(bob.position.x, 0.85, bob.position.z);
    group.add(string);
  }
  const weight = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.08, 8), materials.darkMetal);
  weight.position.y = 0.04;
  group.add(weight);
  return group;
}

export function createPuddle(materials: MaterialLibrary): THREE.Mesh {
  const material = new THREE.MeshStandardMaterial({
    color: 0x0c1012,
    roughness: 0.08,
    metalness: 0.85,
    transparent: true,
    opacity: 0.62,
  });
  material.userData.disposeMaterial = true;
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(0.9, 22), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.scale.set(1.5, 0.7, 1);
  mesh.position.y = 0.006;
  mesh.userData.disposeMaterial = true;
  return mesh;
}

export function createWetFloorSign(materials: MaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const yellow = materials.solid(0xc2a524, 0.55, 0.15);
  const left = addBox(group, yellow, [0.34, 0.62, 0.03], [-0.09, 0.3, 0], 0.2);
  left.rotation.z = 0.16;
  const right = addBox(group, yellow, [0.34, 0.62, 0.03], [0.09, 0.3, 0], -0.2);
  right.rotation.z = -0.16;
  addBox(group, materials.plasticBlack, [0.06, 0.1, 0.02], [0, 0.4, 0.03]);
  return group;
}

export function createFireExtinguisher(materials: MaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.5, 12), materials.solid(0x8a1f1f, 0.4, 0.3));
  body.position.y = 0.3;
  group.add(body);
  addCylinder(group, materials.plasticBlack, 0.03, 0.03, 0.1, [0, 0.6, 0], 8);
  addBox(group, materials.darkMetal, [0.12, 0.03, 0.05], [0.1, 0.58, 0]);
  addBox(group, materials.darkMetal, [0.2, 0.03, 0.14], [0, 0.52, 0]);
  return group;
}

export function createTrashBin(materials: MaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 0.7, 12), materials.darkMetal);
  bin.position.y = 0.35;
  group.add(bin);
  addBox(group, materials.plasticBlack, [0.5, 0.03, 0.5], [0, 0.72, 0]);
  return group;
}

export function createPallet(materials: MaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  for (let i = 0; i < 4; i += 1) {
    addBox(group, materials.stageWood, [1.1, 0.04, 0.14], [0, 0.12, -0.4 + i * 0.26]);
  }
  for (let i = 0; i < 3; i += 1) {
    addBox(group, materials.stageWood, [0.14, 0.1, 1.1], [-0.45 + i * 0.45, 0.05, 0]);
  }
  return group;
}

export function createCounter(materials: MaterialLibrary, length = 3, depth = 0.7, height = 0.92): THREE.Group {
  const group = new THREE.Group();
  addBox(group, materials.steel, [length, height, depth], [0, height / 2, 0]);
  addBox(group, materials.chrome, [length + 0.06, 0.06, depth + 0.08], [0, height + 0.02, 0]);
  addBox(group, materials.darkMetal, [length - 0.1, 0.06, 0.04], [0, height * 0.35, depth / 2 + 0.01]);
  return group;
}

export function createKitchenStove(materials: MaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  addBox(group, materials.steel, [1.4, 0.9, 0.75], [0, 0.45, 0]);
  addBox(group, materials.plasticBlack, [1.3, 0.04, 0.65], [0, 0.92, 0]);
  for (const x of [-0.4, 0.4]) {
    for (const z of [-0.2, 0.2]) {
      const burner = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.02, 6, 14), materials.darkMetal);
      burner.rotation.x = -Math.PI / 2;
      burner.position.set(x, 0.95, z);
      group.add(burner);
    }
  }
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.2, 12), materials.steel);
  pot.position.set(-0.4, 1.04, -0.2);
  group.add(pot);
  addBox(group, materials.darkMetal, [0.04, 0.04, 0.12], [0.4, 1.06, 0.24]);
  return group;
}

export function createFridge(materials: MaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  addBox(group, materials.steel, [0.9, 2.0, 0.8], [0, 1.0, 0]);
  addBox(group, materials.darkMetal, [0.86, 0.02, 0.02], [0, 1.25, 0.41]);
  addBox(group, materials.chrome, [0.05, 0.45, 0.05], [0.35, 1.5, 0.42]);
  addBox(group, materials.chrome, [0.05, 0.45, 0.05], [0.35, 0.75, 0.42]);
  addBox(group, materials.plasticWhite, [0.2, 0.12, 0.01], [0, 1.7, 0.41]);
  return group;
}

export function createMannequinTorso(materials: MaterialLibrary, tint = 0x8f7c62): THREE.Group {
  const group = new THREE.Group();
  addCylinder(group, materials.solid(tint, 0.6, 0.2), 0.24, 0.34, 0.7, [0, 0.35, 0], 12);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), materials.solid(tint, 0.6, 0.2));
  head.position.y = 0.9;
  head.scale.set(0.9, 1.15, 0.9);
  group.add(head);
  addCylinder(group, materials.chrome, 0.03, 0.03, 0.5, [0, 0, 0], 6);
  return group;
}

export function createLockerBank(materials: MaterialLibrary, count = 3): THREE.Group {
  const group = new THREE.Group();
  for (let i = 0; i < count; i += 1) {
    addBox(group, materials.solid(0x485a58, 0.62, 0.35), [0.5, 1.9, 0.5], [i * 0.52, 0.95, 0]);
    addBox(group, materials.darkMetal, [0.02, 1.8, 0.02], [i * 0.52, 1.0, 0.26]);
    addBox(group, materials.chrome, [0.06, 0.12, 0.02], [i * 0.52 + 0.16, 1.0, 0.26]);
    for (let vent = 0; vent < 3; vent += 1) {
      addBox(group, materials.darkMetal, [0.24, 0.02, 0.01], [i * 0.52, 1.7 - vent * 0.05, 0.26]);
    }
  }
  return group;
}

export function createVendingMachine(materials: MaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  addBox(group, materials.solid(0x6b2222, 0.45, 0.25), [1.0, 1.9, 0.78], [0, 0.95, 0]);
  const front = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 1.2), materials.emissive(0xf0d8a0, 0.55));
  front.position.set(0, 1.25, 0.4);
  group.add(front);
  for (let row = 0; row < 3; row += 1) {
    for (let column = 0; column < 3; column += 1) {
      addBox(group, materials.solid(0xdad4c2, 0.95, 0), [0.1, 0.16, 0.03], [-0.24 + column * 0.24, 1.65 - row * 0.3, 0.42]);
    }
  }
  addBox(group, materials.plasticBlack, [0.3, 0.3, 0.06], [0.25, 0.42, 0.43]);
  return group;
}

export function createPartyBanner(materials: MaterialLibrary, text = 'HAPPY BIRTHDAY'): THREE.Group {
  const group = new THREE.Group();
  const sign = createWallSign(text, '#ffd36b', 4.2, 0.7, 'STARLIGHT FAMILY DINER');
  group.add(sign);
  const colors = [0xc9a83a, 0xa83b3b, 0x3d6b8a, 0x8a5a9c];
  for (let i = 0; i < 9; i += 1) {
    const flag = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 4), materials.solid(colors[i % colors.length], 0.7, 0.05));
    flag.position.set(-1.8 + i * 0.45, -0.42, 0);
    flag.rotation.z = Math.PI;
    group.add(flag);
  }
  return group;
}

export function createGiftBox(materials: MaterialLibrary, color: number, size = 0.35): THREE.Group {
  const group = new THREE.Group();
  addBox(group, materials.solid(color, 0.72, 0.02), [size, size, size], [0, size / 2, 0]);
  addBox(group, materials.solid(0xd8c37a, 0.5, 0.15), [size * 0.16, size * 1.02, size * 1.02], [0, size / 2, 0]);
  addBox(group, materials.solid(0xd8c37a, 0.5, 0.15), [size * 0.9, size * 1.02, size * 0.16], [0, size / 2, 0]);
  return group;
}

export function createCake(materials: MaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  addCylinder(group, materials.solid(0xe8ddc2, 0.9, 0), 0.22, 0.22, 0.14, [0, 0.07, 0], 16);
  addCylinder(group, materials.solid(0xd98a9a, 0.8, 0), 0.23, 0.23, 0.03, [0, 0.145, 0], 16);
  for (let i = 0; i < 4; i += 1) {
    addCylinder(group, materials.solid(0xe6d8b0, 0.9, 0), 0.008, 0.01, 0.1, [Math.cos(i * 1.6) * 0.1, 0.22, Math.sin(i * 1.6) * 0.1], 6);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 4), materials.emissiveAmber);
    flame.position.set(Math.cos(i * 1.6) * 0.1, 0.28, Math.sin(i * 1.6) * 0.1);
    group.add(flame);
  }
  return group;
}

export function createSodaStation(materials: MaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  addBox(group, materials.solid(0x2f3d3a, 0.6, 0.2), [1.1, 1.6, 0.55], [0, 0.8, 0]);
  addBox(group, materials.screenTerminal, [0.3, 0.18, 0.02], [0, 1.35, 0.29]);
  for (const x of [-0.24, 0, 0.24]) {
    addBox(group, materials.chrome, [0.08, 0.1, 0.05], [x, 0.95, 0.3]);
  }
  addBox(group, materials.steel, [1.0, 0.05, 0.35], [0, 0.72, 0.34]);
  return group;
}

export function disposeObjectTree(root: THREE.Object3D): void {
  root.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    child.geometry?.dispose();
    if (child.userData.disposeMaterial) {
      const material = child.material as THREE.Material | THREE.Material[];
      const list = Array.isArray(material) ? material : [material];
      for (const entry of list) {
        const map = (entry as THREE.MeshStandardMaterial).map;
        map?.dispose();
        entry.dispose();
      }
    }
  });
}

export function disposeSignCache(): void {
  for (const texture of signTextureCache.values()) texture.dispose();
  signTextureCache.clear();
}
