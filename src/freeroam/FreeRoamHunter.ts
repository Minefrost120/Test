import * as THREE from 'three';
import type { MaterialLibrary } from '../world/Materials';
import type { AudioManager } from '../game/AudioManager';
import { ENEMY_DEFINITIONS } from '../enemies/EnemyDefinitions';
import { buildAnimatronic, type AnimatronicModel, type AnimatronicSpec } from '../enemies/AnimatronicBuilder';
import type { HunterSpec } from './types';
import type { FreeRoamNav, NavPoint } from './FreeRoamNav';
import type { FreeRoamWorld } from './FreeRoamWorld';

type HunterState = 'dormant' | 'patrol' | 'investigate' | 'chase' | 'search' | 'retreat' | 'attack';

export interface HunterContext {
  playerX: number;
  playerZ: number;
  playerRoom: string;
  playerNoise: number;
  playerHidden: boolean;
  hidingId: string | null;
  flashlightOn: boolean;
  playerYaw: number;
  playerPitch: number;
  flags: Set<string>;
  aggressive: boolean;
  paused: boolean;
}

export class FreeRoamHunter {
  readonly spec: HunterSpec;
  readonly root = new THREE.Group();
  private readonly model: AnimatronicModel;
  private readonly mixer: THREE.AnimationMixer;
  private readonly actions = new Map<string, THREE.AnimationAction>();
  private readonly audio: AudioManager;
  private readonly nav: FreeRoamNav;
  private readonly world: FreeRoamWorld;
  private path: NavPoint[] = [];
  private pathIndex = 0;
  private state: HunterState = 'dormant';
  private stateTimer = 0;
  private lostTimer = 0;
  private searchTimer = 0;
  private hideSearchTimer = 0;
  private repathTimer = 0;
  private currentRoom: string;
  private lastKnown = new THREE.Vector2();
  private active = false;
  private moving = false;
  private yaw = 0;
  private walkSound: THREE.PositionalAudio | null = null;
  private audioReady = false;
  private lastServoAt = 0;
  private elapsed = 0;
  onCatch: ((hunter: FreeRoamHunter) => void) | null = null;

  constructor(
    spec: HunterSpec,
    materials: MaterialLibrary,
    audio: AudioManager,
    nav: FreeRoamNav,
    world: FreeRoamWorld,
    spawnRoom?: string,
  ) {
    this.spec = spec;
    this.audio = audio;
    this.nav = nav;
    this.world = world;
    const definition = ENEMY_DEFINITIONS[spec.id];
    this.model = buildAnimatronic(materials, definition.model as AnimatronicSpec);
    this.root.name = `freeroam-${spec.id}`;
    this.root.add(this.model.root);
    this.root.visible = false;
    this.currentRoom = spawnRoom ?? spec.patrol[0] ?? world.roomAt(0, 0)?.id ?? '';
    const anchor = nav.roomAnchor(this.currentRoom);
    if (anchor) this.root.position.set(anchor.x, 0, anchor.z);
    this.mixer = new THREE.AnimationMixer(this.model.root);
    for (const clip of this.model.clips) {
      this.actions.set(clip.name, this.mixer.clipAction(clip));
    }
    const idle = this.actions.get('Idle');
    idle?.play();
    this.setState('dormant');
  }

  addToScene(scene: THREE.Scene): void {
    scene.add(this.root);
  }

  setAudioReady(): void {
    if (this.audioReady) return;
    this.audioReady = true;
    const walkName =
      this.spec.id === 'barnaby'
        ? 'walkBarnaby'
        : this.spec.id === 'marlow'
          ? 'walkMarlow'
          : this.spec.id === 'pepper'
            ? 'walkPepper'
            : 'walkVex';
    const sound = this.audio.createPositional(walkName, {
      loop: true,
      volume: 0,
      bus: 'ambient',
      refDistance: 2.6,
      rolloff: 1.35,
      maxDistance: 30,
    });
    if (sound) {
      this.walkSound = sound;
      this.root.add(sound);
      sound.play();
    }
  }

  stopAudioLoops(fadeSeconds = 0.2): void {
    if (!this.walkSound) return;
    try {
      if (this.walkSound.isPlaying) this.walkSound.stop(fadeSeconds);
    } catch {
      /* already stopped */
    }
    this.audio.releasePositional(this.walkSound);
    this.walkSound = null;
    this.audioReady = false;
  }

  private playServo(): void {
    if (!this.audioReady || this.elapsed - this.lastServoAt < 1.8) return;
    this.lastServoAt = this.elapsed;
    const name =
      this.spec.id === 'barnaby'
        ? 'servoBarnaby'
        : this.spec.id === 'marlow'
          ? 'servoMarlow'
          : this.spec.id === 'pepper'
            ? 'servoPepper'
            : 'servoVex';
    const sound = this.audio.createPositional(name, {
      volume: 0.55,
      bus: 'ambient',
      refDistance: 2.2,
      rolloff: 1.5,
      maxDistance: 22,
    });
    if (!sound) return;
    this.root.add(sound);
    sound.play();
  }

  private setState(next: HunterState): void {
    if (this.state === next) return;
    this.state = next;
    this.stateTimer = 0;
    if (next === 'chase') {
      this.playServo();
      this.repathTimer = 0;
      this.hideSearchTimer = 0;
    }
    if (next === 'search') {
      this.searchTimer = 0;
      this.hideSearchTimer = 0;
    }
    const idle = this.actions.get('Idle');
    const walk = this.actions.get('Walk');
    const look = this.actions.get('LookAround');
    if (next === 'dormant') {
      idle?.reset().fadeIn(0.2).play();
      walk?.fadeOut(0.2);
    } else if (next === 'patrol' || next === 'investigate' || next === 'search' || next === 'chase' || next === 'retreat') {
      if (next === 'search') look?.reset().fadeIn(0.2).play();
      else idle?.fadeOut(0.15);
    } else if (next === 'attack') {
      const attack = this.actions.get('Attack');
      walk?.fadeOut(0.1);
      idle?.fadeOut(0.1);
      attack?.reset().fadeIn(0.05).play();
    }
  }

  private setDestination(roomId: string, target?: { x: number; z: number }): void {
    const path = this.nav.findPath(this.currentRoom, roomId, target);
    this.path = path;
    this.pathIndex = 0;
    if (path.length > 0) {
      this.currentRoom = roomId;
    }
  }

  private choosePatrolRoom(): string {
    const patrol = this.spec.patrol.filter((room) => room !== this.currentRoom);
    if (patrol.length === 0) return this.currentRoom;
    // Favour rooms that are not directly adjacent so patrols cross the map.
    const distant = patrol.filter((room) => this.nav.roomDistance(this.currentRoom, room) > 6);
    const pool = distant.length > 0 && Math.random() > 0.35 ? distant : patrol;
    return pool[Math.floor(Math.random() * pool.length)] ?? this.currentRoom;
  }

  private moveAlongPath(dt: number, speed: number): boolean {
    if (this.pathIndex >= this.path.length) {
      this.moving = false;
      return false;
    }
    const point = this.path[this.pathIndex];
    const dx = point.x - this.root.position.x;
    const dz = point.z - this.root.position.z;
    const distance = Math.hypot(dx, dz);
    if (distance < 0.28) {
      this.pathIndex += 1;
      return this.pathIndex < this.path.length;
    }
    const step = Math.min(distance, speed * dt);
    const nx = this.root.position.x + (dx / distance) * step;
    const nz = this.root.position.z + (dz / distance) * step;
    // Hunters are forbidden from entering sealed doors; the nav graph should
    // already prevent it, but a door closing mid-chase must never be ignored.
    if (!this.world.isBlocked(nx, nz, 0.28, false, true)) {
      this.root.position.x = nx;
      this.root.position.z = nz;
    } else {
      this.path = [];
      this.pathIndex = 0;
      this.moving = false;
      return false;
    }
    this.yaw = Math.atan2(dx, dz);
    this.root.rotation.y = this.yaw;
    this.moving = true;
    return true;
  }

  private canSee(ctx: HunterContext): boolean {
    if (ctx.playerHidden) return false;
    if (ctx.playerRoom !== this.currentRoom) {
      // Hunters only look through open sightlines in the same room.
      return false;
    }
    let range = this.spec.sightRange * (ctx.aggressive ? 1.25 : 1);
    if (ctx.flashlightOn) range *= 1.22;
    const dx = ctx.playerX - this.root.position.x;
    const dz = ctx.playerZ - this.root.position.z;
    const distance = Math.hypot(dx, dz);
    if (distance > range) return false;
    if (distance < 0.35) return true;
    const facing = Math.sin(this.yaw) * (dx / distance) + Math.cos(this.yaw) * (dz / distance);
    if (facing < 0.05) return false;
    return !this.world.segmentBlocked(this.root.position.x, this.root.position.z, ctx.playerX, ctx.playerZ);
  }

  private flashlightOnMe(ctx: HunterContext): boolean {
    if (!ctx.flashlightOn || ctx.playerHidden) return false;
    const dx = this.root.position.x - ctx.playerX;
    const dz = this.root.position.z - ctx.playerZ;
    const distance = Math.hypot(dx, dz);
    if (distance > this.spec.sightRange * 1.35) return false;
    if (distance < 0.01) return true;
    const forwardX = Math.sin(ctx.playerYaw);
    const forwardZ = Math.cos(ctx.playerYaw);
    const beam = (dx / distance) * forwardX + (dz / distance) * forwardZ;
    if (beam < 0.94) return false;
    return !this.world.segmentBlocked(ctx.playerX, ctx.playerZ, this.root.position.x, this.root.position.z);
  }

  private canHear(ctx: HunterContext): boolean {
    if (ctx.playerNoise <= 0.03) return false;
    const distance = Math.hypot(ctx.playerX - this.root.position.x, ctx.playerZ - this.root.position.z);
    const radius = this.spec.hearingRange * Math.min(1.2, 0.35 + ctx.playerNoise);
    return distance <= radius;
  }

  private catchPlayer(): void {
    if (this.state === 'attack') return;
    this.setState('attack');
    this.onCatch?.(this);
  }

  activate(ctx: HunterContext): void {
    if (this.active) return;
    this.active = true;
    this.root.visible = true;
    this.setState('patrol');
    this.setDestination(this.spec.patrol[0] ?? this.currentRoom);
    void ctx;
  }

  update(dt: number, ctx: HunterContext): void {
    this.elapsed += dt;
    if (ctx.paused) {
      this.mixer.update(0);
      return;
    }
    this.mixer.update(dt);
    const requiredFlag = this.spec.activeFromFlag;
    const shouldBeActive = ctx.aggressive || !requiredFlag || ctx.flags.has(requiredFlag);
    if (!shouldBeActive) {
      if (this.active) {
        this.active = false;
        this.root.visible = false;
        this.setState('dormant');
      }
      this.setWalkVolume(0);
      return;
    }
    if (!this.active) {
      this.activate(ctx);
    }
    this.root.visible = true;
    const distanceToPlayer = Math.hypot(ctx.playerX - this.root.position.x, ctx.playerZ - this.root.position.z);
    const sees = this.canSee(ctx);
    const hears = this.canHear(ctx);
    const lit = this.flashlightOnMe(ctx);

    if (sees) {
      this.lastKnown.set(ctx.playerX, ctx.playerZ);
      this.lostTimer = 0;
      if (this.state !== 'chase' && this.state !== 'attack') this.setState('chase');
    }

    if (lit && this.spec.lightAffinity === 'repel' && this.state !== 'attack') {
      this.setState('retreat');
      this.stateTimer = 1.3;
    } else if (lit && this.spec.lightAffinity === 'attract' && this.state === 'patrol') {
      this.lastKnown.set(ctx.playerX, ctx.playerZ);
      this.setState('investigate');
      this.setDestination(ctx.playerRoom);
    }

    if (this.state === 'attack') {
      this.setWalkVolume(0);
      return;
    }

    if (this.state === 'dormant') {
      this.setState('patrol');
    }

    if (this.state === 'patrol') {
      this.setWalkVolume(0.32);
      if (sees) {
        this.setState('chase');
      } else if (hears) {
        this.lastKnown.set(ctx.playerX, ctx.playerZ);
        this.setState('investigate');
        this.setDestination(ctx.playerRoom);
      } else {
        if (this.pathIndex >= this.path.length) {
          this.stateTimer += dt;
          if (this.stateTimer > 1.3) {
            this.stateTimer = 0;
            this.setDestination(this.choosePatrolRoom());
          }
        }
        const moving = this.moveAlongPath(dt, this.spec.speed * (ctx.aggressive ? 1.25 : 1));
        if (!moving) this.setWalkVolume(0);
        else this.setWalkVolume(0.32);
      }
    } else if (this.state === 'investigate') {
      this.setWalkVolume(0.5);
      const moving = this.moveAlongPath(dt, this.spec.speed * 1.25);
      if (!moving) {
        this.setState('search');
        this.searchTimer = 0;
      }
      if (hears) {
        this.lastKnown.set(ctx.playerX, ctx.playerZ);
        this.setDestination(ctx.playerRoom);
      }
    } else if (this.state === 'chase') {
      this.setWalkVolume(0.72);
      this.repathTimer -= dt;
      if (this.repathTimer <= 0) {
        this.repathTimer = 0.45;
        if (ctx.playerRoom === this.currentRoom) {
          this.path = [{ x: ctx.playerX, z: ctx.playerZ, room: ctx.playerRoom }];
          this.pathIndex = 0;
        } else {
          this.setDestination(ctx.playerRoom, { x: ctx.playerX, z: ctx.playerZ });
        }
      }
      this.moveAlongPath(dt, this.spec.chaseSpeed * (ctx.aggressive ? 1.18 : 1));
      if (ctx.playerHidden) {
        this.lostTimer += dt;
        if (this.spec.checksHiding && distanceToPlayer < 2.4) {
          this.hideSearchTimer += dt;
          if (this.hideSearchTimer > 1.65) this.catchPlayer();
        }
        if (this.lostTimer > 2.4) {
          this.setState('search');
          this.setDestination(ctx.playerRoom);
        }
      } else if (distanceToPlayer < 1.18) {
        this.catchPlayer();
      } else if (!sees) {
        this.lostTimer += dt;
        if (this.lostTimer > 2.7) {
          this.setState('search');
          this.setDestination(ctx.playerRoom);
        }
      } else {
        this.lostTimer = 0;
      }
    } else if (this.state === 'search') {
      this.setWalkVolume(0.42);
      this.searchTimer += dt;
      if (this.searchTimer > 7.5) {
        this.setState('patrol');
        this.setDestination(this.choosePatrolRoom());
      } else {
        if (sees || hears) {
          this.lastKnown.set(ctx.playerX, ctx.playerZ);
          this.setState('chase');
        } else {
          const moving = this.moveAlongPath(dt, this.spec.speed * 1.05);
          if (!moving) {
            // Small head sweep while searching.
            this.yaw += Math.sin(this.searchTimer * 1.4) * dt * 0.8;
            this.root.rotation.y = this.yaw;
          }
          if (ctx.playerHidden && this.spec.checksHiding && distanceToPlayer < 1.8) {
            this.hideSearchTimer += dt;
            if (this.hideSearchTimer > 2.4) this.catchPlayer();
          }
        }
      }
    } else if (this.state === 'retreat') {
      this.setWalkVolume(0.4);
      this.stateTimer -= dt;
      // Back away from the light, then resume patrol.
      const dx = this.root.position.x - ctx.playerX;
      const dz = this.root.position.z - ctx.playerZ;
      const distance = Math.hypot(dx, dz);
      if (distance > 0.01) {
        const speed = this.spec.speed * 1.15;
        const nx = this.root.position.x + (dx / distance) * speed * dt;
        const nz = this.root.position.z + (dz / distance) * speed * dt;
        if (!this.world.isBlocked(nx, nz, 0.28, false, true)) {
          this.root.position.x = nx;
          this.root.position.z = nz;
          this.yaw = Math.atan2(-dx, -dz);
          this.root.rotation.y = this.yaw;
        }
      }
      if (this.stateTimer <= 0) {
        this.setState('patrol');
        this.setDestination(this.choosePatrolRoom());
      }
    }

    const room = this.world.roomAt(this.root.position.x, this.root.position.z);
    if (room) this.currentRoom = room.id;
  }

  private setWalkVolume(volume: number): void {
    if (!this.walkSound) return;
    this.audio.setPositionalVolume(this.walkSound, volume, volume > 0 ? 0.2 : 0.35);
    const walk = this.actions.get('Walk');
    const idle = this.actions.get('Idle');
    if (volume > 0.01) {
      if (walk && !walk.isRunning()) walk.reset().fadeIn(0.15).play();
      this.moving = true;
    } else {
      this.moving = false;
      if (walk?.isRunning()) walk.fadeOut(0.2);
      if (idle && !idle.isRunning() && this.state !== 'attack') idle.reset().fadeIn(0.2).play();
    }
  }

  isVisible(): boolean {
    return this.root.visible;
  }

  getState(): HunterState {
    return this.state;
  }

  getRoom(): string {
    return this.currentRoom;
  }

  getDistanceTo(x: number, z: number): number {
    return Math.hypot(this.root.position.x - x, this.root.position.z - z);
  }

  freeze(): void {
    this.setState('dormant');
    this.active = false;
    this.root.visible = false;
    this.setWalkVolume(0);
  }

  dispose(): void {
    this.stopAudioLoops(0.1);
    this.mixer.stopAllAction();
    this.root.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry.dispose();
    });
    this.root.removeFromParent();
    this.root.clear();
  }
}
