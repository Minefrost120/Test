import type { RoomId } from '../game/types';
import { ROOMS } from './Room';

export interface Doorway {
  id: string;
  axis: 'v' | 'h';
  /** x for a vertical wall, z for a horizontal wall. */
  coord: number;
  /** Center of the opening along the wall. */
  center: number;
  width: number;
  height: number;
  a: RoomId;
  b: RoomId;
}

const door = (
  id: string,
  axis: 'v' | 'h',
  coord: number,
  center: number,
  width: number,
  a: RoomId,
  b: RoomId,
  height = 2.8,
): Doorway => ({ id, axis, coord, center, width, height, a, b });

/** Shared physical doorways between rooms (and the two office doors). */
export const DOORWAYS: Doorway[] = [
  door('stage-dining', 'h', -17, 0, 6.0, 'main_stage', 'dining', 3.2),
  door('dining-west-hall', 'h', -10, -7.5, 2.2, 'dining', 'west_hall'),
  door('dining-east-hall', 'h', -10, 7.5, 2.2, 'dining', 'east_hall'),
  door('dining-arcade', 'v', -9, -13.5, 2.4, 'dining', 'arcade'),
  door('dining-kitchen', 'v', 9, -13.5, 2.4, 'dining', 'kitchen'),
  door('arcade-west-hall', 'h', -10, -10, 1.8, 'arcade', 'west_hall'),
  door('arcade-backstage', 'h', -10, -15, 2.2, 'arcade', 'backstage'),
  door('arcade-storage', 'h', -17, -14, 2.4, 'arcade', 'storage'),
  door('kitchen-east-hall', 'h', -10, 10, 1.8, 'kitchen', 'east_hall'),
  door('kitchen-party', 'h', -17, 13, 2.4, 'kitchen', 'party'),
  door('stage-storage', 'v', -9, -21, 2.4, 'main_stage', 'storage'),
  door('stage-party', 'v', 9, -21, 2.4, 'main_stage', 'party'),
  door('backstage-west-hall', 'v', -11, -7, 2.2, 'backstage', 'west_hall'),
  door('backstage-west-corner', 'v', -11, -1.5, 2.2, 'backstage', 'west_corner'),
  door('west-hall-west-corner', 'h', -4, -8.5, 2.2, 'west_hall', 'west_corner'),
  door('east-hall-east-corner', 'h', -4, 8.5, 2.2, 'east_hall', 'east_corner'),
];

/** Physical openings on the wall builder, including the two office security doors. */
export const WALL_OPENINGS: {
  axis: 'v' | 'h';
  coord: number;
  center: number;
  width: number;
  height: number;
}[] = [
  ...DOORWAYS.map(({ axis, coord, center, width, height }) => ({
    axis,
    coord,
    center,
    width,
    height,
  })),
  { axis: 'v', coord: -4.5, center: -2.0, width: 2.0, height: 2.8 },
  { axis: 'v', coord: 4.5, center: -2.0, width: 2.0, height: 2.8 },
];

export type RoomAdjacency = Record<RoomId, RoomId[]>;

export function buildAdjacency(): RoomAdjacency {
  const adjacency = Object.keys(ROOMS).reduce((acc, id) => {
    acc[id as RoomId] = [];
    return acc;
  }, {} as RoomAdjacency);
  for (const doorway of DOORWAYS) {
    const { a, b } = doorway;
    if (a === b) continue;
    if (!adjacency[a].includes(b)) adjacency[a].push(b);
    if (!adjacency[b].includes(a)) adjacency[b].push(a);
  }
  return adjacency;
}

export function findShortestPath(
  adjacency: RoomAdjacency,
  from: RoomId,
  to: RoomId,
): RoomId[] {
  if (from === to) return [from];
  const queue: RoomId[] = [from];
  const cameFrom = new Map<RoomId, RoomId | null>([[from, null]]);
  while (queue.length > 0) {
    const current = queue.shift() as RoomId;
    for (const next of adjacency[current] ?? []) {
      if (cameFrom.has(next)) continue;
      cameFrom.set(next, current);
      if (next === to) {
        const path: RoomId[] = [to];
        let cursor: RoomId | null = to;
        while (cursor) {
          cursor = cameFrom.get(cursor) ?? null;
          if (cursor) path.unshift(cursor);
        }
        return path;
      }
      queue.push(next);
    }
  }
  return [];
}

export function roomDistances(adjacency: RoomAdjacency, from: RoomId): Partial<Record<RoomId, number>> {
  const distances: Partial<Record<RoomId, number>> = { [from]: 0 };
  const queue: RoomId[] = [from];
  while (queue.length > 0) {
    const current = queue.shift() as RoomId;
    const currentDistance = distances[current] ?? 0;
    for (const next of adjacency[current] ?? []) {
      if (distances[next] === undefined) {
        distances[next] = currentDistance + 1;
        queue.push(next);
      }
    }
  }
  return distances;
}

export class RoomGraph {
  readonly rooms = ROOMS;
  readonly doorways = DOORWAYS;
  readonly adjacency: RoomAdjacency = buildAdjacency();

  neighbors(room: RoomId): RoomId[] {
    return [...(this.adjacency[room] ?? [])];
  }

  areConnected(a: RoomId, b: RoomId): boolean {
    return this.adjacency[a]?.includes(b) ?? false;
  }

  doorwayBetween(a: RoomId, b: RoomId): Doorway | undefined {
    return this.doorways.find(
      (doorway) =>
        (doorway.a === a && doorway.b === b) || (doorway.a === b && doorway.b === a),
    );
  }

  path(from: RoomId, to: RoomId): RoomId[] {
    return findShortestPath(this.adjacency, from, to);
  }

  distance(from: RoomId, to: RoomId): number {
    return this.path(from, to).length - 1;
  }

  /** Ensures the graph is connected, symmetrical and every doorway is valid. */
  validate(): { ok: boolean; errors: string[] } {
    const errors: string[] = [];
    for (const doorway of this.doorways) {
      const roomA = this.rooms[doorway.a];
      const roomB = this.rooms[doorway.b];
      if (!roomA || !roomB) {
        errors.push(`Doorway ${doorway.id} references unknown room`);
        continue;
      }
      if (doorway.a !== doorway.b && !this.adjacency[doorway.a]?.includes(doorway.b)) {
        errors.push(`Doorway ${doorway.id} missing from adjacency`);
      }
      const coordOk =
        doorway.axis === 'v'
          ? doorway.coord === roomA.bounds.minX ||
            doorway.coord === roomA.bounds.maxX ||
            doorway.coord === roomB.bounds.minX ||
            doorway.coord === roomB.bounds.maxX
          : doorway.coord === roomA.bounds.minZ ||
            doorway.coord === roomA.bounds.maxZ ||
            doorway.coord === roomB.bounds.minZ ||
            doorway.coord === roomB.bounds.maxZ;
      if (!coordOk) errors.push(`Doorway ${doorway.id} does not lie on a shared wall`);
    }
    for (const room of Object.values(this.rooms)) {
      for (const neighbour of this.adjacency[room.id]) {
        if (!this.adjacency[neighbour]?.includes(room.id)) {
          errors.push(`Adjacency ${room.id} -> ${neighbour} is not symmetrical`);
        }
      }
    }
    const start: RoomId = 'main_stage';
    for (const room of Object.keys(this.rooms) as RoomId[]) {
      if (this.path(start, room).length === 0) {
        errors.push(`Room ${room} is unreachable from the stage`);
      }
    }
    return { ok: errors.length === 0, errors };
  }
}
