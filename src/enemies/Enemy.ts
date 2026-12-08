import * as THREE from 'three';
import type { EnemyId, EnemyRuntimeSnapshot, EnemyState, RoomId, Side } from '../game/types';
import { ROOMS } from '../world/Room';
import type { AnimatronicModel } from './AnimatronicBuilder';
import { buildAnimatronic } from './AnimatronicBuilder';
import type { MaterialLibrary } from '../world/Materials';
import type { EnemyDefinition } from './EnemyDefinitions';
import type { EnemyAI } from './EnemyAI';
import type { SpatialAudio } from '../audio/SpatialAudio';
import { CHARACTER_AUDIO, getCharacterVoiceIds, nextVoiceDelay, type CharacterAudioProfile } from '../audio/CharacterAudio';
import type { GameEvents } from '../game/GameEvents';

const LOOPING_ANIMATIONS = new Set(['Idle', 'Walk', 'LookAround', 'Stare', 'Retreat']);

/**
 * Runtime animatronic: owns its model, mixer, spatial sound and state fields.
 * Decision-making lives in EnemyAI; this class never changes its own room.
 */
export class Enemy {
  readonly def: EnemyDefinition;

  get id(): EnemyDefinition['id'] {
    return this.def.id;
  }

  get name(): string {
    return this.def.name;
  }
  readonly group = new THREE.Group();
  readonly model: AnimatronicModel;
  readonly mixer: THREE.AnimationMixer;
  readonly actions = new Map<string, THREE.AnimationAction>();

  currentRoom: RoomId;
  targetRoom: RoomId;
  state: EnemyState = 'IDLE';
  aggression = 0;
  movementCooldown = 0;
  attackProgress = 0;
  route: RoomId[];
  lastMovementTime = 0;
  difficulty = 0;
  isActive = false;
  meter = 0;
  ai: EnemyAI | null = null;

  private currentAction: THREE.AnimationAction | null = null;
  private currentActionName = '';
  private standIndex = 0;
  private footstep: THREE.PositionalAudio | null = null;
  private breath: THREE.PositionalAudio | null = null;
  private spatial: SpatialAudio | null = null;
  private profile: CharacterAudioProfile;
  private facing = 0;
  private targetFacing = 0;
  private activeAudio = false;
  private stepTimer = 0;
  private headTimer = 4;
  private voiceTimer: number;
  private voiceIndex = 0;

  constructor(
    def: EnemyDefinition,
    materials: MaterialLibrary,
    private readonly events: GameEvents,
  ) {
    this.def = def;
    this.profile = CHARACTER_AUDIO[def.id];
    this.voiceTimer = nextVoiceDelay(this.profile) * 0.6;
    this.currentRoom = def.startRoom;
    this.targetRoom = def.startRoom;
    this.route = [...def.route];
    this.model = buildAnimatronic(materials, def.model);
    this.group.name = `enemy-${def.id}`;
    this.group.add(this.model.root);
    this.mixer = new THREE.AnimationMixer(this.model.root);
    for (const clip of this.model.clips) {
      const action = this.mixer.clipAction(clip);
      const looping = LOOPING_ANIMATIONS.has(clip.name);
      action.setLoop(looping ? THREE.LoopRepeat : THREE.LoopOnce, looping ? Infinity : 1);
      action.clampWhenFinished = !looping;
      this.actions.set(clip.name, action);
    }
    this.play('Idle', 0);
    this.placeAtStart();
  }

  private placeAtStart(): void {
    const room = ROOMS[this.currentRoom];
    const point = room.standPoints[0];
    this.group.position.set(point.x, point.y, point.z);
    this.faceToward(room.camera.position.x, room.camera.position.y, room.camera.position.z, true);
  }

  /** Only EnemyAI is allowed to request state transitions. */
  setState(next: EnemyState): void {
    if (this.state === next) return;
    const from = this.state;
    this.state = next;
    this.events.emit('ENEMY_STATE_CHANGED', { enemyId: this.def.id, from, to: next });
  }

  setActive(active: boolean): void {
    this.isActive = active;
    this.group.visible = active;
    if (!active) {
      this.setFootsteps(false);
      if (this.breath?.isPlaying) this.breath.pause();
    } else if (this.activeAudio && this.breath && !this.breath.isPlaying) {
      this.breath.play();
    }
  }

  reset(level: number): void {
    this.aggression = level;
    this.difficulty = level;
    this.state = 'IDLE';
    this.currentRoom = this.def.startRoom;
    this.targetRoom = this.def.startRoom;
    this.meter = 0;
    this.attackProgress = 0;
    this.movementCooldown = 0;
    this.lastMovementTime = 0;
    this.standIndex = 0;
    this.stepTimer = 0;
    this.headTimer = 4 + Math.random() * 4;
    this.voiceTimer = nextVoiceDelay(this.profile) * 0.6;
    this.isActive = level > 0;
    this.group.visible = this.isActive;
    this.play('Idle', 0);
    this.mixer.setTime(0);
    const room = ROOMS[this.currentRoom];
    const point = room.standPoints[0];
    this.group.position.set(point.x, point.y, point.z);
    this.faceToward(room.camera.position.x, room.camera.position.y, room.camera.position.z, true);
    if (!this.isActive) this.setFootsteps(false);
  }

  /**
   * Places the enemy at a room stand point. Used only by the AI manager after
   * a legal graph move has been decided.
   */
  enterRoom(room: RoomId): void {
    this.currentRoom = room;
    const definition = ROOMS[room];
    const point = definition.standPoints[this.standIndex % definition.standPoints.length];
    this.standIndex += 1;
    this.group.position.set(point.x, point.y, point.z);
    if (definition.isApproach) {
      this.faceToward(0, 1.4, 1.0, true);
    } else {
      this.faceToward(
        definition.camera.position.x,
        definition.camera.position.y - 1.1,
        definition.camera.position.z,
        true,
      );
    }
  }

  setDoorPosition(): void {
    const room = ROOMS[this.def.approachRoom];
    if (!room.doorStep) return;
    this.group.position.set(room.doorStep.x, room.doorStep.y, room.doorStep.z);
    this.faceToward(0, 1.5, 1.6, true);
  }

  moveTo(x: number, y: number, z: number, faceX = 0, faceZ = 1.2): void {
    this.group.position.set(x, y, z);
    this.faceToward(faceX, 1.4, faceZ);
  }

  faceToward(x: number, _y: number, z: number, immediate = false): void {
    const dx = x - this.group.position.x;
    const dz = z - this.group.position.z;
    if (Math.abs(dx) < 0.0001 && Math.abs(dz) < 0.0001) return;
    const target = Math.atan2(dx, dz);
    if (immediate) {
      this.facing = target;
      this.targetFacing = target;
      this.group.rotation.y = target;
    } else {
      this.targetFacing = target;
    }
  }

  setVisible(visible: boolean): void {
    this.group.visible = visible && this.isActive;
  }

  play(name: string, fade = 0.24): void {
    if (name === 'Attack' && this.spatial && this.activeAudio) {
      this.spatial.playOnce(
        this.group,
        this.profile.attack,
        { volume: 0.7, refDistance: 2.2, rolloff: 1.3, rate: 0.94 + Math.random() * 0.12 },
        0,
        'attack',
      );
    } else if (name === 'Retreat' && this.spatial && this.activeAudio) {
      this.spatial.playOnce(
        this.group,
        this.profile.servo,
        { volume: 0.4, refDistance: 2.4, rolloff: 1.4, rate: 0.72 },
        0,
        'retreat',
      );
    }
    if (this.currentActionName === name) return;
    const next = this.actions.get(name);
    if (!next) return;
    const previous = this.currentAction;
    next.reset();
    next.setEffectiveWeight(1);
    next.setEffectiveTimeScale(1);
    next.enabled = true;
    next.fadeIn(fade);
    next.play();
    if (previous && previous !== next) previous.fadeOut(fade);
    this.currentAction = next;
    this.currentActionName = name;
  }

  updateVisuals(dt: number): void {
    this.mixer.update(dt);
    if (this.breath) {
      const shouldPlay = this.group.visible && this.activeAudio;
      if (shouldPlay && !this.breath.isPlaying) this.breath.play();
      else if (!shouldPlay && this.breath.isPlaying) this.breath.pause();
    }
    // Smooth body turn toward the current look target.
    let delta = this.targetFacing - this.facing;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    if (Math.abs(delta) > 0.0005) {
      this.facing += delta * Math.min(1, dt * 4.5);
      this.group.rotation.y = this.facing;
    }
    const moving =
      this.state === 'MOVING' ||
      this.state === 'APPROACHING' ||
      this.state === 'RETREATING';
    this.setFootsteps(moving && this.group.visible);

    if (!this.activeAudio || !this.group.visible) return;
    if (moving) {
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.spatial?.playOnce(
          this.group,
          this.profile.step,
          {
            volume: this.profile.walkVolume * 1.15,
            refDistance: 2.6,
            rolloff: 1.5,
            maxDistance: 28,
            rate: 0.92 + Math.random() * 0.16,
          },
          0,
          'identity-step',
        );
        this.stepTimer = this.profile.stepInterval * (1 + (Math.random() * 2 - 1) * this.profile.stepJitter);
      }
    } else {
      this.headTimer -= dt;
      if (this.headTimer <= 0) {
        this.headTimer = 5 + Math.random() * 9;
        this.spatial?.playOnce(
          this.group,
          this.profile.servo,
          {
            volume: this.profile.walkVolume * 0.32,
            refDistance: 2.2,
            rolloff: 1.4,
            rate: 0.8 + Math.random() * 0.4,
          },
          0,
          'identity-servo',
        );
      }
    }

    this.voiceTimer -= dt;
    if (this.voiceTimer <= 0) {
      this.voiceTimer = nextVoiceDelay(this.profile);
      if (Math.random() < this.profile.voiceChance) this.speak();
    }
  }

  /** Sparse, positional character vocalisation. Never a conversation. */
  speak(): void {
    if (!this.spatial || !this.activeAudio || !this.group.visible) return;
    const ids = getCharacterVoiceIds(this.def.id);
    if (ids.length === 0) return;
    const id = ids[this.voiceIndex % ids.length];
    this.voiceIndex += 1;
    this.spatial.playVoice(this.group, id, {
      volume: this.profile.voiceVolume,
      rate: this.profile.voiceRate,
      refDistance: 2.5,
      rolloff: 1.45,
      maxDistance: 30,
    });
  }

  attachAudio(spatial: SpatialAudio): void {
    this.spatial = spatial;
    if (this.footstep) return;
    const loop = spatial.attachLoop(this.group, this.profile.walkLoop, {
      volume: this.profile.walkVolume * 0.42,
      refDistance: 2.7,
      rolloff: 1.5,
      maxDistance: 28,
    });
    if (loop) {
      loop.position.set(0, 1.25, 0);
      this.footstep = loop;
    }
    this.breath = spatial.attachLoop(this.group, this.profile.breath, {
      volume: this.profile.breathVolume,
      refDistance: 3.1,
      rolloff: 1.4,
      maxDistance: 26,
    });
    if (this.breath) {
      this.breath.position.set(0, 1.95, 0);
      if (this.activeAudio) this.breath.play();
    }
  }

  setActiveAudio(active: boolean): void {
    this.activeAudio = active;
    if (!active) {
      this.setFootsteps(false);
      if (this.breath?.isPlaying) this.breath.pause();
    } else if (this.breath && this.isActive && this.group.visible && !this.breath.isPlaying) {
      this.breath.play();
    }
  }

  private setFootsteps(playing: boolean): void {
    if (!this.footstep) return;
    if (!this.activeAudio) return;
    if (playing && !this.footstep.isPlaying) {
      this.footstep.play();
    } else if (!playing && this.footstep.isPlaying) {
      this.footstep.pause();
    }
  }

  playCue(cue: 'servo' | 'step' | 'groan' | 'clang' | 'screech'): void {
    if (!this.spatial || !this.activeAudio) return;
    if (cue === 'step') {
      this.spatial.playOnce(
        this.group,
        this.profile.step,
        { volume: this.profile.walkVolume * 1.1, refDistance: 2.6, rolloff: 1.5, rate: 0.94 + Math.random() * 0.12 },
        0.28,
        'cue-step',
      );
      return;
    }
    const map = {
      servo: this.profile.servo,
      groan: 'metalGroan',
      clang: 'ventClang',
      screech: this.profile.servo,
    } as const;
    this.spatial.playOnce(
      this.group,
      map[cue],
      { volume: 0.48, refDistance: 2.4, rolloff: 1.3, rate: 0.9 + Math.random() * 0.2 },
      0.5,
      cue,
    );
  }

  wake(delay = 0): void {
    this.movementCooldown = delay;
  }

  snapshot(): EnemyRuntimeSnapshot {
    return {
      id: this.def.id as EnemyId,
      name: this.def.name,
      room: this.currentRoom,
      state: this.state,
      aggression: this.aggression,
      cooldown: this.movementCooldown,
      attackProgress: this.attackProgress,
      isActive: this.isActive,
      meter: this.def.hasMeter ? this.meter : undefined,
    };
  }

  dispose(): void {
    this.stopAudio();
    this.mixer.stopAllAction();
    this.group.removeFromParent();
    this.group.traverse((child) => {
      if (child instanceof THREE.Mesh) child.geometry.dispose();
    });
    this.actions.clear();
  }

  /** Stop positional loops while keeping the spatial helper for a later reattach. */
  stopAudioLoops(fade = 0.2): void {
    if (!this.spatial) return;
    this.spatial.detach(this.group, this.footstep, fade);
    this.spatial.detach(this.group, this.breath, fade);
    this.footstep = null;
    this.breath = null;
  }

  private stopAudio(): void {
    this.stopAudioLoops(0);
    this.spatial = null;
  }
}
