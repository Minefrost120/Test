import type { CameraId, RoomId, Side, Vector3Tuple } from '../game/types';

export type RoomTheme =
  | 'stage'
  | 'dining'
  | 'arcade'
  | 'backstage'
  | 'kitchen'
  | 'hall'
  | 'corner'
  | 'storage'
  | 'party';

export interface CameraDefinition {
  id: CameraId;
  label: string;
  position: Vector3Tuple;
  lookAt: Vector3Tuple;
  fov: number;
  obstructed?: boolean;
}

export interface RoomDefinition {
  id: RoomId;
  name: string;
  shortName: string;
  code: string;
  theme: RoomTheme;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  ceiling: number;
  camera: CameraDefinition;
  standPoints: Vector3Tuple[];
  doorStep?: Vector3Tuple;
  doorSide?: Side;
  floorMaterial: 'tile' | 'kitchenTile' | 'diningCarpet' | 'arcadeCarpet' | 'concrete' | 'stageWood';
  wallTint: 'cream' | 'teal' | 'hall';
  accent: number;
  mapColor: string;
  light: {
    color: number;
    intensity: number;
    height: number;
    distance: number;
    flicker: number;
    secondary?: { color: number; intensity: number };
  };
  isApproach?: boolean;
}

/**
 * STARLIGHT FAMILY DINER floor plan.
 *
 * North = -Z. The office sits at the south, with two hallway approaches
 * (west corner / east corner) directly outside its security doors.
 */
export const ROOM_ORDER: RoomId[] = [
  'main_stage',
  'dining',
  'arcade',
  'backstage',
  'kitchen',
  'west_hall',
  'east_hall',
  'west_corner',
  'east_corner',
  'storage',
  'party',
];

export const ROOMS: Record<RoomId, RoomDefinition> = {
  main_stage: {
    id: 'main_stage',
    name: 'Main Stage',
    shortName: 'Stage',
    code: 'MS',
    theme: 'stage',
    bounds: { minX: -9, maxX: 9, minZ: -25, maxZ: -17 },
    ceiling: 3.8,
    camera: {
      id: 'CAM01',
      label: 'MAIN STAGE',
      position: { x: -8.1, y: 3.35, z: -24.2 },
      lookAt: { x: 0, y: 1.35, z: -19.6 },
      fov: 72,
    },
    standPoints: [
      { x: -3.4, y: 0.5, z: -22.8 },
      { x: 0, y: 0.5, z: -22.8 },
      { x: 3.4, y: 0.5, z: -22.8 },
      { x: 0, y: 0, z: -18.6 },
    ],
    floorMaterial: 'stageWood',
    wallTint: 'teal',
    accent: 0x8a2b2b,
    mapColor: '#3b2a25',
    light: { color: 0xffc68a, intensity: 7.5, height: 3.3, distance: 22, flicker: 0 },
  },
  dining: {
    id: 'dining',
    name: 'Dining Room',
    shortName: 'Dining',
    code: 'DR',
    theme: 'dining',
    bounds: { minX: -9, maxX: 9, minZ: -17, maxZ: -10 },
    ceiling: 3.8,
    camera: {
      id: 'CAM02',
      label: 'DINING ROOM',
      position: { x: -8.2, y: 3.3, z: -16.4 },
      lookAt: { x: 1.5, y: 1.2, z: -11.4 },
      fov: 74,
    },
    standPoints: [
      { x: -5.4, y: 0, z: -13.6 },
      { x: 4.2, y: 0, z: -14.1 },
      { x: 0, y: 0, z: -11.4 },
      { x: 6.4, y: 0, z: -16.1 },
    ],
    floorMaterial: 'diningCarpet',
    wallTint: 'cream',
    accent: 0x7b2f2f,
    mapColor: '#372b2b',
    light: { color: 0xffb277, intensity: 6.5, height: 3.25, distance: 20, flicker: 0.15 },
  },
  arcade: {
    id: 'arcade',
    name: 'Arcade',
    shortName: 'Arcade',
    code: 'AR',
    theme: 'arcade',
    bounds: { minX: -19, maxX: -9, minZ: -17, maxZ: -10 },
    ceiling: 3.8,
    camera: {
      id: 'CAM03',
      label: 'ARCADE',
      position: { x: -18.2, y: 3.3, z: -16.4 },
      lookAt: { x: -12, y: 1.2, z: -11.6 },
      fov: 74,
    },
    standPoints: [
      { x: -12, y: 0, z: -12.4 },
      { x: -17, y: 0, z: -15.1 },
      { x: -14, y: 0, z: -14.6 },
    ],
    floorMaterial: 'arcadeCarpet',
    wallTint: 'teal',
    accent: 0x3a3f8a,
    mapColor: '#252740',
    light: { color: 0x6f7cff, intensity: 3.2, height: 3.2, distance: 16, flicker: 0.35 },
  },
  backstage: {
    id: 'backstage',
    name: 'Backstage',
    shortName: 'Backstage',
    code: 'BS',
    theme: 'backstage',
    bounds: { minX: -19, maxX: -11, minZ: -10, maxZ: 1 },
    ceiling: 3.8,
    camera: {
      id: 'CAM04',
      label: 'BACKSTAGE',
      position: { x: -18.3, y: 3.3, z: -9.1 },
      lookAt: { x: -13, y: 1.2, z: -1.2 },
      fov: 74,
    },
    standPoints: [
      { x: -15, y: 0, z: -7.4 },
      { x: -17.4, y: 0, z: -2.2 },
      { x: -12.8, y: 0, z: -1.2 },
    ],
    floorMaterial: 'concrete',
    wallTint: 'hall',
    accent: 0x5c532a,
    mapColor: '#323026',
    light: { color: 0xd9d2b0, intensity: 3.4, height: 3.15, distance: 16, flicker: 0.5 },
  },
  kitchen: {
    id: 'kitchen',
    name: 'Kitchen',
    shortName: 'Kitchen',
    code: 'KT',
    theme: 'kitchen',
    bounds: { minX: 9, maxX: 17, minZ: -17, maxZ: -10 },
    ceiling: 3.8,
    camera: {
      id: 'CAM05',
      label: 'KITCHEN',
      position: { x: 16.3, y: 3.3, z: -16.4 },
      lookAt: { x: 11, y: 1.2, z: -11.6 },
      fov: 76,
      obstructed: true,
    },
    standPoints: [
      { x: 13, y: 0, z: -12.4 },
      { x: 15.6, y: 0, z: -15.2 },
      { x: 10.5, y: 0, z: -13.4 },
    ],
    floorMaterial: 'kitchenTile',
    wallTint: 'hall',
    accent: 0x394e3a,
    mapColor: '#26312c',
    light: { color: 0xbfe6c4, intensity: 2.7, height: 3.2, distance: 14, flicker: 0.65 },
  },
  west_hall: {
    id: 'west_hall',
    name: 'West Hall',
    shortName: 'W Hall',
    code: 'WH',
    theme: 'hall',
    bounds: { minX: -11, maxX: -6, minZ: -10, maxZ: -4 },
    ceiling: 3.8,
    camera: {
      id: 'CAM06',
      label: 'WEST HALL',
      position: { x: -10.4, y: 3.2, z: -9.5 },
      lookAt: { x: -7.4, y: 1.2, z: -4.3 },
      fov: 70,
    },
    standPoints: [
      { x: -9.8, y: 0, z: -8.4 },
      { x: -8.5, y: 0, z: -5.2 },
      { x: -10.3, y: 0, z: -6.8 },
    ],
    floorMaterial: 'tile',
    wallTint: 'hall',
    accent: 0x4d5b57,
    mapColor: '#2b3231',
    light: { color: 0xcfd8cc, intensity: 2.4, height: 3.15, distance: 13, flicker: 0.55 },
  },
  east_hall: {
    id: 'east_hall',
    name: 'East Hall',
    shortName: 'E Hall',
    code: 'EH',
    theme: 'hall',
    bounds: { minX: 6, maxX: 11, minZ: -10, maxZ: -4 },
    ceiling: 3.8,
    camera: {
      id: 'CAM07',
      label: 'EAST HALL',
      position: { x: 10.4, y: 3.2, z: -9.5 },
      lookAt: { x: 7.4, y: 1.2, z: -4.3 },
      fov: 70,
    },
    standPoints: [
      { x: 9.8, y: 0, z: -8.4 },
      { x: 8.5, y: 0, z: -5.2 },
      { x: 10.3, y: 0, z: -6.8 },
    ],
    floorMaterial: 'tile',
    wallTint: 'hall',
    accent: 0x4d5b57,
    mapColor: '#2b3231',
    light: { color: 0xcfd8cc, intensity: 2.4, height: 3.15, distance: 13, flicker: 0.5 },
  },
  west_corner: {
    id: 'west_corner',
    name: 'West Corner',
    shortName: 'W Corner',
    code: 'WC',
    theme: 'corner',
    bounds: { minX: -11, maxX: -4.5, minZ: -4, maxZ: 1 },
    ceiling: 3.8,
    camera: {
      id: 'CAM08',
      label: 'WEST CORNER',
      position: { x: -10.5, y: 3.2, z: -3.4 },
      lookAt: { x: -5.6, y: 1.2, z: 0.3 },
      fov: 72,
    },
    standPoints: [
      { x: -9.4, y: 0, z: -2.5 },
      { x: -7.6, y: 0, z: -3.0 },
      { x: -8.0, y: 0, z: -0.2 },
    ],
    doorStep: { x: -5.4, y: 0, z: -2.0 },
    doorSide: 'left',
    floorMaterial: 'tile',
    wallTint: 'hall',
    accent: 0x5b2f2a,
    mapColor: '#342725',
    light: { color: 0xd0c8b2, intensity: 2.3, height: 3.1, distance: 12, flicker: 0.3 },
    isApproach: true,
  },
  east_corner: {
    id: 'east_corner',
    name: 'East Corner',
    shortName: 'E Corner',
    code: 'EC',
    theme: 'corner',
    bounds: { minX: 4.5, maxX: 11, minZ: -4, maxZ: 1 },
    ceiling: 3.8,
    camera: {
      id: 'CAM09',
      label: 'EAST CORNER',
      position: { x: 10.5, y: 3.2, z: -3.4 },
      lookAt: { x: 5.6, y: 1.2, z: 0.3 },
      fov: 72,
    },
    standPoints: [
      { x: 9.4, y: 0, z: -2.5 },
      { x: 7.6, y: 0, z: -3.0 },
      { x: 8.0, y: 0, z: -0.2 },
    ],
    doorStep: { x: 5.4, y: 0, z: -2.0 },
    doorSide: 'right',
    floorMaterial: 'tile',
    wallTint: 'hall',
    accent: 0x5b2f2a,
    mapColor: '#342725',
    light: { color: 0xd0c8b2, intensity: 2.3, height: 3.1, distance: 12, flicker: 0.3 },
    isApproach: true,
  },
  storage: {
    id: 'storage',
    name: 'Storage Room',
    shortName: 'Storage',
    code: 'ST',
    theme: 'storage',
    bounds: { minX: -19, maxX: -9, minZ: -25, maxZ: -17 },
    ceiling: 3.8,
    camera: {
      id: 'CAM10',
      label: 'STORAGE',
      position: { x: -18.2, y: 3.35, z: -24.3 },
      lookAt: { x: -12, y: 1.2, z: -19 },
      fov: 74,
    },
    standPoints: [
      { x: -16.4, y: 0, z: -22 },
      { x: -11.2, y: 0, z: -20.2 },
      { x: -14, y: 0, z: -18.6 },
    ],
    floorMaterial: 'concrete',
    wallTint: 'hall',
    accent: 0x4f3c28,
    mapColor: '#2e2822',
    light: { color: 0xffd2a1, intensity: 2.2, height: 2.9, distance: 12, flicker: 0.85 },
  },
  party: {
    id: 'party',
    name: 'Party Room',
    shortName: 'Party',
    code: 'PR',
    theme: 'party',
    bounds: { minX: 9, maxX: 17, minZ: -25, maxZ: -17 },
    ceiling: 3.8,
    camera: {
      id: 'CAM11',
      label: 'PARTY ROOM',
      position: { x: 16.2, y: 3.35, z: -24.3 },
      lookAt: { x: 12, y: 1.2, z: -19 },
      fov: 74,
    },
    standPoints: [
      { x: 12, y: 0, z: -20.2 },
      { x: 15.2, y: 0, z: -22.4 },
      { x: 10.8, y: 0, z: -18.6 },
    ],
    floorMaterial: 'diningCarpet',
    wallTint: 'cream',
    accent: 0x2f6b6b,
    mapColor: '#2c3331',
    light: { color: 0xffc2a1, intensity: 3.4, height: 3.2, distance: 15, flicker: 0.2 },
  },
};

export const OFFICE_BOUNDS = { minX: -4.5, maxX: 4.5, minZ: -3.5, maxZ: 3.5 };
export const OFFICE_CEILING = 3.5;

export function roomAt(x: number, z: number): RoomId | null {
  for (const room of ROOM_ORDER.map((id) => ROOMS[id])) {
    const { bounds } = room;
    if (x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ) {
      return room.id;
    }
  }
  if (
    x >= OFFICE_BOUNDS.minX &&
    x <= OFFICE_BOUNDS.maxX &&
    z >= OFFICE_BOUNDS.minZ &&
    z <= OFFICE_BOUNDS.maxZ
  ) {
    return null;
  }
  return null;
}

export function roomCenter(id: RoomId): Vector3Tuple {
  const room = ROOMS[id];
  return {
    x: (room.bounds.minX + room.bounds.maxX) / 2,
    y: 0,
    z: (room.bounds.minZ + room.bounds.maxZ) / 2,
  };
}
