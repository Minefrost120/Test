import type { RoomId } from '../game/types';
import { roomDistances, RoomGraph } from '../world/RoomGraph';

export interface NextRoomArgs {
  current: RoomId;
  target: RoomId;
  route: RoomId[];
  previous: RoomId | null;
  rng: () => number;
}

/**
 * Weighted movement on the room graph. It can only ever return a room that is
 * directly connected to the current room, so enemies can never teleport through
 * walls or skip rooms.
 */
export class EnemyPathfinding {
  private distanceCache = new Map<RoomId, Partial<Record<RoomId, number>>>();

  constructor(private readonly graph: RoomGraph) {}

  private distancesFrom(room: RoomId): Partial<Record<RoomId, number>> {
    let cached = this.distanceCache.get(room);
    if (!cached) {
      cached = roomDistances(this.graph.adjacency, room);
      this.distanceCache.set(room, cached);
    }
    return cached;
  }

  distance(a: RoomId, b: RoomId): number {
    return this.distancesFrom(a)[b] ?? Infinity;
  }

  /** Returns the next connected room, or null when no legal move exists. */
  chooseNext({ current, target, route, previous, rng }: NextRoomArgs): RoomId | null {
    if (current === target) return null;
    const neighbors = this.graph.neighbors(current);
    if (neighbors.length === 0) return null;

    const currentDistance = this.distance(current, target);
    const routeIndex = route.indexOf(current);
    const preferred = routeIndex >= 0 ? route[routeIndex + 1] : undefined;
    const candidateDistances = this.distancesFrom(target);

    const weighted: { room: RoomId; weight: number }[] = [];
    for (const room of neighbors) {
      let weight = 1;
      if (room === previous) weight *= 0.045;
      if (preferred && room === preferred) weight *= 6.5;
      if (route.includes(room) && route.indexOf(room) > routeIndex) weight *= 1.6;
      const distance = candidateDistances[room] ?? Infinity;
      if (distance < currentDistance) weight *= 3.6;
      else if (distance === currentDistance) weight *= 1.1;
      else weight *= 0.16;
      if (!Number.isFinite(distance)) weight *= 0.02;
      weighted.push({ room, weight: Math.max(0.001, weight) });
    }

    const total = weighted.reduce((sum, entry) => sum + entry.weight, 0);
    if (total <= 0) return neighbors[0];
    let roll = rng() * total;
    for (const entry of weighted) {
      roll -= entry.weight;
      if (roll <= 0) return entry.room;
    }
    return weighted[weighted.length - 1].room;
  }

  /** Used when retreating: pick the reachable room furthest from the office. */
  farthestFrom(current: RoomId, threatening: RoomId): RoomId | null {
    const distances = this.distancesFrom(threatening);
    let best: RoomId | null = null;
    let bestDistance = -1;
    for (const room of this.graph.neighbors(current)) {
      const distance = distances[room] ?? 0;
      if (distance > bestDistance) {
        bestDistance = distance;
        best = room;
      }
    }
    return best;
  }
}

/** Pure helper used by tests: every step in a path must be an edge. */
export function isValidPath(graph: RoomGraph, path: RoomId[]): boolean {
  if (path.length < 2) return path.length === 1;
  for (let i = 1; i < path.length; i += 1) {
    if (!graph.areConnected(path[i - 1], path[i])) return false;
  }
  return true;
}
