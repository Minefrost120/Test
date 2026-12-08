import type {
  Edge,
  FloorKind,
  FreeRoamDoor,
  FreeRoamHideSpot,
  FreeRoamInteraction,
  FreeRoamLight,
  FreeRoamProp,
  FreeRoamRoom,
  InteractionKind,
} from '../types';

export interface RoomOptions {
  height?: number;
  floor?: FloorKind;
  ceiling?: boolean;
  tint?: number;
  trim?: number;
  lights?: FreeRoamLight[];
  props?: FreeRoamProp[];
  openEdges?: Edge[];
  haze?: number;
  landmark?: string;
  outside?: boolean;
}

export function room(
  id: string,
  name: string,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  options: RoomOptions = {},
): FreeRoamRoom {
  return {
    id,
    name,
    minX,
    maxX,
    minZ,
    maxZ,
    height: options.height ?? 3.4,
    floor: options.floor ?? 'concrete',
    ceiling: options.ceiling ?? true,
    tint: options.tint ?? 0x8c8374,
    trim: options.trim,
    lights: options.lights ?? [],
    props: options.props ?? [],
    openEdges: options.openEdges,
    haze: options.haze,
    landmark: options.landmark ?? name,
    outside: options.outside,
  };
}

export function door(
  id: string,
  a: string,
  b: string,
  axis: 'x' | 'z',
  coord: number,
  center: number,
  options: Partial<Omit<FreeRoamDoor, 'id' | 'a' | 'b' | 'axis' | 'coord' | 'center'>> = {},
): FreeRoamDoor {
  return {
    id,
    a,
    b,
    axis,
    coord,
    center,
    width: options.width ?? 2.4,
    height: options.height ?? 2.8,
    kind: options.kind ?? 'opening',
    lockFlag: options.lockFlag,
    lockItem: options.lockItem,
    label: options.label,
    crouchOnly: options.crouchOnly,
  };
}

export function light(
  x: number,
  z: number,
  color: number,
  intensity: number,
  distance: number,
  options: Partial<FreeRoamLight> = {},
): FreeRoamLight {
  return { x, z, color, intensity, distance, ...options };
}

export function prop(
  kind: FreeRoamProp['kind'],
  x: number,
  z: number,
  options: Partial<Omit<FreeRoamProp, 'kind' | 'x' | 'z'>> = {},
): FreeRoamProp {
  return { kind, x, z, ...options };
}

export function interact(
  id: string,
  kind: InteractionKind,
  x: number,
  z: number,
  prompt: string,
  options: Partial<Omit<FreeRoamInteraction, 'id' | 'kind' | 'x' | 'z' | 'prompt'>> = {},
): FreeRoamInteraction {
  return { id, kind, x, z, prompt, ...options };
}

export function hide(
  id: string,
  x: number,
  z: number,
  yaw: number,
  kind: FreeRoamHideSpot['kind'],
  label?: string,
): FreeRoamHideSpot {
  return { id, x, z, yaw, kind, label };
}

/** A horizontal row of props, useful for fences and parking bays. */
export function row(
  kind: FreeRoamProp['kind'],
  startX: number,
  z: number,
  count: number,
  spacing: number,
  options: Partial<Omit<FreeRoamProp, 'kind' | 'x' | 'z'>> = {},
): FreeRoamProp[] {
  return Array.from({ length: count }, (_, index) =>
    prop(kind, startX + index * spacing, z, options),
  );
}

/** A column of props along z. */
export function column(
  kind: FreeRoamProp['kind'],
  x: number,
  startZ: number,
  count: number,
  spacing: number,
  options: Partial<Omit<FreeRoamProp, 'kind' | 'x' | 'z'>> = {},
): FreeRoamProp[] {
  return Array.from({ length: count }, (_, index) =>
    prop(kind, x, startZ + index * spacing, options),
  );
}
