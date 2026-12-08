import * as THREE from 'three';
import type { AudioManager } from '../game/AudioManager';
import type { GameEvents } from '../game/GameEvents';
import type { EnemyId, NightNumber, RoomId, Side } from '../game/types';
import type { MaterialLibrary } from '../world/Materials';
import type { RoomGraph } from '../world/RoomGraph';
import type { Office } from '../office/Office';
import type { SecurityCameraManager } from '../cameras/SecurityCameraManager';
import type { DifficultyManager, EnemyLevels } from '../systems/DifficultyManager';
import { SpatialAudio } from '../audio/SpatialAudio';
import { Enemy } from './Enemy';
import { ENEMY_DEFINITIONS } from './EnemyDefinitions';
import type { AiContext } from './EnemyAI';
import { BarnabyAI } from './Barnaby';
import { MarlowAI } from './Marlow';
import { PepperAI } from './Pepper';
import { VexAI } from './Vex';

export interface EnemyTickParams {
  night: NightNumber;
  clockRemaining: number;
  powerOut: boolean;
  resolveAttack: (enemy: Enemy) => 'killed' | 'blocked';
}

interface EnemyManagerDeps {
  scene: THREE.Scene;
  materials: MaterialLibrary;
  events: GameEvents;
  audio: AudioManager;
  office: Office;
  cameras: SecurityCameraManager;
  difficulty: DifficultyManager;
  graph: RoomGraph;
}

const AI_CLASSES = {
  barnaby: BarnabyAI,
  marlow: MarlowAI,
  pepper: PepperAI,
  vex: VexAI,
};

/**
 * Builds and owns the four animatronics and their independent finite state
 * machines. All shared data the AI may read is passed through one explicit
 * context object, rebuilt each tick from authoritative managers.
 */
export class EnemyManager {
  readonly enemies = {} as Record<EnemyId, Enemy>;
  private readonly deps: EnemyManagerDeps;
  private readonly spatial: SpatialAudio;
  private audioReady = false;
  private frozen = false;
  private ctx: AiContext;

  constructor(deps: EnemyManagerDeps) {
    this.deps = deps;
    this.spatial = new SpatialAudio(deps.audio);
    this.ctx = {
      doors: deps.office.doors,
      lights: deps.office.lights,
      tabletOpen: false,
      watchedRoom: null,
      selectedCamera: 'CAM01',
      clockRemaining: 0,
      powerOut: false,
      night: 1,
      events: deps.events,
      difficulty: deps.difficulty,
      graph: deps.graph,
      rng: Math.random,
      resolveAttack: () => 'blocked',
      onCue: (enemy, cue) => enemy.playCue(cue),
      onSabotage: () => undefined,
      onWarning: () => undefined,
      onVexWarning: () => undefined,
    };
    for (const id of Object.keys(ENEMY_DEFINITIONS) as EnemyId[]) {
      const definition = ENEMY_DEFINITIONS[id];
      const enemy = new Enemy(definition, deps.materials, deps.events);
      const ai = new AI_CLASSES[id](enemy, deps.graph);
      enemy.ai = ai;
      this.enemies[id] = enemy;
      deps.scene.add(enemy.group);
      this.bindContext(enemy);
    }
  }

  private bindContext(enemy: Enemy): void {
    const ctx = this.ctx;
    // Shared callbacks; per-enemy data comes from the enemy argument.
    ctx.onCue = (target, cue) => {
      target.playCue(cue);
    };
    ctx.onWarning = (target, text) => {
      this.deps.events.emit('HINT', { text, duration: 3 });
      // The warning is the character's own mechanical signature, not a generic
      // sting every animatronic shares.
      target.playCue('servo');
      target.speak();
    };
    ctx.onSabotage = (cameraId, seconds) => {
      this.deps.cameras.sabotageCamera(cameraId, seconds);
      this.deps.events.emit('PEPPER_SABOTAGE', { cameraId });
      this.deps.audio.play('static', { volume: 0.25, bus: 'ambient' });
      this.enemies.pepper.speak();
      this.deps.events.emit('HINT', { text: 'The signal cuts out. Something is in the kitchen.', duration: 2.4 });
    };
    ctx.onVexWarning = (target, active) => {
      this.deps.office.setVexAlert(active);
      this.deps.events.emit('VEX_WARNING', { level: target.meter });
      if (active) {
        this.deps.audio.play('alarm', { volume: 0.14, bus: 'effects', rate: 0.72 });
        this.enemies.vex.playCue('groan');
        this.deps.events.emit('HINT', { text: 'A low mechanical growl rolls out of storage. Check CAM 10.', duration: 3.2 });
      }
    };
  }

  reset(levels: EnemyLevels, night: NightNumber): void {
    this.frozen = false;
    this.ctx.night = night;
    let index = 0;
    for (const id of Object.keys(this.enemies) as EnemyId[]) {
      const enemy = this.enemies[id];
      const level = levels[id] ?? 0;
      enemy.reset(level);
      enemy.ai = new AI_CLASSES[id](enemy, this.deps.graph);
      if (level > 0) {
        enemy.setActive(true);
        enemy.wake(6 + index * 2.4 + Math.random() * 3.5);
      } else {
        enemy.setActive(false);
      }
      if (this.audioReady) {
        enemy.attachAudio(this.spatial);
        enemy.setActiveAudio(true);
      }
      index += 1;
    }
  }

  update(dt: number, params: EnemyTickParams): void {
    if (this.frozen) return;
    this.ctx.night = params.night;
    this.ctx.clockRemaining = params.clockRemaining;
    this.ctx.powerOut = params.powerOut;
    this.ctx.resolveAttack = params.resolveAttack;
    this.ctx.tabletOpen = this.deps.office.tablet.isOpen();
    this.ctx.watchedRoom = this.ctx.tabletOpen ? this.deps.cameras.getSelectedRoom() : null;
    this.ctx.selectedCamera = this.deps.cameras.getSelectedId();
    for (const id of Object.keys(this.enemies) as EnemyId[]) {
      const enemy = this.enemies[id];
      if (!enemy.isActive) continue;
      enemy.updateVisuals(dt);
      enemy.ai?.update(dt, this.ctx);
    }
  }

  setAudioReady(): void {
    this.audioReady = true;
    for (const enemy of Object.values(this.enemies)) {
      enemy.attachAudio(this.spatial);
      enemy.setActiveAudio(true);
    }
  }

  stopAudioLoops(fade = 0.2): void {
    for (const enemy of Object.values(this.enemies)) enemy.stopAudioLoops(fade);
  }

  setFrozen(frozen: boolean): void {
    this.frozen = frozen;
    for (const enemy of Object.values(this.enemies)) {
      enemy.setActiveAudio(!frozen);
    }
  }

  isFrozen(): boolean {
    return this.frozen;
  }

  getEnemy(id: EnemyId): Enemy | undefined {
    return this.enemies[id];
  }

  getActive(): Enemy[] {
    return Object.values(this.enemies).filter((enemy) => enemy.isActive);
  }

  getSnapshots(): ReturnType<Enemy['snapshot']>[] {
    return Object.values(this.enemies).map((enemy) => enemy.snapshot());
  }

  getDoorsForDebug(): Record<Side, string> {
    return {
      left: this.deps.office.doors.left.state,
      right: this.deps.office.doors.right.state,
    };
  }

  getRooms(): Record<EnemyId, RoomId> {
    const out = {} as Record<EnemyId, RoomId>;
    for (const id of Object.keys(this.enemies) as EnemyId[]) out[id] = this.enemies[id].currentRoom;
    return out;
  }

  dispose(): void {
    for (const enemy of Object.values(this.enemies)) enemy.dispose();
  }
}
