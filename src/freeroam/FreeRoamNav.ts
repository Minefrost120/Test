import type { FreeRoamWorld } from './FreeRoamWorld';
import type { FreeRoamDoor } from './types';

export interface NavPoint {
  x: number;
  z: number;
  room: string;
}

interface DoorEdge {
  door: FreeRoamDoor;
  to: string;
  dx: number;
  dz: number;
}

/**
 * Room-level navigation. Hunters move through door centres and room anchors;
 * doors that are locked or still closed are removed from the graph, so a chase
 * can never phase through a sealed door.
 */
export class FreeRoamNav {
  private readonly rooms = new Map<string, { x: number; z: number }>();
  private readonly edges = new Map<string, DoorEdge[]>();

  constructor(private readonly world: FreeRoamWorld) {
    for (const room of world.level.rooms) {
      this.rooms.set(room.id, {
        x: (room.minX + room.maxX) / 2,
        z: (room.minZ + room.maxZ) / 2,
      });
      this.edges.set(room.id, []);
    }
    for (const door of world.level.doors) {
      const center = world.doorCenter(door.id);
      if (!center) continue;
      if (this.rooms.has(door.a) && this.rooms.has(door.b)) {
        this.edges.get(door.a)?.push({ door, to: door.b, dx: center.x, dz: center.z });
        this.edges.get(door.b)?.push({ door, to: door.a, dx: center.x, dz: center.z });
      }
    }
  }

  roomAnchor(roomId: string): { x: number; z: number } | null {
    return this.rooms.get(roomId) ?? null;
  }

  /** A* over rooms using door centres as edge waypoints. */
  findPath(fromRoom: string, toRoom: string, target?: { x: number; z: number }): NavPoint[] {
    if (fromRoom === toRoom) {
      const anchor = target ?? this.rooms.get(toRoom);
      return anchor ? [{ x: anchor.x, z: anchor.z, room: toRoom }] : [];
    }
    const queue: string[] = [fromRoom];
    const visited = new Set<string>([fromRoom]);
    const previous = new Map<string, { room: string; door: DoorEdge }>();
    while (queue.length > 0) {
      const current = queue.shift();
      if (!current) break;
      for (const edge of this.edges.get(current) ?? []) {
        if (visited.has(edge.to)) continue;
        if (!this.world.isDoorOpen(edge.door.id)) continue;
        visited.add(edge.to);
        previous.set(edge.to, { room: current, door: edge });
        if (edge.to === toRoom) {
          const points: NavPoint[] = [];
          let step: string = toRoom;
          const chain: { door: DoorEdge; room: string }[] = [];
          while (step !== fromRoom) {
            const entry = previous.get(step);
            if (!entry) return [];
            chain.push({ door: entry.door, room: step });
            step = entry.room;
          }
          chain.reverse();
          // Door centres only. Adding a room anchor between two doors would
          // walk the hunter back into the room it just left.
          for (const entry of chain) {
            points.push({ x: entry.door.dx, z: entry.door.dz, room: entry.room });
          }
          const end = target ?? this.rooms.get(toRoom);
          if (end) points.push({ x: end.x, z: end.z, room: toRoom });
          return points;
        }
        queue.push(edge.to);
      }
    }
    return [];
  }

  randomAdjacent(roomId: string, random: () => number = Math.random): string | null {
    const options = (this.edges.get(roomId) ?? []).filter((edge) => this.world.isDoorOpen(edge.door.id));
    if (options.length === 0) return null;
    return options[Math.floor(random() * options.length)]?.to ?? null;
  }

  connectedRooms(roomId: string): string[] {
    return (this.edges.get(roomId) ?? [])
      .filter((edge) => this.world.isDoorOpen(edge.door.id))
      .map((edge) => edge.to);
  }

  /** Distance between two room anchors, used for hunter selection heuristics. */
  roomDistance(a: string, b: string): number {
    const first = this.rooms.get(a);
    const second = this.rooms.get(b);
    if (!first || !second) return Infinity;
    return Math.hypot(first.x - second.x, first.z - second.z);
  }
}
