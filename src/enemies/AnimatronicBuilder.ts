import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { MaterialLibrary } from '../world/Materials';

export type Species = 'bear' | 'rabbit' | 'hen' | 'fox';

export interface AnimatronicColors {
  fur: number;
  furDark: number;
  belly: number;
  muzzle: number;
  innerEar: number;
  metal: number;
  cloth: number;
  bowTie: number;
  eye: number;
  eyeDim: number;
}

export interface AnimatronicSpec {
  id: string;
  species: Species;
  height: number;
  colors: AnimatronicColors;
  vest?: boolean;
  bowTie?: boolean;
  apron?: boolean;
  exposedFrame?: boolean;
  damagedEye?: boolean;
  cracked?: boolean;
  tiltedHead?: boolean;
  torn?: boolean;
  title?: string;
}

export interface AnimatronicParts {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  jaw: THREE.Group;
  earL: THREE.Group;
  earR: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  tail: THREE.Group | null;
  eyeL: THREE.Mesh;
  eyeR: THREE.Mesh;
}

export interface AnimatronicModel {
  root: THREE.Group;
  parts: AnimatronicParts;
  clips: THREE.AnimationClip[];
  height: number;
}

const BASE_HIPS = 1.0;

function addMesh(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  position: [number, number, number],
  rotation: [number, number, number] = [0, 0, 0],
  scale: [number, number, number] = [1, 1, 1],
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(position[0], position[1], position[2]);
  mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
  mesh.scale.set(scale[0], scale[1], scale[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addSphere(
  parent: THREE.Object3D,
  radius: number,
  material: THREE.Material,
  position: [number, number, number],
  scale: [number, number, number] = [1, 1, 1],
): THREE.Mesh {
  return addMesh(parent, new THREE.SphereGeometry(radius, 18, 14), material, position, [0, 0, 0], scale);
}

function addCapsule(
  parent: THREE.Object3D,
  radius: number,
  length: number,
  material: THREE.Material,
  position: [number, number, number],
  rotation: [number, number, number] = [0, 0, 0],
  scale: [number, number, number] = [1, 1, 1],
): THREE.Mesh {
  return addMesh(
    parent,
    new THREE.CapsuleGeometry(radius, length, 6, 14),
    material,
    position,
    rotation,
    scale,
  );
}

function addJoint(parent: THREE.Object3D, material: THREE.Material, position: [number, number, number], radius = 0.07): void {
  addSphere(parent, radius, material, position);
}

function addBowTie(parent: THREE.Object3D, x: number, y: number, z: number, material: THREE.Material): void {
  addMesh(parent, new THREE.ConeGeometry(0.1, 0.16, 4), material, [x - 0.09, y, z], [0, 0, Math.PI / 2]);
  addMesh(parent, new THREE.ConeGeometry(0.1, 0.16, 4), material, [x + 0.09, y, z], [0, 0, -Math.PI / 2]);
  addMesh(parent, new THREE.BoxGeometry(0.075, 0.08, 0.06), material, [x, y, z]);
}

function addCrack(parent: THREE.Object3D, material: THREE.Material, position: [number, number, number], length = 0.13, angle = 0.5): void {
  addMesh(
    parent,
    new THREE.BoxGeometry(0.007, length, 0.007),
    material,
    position,
    [0, 0, angle],
  );
}

/** Creates clips in a compact keyframe table. */
function quatTrack(node: string, frames: [number, [number, number, number]][]): THREE.QuaternionKeyframeTrack {
  const times = frames.map(([time]) => time);
  const values: number[] = [];
  const euler = new THREE.Euler();
  const quat = new THREE.Quaternion();
  for (const [, rotation] of frames) {
    euler.set(rotation[0], rotation[1], rotation[2]);
    quat.setFromEuler(euler);
    values.push(quat.x, quat.y, quat.z, quat.w);
  }
  return new THREE.QuaternionKeyframeTrack(`${node}.quaternion`, times, values);
}

function posTrack(
  node: string,
  base: [number, number, number],
  frames: [number, [number, number, number]][],
): THREE.VectorKeyframeTrack {
  const times = frames.map(([time]) => time);
  const values: number[] = [];
  for (const [, offset] of frames) {
    values.push(base[0] + offset[0], base[1] + offset[1], base[2] + offset[2]);
  }
  return new THREE.VectorKeyframeTrack(`${node}.position`, times, values);
}

function buildClips(spec: AnimatronicSpec): THREE.AnimationClip[] {
  const speed =
    spec.species === 'bear' ? 1.22 : spec.species === 'rabbit' ? 1.0 : spec.species === 'hen' ? 0.94 : 0.82;
  const amp =
    spec.species === 'bear' ? 0.78 : spec.species === 'rabbit' ? 1.0 : spec.species === 'hen' ? 1.12 : 1.28;
  const t = (value: number) => value * speed;

  const idle = new THREE.AnimationClip('Idle', t(4.4), [
    posTrack('hips', [0, BASE_HIPS, 0], [
      [0, [0, 0, 0]],
      [t(1.1), [0, 0.012, 0]],
      [t(2.2), [0, 0.002, 0]],
      [t(3.3), [0, -0.008, 0]],
      [t(4.4), [0, 0, 0]],
    ]),
    quatTrack('torso', [
      [0, [0, 0, 0]],
      [t(1.4), [0.008, 0.012, 0.006]],
      [t(2.8), [0.014, -0.01, -0.006]],
      [t(4.4), [0, 0, 0]],
    ]),
    quatTrack('head', [
      [0, [0, 0.02, 0.01]],
      [t(1.2), [0.03, 0.06, 0.02]],
      [t(2.4), [-0.01, -0.03, -0.015]],
      [t(3.4), [0.02, 0.03, 0.012]],
      [t(4.4), [0, 0.02, 0.01]],
    ]),
    quatTrack('armL', [
      [0, [0.02, 0, 0.02]],
      [t(2.2), [0.06 * amp, 0, 0.035]],
      [t(4.4), [0.02, 0, 0.02]],
    ]),
    quatTrack('armR', [
      [0, [0.02, 0, -0.02]],
      [t(2.2), [0.05 * amp, 0, -0.03]],
      [t(4.4), [0.02, 0, -0.02]],
    ]),
    quatTrack('jaw', [
      [0, [0, 0, 0]],
      [t(2.1), [0.06, 0, 0]],
      [t(2.5), [0.015, 0, 0]],
      [t(4.4), [0, 0, 0]],
    ]),
  ]);

  const walk = new THREE.AnimationClip('Walk', t(1.25), [
    quatTrack('legL', [
      [0, [0.52 * amp, 0, 0]],
      [t(0.62), [-0.46 * amp, 0, 0]],
      [t(1.25), [0.52 * amp, 0, 0]],
    ]),
    quatTrack('legR', [
      [0, [-0.46 * amp, 0, 0]],
      [t(0.62), [0.52 * amp, 0, 0]],
      [t(1.25), [-0.46 * amp, 0, 0]],
    ]),
    quatTrack('armL', [
      [0, [-0.34 * amp, 0, 0.06]],
      [t(0.62), [0.3 * amp, 0, 0.03]],
      [t(1.25), [-0.34 * amp, 0, 0.06]],
    ]),
    quatTrack('armR', [
      [0, [0.3 * amp, 0, -0.03]],
      [t(0.62), [-0.34 * amp, 0, -0.06]],
      [t(1.25), [0.3 * amp, 0, -0.03]],
    ]),
    quatTrack('torso', [
      [0, [0.02, -0.02, 0]],
      [t(0.31), [0.04, 0.03, 0.02]],
      [t(0.62), [0.02, 0.02, 0]],
      [t(0.93), [0.04, -0.03, -0.02]],
      [t(1.25), [0.02, -0.02, 0]],
    ]),
    quatTrack('head', [
      [0, [-0.02, 0.03, 0.01]],
      [t(0.62), [0.01, -0.03, -0.01]],
      [t(1.25), [-0.02, 0.03, 0.01]],
    ]),
    posTrack('hips', [0, BASE_HIPS, 0], [
      [0, [0, 0, 0]],
      [t(0.31), [0, 0.025, 0]],
      [t(0.62), [0, 0, 0]],
      [t(0.93), [0, 0.025, 0]],
      [t(1.25), [0, 0, 0]],
    ]),
  ]);

  const turn = new THREE.AnimationClip('Turn', t(1.1), [
    quatTrack('torso', [
      [0, [0, 0, 0]],
      [t(0.4), [0, -0.45, 0]],
      [t(0.75), [0, 0.35, 0]],
      [t(1.1), [0, 0, 0]],
    ]),
    quatTrack('head', [
      [0, [0, 0, 0]],
      [t(0.4), [0, -0.2, 0.02]],
      [t(0.75), [0, 0.22, -0.02]],
      [t(1.1), [0, 0, 0]],
    ]),
  ]);

  const lookAround = new THREE.AnimationClip('LookAround', t(3.9), [
    quatTrack('head', [
      [0, [0, 0, 0]],
      [t(0.9), [0.02, 0.5, 0.03]],
      [t(1.7), [0.02, 0.5, 0.03]],
      [t(2.5), [-0.01, -0.42, -0.02]],
      [t(3.2), [0.01, -0.42, -0.02]],
      [t(3.9), [0, 0, 0]],
    ]),
    quatTrack('jaw', [
      [0, [0, 0, 0]],
      [t(2.1), [0.05, 0, 0]],
      [t(2.4), [0, 0, 0]],
      [t(3.9), [0, 0, 0]],
    ]),
    quatTrack('earL', [
      [0, [0, 0, 0]],
      [t(1.2), [0.12, 0, 0.08]],
      [t(1.5), [0, 0, 0]],
      [t(3.9), [0, 0, 0]],
    ]),
    quatTrack('earR', [
      [0, [0, 0, 0]],
      [t(2.6), [0.1, 0, -0.06]],
      [t(2.9), [0, 0, 0]],
      [t(3.9), [0, 0, 0]],
    ]),
  ]);

  const stare = new THREE.AnimationClip('Stare', t(2.8), [
    quatTrack('head', [
      [0, [0.1, 0.03, 0]],
      [t(2.8), [0.13, 0.03, 0]],
    ]),
    quatTrack('torso', [
      [0, [0.02, 0, 0]],
      [t(2.8), [0.03, 0, 0]],
    ]),
    quatTrack('jaw', [
      [0, [0.02, 0, 0]],
      [t(2.8), [0.02, 0, 0]],
    ]),
  ]);

  const attack = new THREE.AnimationClip('Attack', t(1.0), [
    quatTrack('torso', [
      [0, [0, 0, 0]],
      [t(0.35), [-0.12, 0, 0]],
      [t(0.7), [-0.05, 0, 0]],
      [t(1.0), [0, 0, 0]],
    ]),
    quatTrack('head', [
      [0, [0, 0, 0]],
      [t(0.35), [-0.2, 0, 0]],
      [t(0.7), [-0.05, 0, 0]],
      [t(1.0), [0, 0, 0]],
    ]),
    quatTrack('armL', [
      [0, [0, 0, 0.02]],
      [t(0.3), [-1.5, 0, 0.35]],
      [t(0.75), [-0.6, 0, 0.2]],
      [t(1.0), [0, 0, 0.02]],
    ]),
    quatTrack('armR', [
      [0, [0, 0, -0.02]],
      [t(0.3), [-1.5, 0, -0.35]],
      [t(0.75), [-0.6, 0, -0.2]],
      [t(1.0), [0, 0, -0.02]],
    ]),
    quatTrack('jaw', [
      [0, [0, 0, 0]],
      [t(0.3), [0.5, 0, 0]],
      [t(0.8), [0.2, 0, 0]],
      [t(1.0), [0, 0, 0]],
    ]),
  ]);

  const jumpscare = new THREE.AnimationClip('Jumpscare', t(1.4), [
    quatTrack('armL', [
      [0, [0, 0, 0.02]],
      [t(0.2), [-1.9, 0.2, 1.0]],
      [t(0.9), [-2.1, 0.1, 1.2]],
      [t(1.4), [-0.4, 0, 0.3]],
    ]),
    quatTrack('armR', [
      [0, [0, 0, -0.02]],
      [t(0.2), [-1.9, -0.2, -1.0]],
      [t(0.9), [-2.1, -0.1, -1.2]],
      [t(1.4), [-0.4, 0, -0.3]],
    ]),
    quatTrack('head', [
      [0, [0, 0, 0]],
      [t(0.25), [-0.35, 0, 0.06]],
      [t(0.8), [-0.2, 0.05, -0.04]],
      [t(1.4), [-0.05, 0, 0]],
    ]),
    quatTrack('jaw', [
      [0, [0, 0, 0]],
      [t(0.2), [0.62, 0, 0]],
      [t(1.0), [0.5, 0, 0]],
      [t(1.4), [0.1, 0, 0]],
    ]),
    posTrack('hips', [0, BASE_HIPS, 0], [
      [0, [0, 0, 0]],
      [t(0.25), [0, -0.05, 0]],
      [t(1.4), [0, 0, 0]],
    ]),
  ]);

  const retreat = new THREE.AnimationClip('Retreat', t(1.3), [
    quatTrack('legL', [
      [0, [-0.4 * amp, 0, 0]],
      [t(0.65), [0.34 * amp, 0, 0]],
      [t(1.3), [-0.4 * amp, 0, 0]],
    ]),
    quatTrack('legR', [
      [0, [0.34 * amp, 0, 0]],
      [t(0.65), [-0.4 * amp, 0, 0]],
      [t(1.3), [0.34 * amp, 0, 0]],
    ]),
    quatTrack('armL', [
      [0, [-0.4, 0, 0.25]],
      [t(0.65), [-0.15, 0, 0.15]],
      [t(1.3), [-0.4, 0, 0.25]],
    ]),
    quatTrack('armR', [
      [0, [-0.15, 0, -0.15]],
      [t(0.65), [-0.4, 0, -0.25]],
      [t(1.3), [-0.15, 0, -0.15]],
    ]),
    quatTrack('head', [
      [0, [0.05, 0.12, 0]],
      [t(0.65), [0.1, -0.1, 0]],
      [t(1.3), [0.05, 0.12, 0]],
    ]),
  ]);

  return [idle, walk, turn, lookAround, stare, attack, jumpscare, retreat];
}

/**
 * Builds a fully original animatronic out of primitives. No external model
 * assets are required, and the resulting rig is compatible with AnimationMixer.
 */
export function buildAnimatronic(materials: MaterialLibrary, spec: AnimatronicSpec): AnimatronicModel {
  const colors = spec.colors;
  const fur = materials.solid(colors.fur, 0.93, 0.02);
  const furDark = materials.solid(colors.furDark, 0.95, 0.02);
  const belly = materials.solid(colors.belly, 0.9, 0.02);
  const muzzle = materials.solid(colors.muzzle, 0.72, 0.06);
  const innerEar = materials.solid(colors.innerEar, 0.9, 0.02);
  const metal = materials.solid(colors.metal, 0.32, 0.88);
  const joint = materials.chrome;
  const cloth = materials.solid(colors.cloth, 0.88, 0.03);
  const bow = materials.solid(colors.bowTie, 0.55, 0.1);
  const tooth = materials.solid(0xe8e1ce, 0.55, 0.02);
  const dark = materials.solid(0x0a0a0b, 0.8, 0.05);
  const eye = materials.emissive(colors.eye, 1.65);
  const eyeSecondary = materials.emissive(colors.eye, 1.1);
  const eyeDim = materials.solid(colors.eyeDim, 0.35, 0.2);

  const speciesScale =
    spec.species === 'bear'
      ? { width: 1.16, torso: 1.08 }
      : spec.species === 'rabbit'
        ? { width: 0.86, torso: 1.0 }
        : spec.species === 'hen'
          ? { width: 1.06, torso: 0.94 }
          : { width: 0.94, torso: 0.96 };
  const width = speciesScale.width;
  const torsoScale = speciesScale.torso;

  const root = new THREE.Group();
  root.name = `${spec.id}-root`;
  const scale = spec.height / 2.32;
  root.scale.setScalar(scale);

  const hips = new THREE.Group();
  hips.name = 'hips';
  hips.position.y = BASE_HIPS;
  root.add(hips);

  const torso = new THREE.Group();
  torso.name = 'torso';
  hips.add(torso);

  addCapsule(torso, 0.31 * torsoScale, 0.42, fur, [0, 0.4, 0], [0, 0, 0], [width, 1, 0.9]);
  addSphere(torso, 0.26, belly, [0, 0.36, 0.18], [width * 0.9, 1.25, 0.55]);
  addMesh(torso, new THREE.BoxGeometry(0.05, 0.34, 0.03), furDark, [0, 0.42, 0.285]);
  addJoint(torso, metal, [0, 0.74, 0.03], 0.08);
  addMesh(torso, new THREE.CylinderGeometry(0.07, 0.08, 0.12, 10), metal, [0, 0.8, 0.02]);

  if (spec.vest) {
    const vest = addMesh(
      torso,
      new RoundedBoxGeometry(0.56, 0.6, 0.09, 3, 0.03),
      cloth,
      [0, 0.38, 0.255],
    );
    vest.rotation.x = -0.02;
    addMesh(torso, new THREE.BoxGeometry(0.15, 0.42, 0.06), cloth, [0, 0.68, 0.16], [0, 0, 0.22]);
    addMesh(torso, new THREE.BoxGeometry(0.15, 0.42, 0.06), cloth, [0, 0.68, 0.16], [0, 0, -0.22]);
    for (const y of [0.24, 0.36, 0.48]) {
      addSphere(torso, 0.015, joint, [0, y, 0.302]);
    }
  }
  if (spec.apron) {
    const apron = addMesh(
      torso,
      new RoundedBoxGeometry(0.46, 0.62, 0.035, 2, 0.02),
      materials.solid(0xb5ab91, 0.95, 0),
      [0, 0.3, 0.28],
    );
    apron.rotation.x = -0.03;
    addMesh(torso, new THREE.BoxGeometry(0.035, 0.24, 0.02), materials.solid(0xb5ab91, 0.95, 0), [-0.12, 0.62, 0.26], [0, 0, 0.12]);
    addMesh(torso, new THREE.BoxGeometry(0.035, 0.24, 0.02), materials.solid(0xb5ab91, 0.95, 0), [0.12, 0.62, 0.26], [0, 0, -0.12]);
    // Old stains
    addMesh(torso, new THREE.BoxGeometry(0.12, 0.08, 0.01), materials.solid(0x6d5c3c, 0.98, 0), [0.08, 0.2, 0.3]);
    addMesh(torso, new THREE.BoxGeometry(0.07, 0.1, 0.01), materials.solid(0x7a3e34, 0.98, 0), [-0.1, 0.38, 0.3]);
  }
  if (spec.bowTie) {
    addBowTie(torso, 0, 0.68, 0.3, bow);
  }
  if (spec.exposedFrame) {
    for (let i = 0; i < 3; i += 1) {
      addMesh(torso, new THREE.BoxGeometry(0.4 + i * 0.04, 0.035, 0.05), metal, [0, 0.28 + i * 0.13, 0.285]);
    }
    addMesh(torso, new THREE.BoxGeometry(0.06, 0.34, 0.04), furDark, [0.29, 0.4, 0.11]);
    addMesh(torso, new THREE.BoxGeometry(0.08, 0.1, 0.04), dark, [-0.24, 0.5, 0.22]);
    addCylinderWire(torso, metal, [0.24, 0.58, -0.2], 0.4);
    addCylinderWire(torso, metal, [-0.24, 0.5, -0.2], 0.34);
  }
  if (spec.torn) {
    addMesh(torso, new THREE.BoxGeometry(0.18, 0.2, 0.03), dark, [0.24, 0.32, 0.24]);
    addMesh(torso, new THREE.BoxGeometry(0.12, 0.12, 0.03), metal, [0.24, 0.3, 0.255]);
    addMesh(torso, new THREE.BoxGeometry(0.09, 0.22, 0.03), dark, [-0.26, 0.5, 0.22]);
  }

  // Arms
  const armL = new THREE.Group();
  armL.name = 'armL';
  armL.position.set(0.4 * width, 0.64, 0);
  torso.add(armL);
  const armR = new THREE.Group();
  armR.name = 'armR';
  armR.position.set(-0.4 * width, 0.64, 0);
  torso.add(armR);
  for (const [arm, side] of [
    [armL, 1],
    [armR, -1],
  ] as [THREE.Group, number][]) {
    addJoint(arm, metal, [0, 0, 0], 0.075);
    addCapsule(arm, 0.082, 0.34, fur, [0, -0.2, 0]);
    addJoint(arm, metal, [0, -0.4, 0], 0.06);
    addCapsule(arm, 0.068, 0.28, spec.exposedFrame ? metal : fur, [0, -0.57, 0]);
    if (spec.species === 'bear') {
      addSphere(arm, 0.105, furDark, [0, -0.77, 0.01], [1, 0.85, 1]);
      for (let claw = 0; claw < 3; claw += 1) {
        addMesh(arm, new THREE.ConeGeometry(0.02, 0.07, 5), joint, [side * (0.05 - claw * 0.045), -0.84, 0.05], [0.6, 0, 0]);
      }
    } else if (spec.species === 'hen') {
      addMesh(arm, new THREE.BoxGeometry(0.2, 0.28, 0.05), furDark, [side * 0.06, -0.7, 0], [0, 0, side * 0.2]);
    } else if (spec.species === 'fox') {
      addSphere(arm, 0.075, furDark, [0, -0.76, 0.02], [0.9, 1, 1.15]);
      for (let claw = 0; claw < 3; claw += 1) {
        addMesh(arm, new THREE.ConeGeometry(0.014, 0.1, 4), joint, [side * (0.04 - claw * 0.035), -0.84, 0.07], [1.1, 0, 0]);
      }
    } else {
      addSphere(arm, 0.085, furDark, [0, -0.78, 0.01]);
    }
    addMesh(arm, new THREE.CylinderGeometry(0.03, 0.03, 0.05, 8), metal, [0, -0.45, 0]);
  }

  // Legs
  const legL = new THREE.Group();
  legL.name = 'legL';
  legL.position.set(0.18 * width, 0, 0);
  hips.add(legL);
  const legR = new THREE.Group();
  legR.name = 'legR';
  legR.position.set(-0.18 * width, 0, 0);
  hips.add(legR);
  for (const [leg, side] of [
    [legL, 1],
    [legR, -1],
  ] as [THREE.Group, number][]) {
    addJoint(leg, metal, [0, 0, 0], 0.085);
    addCapsule(leg, 0.1, 0.34, fur, [0, -0.28, 0]);
    addJoint(leg, metal, [0, -0.5, 0], 0.065);
    addCapsule(leg, 0.085, 0.28, fur, [0, -0.69, 0]);
    if (spec.species === 'fox') {
      addMesh(leg, new THREE.BoxGeometry(0.16, 0.11, 0.27), furDark, [0, -0.92, 0.06]);
    } else if (spec.species === 'hen') {
      for (let toe = 0; toe < 3; toe += 1) {
        addMesh(
          leg,
          new THREE.BoxGeometry(0.045, 0.05, 0.24),
          materials.solid(0x9a731f, 0.8, 0.1),
          [side * (toe - 1) * 0.055, -0.93, 0.11],
          [0, (toe - 1) * 0.28, 0],
        );
      }
    } else {
      addMesh(leg, new RoundedBoxGeometry(0.19, 0.12, 0.3, 2, 0.04), furDark, [0, -0.92, 0.06]);
    }
    addMesh(leg, new THREE.CylinderGeometry(0.028, 0.028, 0.04, 8), metal, [side * 0.02, -0.54, 0.1]);
  }

  // Head
  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 0.82, 0.02);
  if (spec.tiltedHead) head.rotation.z = 0.08;
  torso.add(head);
  const headWidth = spec.species === 'rabbit' ? 0.9 : 1;
  addSphere(head, 0.28, fur, [0, 0.1, 0], [headWidth, 0.98, 0.94]);
  addMesh(head, new THREE.BoxGeometry(0.34, 0.2, 0.12), belly, [0, 0.02, 0.24], [0, 0, 0], [1, 1, 1]);
  addMesh(head, new THREE.TorusGeometry(0.16, 0.02, 6, 18), furDark, [0, 0.16, 0.24], [0.3, 0, 0]);
  for (const side of [-1, 1]) {
    addMesh(head, new THREE.CylinderGeometry(0.035, 0.035, 0.04, 8), metal, [side * 0.26, 0.1, 0]);
    addCrack(head, dark, [side * 0.2, 0.02, 0.24], 0.09, side * 0.8);
  }

  const jaw = new THREE.Group();
  jaw.name = 'jaw';
  jaw.position.set(0, 0.0, 0.13);
  head.add(jaw);

  if (spec.species === 'bear') {
    for (const side of [-1, 1]) {
      const ear = new THREE.Group();
      ear.name = side === 1 ? 'earL' : 'earR';
      ear.position.set(side * 0.2, 0.32, -0.02);
      head.add(ear);
      addSphere(ear, 0.1, furDark, [0, 0, 0], [1, 1, 0.55]);
      addSphere(ear, 0.06, innerEar, [side * 0.01, 0, 0.04], [1, 1, 0.4]);
    }
    addSphere(head, 0.2, muzzle, [0, 0.0, 0.26], [1.15, 0.8, 0.9]);
    addSphere(head, 0.075, dark, [0, 0.08, 0.39]);
    addMesh(head, new THREE.BoxGeometry(0.16, 0.03, 0.05), tooth, [0, -0.06, 0.38]);
    addMesh(jaw, new RoundedBoxGeometry(0.26, 0.09, 0.24, 2, 0.04), muzzle, [0, -0.06, 0.16]);
    addMesh(jaw, new THREE.BoxGeometry(0.14, 0.035, 0.04), tooth, [0, -0.01, 0.27]);
    if (spec.cracked) {
      addCrack(head, dark, [0.26, 0.04, 0.13], 0.2, 0.3);
      addCrack(head, dark, [-0.24, -0.02, 0.15], 0.16, -0.4);
      addMesh(head, new THREE.BoxGeometry(0.08, 0.05, 0.02), metal, [0.18, -0.04, 0.27]);
    }
    if (spec.damagedEye) {
      addMesh(head, new THREE.BoxGeometry(0.1, 0.03, 0.02), dark, [-0.12, 0.2, 0.27], [0, 0, 0.2]);
    }
  } else if (spec.species === 'rabbit') {
    for (const side of [-1, 1]) {
      const ear = new THREE.Group();
      ear.name = side === 1 ? 'earL' : 'earR';
      ear.position.set(side * 0.11, 0.32, -0.02);
      ear.rotation.z = side * -0.08;
      if (spec.cracked && side === -1) {
        ear.rotation.z = 0.5;
        ear.rotation.x = 0.25;
      }
      head.add(ear);
      addCapsule(ear, 0.075, 0.36, fur, [0, 0.2, 0], [0, 0.02, side * 0.02], [1, 1, 0.55]);
      addCapsule(ear, 0.045, 0.28, innerEar, [0, 0.21, 0.035], [0, 0, 0], [1, 1, 0.3]);
      if (spec.cracked && side === -1) {
        addMesh(ear, new THREE.BoxGeometry(0.02, 0.12, 0.01), dark, [0.06, 0.12, 0.03], [0, 0, 0.4]);
      }
    }
    addSphere(head, 0.17, muzzle, [0, 0.0, 0.25], [1, 0.7, 0.9]);
    addSphere(head, 0.05, dark, [0, 0.05, 0.36]);
    addMesh(head, new THREE.BoxGeometry(0.09, 0.1, 0.03), tooth, [0, -0.06, 0.35]);
    addMesh(jaw, new RoundedBoxGeometry(0.2, 0.08, 0.2, 2, 0.03), muzzle, [0, -0.04, 0.14]);
    addMesh(jaw, new THREE.BoxGeometry(0.07, 0.08, 0.03), tooth, [0, 0.01, 0.24]);
    if (spec.cracked) {
      addCrack(head, dark, [0.2, -0.06, 0.19], 0.13, 0.9);
      addCrack(head, dark, [-0.2, -0.02, 0.2], 0.1, -0.9);
      addMesh(head, new THREE.BoxGeometry(0.05, 0.08, 0.02), metal, [-0.22, 0.0, 0.18]);
    }
  } else if (spec.species === 'hen') {
    addSphere(head, 0.16, muzzle, [0, 0.02, 0.25], [1, 0.55, 0.85]);
    addMesh(head, new THREE.ConeGeometry(0.09, 0.22, 8), materials.solid(0xc98a2a, 0.6, 0.1), [0, 0.0, 0.36], [Math.PI / 2, 0, 0]);
    addMesh(jaw, new THREE.ConeGeometry(0.075, 0.17, 8), materials.solid(0xa87424, 0.66, 0.08), [0, -0.05, 0.3], [Math.PI / 2 + 0.15, 0, 0]);
    addMesh(head, new THREE.SphereGeometry(0.045, 8, 6), materials.solid(0xa83232, 0.8, 0), [0, -0.13, 0.33]);
    for (let comb = 0; comb < 3; comb += 1) {
      addMesh(
        head,
        new THREE.ConeGeometry(0.045, 0.12, 5),
        materials.solid(0xa83232, 0.8, 0),
        [0, 0.34, 0.04 - comb * 0.06],
        [0, 0, 0],
      );
    }
    for (const side of [-1, 1]) {
      const ear = new THREE.Group();
      ear.name = side === 1 ? 'earL' : 'earR';
      ear.position.set(side * 0.2, 0.23, 0.02);
      head.add(ear);
      addMesh(ear, new THREE.ConeGeometry(0.05, 0.12, 6), innerEar, [0, 0.03, 0], [0, 0, side * 0.4]);
    }
    addMesh(head, new THREE.BoxGeometry(0.06, 0.04, 0.02), dark, [-0.12, 0.19, 0.26], [0, 0, 0.15]);
    if (spec.cracked) {
      addCrack(head, dark, [0.22, 0.06, 0.13], 0.16, 0.6);
      addMesh(head, new THREE.BoxGeometry(0.05, 0.12, 0.02), metal, [0.15, -0.12, 0.2]);
    }
  } else {
    for (const side of [-1, 1]) {
      const ear = new THREE.Group();
      ear.name = side === 1 ? 'earL' : 'earR';
      ear.position.set(side * 0.17, 0.3, 0);
      ear.rotation.z = side * -0.2;
      ear.rotation.x = -0.1;
      head.add(ear);
      addMesh(ear, new THREE.ConeGeometry(0.09, 0.28, 6), furDark, [0, 0.09, 0]);
      addMesh(ear, new THREE.ConeGeometry(0.05, 0.16, 6), innerEar, [0, 0.07, 0.02]);
    }
    addMesh(head, new THREE.ConeGeometry(0.14, 0.3, 10), muzzle, [0, -0.01, 0.3], [Math.PI / 2, 0, 0], [1, 0.75, 1]);
    addSphere(head, 0.045, dark, [0, 0.03, 0.44]);
    addMesh(jaw, new RoundedBoxGeometry(0.16, 0.06, 0.18, 2, 0.02), muzzle, [0, -0.04, 0.17]);
    addMesh(jaw, new THREE.BoxGeometry(0.1, 0.03, 0.04), tooth, [0, 0.01, 0.26]);
    if (spec.damagedEye) {
      addMesh(head, new THREE.BoxGeometry(0.09, 0.12, 0.03), dark, [-0.11, 0.16, 0.25], [0, 0, 0.1]);
      addMesh(head, new THREE.BoxGeometry(0.05, 0.03, 0.01), metal, [-0.11, 0.16, 0.28]);
    }
    if (spec.torn) {
      addCrack(head, dark, [0.22, 0.08, 0.12], 0.13, 0.8);
    }
  }

  // Eyes (asymmetric by design on several characters)
  const eyeScaleL = spec.species === 'bear' ? 1.12 : spec.species === 'hen' ? 1.25 : 1;
  const eyeScaleR = spec.species === 'hen' ? 0.82 : spec.species === 'fox' ? 1.05 : 0.95;
  const socketL = addSphere(head, 0.072 * eyeScaleL, dark, [0.11, 0.13, 0.235], [1, 1, 0.5]);
  socketL.rotation.y = 0.08;
  const eyeL = addSphere(
    head,
    0.048 * eyeScaleL,
    spec.damagedEye ? eyeDim : eye,
    [0.11, 0.13, 0.268],
  );
  const socketR = addSphere(head, 0.072 * eyeScaleR, dark, [-0.11, 0.14, 0.235], [1, 1, 0.5]);
  socketR.rotation.y = -0.08;
  const eyeR = addSphere(head, 0.048 * eyeScaleR, eyeSecondary, [-0.11, 0.14, 0.268]);
  addSphere(head, 0.018, dark, [0.115, 0.13, 0.312]);
  addSphere(head, 0.018, dark, [-0.115, 0.14, 0.312]);
  if (spec.damagedEye) {
    addSphere(head, 0.008, materials.emissive(0xff2a1e, 2.4), [-0.11, 0.13, 0.298]);
  }
  // Brows
  addMesh(head, new THREE.BoxGeometry(0.13, 0.02, 0.03), furDark, [0.11, 0.215, 0.25], [0, 0, 0.12]);
  addMesh(head, new THREE.BoxGeometry(0.13, 0.02, 0.03), furDark, [-0.11, 0.225, 0.25], [0, 0, -0.1]);

  // Species flourishes
  if (spec.species === 'hen') {
    addMesh(torso, new THREE.ConeGeometry(0.16, 0.3, 6), furDark, [0, 0.32, -0.34], [-1.1, 0, 0]);
  } else if (spec.species === 'rabbit') {
    addSphere(torso, 0.1, belly, [0, 0.22, -0.32], [1, 1, 0.7]);
  } else if (spec.species === 'fox') {
    const tail = new THREE.Group();
    tail.name = 'tail';
    tail.position.set(0, 0.22, -0.3);
    tail.rotation.x = 0.5;
    torso.add(tail);
    addCapsule(tail, 0.09, 0.36, furDark, [0, -0.2, 0], [0.2, 0, 0]);
    addSphere(tail, 0.1, muzzle, [0, -0.42, 0]);
    addMesh(tail, new THREE.CylinderGeometry(0.025, 0.02, 0.12, 6), metal, [0, -0.02, 0]);
  }
  const tail = (spec.species === 'fox' ? (torso.getObjectByName('tail') as THREE.Group) : null);

  // Neck seam and shoulder joints
  addSphere(torso, 0.06, metal, [0.16, 0.76, -0.02]);
  addSphere(torso, 0.06, metal, [-0.16, 0.76, -0.02]);

  const root2 = root;
  root2.rotation.y = 0;

  const model: AnimatronicModel = {
    root: root2,
    parts: {
      root: root2,
      hips,
      torso,
      head,
      jaw,
      earL: head.getObjectByName('earL') as THREE.Group,
      earR: head.getObjectByName('earR') as THREE.Group,
      armL,
      armR,
      legL,
      legR,
      tail,
      eyeL,
      eyeR,
    },
    clips: buildClips(spec),
    height: spec.height,
  };
  return model;
}

function addCylinderWire(
  parent: THREE.Object3D,
  material: THREE.Material,
  position: [number, number, number],
  height: number,
): void {
  addMesh(parent, new THREE.CylinderGeometry(0.012, 0.012, height, 5), material, position, [0.2, 0, 0.1]);
}
