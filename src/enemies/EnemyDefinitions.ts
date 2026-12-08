import type { EnemyId, RoomId, Side } from '../game/types';
import type { AnimatronicSpec } from './AnimatronicBuilder';

export interface EnemyDefinition {
  id: EnemyId;
  name: string;
  title: string;
  species: 'bear' | 'rabbit' | 'hen' | 'fox';
  side: Side;
  startRoom: RoomId;
  approachRoom: RoomId;
  route: RoomId[];
  height: number;
  model: AnimatronicSpec;
  lightDeterrent: boolean;
  avoidsObservation: boolean;
  tabletDependent: boolean;
  hasMeter: boolean;
  warningTime: number;
  movementCue: 'servo' | 'step' | 'groan' | 'clang' | 'screech';
  deathLine: string;
  warningLine: string;
  description: string;
}

export const ENEMY_DEFINITIONS: Record<EnemyId, EnemyDefinition> = {
  barnaby: {
    id: 'barnaby',
    name: 'Barnaby',
    title: 'Barnaby the Bear',
    species: 'bear',
    side: 'right',
    startRoom: 'main_stage',
    approachRoom: 'east_corner',
    route: ['main_stage', 'dining', 'east_hall', 'east_corner'],
    height: 2.42,
    model: {
      id: 'barnaby',
      species: 'bear',
      height: 2.42,
      colors: {
        fur: 0x6f4a2e,
        furDark: 0x4a2f1c,
        belly: 0xa37c4d,
        muzzle: 0xc4a678,
        innerEar: 0x7a4a38,
        metal: 0x777d7e,
        cloth: 0x24222a,
        bowTie: 0x141414,
        eye: 0xffb347,
        eyeDim: 0x271a10,
      },
      vest: true,
      bowTie: true,
      cracked: true,
    } as AnimatronicSpec,
    lightDeterrent: false,
    avoidsObservation: false,
    tabletDependent: false,
    hasMeter: false,
    warningTime: 0,
    movementCue: 'step',
    deathLine: 'Barnaby wanted to thank you for staying so late.',
    warningLine: 'Heavy footsteps in the east hall.',
    description:
      'The star of the Starlight stage. Slow, patient and always on the east side. Close the right door when he arrives.',
  },
  marlow: {
    id: 'marlow',
    name: 'Marlow',
    title: 'Marlow the Rabbit',
    species: 'rabbit',
    side: 'left',
    startRoom: 'main_stage',
    approachRoom: 'west_corner',
    route: ['main_stage', 'dining', 'arcade', 'backstage', 'west_hall', 'west_corner'],
    height: 2.58,
    model: {
      id: 'marlow',
      species: 'rabbit',
      height: 2.58,
      colors: {
        fur: 0x5b788c,
        furDark: 0x3f5766,
        belly: 0x8fa7b3,
        muzzle: 0xbcc8cd,
        innerEar: 0xb56f7d,
        metal: 0x7c8386,
        cloth: 0x3a2a2a,
        bowTie: 0x7d1f1f,
        eye: 0xe9f2ea,
        eyeDim: 0x1c2630,
      },
      bowTie: true,
      cracked: true,
      tiltedHead: true,
    } as AnimatronicSpec,
    lightDeterrent: true,
    avoidsObservation: false,
    tabletDependent: false,
    hasMeter: false,
    warningTime: 0,
    movementCue: 'servo',
    deathLine: 'Marlow has been waiting backstage for a very long time.',
    warningLine: 'Something tall is moving through the arcade.',
    description:
      'A tall, damaged rabbit that stalks the west side. A burst of the left hallway light sends him retreating.',
  },
  pepper: {
    id: 'pepper',
    name: 'Pepper',
    title: 'Pepper the Hen',
    species: 'hen',
    side: 'right',
    startRoom: 'main_stage',
    approachRoom: 'east_corner',
    route: ['main_stage', 'dining', 'kitchen', 'east_hall', 'east_corner'],
    height: 2.12,
    model: {
      id: 'pepper',
      species: 'hen',
      height: 2.12,
      colors: {
        fur: 0xc7a53b,
        furDark: 0x9a7c26,
        belly: 0xdcc98a,
        muzzle: 0xd6a94a,
        innerEar: 0xa83232,
        metal: 0x848a86,
        cloth: 0xb0a78e,
        bowTie: 0x7d2d1e,
        eye: 0xfff2b0,
        eyeDim: 0x1e1a0e,
      },
      apron: true,
      cracked: true,
    } as AnimatronicSpec,
    lightDeterrent: false,
    avoidsObservation: true,
    tabletDependent: true,
    hasMeter: false,
    warningTime: 0,
    movementCue: 'clang',
    deathLine: 'Pepper does not like it when you stop watching her.',
    warningLine: 'Pots are moving in the kitchen.',
    description:
      'The kitchen distraction. She moves while your attention is elsewhere, and she loves to interfere with the cameras.',
  },
  vex: {
    id: 'vex',
    name: 'Vex',
    title: 'Vex the Fox',
    species: 'fox',
    side: 'left',
    startRoom: 'storage',
    approachRoom: 'west_corner',
    route: ['storage', 'arcade', 'backstage', 'west_hall', 'west_corner'],
    height: 2.28,
    model: {
      id: 'vex',
      species: 'fox',
      height: 2.28,
      colors: {
        fur: 0xa23a28,
        furDark: 0x6d261a,
        belly: 0xc87a58,
        muzzle: 0xdcc3aa,
        innerEar: 0x3a1a14,
        metal: 0x6f7577,
        cloth: 0x2a2622,
        bowTie: 0x101010,
        eye: 0xff3d26,
        eyeDim: 0x090909,
      },
      exposedFrame: true,
      damagedEye: true,
      torn: true,
    } as AnimatronicSpec,
    lightDeterrent: false,
    avoidsObservation: true,
    tabletDependent: false,
    hasMeter: true,
    warningTime: 4.2,
    movementCue: 'groan',
    deathLine: 'Vex counted every second you looked away.',
    warningLine: 'The storage camera is the only way to calm him.',
    description:
      'A pressure valve in the storage room. His aggression climbs while ignored. Check CAM 10 to back him down.',
  },
};
