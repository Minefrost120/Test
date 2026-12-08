import * as THREE from 'three';
import type { MaterialLibrary } from '../world/Materials';
import type { FreeRoamProp } from './types';
import { box, cylinder, plane, sphere, torus } from './GeometryBatch';
import type { GeometryBatch } from './GeometryBatch';
import { createWallSign } from '../world/Props';

export interface SolidBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Marks a door or dynamic obstruction that can open. */
  doorId?: string;
  /** Ignored by hunters, used only for the player. */
  furniture?: boolean;
  /** Blocks standing players; a crouched player can pass under it. */
  low?: boolean;
}

interface BuildContext {
  batch: GeometryBatch;
  materials: MaterialLibrary;
  parent: THREE.Object3D;
  solids: SolidBox[];
}

type Footprint = [width: number, depth: number];

const FOOTPRINTS: Partial<Record<FreeRoamProp['kind'], Footprint>> = {
  crate: [0.72, 0.72],
  shelf: [1.9, 0.62],
  table: [1.7, 1.7],
  chair: [0.56, 0.56],
  locker: [1.55, 0.58],
  desk: [3.2, 1.15],
  console: [4.2, 0.9],
  machine: [1.75, 1.1],
  barrel: [0.72, 0.72],
  pallet: [1.2, 1.2],
  counter: [3.2, 0.78],
  stove: [1.5, 0.82],
  fridge: [1.0, 0.9],
  arcade: [0.9, 0.78],
  stage: [7, 2.8],
  car: [4.5, 2.0],
  truck: [6.2, 2.7],
  fence: [4.0, 0.28],
  planter: [0.8, 0.8],
  bed: [2.0, 1.25],
  cabinet: [1.25, 0.72],
  elevator: [2.6, 0.5],
  stairs: [2.2, 3.4],
  tarp: [2.0, 1.7],
  generator: [2.1, 1.25],
  tank: [1.4, 1.4],
  forklift: [2.3, 1.35],
  trailer: [7.0, 2.5],
  pillar: [0.55, 0.55],
  booth: [2.2, 1.6],
  bench: [2.2, 0.72],
  barrier: [2.2, 0.42],
  monitor: [0.85, 0.36],
  panel: [1.25, 0.22],
  gate: [3.4, 0.3],
  searchlight: [0.9, 0.9],
  valve: [0.4, 0.4],
  breaker: [0.9, 0.45],
  pipe: [3.0, 0.24],
  cable: [3.0, 0.16],
};

function footprintFor(prop: FreeRoamProp): Footprint | null {
  const base = FOOTPRINTS[prop.kind];
  if (!base) return null;
  const scale = prop.scale ?? 1;
  const width = prop.kind === 'pipe' || prop.kind === 'cable' || prop.kind === 'fence'
    ? (prop.length ?? base[0])
    : base[0];
  return [width * scale, base[1] * scale];
}

export function addPropSolid(ctx: BuildContext, prop: FreeRoamProp): void {
  if (prop.solid === false) return;
  const footprint = footprintFor(prop);
  if (!footprint) return;
  const rot = prop.rot ?? 0;
  const halfW = footprint[0] / 2;
  const halfD = footprint[1] / 2;
  const cos = Math.abs(Math.cos(rot));
  const sin = Math.abs(Math.sin(rot));
  const hx = cos * halfW + sin * halfD;
  const hz = sin * halfW + cos * halfD;
  ctx.solids.push({
    minX: prop.x - hx,
    maxX: prop.x + hx,
    minZ: prop.z - hz,
    maxZ: prop.z + hz,
    furniture: true,
  });
}

/**
 * Builds one prop into the shared batch. Large props register a matching AABB
 * so the player cannot walk through counters, shelving, vehicles or crates.
 */
export function buildProp(ctx: BuildContext, prop: FreeRoamProp): void {
  const m = ctx.materials;
  const scale = prop.scale ?? 1;
  const rot = prop.rot ?? 0;
  const length = (prop.length ?? (prop.kind === 'shelf' ? 1.9 : 3)) * scale;
  const wood = m.solid(0x5a3f2a, 0.86, 0.02);
  const darkWood = m.solid(0x3c2a1c, 0.9, 0.02);
  const cloth = m.solid(0x4a4a42, 0.96, 0);
  const green = m.solid(0x314a38, 0.92, 0);
  const rust = m.rustyMetal;
  const steel = m.steel;
  const dark = m.darkMetal;
  const paper = m.paper;
  const screen = m.screenTerminal;

  const local = (dx: number, dz: number): [number, number] => {
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    return [prop.x + dx * cos - dz * sin, prop.z + dx * sin + dz * cos];
  };
  const localBox = (
    material: THREE.Material,
    size: [number, number, number],
    dx: number,
    y: number,
    dz: number,
    rotX = 0,
    rotZ = 0,
  ): void => {
    const [x, z] = local(dx, dz);
    box(ctx.batch, material, size, x, y, z, rot, 1, rotX, rotZ);
  };

  addPropSolid(ctx, prop);

  switch (prop.kind) {
    case 'crate': {
      const size = 0.64 * scale;
      localBox(darkWood, [size, size * 0.8, size], 0, size * 0.4, 0);
      localBox(wood, [size * 1.02, 0.05, 0.06], 0, size * 0.62, size * 0.48);
      localBox(wood, [size * 1.02, 0.05, 0.06], 0, size * 0.2, size * 0.48);
      localBox(wood, [0.06, size * 0.8, 0.06], size * 0.46, size * 0.4, 0);
      break;
    }
    case 'shelf': {
      const width = length;
      const depth = 0.55 * scale;
      const height = 2.1 * scale;
      for (const dx of [-width / 2 + 0.05, width / 2 - 0.05]) {
        for (const dz of [-depth / 2 + 0.04, depth / 2 - 0.04]) {
          localBox(dark, [0.06, height, 0.06], dx, height / 2, dz);
        }
      }
      for (let shelf = 0; shelf < 4; shelf += 1) {
        localBox(steel, [width, 0.045, depth], 0, 0.28 + shelf * ((height - 0.45) / 3), 0);
      }
      for (let item = 0; item < 4; item += 1) {
        localBox(
          item % 2 ? m.solid(0x6e5a3a, 0.9, 0.02) : m.solid(0x49565a, 0.8, 0.1),
          [0.3 * scale, 0.24 * scale, 0.28 * scale],
          -width / 2 + 0.45 + item * 0.9,
          0.52 + (item % 3) * 0.55,
          0.03,
        );
      }
      break;
    }
    case 'table': {
      const size = 1.45 * scale;
      localBox(wood, [size, 0.08, size], 0, 0.76, 0);
      for (const dx of [-size / 2 + 0.12, size / 2 - 0.12]) {
        for (const dz of [-size / 2 + 0.12, size / 2 - 0.12]) {
          localBox(dark, [0.07, 0.74, 0.07], dx, 0.37, dz);
        }
      }
      localBox(paper, [0.28, 0.01, 0.38], 0.2, 0.81, 0.12);
      break;
    }
    case 'chair': {
      localBox(wood, [0.46, 0.06, 0.44], 0, 0.47, 0);
      localBox(wood, [0.44, 0.52, 0.05], 0, 0.73, -0.2);
      for (const dx of [-0.19, 0.19]) {
        for (const dz of [-0.18, 0.18]) localBox(dark, [0.04, 0.46, 0.04], dx, 0.23, dz);
      }
      break;
    }
    case 'locker': {
      localBox(m.solid(0x465a56, 0.64, 0.32), [1.5, 1.9, 0.52], 0, 0.95, 0);
      for (let i = 0; i < 3; i += 1) {
        localBox(dark, [0.02, 1.78, 0.02], -0.5 + i * 0.5, 0.98, -0.27);
        localBox(m.chrome, [0.07, 0.16, 0.03], -0.39 + i * 0.5, 1.05, -0.28);
        for (let v = 0; v < 3; v += 1) {
          localBox(dark, [0.22, 0.015, 0.01], -0.5 + i * 0.5, 1.7 - v * 0.05, -0.27);
        }
      }
      break;
    }
    case 'desk': {
      const width = length;
      localBox(wood, [width, 0.09, 1.15], 0, 0.78, 0);
      localBox(dark, [0.08, 0.76, 1.0], -width / 2 + 0.2, 0.38, 0);
      localBox(dark, [0.08, 0.76, 1.0], width / 2 - 0.2, 0.38, 0);
      localBox(paper, [0.42, 0.01, 0.3], 0.4, 0.83, 0.1, 0.02);
      localBox(paper, [0.26, 0.01, 0.36], -0.5, 0.83, -0.1, -0.04);
      if (prop.variant === 'security') {
        localBox(screen, [0.7, 0.45, 0.04], 0.2, 1.12, -0.3, 0.08);
        localBox(dark, [0.75, 0.5, 0.06], 0.2, 1.1, -0.33);
      }
      break;
    }
    case 'console': {
      const width = length;
      localBox(dark, [width, 0.92, 0.82], 0, 0.46, 0);
      localBox(steel, [width + 0.05, 0.06, 0.9], 0, 0.94, 0);
      for (let i = 0; i < Math.max(2, Math.round(width / 1.1)); i += 1) {
        const dx = -width / 2 + 0.55 + i * 1.1;
        localBox(screen, [0.64, 0.38, 0.03], dx, 1.15, -0.22, 0.16);
        localBox(dark, [0.7, 0.44, 0.05], dx, 1.15, -0.25, 0.16);
        for (let key = 0; key < 4; key += 1) {
          localBox(m.plasticBlack, [0.06, 0.02, 0.05], dx - 0.21 + key * 0.14, 0.99, 0.24);
        }
      }
      break;
    }
    case 'machine': {
      const variant = prop.variant ?? 'bench';
      if (variant === 'lab') {
        localBox(m.solid(0xb8bfb7, 0.6, 0.22), [1.55, 1.35, 0.95], 0, 0.7, 0);
        localBox(screen, [0.48, 0.3, 0.03], 0, 1.46, -0.38, -0.4);
        localBox(dark, [0.52, 0.34, 0.05], 0, 1.45, -0.4, -0.4);
        localBox(m.chrome, [0.04, 0.04, 0.5], 0.5, 1.1, 0.1);
        localBox(m.chrome, [0.04, 0.04, 0.5], -0.5, 1.1, 0.1);
      } else if (variant === 'boiler') {
        cylinder(ctx.batch, rust, 0.62, 0.62, 2.0, prop.x, 1.0, prop.z, 14);
        localBox(steel, [0.16, 1.1, 0.16], 0.4, 0.6, 0.2);
        localBox(dark, [0.8, 0.08, 0.5], 0, 1.85, 0);
        const [pipeX, pipeZ] = local(0.35, 0.2);
        cylinder(ctx.batch, dark, 0.09, 0.09, 1.8, pipeX, 1.1, pipeZ, 8, 0, 0, Math.PI / 2);
      } else {
        localBox(m.solid(0x4d5b54, 0.58, 0.4), [1.7, 1.15, 0.95], 0, 0.58, 0);
        localBox(steel, [1.75, 0.07, 1.0], 0, 1.16, 0);
        localBox(dark, [0.55, 0.12, 0.06], 0.1, 0.85, -0.49);
        localBox(m.emissive(0xff5a2a, 0.9), [0.1, 0.04, 0.01], 0.1, 0.9, -0.52);
        for (let i = 0; i < 3; i += 1) {
          localBox(m.chrome, [0.08, 0.08, 0.02], -0.5 + i * 0.16, 0.95, -0.49);
        }
      }
      break;
    }
    case 'barrel': {
      cylinder(ctx.batch, rust, 0.32 * scale, 0.34 * scale, 0.9 * scale, prop.x, 0.45 * scale, prop.z, 12);
      cylinder(ctx.batch, dark, 0.34 * scale, 0.34 * scale, 0.04, prop.x, 0.78 * scale, prop.z, 12);
      break;
    }
    case 'pipe': {
      const pipeLength = (prop.length ?? 4) * scale;
      const horizontal = Math.abs(Math.sin(rot)) < 0.4;
      const x = prop.x;
      const z = prop.z;
      if (horizontal) {
        cylinder(ctx.batch, m.steel, 0.08, 0.08, pipeLength, x, 2.1, z, 7, 0, 0, Math.PI / 2);
      } else {
        cylinder(ctx.batch, m.steel, 0.08, 0.08, pipeLength, x, 2.1, z, 7, Math.PI / 2, 0, 0);
      }
      break;
    }
    case 'rubble':
    case 'debris': {
      const seed = Math.abs(Math.sin(prop.x * 12.9 + prop.z * 78.2));
      const count = propsCount(prop.kind);
      for (let i = 0; i < count; i += 1) {
        const angle = (seed + i * 0.73) * Math.PI * 2;
        const radius = 0.15 + ((seed * (i + 3)) % 1) * 0.8;
        const size = 0.1 + ((seed * (i + 7)) % 1) * 0.24;
        localBox(
          i % 3 === 0 ? dark : i % 3 === 1 ? steel : wood,
          [size, size * 0.5, size * 0.7],
          Math.cos(angle) * radius,
          size * 0.2,
          Math.sin(angle) * radius,
          ((seed * i) % 1) * 0.8,
          ((seed * (i + 1)) % 1) * 0.4,
        );
      }
      break;
    }
    case 'pallet': {
      for (let i = 0; i < 4; i += 1) {
        localBox(wood, [1.1, 0.04, 0.14], 0, 0.12, -0.4 + i * 0.26);
      }
      for (let i = 0; i < 3; i += 1) {
        localBox(darkWood, [0.14, 0.1, 1.1], -0.45 + i * 0.45, 0.05, 0);
      }
      break;
    }
    case 'counter': {
      const width = (prop.length ?? 3.2) * scale;
      localBox(steel, [width, 0.92, 0.75], 0, 0.46, 0);
      localBox(m.chrome, [width + 0.06, 0.06, 0.82], 0, 0.95, 0);
      localBox(dark, [width - 0.1, 0.08, 0.05], 0, 0.34, 0.4);
      break;
    }
    case 'stove': {
      localBox(steel, [1.4, 0.92, 0.76], 0, 0.46, 0);
      localBox(m.plasticBlack, [1.32, 0.04, 0.68], 0, 0.94, 0);
      for (const dx of [-0.38, 0.38]) {
        for (const dz of [-0.2, 0.2]) {
          const [burnerX, burnerZ] = local(dx, dz);
          torus(ctx.batch, dark, 0.12, 0.02, burnerX, 0.96, burnerZ, Math.PI / 2, 0, 0, 6, 12);
        }
      }
      const [potX, potZ] = local(-0.38, -0.2);
      cylinder(ctx.batch, steel, 0.18, 0.16, 0.2, potX, 1.04, potZ, 12, 0, 0, 0);
      cylinder(ctx.batch, steel, 0.18, 0.16, 0.2, 1.04, 8, 0, 0, 0);
      break;
    }
    case 'fridge': {
      localBox(steel, [0.92, 2.0, 0.82], 0, 1.0, 0);
      localBox(dark, [0.88, 0.025, 0.02], 0, 1.26, 0.42);
      localBox(m.chrome, [0.04, 0.45, 0.04], 0.36, 1.5, 0.43);
      localBox(m.chrome, [0.04, 0.45, 0.04], 0.36, 0.75, 0.43);
      localBox(paper, [0.2, 0.12, 0.01], 0, 1.72, 0.43);
      break;
    }
    case 'arcade': {
      localBox(m.solid(0x3b2a58, 0.55, 0.18), [0.84, 1.72, 0.68], 0, 0.96, 0);
      localBox(dark, [0.72, 0.52, 0.06], 0, 1.36, 0.35);
      localBox(m.screenArcade, [0.58, 0.4, 0.02], 0, 1.38, 0.39);
      localBox(m.emissive(0x5cc7ff, 0.8), [0.66, 0.14, 0.04], 0, 1.83, 0.34);
      localBox(dark, [0.76, 0.06, 0.34], 0, 0.94, 0.5);
      const [stickX, stickZ] = local(0.18, 0.5);
      cylinder(ctx.batch, m.chrome, 0.016, 0.016, 0.16, stickX, 1.04, stickZ, 6, 0.2, 0, 0);
      sphere(ctx.batch, m.solid(0xaa2222, 0.4, 0.2), 0.045, stickX, 1.13, stickZ, 6, 4);
      break;
    }
    case 'stage': {
      const width = (prop.length ?? 10) * scale;
      localBox(m.stageWood, [width, 0.55, 2.8 * scale], 0, 0.28, 0);
      localBox(m.hazard, [width, 0.14, 0.16], 0, 0.07, 1.44 * scale);
      break;
    }
    case 'sign': {
      const sign = signFor(prop.variant ?? 'diner');
      sign.position.set(prop.x, 2.35, prop.z);
      sign.rotation.y = rot;
      ctx.parent.add(sign);
      break;
    }
    case 'poster': {
      const material =
        prop.variant === 'safety'
          ? m.posterSafety
          : prop.variant === 'hiring'
            ? m.posterHiring
            : prop.variant === 'missing'
              ? m.posterMissing
              : m.posterStar;
      plane(ctx.batch, material, 0.78, 1.1, prop.x, 1.7, prop.z, 0, rot, 0);
      break;
    }
    case 'car':
    case 'truck': {
      const truck = prop.kind === 'truck';
      const width = truck ? 6.0 : 4.4;
      const depth = truck ? 2.5 : 1.9;
      const bodyH = truck ? 1.6 : 0.72;
      localBox(truck ? m.solid(0x3d4548, 0.7, 0.35) : m.solid(0x3a2c2a, 0.55, 0.45), [width, bodyH, depth], 0, truck ? 1.0 : 0.62, 0);
      if (truck) {
        localBox(m.solid(0x353b3c, 0.65, 0.3), [2.2, 1.8, 2.25], width * 0.28, 1.35, 0);
        localBox(m.glassDark, [1.4, 0.55, 0.04], width * 0.28 + 1.1, 1.75, 0);
      } else {
        localBox(m.solid(0x2f2a28, 0.5, 0.4), [2.1, 0.72, 1.65], 0.1, 1.32, 0);
        localBox(m.glassDark, [1.8, 0.5, 0.04], 0.1, 1.38, 0.83);
        localBox(m.glassDark, [1.8, 0.5, 0.04], 0.1, 1.38, -0.83);
      }
      for (const dx of [-width * 0.32, width * 0.32]) {
        for (const dz of [-depth * 0.48, depth * 0.48]) {
          const [wheelX, wheelZ] = local(dx, dz);
          cylinder(ctx.batch, m.rubber, 0.34, 0.34, 0.24, wheelX, 0.36, wheelZ, 10, Math.PI / 2, 0, Math.PI / 2);
          cylinder(ctx.batch, m.chrome, 0.15, 0.15, 0.26, wheelX, 0.36, wheelZ, 8, Math.PI / 2, 0, Math.PI / 2);
        }
      }
      const front = truck ? width * 0.5 : 2.2;
      localBox(m.emissiveWhite, [0.18, 0.13, 0.05], front, truck ? 0.85 : 0.62, -0.55);
      localBox(m.emissiveWhite, [0.18, 0.13, 0.05], front, truck ? 0.85 : 0.62, 0.55);
      break;
    }
    case 'fence':
    case 'gate': {
      const width = (prop.length ?? (prop.kind === 'gate' ? 3.4 : 4)) * scale;
      for (let i = 0; i <= Math.round(width / 1.8); i += 1) {
        const dx = -width / 2 + i * (width / Math.max(1, Math.round(width / 1.8)));
        localBox(dark, [0.06, prop.kind === 'gate' ? 2.2 : 1.5, 0.06], dx, prop.kind === 'gate' ? 1.1 : 0.75, 0);
      }
      for (const y of prop.kind === 'gate' ? [0.4, 1.2, 2.0] : [0.35, 1.2]) {
        localBox(rust, [width, 0.05, 0.05], 0, y, 0);
      }
      break;
    }
    case 'planter': {
      localBox(m.solid(0x4a4036, 0.9, 0.06), [0.66, 0.55, 0.66], 0, 0.28, 0);
      for (let i = 0; i < 5; i += 1) {
        const angle = (i / 5) * Math.PI * 2;
        localBox(green, [0.08, 1.1, 0.08], Math.cos(angle) * 0.2, 0.9, Math.sin(angle) * 0.2, 0.4, angle);
      }
      break;
    }
    case 'bed': {
      localBox(dark, [2.0, 0.35, 1.2], 0, 0.2, 0);
      localBox(m.solid(0x8c887a, 0.95, 0), [1.9, 0.22, 1.1], 0, 0.5, 0);
      localBox(m.solid(0x3d4b58, 0.95, 0), [1.3, 0.16, 1.05], 0.25, 0.66, 0);
      break;
    }
    case 'cabinet': {
      localBox(m.solid(0x5c5144, 0.75, 0.08), [1.2, 1.7, 0.65], 0, 0.85, 0);
      localBox(dark, [0.02, 1.5, 0.02], 0, 0.9, -0.34);
      localBox(m.chrome, [0.06, 0.14, 0.03], 0.22, 1.0, -0.34);
      localBox(m.chrome, [0.06, 0.14, 0.03], -0.22, 1.0, -0.34);
      break;
    }
    case 'valve': {
      cylinder(ctx.batch, steel, 0.05, 0.05, 0.65, prop.x, 1.05, prop.z, 8);
      torus(ctx.batch, rust, 0.2, 0.035, prop.x, 1.38, prop.z, Math.PI / 2, 0, 0, 6, 16);
      for (let i = 0; i < 3; i += 1) {
        const angle = (i / 3) * Math.PI * 2;
        box(
          ctx.batch,
          rust,
          [0.04, 0.04, 0.34],
          prop.x + Math.cos(angle) * 0.18,
          1.38,
          prop.z + Math.sin(angle) * 0.18,
          rot + angle,
        );
      }
      break;
    }
    case 'breaker': {
      localBox(m.solid(0x555e56, 0.6, 0.3), [0.86, 0.9, 0.42], 0, 0.45, 0);
      localBox(dark, [0.7, 0.7, 0.02], 0, 0.45, -0.23);
      for (let i = 0; i < 3; i += 1) {
        localBox(m.chrome, [0.12, 0.22, 0.05], -0.22 + i * 0.22, 0.55, -0.26, 0.2);
      }
      localBox(m.emissive(0xff4a2a, 0.7), [0.05, 0.05, 0.02], 0.34, 0.78, -0.26);
      break;
    }
    case 'elevator': {
      localBox(dark, [2.8, 2.55, 0.18], 0, 1.28, 0);
      localBox(steel, [1.18, 2.35, 0.1], -0.6, 1.18, -0.1);
      localBox(steel, [1.18, 2.35, 0.1], 0.6, 1.18, -0.1);
      localBox(dark, [0.04, 2.35, 0.03], 0, 1.18, -0.17);
      torus(ctx.batch, m.emissiveRed, 0.09, 0.02, 1.25, 1.35, -0.18, 0, 0, 0, 5, 12);
      localBox(m.emissive(0xff3a22, 0.7), [0.3, 0.08, 0.02], 0, 2.62, -0.18);
      break;
    }
    case 'stairs': {
      for (let step = 0; step < 7; step += 1) {
        localBox(dark, [2.1, 0.16, 0.5], 0, 0.08 + step * 0.18, 1.5 - step * 0.45);
      }
      break;
    }
    case 'tarp': {
      localBox(m.solid(0x303a34, 0.98, 0), [1.9 * scale, 1.25 * scale, 1.6 * scale], 0, 0.62 * scale, 0);
      break;
    }
    case 'cone': {
      cylinder(ctx.batch, m.solid(0xb3521e, 0.8, 0.05), 0.03, 0.24, 0.55, prop.x, 0.3, prop.z, 8);
      box(ctx.batch, m.plasticWhite, [0.32, 0.05, 0.32], prop.x, 0.05, prop.z);
      break;
    }
    case 'bin': {
      cylinder(ctx.batch, m.darkMetal, 0.24, 0.2, 0.68, prop.x, 0.34, prop.z, 10);
      cylinder(ctx.batch, m.plasticBlack, 0.26, 0.26, 0.03, prop.x, 0.7, prop.z, 10);
      break;
    }
    case 'sink': {
      localBox(steel, [0.62, 0.18, 0.48], 0, 0.82, 0);
      localBox(steel, [0.56, 0.12, 0.4], 0, 0.75, 0);
      const [tapX, tapZ] = local(0.22, 0);
      cylinder(ctx.batch, m.chrome, 0.02, 0.02, 0.32, tapX, 1.0, tapZ, 6);
      const [spoutX, spoutZ] = local(0.15, 0);
      cylinder(ctx.batch, m.chrome, 0.02, 0.02, 0.2, spoutX, 1.14, spoutZ, 6, 0, 0, Math.PI / 2);
      break;
    }
    case 'toilet': {
      localBox(m.plasticWhite, [0.44, 0.38, 0.62], 0, 0.22, 0);
      localBox(m.plasticWhite, [0.42, 0.5, 0.16], 0, 0.58, -0.28);
      break;
    }
    case 'mirror': {
      plane(ctx.batch, m.glassDark, 0.9, 1.4, prop.x, 1.6, prop.z, 0, rot, 0);
      box(ctx.batch, m.steel, [0.98, 1.48, 0.04], prop.x, 1.6, prop.z, rot);
      break;
    }
    case 'puddle': {
      const geometry = new THREE.CircleGeometry(0.9 * scale, 18);
      const matrix = new THREE.Matrix4().compose(
        new THREE.Vector3(prop.x, 0.008, prop.z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, rot)),
        new THREE.Vector3(1.5, 0.7, 1),
      );
      ctx.batch.add(geometry, m.glassDark, matrix);
      geometry.dispose();
      break;
    }
    case 'vent': {
      box(ctx.batch, dark, [0.8, 0.48, 0.04], prop.x, 1.8, prop.z, rot);
      for (let i = 0; i < 4; i += 1) {
        box(ctx.batch, steel, [0.7, 0.025, 0.02], prop.x, 1.66 + i * 0.08, prop.z + 0.03, rot);
      }
      break;
    }
    case 'cable': {
      const width = (prop.length ?? 4) * scale;
      for (let i = 0; i < 3; i += 1) {
        localBox(m.cable, [width, 0.025, 0.025], 0, 0.02, i * 0.06 - 0.06, 0, rot + 0.03 * i);
      }
      break;
    }
    case 'mannequin': {
      cylinder(ctx.batch, m.solid(0x8b785f, 0.65, 0.15), 0.2, 0.3, 0.65, prop.x, 0.85, prop.z, 10);
      sphere(ctx.batch, m.solid(0x8b785f, 0.65, 0.15), 0.19, prop.x, 1.4, prop.z, 10, 8, [0.9, 1.1, 0.9]);
      cylinder(ctx.batch, steel, 0.03, 0.03, 0.85, prop.x, 0.42, prop.z, 6);
      break;
    }
    case 'generator': {
      localBox(m.solid(0x3e4a46, 0.55, 0.45), [2.0, 1.2, 1.15], 0, 0.62, 0);
      localBox(dark, [1.8, 0.12, 1.0], 0, 1.3, 0);
      for (let i = 0; i < 5; i += 1) {
        localBox(m.darkMetal, [0.05, 0.7, 0.05], -0.8 + i * 0.4, 0.6, -0.6);
      }
      const [genPipeX, genPipeZ] = local(0.8, 0.2);
      cylinder(ctx.batch, steel, 0.14, 0.14, 1.5, genPipeX, 0.9, genPipeZ, 8, 0, 0, Math.PI / 2);
      localBox(m.emissive(0x63ff9a, 0.6), [0.07, 0.07, 0.02], -0.7, 1.05, -0.6);
      break;
    }
    case 'tank': {
      cylinder(ctx.batch, steel, 0.55, 0.55, 1.8, prop.x, 0.9, prop.z, 14);
      cylinder(ctx.batch, rust, 0.57, 0.57, 0.06, prop.x, 1.75, prop.z, 14);
      cylinder(ctx.batch, dark, 0.06, 0.06, 1.1, prop.x, 2.3, prop.z, 6);
      break;
    }
    case 'forklift': {
      localBox(m.solid(0xb58a2e, 0.65, 0.25), [1.5, 0.75, 1.1], 0, 0.55, 0);
      localBox(dark, [0.7, 0.8, 0.7], -0.2, 1.3, 0);
      localBox(steel, [0.12, 2.0, 0.12], 0.72, 1.1, -0.35);
      localBox(steel, [0.12, 2.0, 0.12], 0.72, 1.1, 0.35);
      localBox(steel, [0.9, 0.08, 0.1], 1.0, 0.18, -0.35);
      localBox(steel, [0.9, 0.08, 0.1], 1.0, 0.18, 0.35);
      break;
    }
    case 'trailer': {
      localBox(m.solid(0x5a5b54, 0.75, 0.2), [7.0, 2.5, 2.4], 0, 1.4, 0);
      for (const dx of [-2.4, 2.4]) {
        for (const dz of [-0.95, 0.95]) {
          const [trailerX, trailerZ] = local(dx, dz);
          cylinder(ctx.batch, m.rubber, 0.35, 0.35, 0.2, trailerX, 0.36, trailerZ, 8, Math.PI / 2, 0, Math.PI / 2);
        }
      }
      break;
    }
    case 'searchlight': {
      cylinder(ctx.batch, dark, 0.08, 0.12, 4.0, prop.x, 2.0, prop.z, 8);
      localBox(dark, [0.8, 0.5, 0.5], 0, 4.1, 0, -0.4);
      box(ctx.batch, m.emissiveWarm, [0.55, 0.35, 0.03], prop.x, 4.1, prop.z + 0.27, rot, 1, -0.4);
      break;
    }
    case 'pillar': {
      cylinder(ctx.batch, m.solid(0x5d5b53, 0.92, 0.05), 0.3 * scale, 0.34 * scale, 5.0 * scale, prop.x, 2.5 * scale, prop.z, 10);
      break;
    }
    case 'booth': {
      localBox(wood, [2.1, 0.08, 1.5], 0, 0.78, 0);
      localBox(wood, [2.1, 0.9, 0.08], 0, 1.2, -0.7);
      localBox(wood, [2.1, 0.9, 0.08], 0, 1.2, 0.7);
      localBox(wood, [0.08, 0.9, 1.4], -1.0, 1.2, 0);
      break;
    }
    case 'bench': {
      localBox(wood, [2.1, 0.09, 0.52], 0, 0.46, 0);
      localBox(wood, [2.1, 0.44, 0.06], 0, 0.7, -0.25);
      for (const dx of [-0.82, 0.82]) {
        localBox(dark, [0.08, 0.44, 0.44], dx, 0.22, 0);
      }
      break;
    }
    case 'barrier': {
      localBox(m.hazard, [2.0, 0.28, 0.12], 0, 0.9, 0);
      localBox(steel, [2.1, 0.06, 0.18], 0, 1.05, 0);
      for (const dx of [-0.85, 0.85]) {
        localBox(dark, [0.09, 0.86, 0.09], dx, 0.45, 0);
        localBox(dark, [0.14, 0.06, 0.55], dx, 0.05, 0);
      }
      break;
    }
    case 'monitor': {
      localBox(dark, [0.8, 0.5, 0.16], 0, 1.72, 0);
      localBox(screen, [0.68, 0.38, 0.02], 0, 1.72, -0.09);
      localBox(steel, [0.12, 0.1, 0.12], 0, 1.43, 0);
      break;
    }
    case 'panel': {
      localBox(steel, [1.15, 1.5, 0.1], 0, 0.8, 0);
      localBox(dark, [1.0, 1.3, 0.02], 0, 0.8, -0.07);
      localBox(m.chrome, [0.12, 0.04, 0.04], 0.42, 0.75, -0.1);
      break;
    }
    case 'party': {
      // A collapsed party decoration: streamers and a cluster of balloons.
      for (let i = 0; i < 6; i += 1) {
        const dx = Math.sin(i * 1.7) * 1.4;
        const dz = Math.cos(i * 2.1) * 1.1;
        sphere(ctx.batch, i % 2 ? m.emissiveAmber : m.emissiveRed, 0.11, prop.x + dx, 1.1 + i * 0.12, prop.z + dz, 8, 6);
        cylinder(ctx.batch, m.cable, 0.004, 0.004, 1.2, prop.x + dx, 0.5 + i * 0.1, prop.z + dz, 4);
      }
      break;
    }
    default:
      break;
  }
}

function propsCount(kind: FreeRoamProp['kind']): number {
  return kind === 'rubble' ? 7 : 9;
}

function signFor(variant: string): THREE.Mesh {
  switch (variant) {
    case 'entranceBroken':
      return createWallSign('STARLIGHT', '#ffb457', 4.6, 1.0, 'FAMILY DINER · OPEN LATE');
    case 'industrial':
      return createWallSign('MERIDIAN', '#ffc06a', 3.8, 0.9, 'ORIGINAL SITE · AUTHORIZED PERSONNEL');
    case 'restricted':
      return createWallSign('RESTRICTED', '#ff5a3c', 2.6, 0.55, 'AUTHORIZED PERSONNEL ONLY');
    case 'sublevel':
      return createWallSign('SUBLEVEL B', '#d8c9a4', 2.8, 0.6, 'SERVICE LIFT · NO PUBLIC ACCESS');
    case 'emergency':
      return createWallSign('EMERGENCY EXIT', '#ff4a32', 2.6, 0.5, 'KEEP CLEAR');
    default:
      return createWallSign('STARLIGHT', '#ffcf8a', 3.4, 0.7, 'FAMILY DINER');
  }
}
