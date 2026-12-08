import * as THREE from 'three';
import type { MaterialLibrary } from '../world/Materials';
import type {
  Edge,
  FreeRoamDoor,
  FreeRoamInteraction,
  FreeRoamLevel,
  FreeRoamRoom,
} from './types';
import type { GraphicsPreset } from '../game/types';
import { GeometryBatch, box, matrixAt } from './GeometryBatch';
import { buildProp, type SolidBox } from './FreeRoamProps';
import { createWallSign } from '../world/Props';

interface WallLine {
  axis: 'h' | 'v';
  coord: number;
  height: number;
  ranges: [number, number][];
}

interface DoorHandle {
  def: FreeRoamDoor;
  panel: THREE.Mesh | null;
  collider: SolidBox | null;
  baseY: number;
  open: boolean;
  amount: number;
}

interface RoomLight {
  light: THREE.PointLight;
  baseIntensity: number;
  flicker: number;
  phase: number;
  emergency: boolean;
}

interface MarkerHandle {
  mesh: THREE.Mesh;
  interaction: FreeRoamInteraction;
  hidden: boolean;
}

export interface RayHit {
  distance: number;
  point: THREE.Vector3;
}

const WALL_THICKNESS = 0.22;
const DOOR_HEIGHT = 2.8;

export class FreeRoamWorld {
  readonly scene = new THREE.Scene();
  readonly group = new THREE.Group();
  readonly level: FreeRoamLevel;
  readonly roomBounds = new Map<string, FreeRoamRoom>();
  readonly colliders: SolidBox[] = [];
  readonly wallColliders: SolidBox[] = [];
  readonly hideSpotPositions = new Map<string, { x: number; z: number; yaw: number; label: string }>();
  readonly bounds: { minX: number; maxX: number; minZ: number; maxZ: number };

  private readonly materials: MaterialLibrary;
  private readonly doors = new Map<string, DoorHandle>();
  private readonly lights: RoomLight[] = [];
  private readonly markers: MarkerHandle[] = [];
  private readonly usedInteractions = new Set<string>();
  private readonly ambient: THREE.HemisphereLight;
  private dust: THREE.Points | null = null;
  private rain: THREE.Points | null = null;
  private rainMaterial: THREE.PointsMaterial | null = null;
  private dustMaterial: THREE.PointsMaterial | null = null;
  private elapsed = 0;
  private graphics: GraphicsPreset = 'HIGH';
  private outside = false;
  private lightningTimer = 14;
  private lightning = 0;
  private powerFactor = 1;

  constructor(materials: MaterialLibrary, level: FreeRoamLevel) {
    this.materials = materials;
    this.level = level;
    this.scene.name = `freeroam-${level.id}`;
    this.group.name = 'FreeRoamGeometry';
    this.scene.add(this.group);
    for (const room of level.rooms) this.roomBounds.set(room.id, room);
    this.bounds = level.rooms.reduce(
      (result, room) => ({
        minX: Math.min(result.minX, room.minX),
        maxX: Math.max(result.maxX, room.maxX),
        minZ: Math.min(result.minZ, room.minZ),
        maxZ: Math.max(result.maxZ, room.maxZ),
      }),
      { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity },
    );
    this.scene.background = new THREE.Color(level.background);
    this.scene.fog = new THREE.FogExp2(level.background, level.fogDensity);
    this.ambient = new THREE.HemisphereLight(0x33424e, 0x050607, 0.34);
    this.scene.add(this.ambient);

    this.buildFloorsAndCeilings();
    this.buildWalls();
    this.buildProps();
    this.buildDoors();
    this.buildMarkers();
    this.buildLights();
    this.buildWeather();
    this.refreshDoors(new Set(), []);
    this.markVisibility(new Set());
  }

  private floorMaterial(room: FreeRoamRoom): THREE.Material {
    switch (room.floor) {
      case 'carpet':
        return this.materials.floorDining;
      case 'tile':
        return this.materials.floorTile;
      case 'wood':
        return this.materials.stageWood;
      case 'grate':
        return this.materials.solid(0x3e4441, 0.8, 0.4);
      case 'asphalt':
        return this.materials.solid(0x181b1f, 0.97, 0.02);
      case 'metal':
        return this.materials.steel;
      case 'dirt':
        return this.materials.solid(0x2d261d, 0.99, 0);
      case 'grass':
        return this.materials.solid(0x1d2b1c, 0.99, 0);
      default:
        return this.materials.floorConcrete;
    }
  }

  private buildFloorsAndCeilings(): void {
    const batch = new GeometryBatch();
    for (const room of this.level.rooms) {
      const width = room.maxX - room.minX;
      const depth = room.maxZ - room.minZ;
      const cx = (room.minX + room.maxX) / 2;
      const cz = (room.minZ + room.maxZ) / 2;
      const floor = new THREE.PlaneGeometry(width, depth);
      batch.add(floor, this.floorMaterial(room), matrixAt(cx, 0, cz, 0, 1, -Math.PI / 2));
      floor.dispose();
      if (room.ceiling && !room.outside) {
        const ceiling = new THREE.PlaneGeometry(width, depth);
        batch.add(ceiling, this.materials.ceiling, matrixAt(cx, room.height ?? 3.4, cz, 0, 1, Math.PI / 2));
        ceiling.dispose();
      }
    }
    batch.flush(this.group, false);
    batch.dispose();
  }

  private addLine(
    lines: Map<string, WallLine>,
    axis: 'h' | 'v',
    coord: number,
    min: number,
    max: number,
    height: number,
  ): void {
    const key = `${axis}:${coord.toFixed(3)}`;
    const existing = lines.get(key);
    if (existing) {
      existing.ranges.push([min, max]);
      existing.height = Math.max(existing.height, height);
      return;
    }
    lines.set(key, { axis, coord, height, ranges: [[min, max]] });
  }

  private linesForRooms(): Map<string, WallLine> {
    const lines = new Map<string, WallLine>();
    for (const room of this.level.rooms) {
      const open = new Set<Edge>(room.openEdges ?? []);
      const height = room.height ?? 3.4;
      if (!open.has('n')) this.addLine(lines, 'h', room.minZ, room.minX, room.maxX, height);
      if (!open.has('s')) this.addLine(lines, 'h', room.maxZ, room.minX, room.maxX, height);
      if (!open.has('w')) this.addLine(lines, 'v', room.minX, room.minZ, room.maxZ, height);
      if (!open.has('e')) this.addLine(lines, 'v', room.maxX, room.minZ, room.maxZ, height);
    }
    for (const line of lines.values()) {
      line.ranges.sort((a, b) => a[0] - b[0]);
      const merged: [number, number][] = [];
      for (const range of line.ranges) {
        const last = merged[merged.length - 1];
        if (last && range[0] <= last[1] + 0.01) last[1] = Math.max(last[1], range[1]);
        else merged.push([range[0], range[1]]);
      }
      line.ranges = merged;
    }
    return lines;
  }

  private wallMaterial(): THREE.Material {
    if (this.level.id === 'chapter1' || this.level.id === 'explore') return this.materials.wallCream;
    return this.materials.wallHall;
  }

  private buildWalls(): void {
    const lines = this.linesForRooms();
    const batch = new GeometryBatch();
    const wallMaterial = this.wallMaterial();
    const openings = this.level.doors.map((door) => ({
      axis: (door.axis === 'z' ? 'h' : 'v') as 'h' | 'v',
      coord: door.coord,
      center: door.center,
      width: door.width ?? 2.4,
      height: door.height ?? DOOR_HEIGHT,
    }));

    for (const line of lines.values()) {
      const lineOpenings = openings
        .filter((entry) => entry.axis === line.axis && Math.abs(entry.coord - line.coord) < 0.001)
        .sort((a, b) => a.center - b.center);
      for (const [start, end] of line.ranges) {
        let cursor = start;
        for (const opening of lineOpenings) {
          const openStart = Math.max(start, opening.center - opening.width / 2);
          const openEnd = Math.min(end, opening.center + opening.width / 2);
          if (openEnd <= cursor || openStart >= end) continue;
          if (openStart > cursor + 0.02) {
            this.addWallSegment(batch, line.axis, line.coord, cursor, openStart, line.height, wallMaterial);
          }
          if (opening.height < line.height) {
            const height = line.height - opening.height;
            const center = (openStart + openEnd) / 2;
            box(
              batch,
              wallMaterial,
              line.axis === 'h' ? [openEnd - openStart, height, WALL_THICKNESS] : [WALL_THICKNESS, height, openEnd - openStart],
              line.axis === 'h' ? center : line.coord,
              opening.height + height / 2,
              line.axis === 'h' ? line.coord : center,
            );
          }
          cursor = Math.max(cursor, openEnd);
        }
        if (cursor < end - 0.02) {
          this.addWallSegment(batch, line.axis, line.coord, cursor, end, line.height, wallMaterial);
        }
      }
    }
    batch.flush(this.group, true);
    batch.dispose();
    this.buildDoorFrames();
  }

  private addWallSegment(
    batch: GeometryBatch,
    axis: 'h' | 'v',
    coord: number,
    start: number,
    end: number,
    height: number,
    material: THREE.Material,
  ): void {
    const length = end - start;
    if (length <= 0.02) return;
    const center = (start + end) / 2;
    const x = axis === 'h' ? center : coord;
    const z = axis === 'h' ? coord : center;
    box(
      batch,
      material,
      axis === 'h' ? [length, height, WALL_THICKNESS] : [WALL_THICKNESS, height, length],
      x,
      height / 2,
      z,
    );
    const solid: SolidBox = {
      minX: axis === 'h' ? start : coord - WALL_THICKNESS / 2,
      maxX: axis === 'h' ? end : coord + WALL_THICKNESS / 2,
      minZ: axis === 'h' ? coord - WALL_THICKNESS / 2 : start,
      maxZ: axis === 'h' ? coord + WALL_THICKNESS / 2 : end,
    };
    this.colliders.push(solid);
    this.wallColliders.push(solid);
  }

  private buildDoorFrames(): void {
    const batch = new GeometryBatch();
    for (const door of this.level.doors) {
      const width = door.width ?? 2.4;
      const height = door.height ?? DOOR_HEIGHT;
      const horizontal = door.axis === 'z';
      const x = horizontal ? door.center : door.coord;
      const z = horizontal ? door.coord : door.center;
      for (const offset of [-width / 2, width / 2]) {
        box(
          batch,
          this.materials.darkMetal,
          horizontal ? [0.14, height + 0.12, 0.3] : [0.3, height + 0.12, 0.14],
          horizontal ? door.center + offset : door.coord,
          (height + 0.12) / 2,
          horizontal ? door.coord : door.center + offset,
        );
      }
      box(
        batch,
        this.materials.darkMetal,
        horizontal ? [width + 0.28, 0.16, 0.34] : [0.34, 0.16, width + 0.28],
        x,
        height + 0.08,
        z,
      );
      box(
        batch,
        this.materials.steel,
        horizontal ? [width, 0.035, 0.4] : [0.4, 0.035, width],
        x,
        0.018,
        z,
      );
    }
    batch.flush(this.group, false);
    batch.dispose();
  }

  private buildProps(): void {
    const batch = new GeometryBatch();
    const ctx = {
      batch,
      materials: this.materials,
      parent: this.group,
      solids: this.colliders,
    };
    for (const room of this.level.rooms) {
      for (const prop of room.props ?? []) buildProp(ctx, prop);
    }
    batch.flush(this.group, true);
    batch.dispose();
    for (const spot of this.level.hideSpots) {
      this.hideSpotPositions.set(spot.id, {
        x: spot.x,
        z: spot.z,
        yaw: spot.yaw,
        label: spot.label ?? 'Hiding place',
      });
    }
  }

  private doorUnlocked(door: FreeRoamDoor, flags: Set<string>, inventory: string[]): boolean {
    if (door.kind === 'opening') return true;
    if (door.kind !== 'locked' && door.kind !== 'gate' && door.kind !== 'elevator') return true;
    if (door.lockItem && inventory.includes(door.lockItem)) return true;
    if (door.lockFlag && flags.has(door.lockFlag)) return true;
    return !door.lockFlag && !door.lockItem;
  }

  private buildDoors(): void {
    const panelMaterial = this.level.id === 'chapter1' || this.level.id === 'explore'
      ? this.materials.solid(0x42362c, 0.8, 0.15)
      : this.materials.solid(0x3d4545, 0.55, 0.5);
    for (const def of this.level.doors) {
      const horizontal = def.axis === 'z';
      const width = def.width ?? 2.4;
      const height = def.height ?? DOOR_HEIGHT;
      let panel: THREE.Mesh | null = null;
      let collider: SolidBox | null = null;
      if (def.kind === 'locked' || def.kind === 'gate' || def.kind === 'elevator') {
        const geometry = new THREE.BoxGeometry(
          horizontal ? width - 0.05 : 0.12,
          height - 0.06,
          horizontal ? 0.12 : width - 0.05,
        );
        panel = new THREE.Mesh(geometry, panelMaterial);
        panel.position.set(
          horizontal ? def.center : def.coord,
          height / 2,
          horizontal ? def.coord : def.center,
        );
        panel.castShadow = true;
        panel.receiveShadow = true;
        panel.userData.disposeGeometry = true;
        this.group.add(panel);
        collider = {
          minX: horizontal ? def.center - width / 2 : def.coord - 0.16,
          maxX: horizontal ? def.center + width / 2 : def.coord + 0.16,
          minZ: horizontal ? def.coord - 0.16 : def.center - width / 2,
          maxZ: horizontal ? def.coord + 0.16 : def.center + width / 2,
          doorId: def.id,
        };
        this.colliders.push(collider);
      }
      if (def.crouchOnly) {
        this.colliders.push({
          minX: horizontal ? def.center - width / 2 : def.coord - 0.11,
          maxX: horizontal ? def.center + width / 2 : def.coord + 0.11,
          minZ: horizontal ? def.coord - 0.11 : def.center - width / 2,
          maxZ: horizontal ? def.coord + 0.11 : def.center + width / 2,
          low: true,
        });
      }
      this.doors.set(def.id, {
        def,
        panel,
        collider,
        baseY: panel?.position.y ?? 0,
        open: false,
        amount: 0,
      });
      if (def.label) {
        const sign = createWallSign(def.label, '#d8c9a4', Math.min(2.2, width * 0.8), 0.28);
        sign.position.set(
          horizontal ? def.center : def.coord,
          height + 0.3,
          horizontal ? def.coord : def.center,
        );
        sign.rotation.y = horizontal ? 0 : Math.PI / 2;
        this.group.add(sign);
      }
    }
  }

  private markerMaterial = new THREE.MeshStandardMaterial({
    color: 0xffc06a,
    emissive: 0xff9b3c,
    emissiveIntensity: 1.5,
    roughness: 0.4,
    transparent: true,
    opacity: 0.9,
  });

  private buildMarkers(): void {
    const geometry = new THREE.OctahedronGeometry(0.075, 0);
    for (const interaction of this.level.interactions) {
      const mesh = new THREE.Mesh(geometry, this.markerMaterial);
      mesh.position.set(interaction.x, (interaction.y ?? 1.15) + 0.28, interaction.z);
      mesh.userData.interactionId = interaction.id;
      mesh.castShadow = false;
      this.group.add(mesh);
      this.markers.push({ mesh, interaction, hidden: false });
    }
  }

  private buildLights(): void {
    for (const room of this.level.rooms) {
      const height = room.height ?? 3.4;
      for (const entry of room.lights ?? []) {
        const light = new THREE.PointLight(
          entry.color,
          entry.intensity * 2.6,
          entry.distance,
          2,
        );
        light.position.set(entry.x, entry.y ?? height - 0.45, entry.z);
        light.castShadow = false;
        this.scene.add(light);
        this.lights.push({
          light,
          baseIntensity: entry.intensity * 2.6,
          flicker: entry.flicker ?? 0,
          phase: (entry.x * 1.73 + entry.z * 2.19) % 10,
          emergency: Boolean(entry.emergency),
        });
        const glow = new THREE.Mesh(
          new THREE.BoxGeometry(0.9, 0.04, 0.16),
          entry.emergency ? this.materials.emissiveRed : this.materials.emissiveWhite,
        );
        glow.position.set(entry.x, (entry.y ?? height - 0.45) + 0.12, entry.z);
        this.group.add(glow);
      }
    }
    // A tiny amount of fill so the player can read nearby geometry even with
    // the flashlight off. It is far below the campaign's ambient level.
    const fill = new THREE.AmbientLight(0x1b2328, 0.22);
    this.scene.add(fill);
  }

  private buildWeather(): void {
    const rainRooms = this.level.rooms.filter((room) => room.outside);
    if (rainRooms.length > 0) {
      const count = this.graphics === 'LOW' ? 500 : 1200;
      const positions = new Float32Array(count * 3);
      for (let i = 0; i < count; i += 1) {
        positions[i * 3] = (Math.random() - 0.5) * 34;
        positions[i * 3 + 1] = Math.random() * 16;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 34;
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const material = new THREE.PointsMaterial({
        color: 0x9fb4c4,
        size: 0.035,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      });
      this.rainMaterial = material;
      this.rain = new THREE.Points(geometry, material);
      this.rain.frustumCulled = false;
      this.scene.add(this.rain);
    }
    if (this.graphics !== 'LOW') {
      const count = this.graphics === 'ULTRA' ? 420 : 220;
      const positions = new Float32Array(count * 3);
      for (let i = 0; i < count; i += 1) {
        positions[i * 3] = (Math.random() - 0.5) * 18;
        positions[i * 3 + 1] = 0.4 + Math.random() * 4.8;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 18;
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const material = new THREE.PointsMaterial({
        color: 0xf0dbc0,
        size: 0.018,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      this.dustMaterial = material;
      this.dust = new THREE.Points(geometry, material);
      this.dust.frustumCulled = false;
      this.scene.add(this.dust);
    }
  }

  roomAt(x: number, z: number): FreeRoamRoom | null {
    for (const room of this.level.rooms) {
      if (x >= room.minX && x <= room.maxX && z >= room.minZ && z <= room.maxZ) return room;
    }
    let nearest: FreeRoamRoom | null = null;
    let best = Infinity;
    for (const room of this.level.rooms) {
      const cx = (room.minX + room.maxX) / 2;
      const cz = (room.minZ + room.maxZ) / 2;
      const distance = (cx - x) ** 2 + (cz - z) ** 2;
      if (distance < best) {
        best = distance;
        nearest = room;
      }
    }
    return nearest;
  }

  refreshDoors(flags: Set<string>, inventory: string[]): void {
    for (const handle of this.doors.values()) {
      handle.open = this.doorUnlocked(handle.def, flags, inventory);
    }
  }

  isDoorOpen(id: string): boolean {
    return this.doors.get(id)?.open ?? true;
  }

  doorCenter(id: string): { x: number; z: number } | null {
    const handle = this.doors.get(id);
    if (!handle) return null;
    return {
      x: handle.def.axis === 'z' ? handle.def.center : handle.def.coord,
      z: handle.def.axis === 'z' ? handle.def.coord : handle.def.center,
    };
  }

  getDoors(): FreeRoamDoor[] {
    return this.level.doors;
  }

  setInteractionUsed(id: string): void {
    this.usedInteractions.add(id);
    const marker = this.markers.find((entry) => entry.interaction.id === id);
    if (marker) {
      marker.mesh.visible = false;
      marker.hidden = true;
    }
  }

  isInteractionUsed(id: string): boolean {
    return this.usedInteractions.has(id);
  }

  markVisibility(flags: Set<string>): void {
    for (const marker of this.markers) {
      const interaction = marker.interaction;
      let visible = !this.usedInteractions.has(interaction.id);
      if (interaction.hiddenUntilFlag && !flags.has(interaction.hiddenUntilFlag)) visible = false;
      if (interaction.hiddenAfterFlag && flags.has(interaction.hiddenAfterFlag)) visible = false;
      marker.mesh.visible = visible;
      marker.hidden = !visible;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Collision and line of sight                                         */
  /* ------------------------------------------------------------------ */

  blockingSolids(includeFurniture: boolean): SolidBox[] {
    const result: SolidBox[] = [];
    for (const solid of this.colliders) {
      if (solid.doorId && this.doors.get(solid.doorId)?.open) continue;
      if (!includeFurniture && solid.furniture) continue;
      result.push(solid);
    }
    return result;
  }

  isBlocked(x: number, z: number, radius: number, includeFurniture = true, crouched = false): boolean {
    if (
      x < this.bounds.minX - 1 ||
      x > this.bounds.maxX + 1 ||
      z < this.bounds.minZ - 1 ||
      z > this.bounds.maxZ + 1
    ) {
      return true;
    }
    for (const solid of this.colliders) {
      if (solid.doorId && this.doors.get(solid.doorId)?.open) continue;
      if (!includeFurniture && solid.furniture) continue;
      if (solid.low && crouched) continue;
      if (
        x + radius > solid.minX &&
        x - radius < solid.maxX &&
        z + radius > solid.minZ &&
        z - radius < solid.maxZ
      ) {
        return true;
      }
    }
    return false;
  }

  /** Wall-only ray used for sight and sound occlusion. */
  segmentBlocked(ax: number, az: number, bx: number, bz: number): boolean {
    for (const solid of this.wallColliders) {
      if (segmentIntersectsBox(ax, az, bx, bz, solid)) return true;
    }
    for (const handle of this.doors.values()) {
      if (handle.open || !handle.collider) continue;
      if (segmentIntersectsBox(ax, az, bx, bz, handle.collider)) return true;
    }
    return false;
  }

  raycast(origin: THREE.Vector3, direction: THREE.Vector3, maxDistance = 18): RayHit | null {
    let best: RayHit | null = null;
    const ox = origin.x;
    const oz = origin.z;
    const dx = direction.x;
    const dz = direction.z;
    if (Math.abs(dx) < 1e-5 && Math.abs(dz) < 1e-5) return null;
    for (const solid of this.colliders) {
      if (solid.furniture) continue;
      if (solid.doorId && this.doors.get(solid.doorId)?.open) continue;
      const hit = rayBox(ox, oz, dx, dz, solid);
      if (hit === null) continue;
      if (hit <= 0 || hit > maxDistance) continue;
      if (!best || hit < best.distance) {
        best = {
          distance: hit,
          point: new THREE.Vector3(ox + dx * hit, origin.y, oz + dz * hit),
        };
      }
    }
    return best;
  }

  findInteraction(
    x: number,
    z: number,
    yaw: number,
    flags: Set<string>,
    maxDistance = 2.6,
  ): FreeRoamInteraction | null {
    let best: FreeRoamInteraction | null = null;
    let bestScore = Infinity;
    const forwardX = Math.sin(yaw);
    const forwardZ = Math.cos(yaw);
    for (const interaction of this.level.interactions) {
      if (this.usedInteractions.has(interaction.id)) continue;
      if (interaction.hiddenUntilFlag && !flags.has(interaction.hiddenUntilFlag)) continue;
      if (interaction.hiddenAfterFlag && flags.has(interaction.hiddenAfterFlag)) continue;
      const dx = interaction.x - x;
      const dz = interaction.z - z;
      const distance = Math.hypot(dx, dz);
      if (distance > maxDistance) continue;
      const alignment = distance < 0.4 ? 1 : (dx * forwardX + dz * forwardZ) / distance;
      if (alignment < 0.15) continue;
      const score = distance + (1 - alignment) * 1.8;
      if (score < bestScore) {
        bestScore = score;
        best = interaction;
      }
    }
    return best;
  }

  findHideSpot(x: number, z: number, maxDistance = 1.8): string | null {
    let best: string | null = null;
    let bestDistance = maxDistance;
    for (const [id, spot] of this.hideSpotPositions) {
      const distance = Math.hypot(spot.x - x, spot.z - z);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = id;
      }
    }
    return best;
  }

  update(dt: number, playerX: number, playerZ: number, graphics: GraphicsPreset): void {
    this.elapsed += dt;
    this.graphics = graphics;
    const room = this.roomAt(playerX, playerZ);
    this.outside = Boolean(room?.outside);

    for (const light of this.lights) {
      const power = light.emergency ? 1 : this.powerFactor;
      if (light.flicker <= 0) {
        light.light.intensity = light.baseIntensity * power;
        continue;
      }
      const t = this.elapsed * (1.6 + light.flicker * 5.2) + light.phase;
      const slow = 0.82 + Math.sin(t * 0.37) * 0.12;
      const buzz = Math.sin(t * 13.1) * 0.5 + Math.sin(t * 31.7) * 0.3;
      const dropout = Math.sin(t * 0.83) > 0.93 ? 0.2 : 1;
      light.light.intensity =
        light.baseIntensity * power * Math.max(0.04, (slow + buzz * light.flicker * 0.16) * dropout);
    }

    for (const handle of this.doors.values()) {
      const target = handle.open ? 1 : 0;
      if (Math.abs(handle.amount - target) < 0.01) continue;
      handle.amount += Math.sign(target - handle.amount) * Math.min(Math.abs(target - handle.amount), dt * 3.2);
      if (handle.panel) {
        handle.panel.position.y = handle.baseY + handle.amount * ((handle.def.height ?? DOOR_HEIGHT) - 0.08);
      }

    }

    for (const marker of this.markers) {
      if (!marker.mesh.visible) continue;
      marker.mesh.rotation.y += dt * 1.3;
      marker.mesh.position.y =
        (marker.interaction.y ?? 1.15) + 0.28 + Math.sin(this.elapsed * 2.1 + marker.interaction.x) * 0.045;
      const distance = Math.hypot(marker.interaction.x - playerX, marker.interaction.z - playerZ);
      const material = marker.mesh.material as THREE.MeshStandardMaterial;
      material.opacity = distance < 6 ? 0.85 : 0.4;
    }

    if (this.rain) {
      this.rain.visible = this.outside;
      this.rain.position.set(playerX, 0, playerZ);
      if (this.outside) {
        const positions = this.rain.geometry.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < positions.count; i += 1) {
          let y = positions.getY(i) - dt * 15;
          if (y < 0) y += 16;
          positions.setY(i, y);
        }
        positions.needsUpdate = true;
      }
      if (this.rainMaterial) this.rainMaterial.opacity = this.outside ? 0.55 : 0;
    }
    if (this.dust) {
      this.dust.position.set(playerX, 0, playerZ);
      this.dust.visible = !this.outside && graphics !== 'LOW';
      this.dust.rotation.y += dt * 0.012;
    }

    if (this.outside) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 18 + Math.random() * 34;
        this.lightning = 0.38;
      }
      this.lightning = Math.max(0, this.lightning - dt * 1.8);
      this.ambient.intensity = 0.34 + this.lightning * 1.8;
    } else {
      this.ambient.intensity = 0.34;
    }

    // Interaction markers are cheap; hide them when the room is far away.
    // Keep the flag-hidden state separate from the distance state, otherwise a
    // marker hidden once at distance would never come back when approached.
    for (const marker of this.markers) {
      if (marker.hidden) continue;
      const distance = Math.hypot(marker.interaction.x - playerX, marker.interaction.z - playerZ);
      marker.mesh.visible = distance < 26;
    }
  }

  get lightningActive(): boolean {
    return this.lightning > 0.1;
  }

  setPowerFactor(factor: number): void {
    this.powerFactor = Math.max(0.05, Math.min(1, factor));
  }

  /** Update only marker visibility after flags change. */
  syncInteractionVisibility(flags: Set<string>): void {
    this.markVisibility(flags);
  }

  dispose(): void {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    this.scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      geometries.add(object.geometry);
      const list = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of list) {
        if (object.userData.disposeMaterial) materials.add(material);
      }
    });
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    this.markerMaterial.dispose();
    this.rainMaterial?.dispose();
    this.dustMaterial?.dispose();
    this.rain?.geometry.dispose();
    this.dust?.geometry.dispose();
    this.group.clear();
    this.scene.clear();
  }
}

function segmentIntersectsBox(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  solid: SolidBox,
): boolean {
  // Liang-Barsky clip of the segment against the expanded AABB.
  const dx = bx - ax;
  const dz = bz - az;
  let t0 = 0;
  let t1 = 1;
  const clip = (p: number, q: number): boolean => {
    if (Math.abs(p) < 1e-8) return q >= 0;
    const r = q / p;
    if (p < 0) {
      if (r > t1) return false;
      if (r > t0) t0 = r;
    } else {
      if (r < t0) return false;
      if (r < t1) t1 = r;
    }
    return true;
  };
  if (!clip(-dx, ax - solid.minX)) return false;
  if (!clip(dx, solid.maxX - ax)) return false;
  if (!clip(-dz, az - solid.minZ)) return false;
  if (!clip(dz, solid.maxZ - az)) return false;
  return t0 <= t1;
}

function rayBox(
  ox: number,
  oz: number,
  dx: number,
  dz: number,
  solid: SolidBox,
): number | null {
  let tmin = 0;
  let tmax = Infinity;
  const axis = (origin: number, direction: number, min: number, max: number): boolean => {
    if (Math.abs(direction) < 1e-8) return origin >= min && origin <= max;
    let t1 = (min - origin) / direction;
    let t2 = (max - origin) / direction;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    return tmin <= tmax;
  };
  if (!axis(ox, dx, solid.minX, solid.maxX)) return null;
  if (!axis(oz, dz, solid.minZ, solid.maxZ)) return null;
  if (tmax < 0) return null;
  return tmin;
}
