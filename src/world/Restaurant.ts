import * as THREE from 'three';
import type { MaterialLibrary } from './Materials';
import { OFFICE_BOUNDS, ROOMS, ROOM_ORDER } from './Room';
import { WALL_OPENINGS } from './RoomGraph';
import {
  addBox,
  addCylinder,
  createArcadeCabinet,
  createBalloonCluster,
  createCake,
  createCameraHousing,
  createCeilingFixture,
  createCounter,
  createFireExtinguisher,
  createFridge,
  createGiftBox,
  createKitchenStove,
  createLockerBank,
  createMannequinTorso,
  createPallet,
  createPartyBanner,
  createPoster,
  createPuddle,
  createShelf,
  createSodaStation,
  createTable,
  createTrashBin,
  createVendingMachine,
  createWallSign,
  createWetFloorSign,
  disposeObjectTree,
  getChairGeometry,
  getCrateGeometry,
} from './Props';
import type { RoomDefinition } from './Room';
import type { RoomId } from '../game/types';

const WALL_TOP = 4.2;
const WALL_THICKNESS = 0.22;

interface Line {
  axis: 'h' | 'v';
  coord: number;
  ranges: [number, number][];
}

/**
 * Procedural construction of the entire Starlight Family Diner.
 * Geometry is shared between rooms, and every wall opening comes from the
 * room graph so the visual building can never disagree with enemy pathing.
 */
export class Restaurant {
  readonly group = new THREE.Group();
  private chairMaterial: THREE.Material;
  private crateMaterial: THREE.Material;

  constructor(private readonly materials: MaterialLibrary) {
    this.group.name = 'StarlightFamilyDiner';
    this.chairMaterial = materials.solid(0x5a3a2a, 0.8, 0.02);
    this.crateMaterial = materials.solid(0x6d5335, 0.88, 0.02);
    this.buildFloors();
    this.buildCeilings();
    this.buildWalls();
    this.buildDoorFrames();
    this.buildCeilingFixtures();
    this.buildRoomProps();
    this.buildCameraHousings();
  }

  private wallMaterialAt(x: number, z: number): THREE.Material {
    let found: RoomDefinition | null = null;
    for (const id of ROOM_ORDER) {
      const room = ROOMS[id];
      if (
        x >= room.bounds.minX - 0.1 &&
        x <= room.bounds.maxX + 0.1 &&
        z >= room.bounds.minZ - 0.1 &&
        z <= room.bounds.maxZ + 0.1
      ) {
        found = room;
        break;
      }
    }
    if (!found) return this.materials.wallHall;
    switch (found.theme) {
      case 'hall':
      case 'corner':
      case 'backstage':
      case 'storage':
      case 'kitchen':
        return this.materials.wallHall;
      case 'arcade':
        return this.materials.wallTeal;
      default:
        return this.materials.wallCream;
    }
  }

  private scaleUV(geometry: THREE.BufferGeometry, u: number, v: number): void {
    const uv = geometry.attributes.uv as THREE.BufferAttribute | undefined;
    if (!uv) return;
    for (let i = 0; i < uv.count; i += 1) {
      uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v);
    }
    uv.needsUpdate = true;
  }

  private floorMaterialFor(room: RoomDefinition): THREE.Material {
    switch (room.floorMaterial) {
      case 'tile':
        return this.materials.floorTile;
      case 'kitchenTile':
        return this.materials.floorKitchen;
      case 'diningCarpet':
        return this.materials.floorDining;
      case 'arcadeCarpet':
        return this.materials.floorArcade;
      case 'concrete':
        return this.materials.floorConcrete;
      case 'stageWood':
        return this.materials.stageWood;
      default:
        return this.materials.floorTile;
    }
  }

  private buildFloors(): void {
    for (const id of ROOM_ORDER) {
      const room = ROOMS[id];
      const width = room.bounds.maxX - room.bounds.minX;
      const depth = room.bounds.maxZ - room.bounds.minZ;
      const geometry = new THREE.PlaneGeometry(width, depth);
      // World-space tiling keeps floor scale consistent regardless of room size.
      this.scaleUV(geometry, width / 3.2, depth / 3.2);
      const floor = new THREE.Mesh(geometry, this.floorMaterialFor(room));
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(
        (room.bounds.minX + room.bounds.maxX) / 2,
        0,
        (room.bounds.minZ + room.bounds.maxZ) / 2,
      );
      floor.receiveShadow = true;
      floor.name = `floor-${room.id}`;
      this.group.add(floor);
    }
  }

  private buildCeilings(): void {
    for (const id of ROOM_ORDER) {
      const room = ROOMS[id];
      const width = room.bounds.maxX - room.bounds.minX;
      const depth = room.bounds.maxZ - room.bounds.minZ;
      const geometry = new THREE.PlaneGeometry(width, depth);
      this.scaleUV(geometry, width / 4, depth / 4);
      const ceiling = new THREE.Mesh(geometry, this.materials.ceiling);
      ceiling.rotation.x = Math.PI / 2;
      ceiling.position.set(
        (room.bounds.minX + room.bounds.maxX) / 2,
        room.ceiling,
        (room.bounds.minZ + room.bounds.maxZ) / 2,
      );
      ceiling.receiveShadow = true;
      this.group.add(ceiling);
    }
  }

  private collectLines(): Map<string, Line> {
    const lines = new Map<string, Line>();
    const add = (axis: 'h' | 'v', coord: number, min: number, max: number) => {
      const key = `${axis}:${coord.toFixed(3)}`;
      const existing = lines.get(key);
      if (existing) existing.ranges.push([min, max]);
      else lines.set(key, { axis, coord, ranges: [[min, max]] });
    };
    for (const id of ROOM_ORDER) {
      const { bounds } = ROOMS[id];
      add('h', bounds.minZ, bounds.minX, bounds.maxX);
      add('h', bounds.maxZ, bounds.minX, bounds.maxX);
      add('v', bounds.minX, bounds.minZ, bounds.maxZ);
      add('v', bounds.maxX, bounds.minZ, bounds.maxZ);
    }
    add('h', OFFICE_BOUNDS.minZ, OFFICE_BOUNDS.minX, OFFICE_BOUNDS.maxX);
    add('h', OFFICE_BOUNDS.maxZ, OFFICE_BOUNDS.minX, OFFICE_BOUNDS.maxX);
    add('v', OFFICE_BOUNDS.minX, OFFICE_BOUNDS.minZ, OFFICE_BOUNDS.maxZ);
    add('v', OFFICE_BOUNDS.maxX, OFFICE_BOUNDS.minZ, OFFICE_BOUNDS.maxZ);
    for (const line of lines.values()) {
      line.ranges.sort((a, b) => a[0] - b[0]);
      const merged: [number, number][] = [];
      for (const range of line.ranges) {
        const last = merged[merged.length - 1];
        if (last && range[0] <= last[1] + 0.01) {
          last[1] = Math.max(last[1], range[1]);
        } else {
          merged.push([range[0], range[1]]);
        }
      }
      line.ranges = merged;
    }
    return lines;
  }

  private buildWalls(): void {
    const lines = this.collectLines();
    for (const line of lines.values()) {
      for (const [start, end] of line.ranges) {
        this.buildWallRun(line.axis, line.coord, start, end);
      }
    }
  }

  private buildWallRun(axis: 'h' | 'v', coord: number, start: number, end: number): void {
    const openings = WALL_OPENINGS.filter((opening) => {
      if (opening.axis !== axis) return false;
      if (Math.abs(opening.coord - coord) > 0.001) return false;
      const oStart = opening.center - opening.width / 2;
      const oEnd = opening.center + opening.width / 2;
      return oEnd > start + 0.01 && oStart < end - 0.01;
    }).sort((a, b) => a.center - b.center);

    let cursor = start;
    for (const opening of openings) {
      const oStart = Math.max(start, opening.center - opening.width / 2);
      const oEnd = Math.min(end, opening.center + opening.width / 2);
      if (oStart > cursor + 0.01) {
        this.addWallSegment(axis, coord, cursor, oStart);
      }
      // Lintel above the opening keeps the wall structurally continuous.
      this.addLintel(axis, coord, oStart, oEnd, opening.height);
      cursor = Math.max(cursor, oEnd);
    }
    if (cursor < end - 0.01) {
      this.addWallSegment(axis, coord, cursor, end);
    }
  }

  private addWallSegment(axis: 'h' | 'v', coord: number, start: number, end: number): void {
    const length = end - start;
    if (length <= 0.02) return;
    const center = (start + end) / 2;
    const midpointX = axis === 'h' ? center : coord;
    const midpointZ = axis === 'h' ? coord : center;
    const material = this.wallMaterialAt(midpointX, midpointZ);
    const geometry =
      axis === 'h'
        ? new THREE.BoxGeometry(length, WALL_TOP, WALL_THICKNESS)
        : new THREE.BoxGeometry(WALL_THICKNESS, WALL_TOP, length);
    const wall = new THREE.Mesh(geometry, material);
    wall.position.set(midpointX, WALL_TOP / 2, midpointZ);
    wall.castShadow = true;
    wall.receiveShadow = true;
    this.group.add(wall);

    // Baseboards on both faces.
    const trimGeometry =
      axis === 'h'
        ? new THREE.BoxGeometry(length, 0.18, 0.035)
        : new THREE.BoxGeometry(0.035, 0.18, length);
    for (const side of [-1, 1]) {
      const trim = new THREE.Mesh(trimGeometry, this.materials.wallTrim);
      trim.position.set(
        midpointX + (axis === 'v' ? side * (WALL_THICKNESS / 2 + 0.02) : 0),
        0.09,
        midpointZ + (axis === 'h' ? side * (WALL_THICKNESS / 2 + 0.02) : 0),
      );
      trim.receiveShadow = true;
      this.group.add(trim);
    }

    // A faded red service stripe along corridor walls.
    if (material === this.materials.wallHall) {
      const stripeGeometry =
        axis === 'h'
          ? new THREE.BoxGeometry(length, 0.055, 0.015)
          : new THREE.BoxGeometry(0.015, 0.055, length);
      for (const side of [-1, 1]) {
        const stripe = new THREE.Mesh(stripeGeometry, this.materials.wallTrimRed);
        stripe.position.set(
          midpointX + (axis === 'v' ? side * (WALL_THICKNESS / 2 + 0.012) : 0),
          1.42,
          midpointZ + (axis === 'h' ? side * (WALL_THICKNESS / 2 + 0.012) : 0),
        );
        this.group.add(stripe);
      }
    }
  }

  private addLintel(axis: 'h' | 'v', coord: number, start: number, end: number, openHeight: number): void {
    const length = end - start;
    const height = Math.max(0.1, WALL_TOP - openHeight);
    const center = (start + end) / 2;
    const geometry =
      axis === 'h'
        ? new THREE.BoxGeometry(length + 0.1, height, WALL_THICKNESS)
        : new THREE.BoxGeometry(WALL_THICKNESS, height, length + 0.1);
    const lintel = new THREE.Mesh(geometry, this.wallMaterialAt(
      axis === 'h' ? center : coord,
      axis === 'h' ? coord : center,
    ));
    lintel.position.set(
      axis === 'h' ? center : coord,
      openHeight + height / 2,
      axis === 'h' ? coord : center,
    );
    lintel.castShadow = true;
    lintel.receiveShadow = true;
    this.group.add(lintel);
  }

  private buildDoorFrames(): void {
    for (const opening of WALL_OPENINGS) {
      const { axis, coord, center, width, height } = opening;
      const postGeometry =
        axis === 'h'
          ? new THREE.BoxGeometry(0.12, height + 0.06, 0.34)
          : new THREE.BoxGeometry(0.34, height + 0.06, 0.12);
      for (const offset of [-width / 2, width / 2]) {
        const post = new THREE.Mesh(postGeometry, this.materials.steel);
        post.position.set(
          axis === 'h' ? center + offset : coord,
          height / 2,
          axis === 'h' ? coord : center + offset,
        );
        post.castShadow = true;
        this.group.add(post);
      }
      const headerGeometry =
        axis === 'h'
          ? new THREE.BoxGeometry(width + 0.24, 0.14, 0.36)
          : new THREE.BoxGeometry(0.36, 0.14, width + 0.24);
      const header = new THREE.Mesh(headerGeometry, this.materials.darkMetal);
      header.position.set(
        axis === 'h' ? center : coord,
        height + 0.08,
        axis === 'h' ? coord : center,
      );
      this.group.add(header);
      const thresholdGeometry =
        axis === 'h'
          ? new THREE.BoxGeometry(width, 0.035, 0.4)
          : new THREE.BoxGeometry(0.4, 0.035, width);
      const threshold = new THREE.Mesh(thresholdGeometry, this.materials.steel);
      threshold.position.set(
        axis === 'h' ? center : coord,
        0.018,
        axis === 'h' ? coord : center,
      );
      this.group.add(threshold);
    }
  }

  private buildCeilingFixtures(): void {
    const fixtures: { room: RoomId; x: number; z: number; width?: number }[] = [
      { room: 'main_stage', x: 0, z: -22.6, width: 3.6 },
      { room: 'main_stage', x: -6.4, z: -18.4 },
      { room: 'dining', x: -4.4, z: -13.4 },
      { room: 'dining', x: 4.4, z: -13.4 },
      { room: 'arcade', x: -14, z: -13.6 },
      { room: 'backstage', x: -15.2, z: -6.2 },
      { room: 'backstage', x: -15.2, z: -1.2 },
      { room: 'kitchen', x: 13, z: -13.8 },
      { room: 'west_hall', x: -8.5, z: -7 },
      { room: 'east_hall', x: 8.5, z: -7 },
      { room: 'west_corner', x: -7.6, z: -2 },
      { room: 'east_corner', x: 7.6, z: -2 },
      { room: 'storage', x: -14, z: -21 },
      { room: 'party', x: 13, z: -21 },
    ];
    for (const fixture of fixtures) {
      const room = ROOMS[fixture.room];
      const group = createCeilingFixture(this.materials, fixture.width ?? 2.2);
      group.position.set(fixture.x, room.ceiling - 0.08, fixture.z);
      this.group.add(group);
    }
    // Exposed conduits add vertical interest to the ceiling.
    const conduitMat = this.materials.darkMetal;
    for (const [x, z, length] of [
      [-8.4, -19.2, 6],
      [6.8, -12, 5],
      [-17.9, -13.6, 6.4],
      [10.2, -7, 5.5],
    ] as [number, number, number][]) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, length, 7), conduitMat);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(x, 3.62, z);
      this.group.add(pipe);
    }
  }

  private buildRoomProps(): void {
    for (const id of ROOM_ORDER) {
      const room = ROOMS[id];
      const group = new THREE.Group();
      group.name = `props-${id}`;
      this.group.add(group);
      switch (room.theme) {
        case 'stage':
          this.buildStage(group);
          break;
        case 'dining':
          this.buildDining(group);
          break;
        case 'arcade':
          this.buildArcade(group);
          break;
        case 'backstage':
          this.buildBackstage(group);
          break;
        case 'kitchen':
          this.buildKitchen(group);
          break;
        case 'hall':
          this.buildHall(group, room);
          break;
        case 'corner':
          this.buildCorner(group, room);
          break;
        case 'storage':
          this.buildStorage(group);
          break;
        case 'party':
          this.buildParty(group);
          break;
        default:
          break;
      }
    }
  }

  private buildStage(group: THREE.Group): void {
    const platform = addBox(group, this.materials.stageWood, [16.4, 0.5, 3.2], [0, 0.25, -22.8]);
    platform.receiveShadow = true;
    addBox(group, this.materials.hazard, [16.4, 0.16, 0.18], [0, 0.08, -21.24]);
    // Curtains
    for (const [x, width] of [
      [-6.7, 3.0],
      [-3.4, 3.0],
      [0, 3.0],
      [3.4, 3.0],
      [6.7, 3.0],
    ] as [number, number][]) {
      const curtain = addBox(group, this.materials.curtain, [width, 3.4, 0.16], [x, 1.7, -24.72]);
      curtain.castShadow = false;
      addBox(group, this.materials.solid(0x311010, 0.9, 0), [0.08, 3.35, 0.02], [x - 0.5, 1.7, -24.62]);
      addBox(group, this.materials.solid(0x311010, 0.9, 0), [0.08, 3.35, 0.02], [x + 0.5, 1.7, -24.62]);
    }
    const sign = createWallSign('STARLIGHT', '#ffbe6b', 6.4, 1.5, 'FAMILY DINER');
    sign.position.set(0, 3.02, -24.55);
    group.add(sign);
    addBox(group, this.materials.plasticBlack, [6.8, 1.7, 0.1], [0, 3.0, -24.7]);
    sign.position.z = -24.62;
    // Stage light cans
    for (const x of [-5.4, 0, 5.4]) {
      const can = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.22, 0.34, 12),
        this.materials.darkMetal,
      );
      can.position.set(x, 3.5, -23.6);
      can.rotation.x = 0.5;
      group.add(can);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.16, 12), this.materials.emissiveWarm);
      lens.position.set(x, 3.35, -23.48);
      lens.rotation.x = -0.9;
      group.add(lens);
    }
    // Speakers
    for (const x of [-7.9, 7.9]) {
      addBox(group, this.materials.plasticBlack, [0.7, 1.8, 0.6], [x, 0.9, -23.2]);
      addCylinder(group, this.materials.darkMetal, 0.2, 0.2, 0.06, [x, 1.2, -22.88], 14, [Math.PI / 2, 0, 0]);
      addCylinder(group, this.materials.darkMetal, 0.12, 0.12, 0.06, [x, 0.7, -22.88], 14, [Math.PI / 2, 0, 0]);
    }
    // Microphone stands
    for (const x of [-4.2, -1.4, 1.4, 4.2]) {
      addCylinder(group, this.materials.chrome, 0.018, 0.022, 1.5, [x, 0.75, -22.3], 8);
      addBox(group, this.materials.chrome, [0.28, 0.06, 0.28], [x, 1.52, -22.3]);
      addCylinder(group, this.materials.plasticBlack, 0.028, 0.014, 0.15, [x, 1.6, -22.3], 8, [0.4, 0, 0]);
    }
    // Star logo on the floor
    const starShape = new THREE.Shape();
    const outer = 1.9;
    const inner = 0.8;
    for (let i = 0; i < 10; i += 1) {
      const radius = i % 2 === 0 ? outer : inner;
      const angle = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (i === 0) starShape.moveTo(x, y);
      else starShape.lineTo(x, y);
    }
    starShape.closePath();
    const star = new THREE.Mesh(new THREE.ShapeGeometry(starShape), this.materials.emissive(0xc9952e, 0.35));
    star.rotation.x = -Math.PI / 2;
    star.position.set(0, 0.012, -19.4);
    group.add(star);
    // Stanchions
    for (const x of [-3.4, 0, 3.4]) {
      addCylinder(group, this.materials.chrome, 0.035, 0.05, 0.95, [x, 0.48, -18.6], 8);
      addCylinder(group, this.materials.chrome, 0.08, 0.08, 0.03, [x, 0.03, -18.6], 10);
    }
    for (const [x, kind] of [
      [-8.2, 'star'],
      [8.2, 'hiring'],
    ] as [number, 'star' | 'hiring'][]) {
      const poster = createPoster(this.materials, kind);
      poster.position.set(x, 1.7, -24.88);
      group.add(poster);
    }
    addBox(group, this.materials.plasticBlack, [1.0, 0.7, 0.8], [-8.2, 0.35, -17.7]);
    addBox(group, this.materials.plasticBlack, [0.8, 0.6, 0.7], [-8.3, 0.3, -18.6]);
  }

  private chairInstance(group: THREE.Group, positions: { x: number; z: number; rot: number }[]): void {
    if (positions.length === 0) return;
    const mesh = new THREE.InstancedMesh(getChairGeometry(), this.chairMaterial, positions.length);
    const dummy = new THREE.Object3D();
    positions.forEach((position, index) => {
      dummy.position.set(position.x, 0, position.z);
      dummy.rotation.set(0, position.rot, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  private buildDining(group: THREE.Group): void {
    const tables: [number, number][] = [
      [-5.4, -12.4],
      [0, -12.6],
      [5.4, -12.4],
      [-5.4, -15.4],
      [0, -15.6],
      [5.4, -15.4],
    ];
    const chairs: { x: number; z: number; rot: number }[] = [];
    for (const [x, z] of tables) {
      const table = createTable(this.materials);
      table.position.set(x, 0, z);
      group.add(table);
      for (let i = 0; i < 4; i += 1) {
        const angle = (i / 4) * Math.PI * 2 + 0.4;
        chairs.push({
          x: x + Math.cos(angle) * 1.28,
          z: z + Math.sin(angle) * 1.28,
          rot: -angle + Math.PI / 2,
        });
      }
    }
    this.chairInstance(group, chairs);
    const buffet = createCounter(this.materials, 5.6, 0.8, 0.95);
    buffet.position.set(-4.4, 0, -16.4);
    group.add(buffet);
    for (let i = 0; i < 5; i += 1) {
      addBox(group, this.materials.steel, [0.9, 0.08, 0.5], [-6.6 + i * 1.1, 1.02, -16.4]);
      addBox(group, this.materials.glassDark, [0.94, 0.34, 0.04], [-6.6 + i * 1.1, 1.2, -16.05]);
    }
    const soda = createSodaStation(this.materials);
    soda.position.set(7.6, 0, -16.2);
    group.add(soda);
    const trash = createTrashBin(this.materials);
    trash.position.set(-8.2, 0, -10.9);
    group.add(trash);
    const balloons = createBalloonCluster(this.materials);
    balloons.position.set(5.4, 0, -15.4);
    group.add(balloons);
    const sign = createWallSign('STARLIGHT FAMILY DINER', '#ffcf8a', 5.2, 0.9, 'EST. 1984 \u00b7 OPEN LATE');
    sign.position.set(-8.86, 2.4, -13.6);
    sign.rotation.y = Math.PI / 2;
    group.add(sign);
    const poster = createPoster(this.materials, 'star');
    poster.position.set(-2.5, 1.7, -16.88);
    group.add(poster);
    const poster2 = createPoster(this.materials, 'missing');
    poster2.position.set(4.6, 1.7, -16.88);
    group.add(poster2);
    // Party banner across the room
    const banner = createPartyBanner(this.materials, 'STAY FOR THE SHOW');
    banner.position.set(0, 3.15, -10.55);
    banner.rotation.y = Math.PI;
    group.add(banner);
    addBox(group, this.materials.plasticBlack, [1.4, 0.9, 0.6], [8.4, 0.45, -10.9]);
    const puddle = createPuddle(this.materials);
    puddle.position.set(-2.2, 0.006, -14.4);
    puddle.scale.set(1.1, 0.5, 1);
    group.add(puddle);
  }

  private buildArcade(group: THREE.Group): void {
    const tints = [0x3c2a6b, 0x274d5a, 0x5a2730, 0x2f5a33];
    let index = 0;
    for (let i = 0; i < 8; i += 1) {
      const cabinet = createArcadeCabinet(this.materials, tints[index % tints.length], this.materials.screenArcade);
      cabinet.position.set(-16.5 + i * 0.92, 0, -16.25);
      group.add(cabinet);
      index += 1;
      const stool = new THREE.Mesh(
        new THREE.CylinderGeometry(0.19, 0.16, 0.46, 10),
        this.materials.solid(0x2b2b2d, 0.5, 0.3),
      );
      stool.position.set(-16.5 + i * 0.92, 0.23, -15.3);
      group.add(stool);
    }
    for (const z of [-13.9, -12.8]) {
      const cabinet = createArcadeCabinet(this.materials, tints[index++ % tints.length], this.materials.screenArcade);
      cabinet.position.set(-18.28, 0, z);
      cabinet.rotation.y = Math.PI / 2;
      group.add(cabinet);
    }
    const neon = createWallSign('ARCADE', '#6fe3ff', 3.4, 0.8, 'INSERT COIN');
    neon.position.set(-13.4, 3.0, -16.86);
    group.add(neon);
    const counter = createCounter(this.materials, 2.4, 0.7, 0.95);
    counter.position.set(-10.2, 0, -14.6);
    group.add(counter);
    const vending = createVendingMachine(this.materials);
    vending.position.set(-18.2, 0, -10.5);
    vending.rotation.y = Math.PI / 2;
    group.add(vending);
    const poster = createPoster(this.materials, 'hiring');
    poster.position.set(-10.94, 1.7, -15.6);
    poster.rotation.y = -Math.PI / 2;
    group.add(poster);
    const trash = createTrashBin(this.materials);
    trash.position.set(-11.2, 0, -11.2);
    group.add(trash);
    const puddle = createPuddle(this.materials);
    puddle.position.set(-13.6, 0.006, -11.4);
    puddle.scale.set(1.4, 0.55, 1);
    group.add(puddle);
  }

  private buildBackstage(group: THREE.Group): void {
    const shelf = createShelf(this.materials, 4.6, 2.2, 0.55);
    shelf.position.set(-18.55, 0, -5.6);
    shelf.rotation.y = Math.PI / 2;
    group.add(shelf);
    // Props on the shelves
    for (let i = 0; i < 8; i += 1) {
      const color = [0x6e5a3a, 0x3a4a52, 0x5a2a2a][i % 3];
      addBox(
        group,
        this.materials.solid(color, 0.85, 0.05),
        [0.32, 0.24, 0.28],
        [-18.25, 0.5 + (i % 3) * 0.62, -7.2 + Math.floor(i / 3) * 1.3],
      );
    }
    const bench = addBox(group, this.materials.stageWood, [2.6, 0.12, 1.0], [-14.6, 0.86, -8.6]);
    bench.receiveShadow = true;
    for (const x of [-15.6, -13.6]) {
      addBox(group, this.materials.darkMetal, [0.09, 0.85, 0.8], [x, 0.43, -8.6]);
    }
    addBox(group, this.materials.steel, [0.4, 0.1, 0.24], [-15.4, 0.97, -8.7]);
    addBox(group, this.materials.rustyMetal, [0.5, 0.3, 0.4], [-13.9, 0.97, -8.5]);
    addCylinder(group, this.materials.chrome, 0.02, 0.02, 0.5, [-14.2, 1.05, -8.8], 6, [0, 0, 0.5]);
    // Hanging spare torsos
    const torsoA = createMannequinTorso(this.materials, 0x7d6a52);
    torsoA.position.set(-11.9, 1.1, -4.6);
    torsoA.rotation.y = -Math.PI / 2;
    group.add(torsoA);
    const torsoB = createMannequinTorso(this.materials, 0x5d5f55);
    torsoB.position.set(-11.8, 1.0, -3.2);
    torsoB.rotation.y = -Math.PI / 2;
    torsoB.rotation.z = 0.08;
    group.add(torsoB);
    const mirrorFrame = addBox(group, this.materials.darkMetal, [0.06, 2.0, 1.4], [-10.94, 1.3, -4.7]);
    mirrorFrame.rotation.y = Math.PI / 2;
    const mirror = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.8), this.materials.glassDark);
    mirror.rotation.y = -Math.PI / 2;
    mirror.position.set(-10.9, 1.3, -4.7);
    group.add(mirror);
    const locker = createLockerBank(this.materials, 3);
    locker.position.set(-18.0, 0, 0.2);
    locker.rotation.y = Math.PI / 2;
    group.add(locker);
    const crate = new THREE.Mesh(getCrateGeometry(), this.crateMaterial);
    crate.position.set(-17.2, 0, -9.2);
    crate.castShadow = true;
    group.add(crate);
    const crate2 = new THREE.Mesh(getCrateGeometry(), this.crateMaterial);
    crate2.position.set(-16.9, 0.52, -9.0);
    crate2.rotation.y = 0.4;
    group.add(crate2);
    const puddle = createPuddle(this.materials);
    puddle.position.set(-15.8, 0.006, -3.4);
    group.add(puddle);
    const extinguisher = createFireExtinguisher(this.materials);
    extinguisher.position.set(-11.3, 0, -9.3);
    group.add(extinguisher);
    // Hanging bulbs
    for (const z of [-7.6, -1.6]) {
      addCylinder(group, this.materials.cable, 0.008, 0.008, 0.8, [-15.2, 3.4, z], 4);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), this.materials.emissiveWarm);
      bulb.position.set(-15.2, 2.98, z);
      group.add(bulb);
    }
  }

  private buildKitchen(group: THREE.Group): void {
    const counter = createCounter(this.materials, 5.8, 0.8, 0.94);
    counter.position.set(16.2, 0, -13.6);
    counter.rotation.y = Math.PI / 2;
    group.add(counter);
    const sink = addBox(group, this.materials.steel, [0.7, 0.06, 0.5], [16.15, 0.98, -12.7]);
    sink.receiveShadow = true;
    addCylinder(group, this.materials.chrome, 0.02, 0.02, 0.4, [16.45, 1.14, -12.7], 8);
    addCylinder(group, this.materials.chrome, 0.02, 0.02, 0.22, [16.36, 1.3, -12.7], 8, [0, 0, Math.PI / 2]);
    const stove = createKitchenStove(this.materials);
    stove.position.set(15.9, 0, -15.9);
    group.add(stove);
    const fridge = createFridge(this.materials);
    fridge.position.set(10.1, 0, -16.25);
    group.add(fridge);
    const island = addBox(group, this.materials.steel, [2.4, 0.9, 1.0], [12.8, 0.45, -13.3]);
    island.receiveShadow = true;
    addBox(group, this.materials.stageWood, [0.9, 0.05, 0.55], [12.5, 0.93, -13.3]);
    addBox(group, this.materials.chrome, [0.04, 0.02, 0.32], [12.8, 0.96, -13.3]);
    // Pot rack
    addCylinder(group, this.materials.chrome, 0.025, 0.025, 2.2, [12.8, 2.5, -13.3], 8, [0, 0, Math.PI / 2]);
    for (const x of [12.1, 12.8, 13.5]) {
      addCylinder(group, this.materials.chrome, 0.01, 0.01, 0.3, [x, 2.34, -13.3], 6);
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.18, 12), this.materials.steel);
      pot.position.set(x, 2.12, -13.3);
      group.add(pot);
    }
    const shelf = createShelf(this.materials, 2.2, 1.9, 0.5);
    shelf.position.set(11.3, 0, -10.35);
    group.add(shelf);
    for (let i = 0; i < 5; i += 1) {
      addBox(group, this.materials.solid(0x8a7d5c, 0.9, 0.05), [0.28, 0.3, 0.24], [10.6 + i * 0.36, 0.55, -10.35]);
    }
    const trash = createTrashBin(this.materials);
    trash.position.set(16.5, 0, -10.6);
    group.add(trash);
    const extinguisher = createFireExtinguisher(this.materials);
    extinguisher.position.set(9.4, 0, -16.4);
    group.add(extinguisher);
    const puddle = createPuddle(this.materials);
    puddle.position.set(14.2, 0.006, -11.1);
    puddle.scale.set(1.2, 0.9, 1);
    group.add(puddle);
    addBox(group, this.materials.plasticBlack, [0.7, 0.1, 0.5], [15.7, 0.06, -10.8]);
    const sign = createWallSign('KITCHEN', '#cfe8cf', 1.8, 0.42);
    sign.position.set(9.12, 2.6, -14.4);
    sign.rotation.y = Math.PI / 2;
    group.add(sign);
  }

  private buildHall(group: THREE.Group, room: RoomDefinition): void {
    const isWest = room.id === 'west_hall';
    const wallX = isWest ? -6.12 : 6.12;
    const rotation = isWest ? -Math.PI / 2 : Math.PI / 2;
    for (const z of [-8.6, -5.6]) {
      const poster = createPoster(this.materials, z < -7 ? 'safety' : 'missing');
      poster.position.set(wallX, 1.7, z);
      poster.rotation.y = rotation;
      group.add(poster);
    }
    const ventGroup = createCeilingFixture(this.materials, 1.2, false);
    ventGroup.position.set(isWest ? -8.5 : 8.5, 3.2, -9.4);
    ventGroup.rotation.x = Math.PI / 2;
    group.add(ventGroup);
    // Floor guide stripe
    addBox(group, this.materials.emissive(0xc2a03a, 0.12), [0.1, 0.01, 5.2], [isWest ? -8.5 : 8.5, 0.008, -7]);
    const extinguisher = createFireExtinguisher(this.materials);
    extinguisher.position.set(isWest ? -10.6 : 10.6, 0, -5.4);
    group.add(extinguisher);
    const sign = createWallSign('EXIT', '#ff5a3c', 0.7, 0.28);
    sign.position.set(isWest ? -9.2 : 9.2, 3.0, -4.1);
    group.add(sign);
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.3, 10), this.materials.rustyMetal);
    bucket.position.set(isWest ? -10.5 : 10.5, 0.15, -9.1);
    group.add(bucket);
    const puddle = createPuddle(this.materials);
    puddle.position.set(isWest ? -9.4 : 9.4, 0.006, -6.2);
    puddle.scale.set(0.7, 1.4, 1);
    group.add(puddle);
  }

  private buildCorner(group: THREE.Group, room: RoomDefinition): void {
    const isWest = room.id === 'west_corner';
    const vending = createVendingMachine(this.materials);
    vending.position.set(isWest ? -10.2 : 10.2, 0, 0.2);
    vending.rotation.y = isWest ? Math.PI / 2 : -Math.PI / 2;
    group.add(vending);
    const box = new THREE.Mesh(getCrateGeometry(), this.crateMaterial);
    box.position.set(isWest ? -9.9 : 9.9, 0, -3.4);
    group.add(box);
    const box2 = new THREE.Mesh(getCrateGeometry(), this.crateMaterial);
    box2.position.set(isWest ? -9.5 : 9.5, 0.52, -3.2);
    box2.rotation.y = 0.3;
    group.add(box2);
    const wet = createWetFloorSign(this.materials);
    wet.position.set(isWest ? -7.2 : 7.2, 0, -0.5);
    group.add(wet);
    const puddle = createPuddle(this.materials);
    puddle.position.set(isWest ? -7.8 : 7.8, 0.006, -1.0);
    group.add(puddle);
    const poster = createPoster(this.materials, 'hiring');
    poster.position.set(isWest ? -10.88 : 10.88, 1.75, -1.7);
    poster.rotation.y = isWest ? Math.PI / 2 : -Math.PI / 2;
    group.add(poster);
    addBox(group, this.materials.plasticBlack, [0.22, 0.34, 0.1], [isWest ? -4.62 : 4.62, 1.5, 0.5]);
    addCylinder(group, this.materials.cable, 0.012, 0.012, 0.7, [isWest ? -4.62 : 4.62, 1.05, 0.5], 5);
    const sign = createWallSign(isWest ? 'WEST WING' : 'EAST WING', '#cfd6c4', 1.5, 0.32);
    sign.position.set(isWest ? -9.3 : 9.3, 2.8, 0.85);
    sign.rotation.y = Math.PI;
    group.add(sign);
    const trash = createTrashBin(this.materials);
    trash.position.set(isWest ? -10.4 : 10.4, 0, -2.2);
    group.add(trash);
  }

  private buildStorage(group: THREE.Group): void {
    const shelfA = createShelf(this.materials, 5.2, 2.3, 0.6);
    shelfA.position.set(-18.5, 0, -21);
    shelfA.rotation.y = Math.PI / 2;
    group.add(shelfA);
    const shelfB = createShelf(this.materials, 4.4, 2.0, 0.6);
    shelfB.position.set(-15.4, 0, -24.5);
    group.add(shelfB);
    // Crates, instanced.
    const crateSpots: [number, number, number][] = [
      [-17.4, 0, -17.9],
      [-16.4, 0, -17.7],
      [-17.1, 0.52, -18.0],
      [-12.2, 0, -23.4],
      [-13.0, 0, -23.6],
      [-12.6, 0.52, -23.5],
      [-10.2, 0, -22.2],
      [-10.1, 0.52, -22.1],
      [-14.6, 0, -19.6],
      [-18.4, 0, -12.4],
    ];
    const crates = new THREE.InstancedMesh(getCrateGeometry(), this.crateMaterial, crateSpots.length);
    const dummy = new THREE.Object3D();
    crateSpots.forEach((spot, index) => {
      dummy.position.set(spot[0], spot[1], spot[2]);
      dummy.rotation.y = index % 2 === 0 ? 0.1 : -0.2;
      dummy.updateMatrix();
      crates.setMatrixAt(index, dummy.matrix);
    });
    crates.instanceMatrix.needsUpdate = true;
    crates.castShadow = true;
    crates.receiveShadow = true;
    group.add(crates);
    // Tarp-covered machinery
    const tarp = addBox(group, this.materials.solid(0x2f3630, 0.98, 0), [2.0, 1.5, 1.6], [-13.6, 0.75, -21.9]);
    tarp.rotation.y = 0.12;
    addBox(group, this.materials.darkMetal, [2.2, 0.1, 1.8], [-13.6, 0.05, -21.9]);
    const pallet = createPallet(this.materials);
    pallet.position.set(-11.2, 0, -18.2);
    group.add(pallet);
    // Broken animatronic parts on a table
    const table = addBox(group, this.materials.steel, [1.4, 0.08, 0.8], [-16.4, 0.8, -22.7]);
    table.receiveShadow = true;
    for (const x of [-17.0, -15.8]) addBox(group, this.materials.darkMetal, [0.06, 0.8, 0.06], [x, 0.4, -22.7]);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 12), this.materials.solid(0x6f5a42, 0.7, 0.1));
    head.position.set(-16.4, 1.05, -22.7);
    head.scale.set(1, 1.1, 0.9);
    group.add(head);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), this.materials.emissive(0x9c2a1e, 0.4));
    eye.position.set(-16.25, 1.12, -22.48);
    group.add(eye);
    addCylinder(group, this.materials.chrome, 0.02, 0.02, 0.5, [-16.1, 0.95, -22.9], 6, [0, 0, 0.8]);
    const locker = createLockerBank(this.materials, 4);
    locker.position.set(-9.3, 0, -23.4);
    locker.rotation.y = -Math.PI / 2;
    group.add(locker);
    for (let i = 0; i < 3; i += 1) {
      addCylinder(group, this.materials.cable, 0.012, 0.012, 1.1, [-15 + i * 0.4, 3.2, -20.5], 4);
    }
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), this.materials.emissiveWarm);
    bulb.position.set(-14.2, 2.9, -20.9);
    group.add(bulb);
    const sign = createWallSign('STORAGE', '#d7c3a1', 1.8, 0.4, 'AUTHORIZED PERSONNEL ONLY');
    sign.position.set(-13.8, 2.55, -24.88);
    group.add(sign);
    const wet = createWetFloorSign(this.materials);
    wet.position.set(-11.8, 0, -20.9);
    group.add(wet);
  }

  private buildParty(group: THREE.Group): void {
    const tablePositions: [number, number, number][] = [
      [13.2, -20.6, 0],
      [13.2, -23.2, 0],
    ];
    const chairs: { x: number; z: number; rot: number }[] = [];
    for (const [x, z] of tablePositions) {
      addBox(group, this.materials.tablecloth, [3.4, 0.06, 1.0], [x, 0.75, z]);
      addBox(group, this.materials.tablecloth, [3.5, 0.7, 0.06], [x, 0.4, z + 0.5]);
      addBox(group, this.materials.tablecloth, [3.5, 0.7, 0.06], [x, 0.4, z - 0.5]);
      for (const legX of [x - 1.5, x + 1.5]) {
        addBox(group, this.materials.darkMetal, [0.06, 0.74, 0.06], [legX, 0.37, z - 0.4]);
        addBox(group, this.materials.darkMetal, [0.06, 0.74, 0.06], [legX, 0.37, z + 0.4]);
      }
      for (let i = 0; i < 4; i += 1) {
        chairs.push({ x: x - 1.3 + i * 0.9, z: z + 0.95, rot: Math.PI });
        chairs.push({ x: x - 1.3 + i * 0.9, z: z - 0.95, rot: 0 });
      }
      for (let i = 0; i < 3; i += 1) {
        const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.015, 12), this.materials.plasticWhite);
        plate.position.set(x - 0.9 + i * 0.9, 0.79, z + 0.15);
        group.add(plate);
      }
    }
    this.chairInstance(group, chairs);
    const cake = createCake(this.materials);
    cake.position.set(13.4, 0.78, -20.6);
    group.add(cake);
    const banner = createPartyBanner(this.materials, 'HAPPY BIRTHDAY');
    banner.position.set(13.2, 2.65, -24.86);
    group.add(banner);
    for (const [x, z] of [
      [10.2, -18.4],
      [15.8, -22.2],
    ] as [number, number][]) {
      const balloons = createBalloonCluster(this.materials);
      balloons.position.set(x, 0, z);
      group.add(balloons);
    }
    const gifts: [number, number, number, number][] = [
      [11.6, 0, -22.8, 0x8a2c2c],
      [12.2, 0, -23.1, 0x2a5a6a],
      [11.9, 0.36, -23.0, 0xb8942a],
      [15.0, 0, -19.4, 0x4a3a6a],
    ];
    for (const [x, y, z, color] of gifts) {
      const gift = createGiftBox(this.materials, color);
      gift.position.set(x, y, z);
      group.add(gift);
    }
    const sign = createWallSign('PARTY ROOM', '#ffcb99', 2.4, 0.5, 'PLEASE DO NOT FEED THE CHARACTERS');
    sign.position.set(9.12, 2.5, -21);
    sign.rotation.y = Math.PI / 2;
    group.add(sign);
    const poster = createPoster(this.materials, 'star');
    poster.position.set(16.88, 1.7, -19.8);
    poster.rotation.y = -Math.PI / 2;
    group.add(poster);
    // Streamers
    for (let i = 0; i < 3; i += 1) {
      const streamer = addBox(group, this.materials.solid([0xc2a03a, 0x8a2c2c, 0x2a5a6a][i], 0.7, 0), [0.04, 0.04, 3.6], [10.2 + i * 0.5, 3.1 - i * 0.06, -21.6]);
      streamer.rotation.x = 0.06 * i;
    }
  }

  private buildCameraHousings(): void {
    for (const id of ROOM_ORDER) {
      const room = ROOMS[id];
      const target = new THREE.Vector3(
        room.camera.lookAt.x,
        room.camera.lookAt.y,
        room.camera.lookAt.z,
      );
      const housing = createCameraHousing(this.materials, target);
      housing.position.set(room.camera.position.x, room.camera.position.y, room.camera.position.z);
      housing.lookAt(target);
      housing.name = `camera-${room.camera.id}`;
      this.group.add(housing);
    }
  }

  dispose(): void {
    disposeObjectTree(this.group);
    this.group.clear();
  }
}
