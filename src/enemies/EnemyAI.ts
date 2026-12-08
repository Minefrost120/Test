import * as THREE from 'three';
import type { CameraId, RoomId, Side } from '../game/types';
import type { GameEvents } from '../game/GameEvents';
import type { DifficultyManager } from '../systems/DifficultyManager';
import { ROOMS } from '../world/Room';
import type { RoomGraph } from '../world/RoomGraph';
import type { Enemy } from './Enemy';
import { EnemyPathfinding } from './EnemyPathfinding';

export interface DoorPort {
  isBlocking(): boolean;
  isClosed(): boolean;
}

export interface LightPort {
  isOn(): boolean;
}

export interface AiContext {
  doors: Record<Side, DoorPort>;
  lights: Record<Side, LightPort>;
  tabletOpen: boolean;
  watchedRoom: RoomId | null;
  selectedCamera: CameraId;
  clockRemaining: number;
  powerOut: boolean;
  night: number;
  events: GameEvents;
  difficulty: DifficultyManager;
  graph: RoomGraph;
  rng: () => number;
  resolveAttack: (enemy: Enemy) => 'killed' | 'blocked';
  onCue: (enemy: Enemy, cue: 'servo' | 'step' | 'groan' | 'clang' | 'screech') => void;
  onSabotage: (cameraId: CameraId, seconds: number) => void;
  onWarning: (enemy: Enemy, text: string) => void;
  onVexWarning: (enemy: Enemy, active: boolean) => void;
}

/**
 * Explicit finite state machine shared by all animatronics.
 *
 * IDLE -> WATCHING -> MOVING -> WAITING -> (APPROACHING -> AT_DOOR -> ATTACKING)
 *              ^                        \
 *              +--------- RETREATING <---+
 *
 * Only graph-legal moves are ever committed. Characters never enter the office;
 * they attack from the corner outside the security door.
 */
export class EnemyAI {
  protected ctx: AiContext | null = null;
  protected pathfinder: EnemyPathfinding;
  protected timer = 0;
  protected attackTimer = 0;
  protected transit = 0;
  protected lastRoom: RoomId | null = null;
  protected retreatDest: RoomId | null = null;
  protected retreatDone = false;
  protected approachT = 0;
  protected approachDuration = 1.6;
  protected approachFrom = new THREE.Vector3();
  protected approachTo = new THREE.Vector3();
  protected targetRoom: RoomId | null = null;
  protected transitApplied = false;
  protected spokeAtDoor = false;

  constructor(protected enemy: Enemy, protected graph: RoomGraph) {
    this.pathfinder = new EnemyPathfinding(graph);
  }

  update(dt: number, ctx: AiContext): void {
    if (!this.enemy.isActive) return;
    this.ctx = ctx;
    if (this.enemy.state === 'JUMPSCARE') return;
    if (ctx.powerOut) {
      this.enemy.play('Idle');
      this.enemy.movementCooldown = 0;
      return;
    }
    this.specialUpdate(dt);
    switch (this.enemy.state) {
      case 'IDLE':
        this.updateIdle(dt);
        break;
      case 'WATCHING':
        this.updateWatching(dt);
        break;
      case 'MOVING':
        this.updateMoving(dt);
        break;
      case 'WAITING':
        this.updateWaiting(dt);
        break;
      case 'APPROACHING':
        this.updateApproaching(dt);
        break;
      case 'AT_DOOR':
        this.updateAtDoor(dt);
        break;
      case 'ATTACKING':
        this.updateAttacking(dt);
        break;
      case 'RETREATING':
        this.updateRetreating(dt);
        break;
      default:
        break;
    }
  }

  private updateIdle(dt: number): void {
    this.enemy.play('Idle');
    this.enemy.movementCooldown = Math.max(0, this.enemy.movementCooldown - dt);
    if (this.enemy.movementCooldown <= 0) {
      this.enterWatching(2.2 + this.rng() * 2.6);
    }
  }

  private updateWatching(dt: number): void {
    const watched = this.isCurrentlyWatched();
    this.enemy.play(watched ? 'Stare' : 'LookAround');
    this.timer -= dt;
    this.enemy.movementCooldown = this.timer;
    if (this.timer <= 0) this.decide();
  }

  private updateMoving(dt: number): void {
    this.transit += dt;
    const duration = 1.15;
    if (this.transit > 0.3) this.enemy.setVisible(false);
    if (!this.transitApplied && this.transit > 0.55 && this.targetRoom) {
      this.enemy.enterRoom(this.targetRoom);
      this.enemy.setVisible(false);
      this.transitApplied = true;
    }
    if (this.transit >= duration) {
      let movedTo: RoomId | null = null;
      if (this.targetRoom) {
        movedTo = this.targetRoom;
        this.enemy.setVisible(true);
        this.ctx?.events.emit('ENEMY_MOVED', {
          enemyId: this.enemy.def.id,
          from: this.lastRoom ?? this.enemy.currentRoom,
          to: movedTo,
        });
        this.enemy.lastMovementTime = performance.now() / 1000;
        this.ctx?.onCue(this.enemy, this.enemy.def.movementCue);
      }
      this.targetRoom = null;
      this.transit = 0;
      this.transitApplied = false;
      this.enemy.setState('WAITING');
      this.enterWaiting(1.2 + this.rng() * 2.2);
      if (movedTo) this.onArrivedInRoom(movedTo);
    }
  }

  private updateWaiting(dt: number): void {
    this.enemy.play('Idle');
    this.timer -= dt;
    this.enemy.movementCooldown = this.timer;
    if (this.timer <= 0) this.decide();
  }

  private updateApproaching(dt: number): void {
    this.enemy.play('Walk');
    const ctx = this.ctx;
    if (!ctx) return;
    if (ctx.doors[this.enemy.def.side].isBlocking()) {
      this.retreat('door closed mid-approach', true);
      return;
    }
    if (this.enemy.def.lightDeterrent && ctx.lights[this.enemy.def.side].isOn()) {
      this.retreat('light deterrent', true);
      return;
    }
    this.approachT = Math.min(this.approachDuration, this.approachT + dt);
    const t = Math.min(1, this.approachT / this.approachDuration);
    this.enemy.group.position.lerpVectors(this.approachFrom, this.approachTo, t);
    this.enemy.faceToward(0, 1.4, 1.4);
    if (this.attackTimer <= 0) this.enemy.attackProgress = t;
    if (t >= 1) {
      this.enemy.setDoorPosition();
      this.enemy.setState('AT_DOOR');
      this.enemy.attackProgress = 0;
      this.attackTimer = ctx.difficulty.attackWindowFor(
        this.enemy.def.id,
        1 + (this.rng() * 2 - 1) * 0.18,
      );
      this.enemy.movementCooldown = this.attackTimer;
      this.spokeAtDoor = true;
      ctx.events.emit('ENEMY_AT_DOOR', {
        enemyId: this.enemy.def.id,
        side: this.enemy.def.side,
        room: this.enemy.currentRoom,
      });
      ctx.onWarning(this.enemy, this.enemy.def.warningLine);
      ctx.onCue(this.enemy, 'screech');
    }
  }

  protected updateAtDoor(dt: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const side = this.enemy.def.side;
    this.enemy.faceToward(0, 1.4, 1.4);
    if (ctx.doors[side].isBlocking()) {
      this.retreat('defended by door', true);
      return;
    }
    if (this.enemy.def.lightDeterrent && ctx.lights[side].isOn()) {
      this.retreat('deterred by hallway light', true);
      return;
    }
    this.enemy.play('Stare');
    this.attackTimer -= dt;
    const window = Math.max(0.001, ctx.difficulty.attackWindowFor(this.enemy.def.id));
    this.enemy.attackProgress = Math.min(1, Math.max(0, 1 - this.attackTimer / window));
    if (this.attackTimer <= 0) {
      this.enterAttacking();
    }
  }

  private updateAttacking(dt: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    this.attackTimer -= dt;
    if (this.attackTimer > 0) return;
    const outcome = ctx.resolveAttack(this.enemy);
    if (outcome === 'blocked') {
      ctx.events.emit('ATTACK_BLOCKED', {
        enemyId: this.enemy.def.id,
        side: this.enemy.def.side,
      });
      this.retreat('attack blocked', true);
      return;
    }
    this.enemy.setState('JUMPSCARE');
    this.enemy.play('Jumpscare', 0.08);
    ctx.events.emit('JUMPSCARE_STARTED', { enemyId: this.enemy.def.id });
  }

  private updateRetreating(dt: number): void {
    this.transit += dt;
    if (this.transit > 0.2) this.enemy.setVisible(false);
    if (this.transit > 0.45 && !this.transitApplied) {
      this.transitApplied = true;
      if (this.retreatDest) this.enemy.enterRoom(this.retreatDest);
    }
    if (this.transit >= 1.0 && !this.retreatDone) {
      this.retreatDone = true;
      this.enemy.setVisible(true);
      this.enemy.setState('WAITING');
      this.attackTimer = 0;
      this.enemy.attackProgress = 0;
      this.enterWaiting(this.retreatCooldown());
    }
  }

  protected decide(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    if (!this.canStartMove()) {
      this.enterWatching(Math.max(1.4, this.movementInterval() * 0.45));
      return;
    }
    if (this.enemy.currentRoom === this.enemy.def.approachRoom) {
      this.tryApproach();
      return;
    }
    const next = this.pathfinder.chooseNext({
      current: this.enemy.currentRoom,
      target: this.enemy.def.approachRoom,
      route: this.enemy.route,
      previous: this.lastRoom,
      rng: ctx.rng,
    });
    if (!next) {
      this.enterWatching(2.5);
      return;
    }
    this.beginMove(next);
  }

  protected beginMove(next: RoomId): void {
    this.lastRoom = this.enemy.currentRoom;
    this.targetRoom = next;
    this.transit = 0;
    this.transitApplied = false;
    this.enemy.targetRoom = next;
    this.enemy.setState('MOVING');
    this.enemy.play('Walk');
  }

  protected tryApproach(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const side = this.enemy.def.side;
    if (ctx.doors[side].isBlocking()) {
      this.retreat('door already closed', true);
      return;
    }
    if (this.enemy.def.lightDeterrent && ctx.lights[side].isOn()) {
      this.retreat('light deterrent', true);
      return;
    }
    const room = ROOMS[this.enemy.def.approachRoom];
    if (!room.doorStep) return;
    this.approachFrom.copy(this.enemy.group.position);
    this.approachTo.set(room.doorStep.x, room.doorStep.y, room.doorStep.z);
    this.approachDuration = Math.max(0.9, this.approachFrom.distanceTo(this.approachTo) / 1.1);
    this.approachT = 0;
    this.enemy.setState('APPROACHING');
    this.enemy.play('Walk', 0.2);
    ctx.onCue(this.enemy, this.enemy.def.movementCue);
  }

  protected enterAttacking(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    this.enemy.setState('ATTACKING');
    this.enemy.play('Attack', 0.08);
    this.attackTimer = 0.5;
    this.enemy.attackProgress = 1;
    ctx.events.emit('ENEMY_ATTACKING', {
      enemyId: this.enemy.def.id,
      side: this.enemy.def.side,
    });
  }

  protected retreat(reason: string, fromDoor: boolean): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const destination =
      this.pathfinder.farthestFrom(this.enemy.currentRoom, this.enemy.def.approachRoom) ??
      this.lastRoom;
    this.retreatDest = destination;
    this.retreatDone = false;
    this.transitApplied = false;
    this.transit = 0;
    this.attackTimer = 0;
    this.enemy.attackProgress = 0;
    this.enemy.setState('RETREATING');
    this.enemy.play('Retreat', 0.2);
    this.spokeAtDoor = false;
    ctx.events.emit('ENEMY_RETREATED', {
      enemyId: this.enemy.def.id,
      room: this.enemy.currentRoom,
      reason,
    });
    if (fromDoor) this.onDefended(reason);
    ctx.onCue(this.enemy, 'servo');
  }

  protected enterWatching(seconds: number): void {
    this.enemy.setState('WATCHING');
    this.timer = Math.max(0.2, seconds);
    this.enemy.movementCooldown = this.timer;
  }

  protected enterWaiting(seconds: number): void {
    this.enemy.setState('WAITING');
    this.timer = Math.max(0.2, seconds);
    this.enemy.movementCooldown = this.timer;
  }

  protected isCurrentlyWatched(): boolean {
    return Boolean(
      this.ctx &&
        this.ctx.tabletOpen &&
        this.ctx.watchedRoom !== null &&
        this.ctx.watchedRoom === this.enemy.currentRoom,
    );
  }

  protected canStartMove(): boolean {
    if (this.isCurrentlyWatched() && this.enemy.def.avoidsObservation) return false;
    return true;
  }

  protected movementInterval(): number {
    if (!this.ctx) return 6;
    const jitter =
      1 + (this.ctx.rng() * 2 - 1) * this.ctx.difficulty.jitterAmount(this.enemy.def.id);
    const base = this.ctx.difficulty.intervalFor(this.enemy.def.id, jitter);
    return base * this.intervalMultiplier();
  }

  protected intervalMultiplier(): number {
    return 1;
  }

  protected retreatCooldown(): number {
    const level = this.enemy.aggression / 20;
    return (6.5 + this.rng() * 5) * (1 - level * 0.3);
  }

  protected rng(): number {
    return this.ctx ? this.ctx.rng() : Math.random();
  }

  protected specialUpdate(_dt: number): void {
    /* subclass hook */
  }

  protected onArrivedInRoom(_room: RoomId): void {
    /* subclass hook */
  }

  protected onDefended(_reason: string): void {
    /* subclass hook */
  }

  /** Used by Vex after his warning sequence. */
  protected forceAttack(): void {
    if (this.enemy.state === 'AT_DOOR') this.enterAttacking();
  }

  getState(): string {
    return this.enemy.state;
  }
}
