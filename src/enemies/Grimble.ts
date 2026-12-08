import * as THREE from 'three';
import type { CameraId, GrimbleStage, VentStatus } from '../game/types';
import type { AudioManager } from '../game/AudioManager';
import type { GameEvents } from '../game/GameEvents';
import type { MaterialLibrary } from '../world/Materials';
import { SpatialAudio } from '../audio/SpatialAudio';
import { getAnimatronicVoiceClipIds } from '../audio/VoiceLibrary';
import { VentAI } from '../systems/VentAI';

export interface GrimbleDeps {
  scene: THREE.Scene;
  materials: MaterialLibrary;
  events: GameEvents;
  audio: AudioManager;
  onAttack: () => void;
}

export interface GrimbleContext {
  sealed: boolean;
  powerOut: boolean;
  tabletOpen: boolean;
  watchedCamera: CameraId;
}

interface StagePose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  scale: number;
}

const STAGE_POSES: Record<Exclude<GrimbleStage, 'dormant' | 'retreat'>, StagePose> = {
  kitchen: { x: 13.2, y: 4.12, z: -13.3, yaw: Math.PI / 2, pitch: 0, scale: 0.72 },
  junction: { x: 9.55, y: 4.12, z: -8.6, yaw: Math.PI / 2, pitch: 0, scale: 0.72 },
  approach: { x: 0.72, y: 3.05, z: -0.96, yaw: Math.PI / 2, pitch: 0, scale: 0.76 },
  grille: { x: 0.28, y: 2.62, z: -0.8, yaw: 0, pitch: 0.5, scale: 0.72 },
  breach: { x: 0, y: 1.02, z: 1.3, yaw: 0, pitch: 0, scale: 1.35 },
};

const LOOPING = new Set(['Crawl', 'Idle', 'Look', 'Reach', 'Retreat']);

/**
 * Grimble the Mole: an original fifth character that lives in the ventilation
 * network rather than the room graph. His model is a fully rigged procedural
 * creature, and every position in this class corresponds to real duct geometry
 * so the three vent feeds show the same body the office hears above it.
 */
export class Grimble {
  readonly group = new THREE.Group();
  readonly model: THREE.Group;
  readonly mixer: THREE.AnimationMixer;
  readonly actions = new Map<string, THREE.AnimationAction>();
  readonly ai = new VentAI();
  readonly id = 'grimble' as const;
  readonly name = 'Grimble';
  readonly title = 'GRIMBLE THE MOLE';

  private readonly deps: GrimbleDeps;
  private readonly spatial: SpatialAudio;
  private currentAction: THREE.AnimationAction | null = null;
  private currentActionName = '';
  private scrapes: THREE.PositionalAudio | null = null;
  private breath: THREE.PositionalAudio | null = null;
  private rattle: THREE.PositionalAudio | null = null;
  private crawl: THREE.PositionalAudio | null = null;
  private warningPlayed = false;
  private voiceTimer = 18;
  private voiceIndex = 0;
  private audioReady = false;
  private activeAudio = true;
  private frozen = false;
  private elapsed = 0;
  private sfxTimer = 2;
  private scratchTimer = 0;
  private introductionShown = false;
  private retreatFrom: GrimbleStage = 'kitchen';
  private lastStage: GrimbleStage = 'dormant';
  private level = 0;
  private night = 1;

  constructor(deps: GrimbleDeps) {
    this.deps = deps;
    this.spatial = new SpatialAudio(deps.audio);
    this.group.name = 'grimble';
    this.group.rotation.order = 'YXZ';
    const built = buildGrimbleModel(deps.materials);
    this.model = built.root;
    this.group.add(this.model);
    this.mixer = new THREE.AnimationMixer(this.model);
    for (const clip of built.clips) {
      const action = this.mixer.clipAction(clip);
      const looping = LOOPING.has(clip.name);
      action.setLoop(looping ? THREE.LoopRepeat : THREE.LoopOnce, looping ? Infinity : 1);
      action.clampWhenFinished = !looping;
      this.actions.set(clip.name, action);
    }
    this.play('Idle', 0);
    this.group.visible = false;
    deps.scene.add(this.group);
  }

  reset(level: number, night: number): void {
    this.level = level;
    this.night = night;
    this.ai.reset(level, night);
    this.introductionShown = false;
    this.retreatFrom = 'kitchen';
    this.lastStage = this.ai.stage;
    this.sfxTimer = 2.5;
    this.scratchTimer = 0;
    this.warningPlayed = false;
    this.voiceTimer = 16 + Math.random() * 12;
    this.frozen = false;
    this.activeAudio = true;
    this.mixer.setTime(0);
    this.placeAtPose(this.poseFor(this.ai.stage), true);
    this.group.visible = level > 0;
    this.play('Idle', 0);
    if (!this.audioReady) return;
    this.ensureAudio();
    this.attachAudioLoops();
    this.setLoopState(level > 0);
    if (level > 0) {
      this.deps.audio.play('ventClang', { volume: 0.22, rate: 0.8, bus: 'ambient' });
    }
  }

  update(dt: number, ctx: GrimbleContext): void {
    if (this.frozen || this.ai.isDormant()) {
      this.group.visible = false;
      this.setLoopState(false);
      this.mixer.update(dt);
      return;
    }
    this.elapsed += dt;
    this.group.visible = true;
    const result = this.ai.update(dt, { sealed: ctx.sealed, powerOut: ctx.powerOut });
    this.updatePlacement();
    this.updateAnimation(dt, ctx);
    this.mixer.update(dt);
    this.updateAudio(dt, ctx);

    if (result.stageChanged) {
      this.onStageChanged(ctx);
    }
    if (result.defended) {
      this.deps.events.emit('VENT_DEFENDED', { stage: this.ai.stage });
      this.deps.events.emit('HINT', {
        text: 'The shutter holds. Grimble drags himself back into the duct.',
        duration: 3.2,
      });
      this.deps.audio.play('ventClang', { volume: 0.55, rate: 0.7, bus: 'effects' });
    }
    if (result.attacked) {
      this.play('Jumpscare', 0.05);
      // The jumpscare pipeline owns the scream so it is timed to the lunge.
      this.deps.events.emit('VENT_ATTACK', { stage: this.ai.stage });
      this.deps.onAttack();
    }
  }

  getStatus(sealed: boolean): VentStatus {
    return this.ai.status(sealed);
  }

  getStage(): GrimbleStage {
    return this.ai.stage;
  }

  getLevel(): number {
    return this.level;
  }

  setAudioReady(): void {
    this.audioReady = true;
    this.ensureAudio();
    this.attachAudioLoops();
    this.setLoopState(this.ai.isDormant() === false && !this.frozen);
  }

  setActiveAudio(active: boolean): void {
    this.activeAudio = active;
    if (!active) {
      if (this.scrapes?.isPlaying) this.scrapes.pause();
      if (this.breath?.isPlaying) this.breath.pause();
      if (this.rattle?.isPlaying) this.rattle.pause();
      if (this.crawl?.isPlaying) this.crawl.pause();
    } else {
      this.setLoopState(!this.frozen && !this.ai.isDormant());
    }
  }

  setFrozen(frozen: boolean): void {
    this.frozen = frozen;
    if (frozen) this.setLoopState(false);
  }

  setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  /** Jumpscare actor interface. */
  play(name: string, fade = 0.2): void {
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
  }

  forceStage(stage: GrimbleStage): void {
    this.ai.forceStage(stage);
    this.lastStage = stage;
    this.retreatFrom = stage;
    this.warningPlayed = false;
    this.group.visible = stage !== 'dormant';
    this.placeAtPose(this.poseFor(stage), true);
    this.play(stage === 'breach' ? 'Drop' : stage === 'grille' ? 'Look' : 'Idle', 0.12);
  }

  private poseFor(stage: GrimbleStage): StagePose {
    if (stage === 'retreat' || stage === 'dormant') {
      return STAGE_POSES.kitchen;
    }
    return STAGE_POSES[stage];
  }

  private updatePlacement(): void {
    if (this.ai.stage === 'retreat') {
      this.retreatFrom = this.lastStage;
      const from = this.poseFor(this.retreatFrom === 'retreat' ? 'kitchen' : this.retreatFrom);
      const to = STAGE_POSES.kitchen;
      const t = easeInOut(this.ai.retreatProgress);
      this.applyPose(lerpPose(from, to, t));
      return;
    }
    if (this.ai.moving) {
      const from = this.poseFor(this.ai.movingFrom);
      const to = this.poseFor(this.ai.movingTo);
      const t = easeInOut(this.ai.moveProgress);
      this.applyPose(lerpPose(from, to, t));
      return;
    }
    // Do not advance lastStage here: onStageChanged() needs the previous pose
    // to know when a real transition enters the office grille.
    this.applyPose(this.poseFor(this.ai.stage));
  }

  private applyPose(pose: StagePose): void {
    this.group.position.set(pose.x, pose.y, pose.z);
    this.group.rotation.y = pose.yaw;
    this.group.rotation.x = pose.pitch;
    this.group.scale.setScalar(pose.scale);
  }

  private placeAtPose(pose: StagePose, immediate: boolean): void {
    if (immediate) {
      this.applyPose(pose);
      return;
    }
    this.group.position.lerp(new THREE.Vector3(pose.x, pose.y, pose.z), 0.2);
  }

  private replay(name: string, fade = 0.2): void {
    this.currentActionName = '';
    this.play(name, fade);
  }

  private updateAnimation(dt: number, ctx: GrimbleContext): void {
    const stage = this.ai.stage;
    if (stage === 'breach') {
      this.play('Drop', 0.08);
      return;
    }
    if (stage === 'retreat') {
      this.play('Retreat');
      return;
    }
    if (this.ai.moving) {
      this.play('Crawl');
      return;
    }
    if (stage === 'grille') {
      if (ctx.sealed) {
        this.scratchTimer += dt;
        if (this.scratchTimer > 1.6) {
          this.scratchTimer = 0;
          this.replay('Scratch', 0.12);
        }
      } else {
        this.play('Reach', 0.18);
      }
      return;
    }
    if (stage === 'approach') {
      this.play('Look', 0.2);
      return;
    }
    // Kitchen and junction alternate between listening and scratching.
    this.scratchTimer += dt;
    const cycle = this.scratchTimer % 6.5;
    if (cycle < 1.6) this.replay('Scratch', 0.25);
    else if (cycle > 2.2 && cycle < 5.2) this.play('Look', 0.3);
    else this.play('Idle', 0.3);
  }

  private updateAudio(dt: number, ctx: GrimbleContext): void {
    if (!this.audioReady) return;
    if (!this.scrapes) return;
    const activity =
      this.ai.stage === 'grille' ? 1 : this.ai.stage === 'approach' ? 0.72 : this.ai.stage === 'junction' ? 0.42 : 0.2;
    this.deps.audio.setPositionalVolume(this.scrapes, 0.08 + activity * 0.58, 0.2);
    this.deps.audio.setPositionalVolume(this.breath, 0.08 + activity * 0.36, 0.2);
    const atGrille = this.ai.stage === 'grille' || this.ai.stage === 'approach';
    this.deps.audio.setPositionalVolume(
      this.rattle,
      atGrille ? 0.14 + activity * 0.42 : 0.0001,
      0.2,
    );
    this.deps.audio.setPositionalVolume(
      this.crawl,
      this.ai.moving ? 0.08 + activity * 0.24 : 0.0001,
      0.2,
    );
    if (!this.warningPlayed && (this.ai.stage === 'grille' || this.ai.stage === 'approach')) {
      this.warningPlayed = true;
      this.spatial.playOnce(
        this.group,
        'ventWarning',
        { volume: 0.62, refDistance: 2, rolloff: 1.1, maxDistance: 30, bus: 'effects' },
        0,
        'grimble-warning',
      );
      this.spatial.playOnce(
        this.group,
        'ventImpact',
        { volume: 0.55, refDistance: 1.8, rolloff: 1.1, maxDistance: 30, bus: 'effects' },
        0,
        'grimble-warning-impact',
      );
    }
    if (this.ai.stage === 'grille' && this.warningPlayed && this.elapsed % 4 < dt) {
      this.deps.audio.play('ventWarning', { volume: 0.22, bus: 'effects', rate: 0.86 });
    }
    this.voiceTimer -= dt;
    if (this.voiceTimer <= 0) {
      this.voiceTimer = 24 + Math.random() * 22;
      const ids = getAnimatronicVoiceClipIds('grimble');
      if (ids.length > 0) {
        const id = ids[this.voiceIndex % ids.length];
        this.voiceIndex += 1;
        this.spatial.playVoice(this.group, id, {
          volume: 0.58,
          rate: 0.72 + Math.random() * 0.06,
          refDistance: 2.1,
          rolloff: 1.25,
        });
      }
    }
    const sealPound = ctx.sealed && (this.ai.stage === 'grille' || this.ai.stage === 'approach');
    this.sfxTimer -= dt;
    if (this.sfxTimer <= 0) {
      const high = this.ai.stage === 'grille' || this.ai.stage === 'approach';
      this.sfxTimer = high ? 1.4 + Math.random() * 2 : 3.8 + Math.random() * 4.2;
      this.spatial.playOnce(
        this.group,
        sealPound ? 'ventBang' : high ? 'ventImpact' : 'metalGroan',
        {
          volume: high ? 0.5 : 0.32,
          refDistance: 2,
          rolloff: 1.1,
          maxDistance: 34,
        },
        0.5,
        'grimble-cue',
      );
    }
  }

  private onStageChanged(ctx: GrimbleContext): void {
    const previousStage = this.lastStage;
    this.lastStage = this.ai.stage;
    if (
      (this.ai.stage === 'grille' && previousStage !== 'grille') ||
      this.ai.stage === 'kitchen' ||
      this.ai.stage === 'junction' ||
      this.ai.stage === 'retreat'
    ) {
      this.warningPlayed = false;
    }
    this.deps.events.emit('VENT_STAGE_CHANGED', { stage: this.ai.stage });
    this.deps.audio.play('ventClang', {
      volume: this.ai.stage === 'kitchen' ? 0.2 : 0.42,
      rate: 0.78 + Math.random() * 0.12,
      bus: 'effects',
    });
    if (this.ai.stage === 'kitchen' && !this.introductionShown && this.night === 2) {
      this.introductionShown = true;
      this.deps.events.emit('HINT', {
        text: 'A metallic scrape moves through the kitchen ceiling. Check the vent cameras.',
        duration: 4.2,
      });
    } else if (this.ai.stage === 'junction') {
      this.deps.events.emit('HINT', {
        text: 'Scratching in the duct junction. The vent network is live.',
        duration: 3.2,
      });
    } else if (this.ai.stage === 'approach') {
      this.deps.events.emit('HINT', {
        text: 'Heavy crawling directly above the office. Watch the central vent.',
        duration: 3.6,
      });
    } else if (this.ai.stage === 'grille') {
      this.deps.events.emit('HINT', {
        text: 'The central grille is shaking. Seal the vent.',
        duration: 3.4,
      });
      this.deps.audio.play('whisper', { volume: 0.35, bus: 'ambient' });
      this.deps.audio.play('ventClang', { volume: 0.28, bus: 'effects', rate: 0.7 });
    } else if (this.ai.stage === 'retreat') {
      this.deps.events.emit('HINT', {
        text: 'The duct goes quiet. He is pulling back.',
        duration: 2.6,
      });
    }
    void ctx;
  }

  private ensureAudio(): void {
    if (!this.audioReady) return;
    if (this.scrapes) return;
    this.attachAudioLoops();
  }

  private attachAudioLoops(): void {
    if (this.scrapes || !this.audioReady) return;
    this.scrapes = this.spatial.attachLoop(this.group, 'ventScrape', {
      volume: 0.3,
      refDistance: 1.8,
      rolloff: 1.1,
      maxDistance: 32,
    });
    this.breath = this.spatial.attachLoop(this.group, 'ventBreath', {
      volume: 0.14,
      refDistance: 2.4,
      rolloff: 1.2,
      maxDistance: 26,
    });
    this.rattle = this.spatial.attachLoop(this.group, 'ventRattle', {
      volume: 0.0001,
      refDistance: 1.7,
      rolloff: 1.05,
      maxDistance: 30,
    });
    this.crawl = this.spatial.attachLoop(this.group, 'ventCrawl', {
      volume: 0.0001,
      refDistance: 2.2,
      rolloff: 1.2,
      maxDistance: 28,
    });
    this.setLoopState(!this.frozen && !this.ai.isDormant());
  }

  private setLoopState(playing: boolean): void {
    if (!this.activeAudio) playing = false;
    this.spatial.setLoopPlaying(this.scrapes, playing);
    this.spatial.setLoopPlaying(this.breath, playing);
    this.spatial.setLoopPlaying(this.rattle, playing);
    this.spatial.setLoopPlaying(this.crawl, playing);
  }

  getPosition(): THREE.Vector3 {
    return this.group.position;
  }

  /** Stop vent loops while keeping the helper for a later shift. */
  stopAudioLoops(fade = 0.2): void {
    this.setLoopState(false);
    this.spatial.detach(this.group, this.scrapes, fade);
    this.spatial.detach(this.group, this.breath, fade);
    this.spatial.detach(this.group, this.rattle, fade);
    this.spatial.detach(this.group, this.crawl, fade);
    this.scrapes = null;
    this.breath = null;
    this.rattle = null;
    this.crawl = null;
  }

  dispose(): void {
    this.stopAudioLoops(0);
    this.mixer.stopAllAction();
    this.group.traverse((child) => {
      if (child instanceof THREE.Mesh) child.geometry.dispose();
    });
    this.group.removeFromParent();
    this.actions.clear();
  }
}

/* -------------------------------------------------------------------------- */
/* Procedural model                                                           */
/* -------------------------------------------------------------------------- */

interface GrimbleParts {
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  jaw: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
}

interface GrimbleModel {
  root: THREE.Group;
  parts: GrimbleParts;
  clips: THREE.AnimationClip[];
}

function mesh(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  position: [number, number, number],
  rotation: [number, number, number] = [0, 0, 0],
  scale: [number, number, number] = [1, 1, 1],
): THREE.Mesh {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(position[0], position[1], position[2]);
  object.rotation.set(rotation[0], rotation[1], rotation[2]);
  object.scale.set(scale[0], scale[1], scale[2]);
  object.castShadow = true;
  object.receiveShadow = true;
  parent.add(object);
  return object;
}

function sphere(
  parent: THREE.Object3D,
  radius: number,
  material: THREE.Material,
  position: [number, number, number],
  scale: [number, number, number] = [1, 1, 1],
): THREE.Mesh {
  return mesh(parent, new THREE.SphereGeometry(radius, 16, 12), material, position, [0, 0, 0], scale);
}

function capsule(
  parent: THREE.Object3D,
  radius: number,
  length: number,
  material: THREE.Material,
  position: [number, number, number],
  rotation: [number, number, number] = [0, 0, 0],
): THREE.Mesh {
  return mesh(parent, new THREE.CapsuleGeometry(radius, length, 5, 10), material, position, rotation);
}

function clawSet(
  parent: THREE.Object3D,
  materials: { joint: THREE.Material; claw: THREE.Material },
  side: number,
  z: number,
): void {
  sphere(parent, 0.085, materials.joint, [0, 0.01, z], [1.1, 0.9, 1]);
  for (let index = 0; index < 4; index += 1) {
    const angle = -0.42 + index * 0.28;
    const claw = mesh(
      parent,
      new THREE.ConeGeometry(0.018, 0.19, 5),
      materials.claw,
      [side * 0.07 * Math.sin(angle), -0.02 + index * 0.012, z + 0.12],
      [Math.PI / 2 + 0.1, 0, side * angle],
    );
    claw.castShadow = true;
  }
}

function buildGrimbleModel(materials: MaterialLibrary): GrimbleModel {
  const fur = materials.solid(0x4b4138, 0.96, 0.02);
  const furDark = materials.solid(0x2c2621, 0.98, 0.02);
  const belly = materials.solid(0x716050, 0.9, 0.03);
  const muzzle = materials.solid(0x8d7564, 0.78, 0.04);
  const innerEar = materials.solid(0x5a3a38, 0.9, 0.02);
  const metal = materials.solid(0x767e7e, 0.3, 0.82);
  const joint = materials.chrome;
  const clawMaterial = materials.solid(0xbfc4bd, 0.24, 0.9);
  const dark = materials.solid(0x070707, 0.9, 0.05);
  const tooth = materials.solid(0xd8cfb6, 0.55, 0.02);
  const eye = materials.emissive(0xffa53a, 2.1);
  const eyeDim = materials.emissive(0xff3724, 1.5);

  const root = new THREE.Group();
  root.name = 'grimble-model';
  const hips = new THREE.Group();
  hips.name = 'hips';
  hips.position.y = 0.34;
  root.add(hips);

  const torso = new THREE.Group();
  torso.name = 'torso';
  hips.add(torso);

  // Hunched, elongated body designed to fill a duct.
  sphere(torso, 0.34, fur, [0, 0.02, 0.02], [1.06, 0.83, 1.52]);
  sphere(torso, 0.28, belly, [0, -0.12, 0.03], [0.9, 0.42, 1.26]);
  sphere(torso, 0.25, furDark, [0, 0.13, -0.18], [1.2, 0.65, 1]);
  // Exposed spine and shoulder plates.
  for (let index = 0; index < 4; index += 1) {
    mesh(
      torso,
      new THREE.BoxGeometry(0.36 - index * 0.03, 0.035, 0.08),
      metal,
      [0, 0.26 - index * 0.012, -0.22 + index * 0.16],
      [0.18, 0, 0],
    );
    sphere(torso, 0.035, joint, [0.22, 0.2 - index * 0.015, -0.2 + index * 0.16]);
  }
  // Torn costume edges and a maintenance seam.
  mesh(torso, new THREE.BoxGeometry(0.2, 0.09, 0.03), dark, [0.25, 0.06, 0.22], [0, 0.3, 0.2]);
  mesh(torso, new THREE.BoxGeometry(0.16, 0.06, 0.02), metal, [0.25, 0.08, 0.235], [0, 0.3, 0.2]);
  mesh(torso, new THREE.BoxGeometry(0.11, 0.16, 0.02), dark, [-0.3, -0.02, 0.18], [0, -0.3, 0.1]);
  mesh(torso, new THREE.BoxGeometry(0.02, 0.48, 0.02), metal, [0.34, 0.02, -0.08], [0, 0, 0.06]);
  for (let index = 0; index < 3; index += 1) {
    mesh(torso, new THREE.BoxGeometry(0.3, 0.02, 0.02), metal, [0, 0.1 - index * 0.06, 0.31], [0, 0, 0]);
  }

  // Arms: long, over-jointed and tipped with oversized claws.
  const armL = new THREE.Group();
  armL.name = 'armL';
  armL.position.set(0.31, 0.06, 0.23);
  torso.add(armL);
  const armR = new THREE.Group();
  armR.name = 'armR';
  armR.position.set(-0.31, 0.06, 0.23);
  torso.add(armR);
  for (const [arm, side] of [
    [armL, 1],
    [armR, -1],
  ] as [THREE.Group, number][]) {
    sphere(arm, 0.09, metal, [0, 0, 0]);
    capsule(arm, 0.055, 0.3, fur, [0, -0.03, 0.2], [Math.PI / 2, 0, 0]);
    sphere(arm, 0.06, joint, [0, -0.04, 0.38]);
    capsule(arm, 0.045, 0.28, metal, [0, -0.04, 0.53], [Math.PI / 2, 0, 0]);
    // Drooping sleeve rag.
    mesh(arm, new THREE.BoxGeometry(0.13, 0.13, 0.03), dark, [side * 0.05, -0.1, 0.31], [0.4, 0, side * 0.2]);
    clawSet(arm, { joint: metal, claw: clawMaterial }, side, 0.68);
    // Service bands.
    for (const z of [0.14, 0.32, 0.5]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.008, 4, 12), metal);
      band.rotation.x = Math.PI / 2;
      band.position.set(0, -0.03, z);
      arm.add(band);
    }
  }

  // Short powerful legs, folded into a crawl.
  const legL = new THREE.Group();
  legL.name = 'legL';
  legL.position.set(0.2, 0.02, -0.24);
  legL.rotation.x = -0.55;
  hips.add(legL);
  const legR = new THREE.Group();
  legR.name = 'legR';
  legR.position.set(-0.2, 0.02, -0.24);
  legR.rotation.x = -0.55;
  hips.add(legR);
  for (const [leg, side] of [
    [legL, 1],
    [legR, -1],
  ] as [THREE.Group, number][]) {
    sphere(leg, 0.08, metal, [0, 0, 0]);
    capsule(leg, 0.075, 0.2, fur, [0, -0.02, -0.16], [Math.PI / 2.4, 0, 0]);
    sphere(leg, 0.065, joint, [0, -0.1, -0.29]);
    capsule(leg, 0.06, 0.18, fur, [0, -0.2, -0.37], [0.9, 0, 0]);
    for (let index = 0; index < 3; index += 1) {
      mesh(
        leg,
        new THREE.ConeGeometry(0.015, 0.12, 4),
        clawMaterial,
        [side * (index - 1) * 0.04, -0.29, -0.48],
        [1.9, 0, 0],
      );
    }
  }

  // Head: low, broad mole skull with a damaged snout and a mechanical grin.
  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 0.26, 0.55);
  torso.add(head);
  sphere(head, 0.24, fur, [0, 0.02, 0], [1.08, 0.92, 1.06]);
  sphere(head, 0.13, furDark, [0, 0.16, -0.02], [1.2, 0.55, 1]);
  sphere(head, 0.16, muzzle, [0, -0.02, 0.22], [1.1, 0.62, 0.9]);
  // Damaged, slightly off-centre nose.
  sphere(head, 0.055, dark, [0.035, 0.02, 0.35], [1.1, 0.8, 0.9]);
  mesh(head, new THREE.ConeGeometry(0.028, 0.08, 5), metal, [-0.08, 0.06, 0.31], [0.7, 0, -0.4]);
  // Exposed cheek plate and stitches.
  mesh(head, new THREE.BoxGeometry(0.11, 0.08, 0.02), metal, [0.17, -0.04, 0.2], [0, 0.2, 0.2]);
  mesh(head, new THREE.BoxGeometry(0.08, 0.02, 0.03), dark, [-0.16, -0.02, 0.2], [0, 0, -0.7]);
  for (let index = 0; index < 3; index += 1) {
    mesh(head, new THREE.BoxGeometry(0.005, 0.08, 0.005), dark, [-0.12 + index * 0.06, 0.13, 0.2], [0, 0, 0.7]);
  }
  // Damaged ears.
  for (const side of [-1, 1]) {
    const ear = new THREE.Group();
    ear.name = side === 1 ? 'earL' : 'earR';
    ear.position.set(side * 0.2, 0.17, -0.01);
    ear.rotation.z = side * -0.35;
    head.add(ear);
    sphere(ear, 0.09, furDark, [0, 0.03, 0], [1, 1, 0.45]);
    sphere(ear, 0.045, innerEar, [0, 0.03, 0.035], [1, 1, 0.3]);
    mesh(ear, new THREE.BoxGeometry(0.02, 0.1, 0.01), dark, [side * 0.03, 0.05, 0.02], [0, 0, side * 0.4]);
  }
  // Whiskers.
  for (const side of [-1, 1]) {
    for (let index = 0; index < 3; index += 1) {
      mesh(head, new THREE.CylinderGeometry(0.003, 0.0015, 0.18, 3), dark, [side * 0.16, 0.02 + index * 0.025, 0.24], [0, 0, side * (1.15 + index * 0.08)]);
    }
  }
  // Mechanical grin / jaw.
  const jaw = new THREE.Group();
  jaw.name = 'jaw';
  jaw.position.set(0, -0.11, 0.1);
  head.add(jaw);
  mesh(jaw, new THREE.BoxGeometry(0.22, 0.07, 0.2), muzzle, [0, -0.02, 0.09], [0.08, 0, 0]);
  for (let index = 0; index < 4; index += 1) {
    mesh(jaw, new THREE.ConeGeometry(0.015, 0.06, 4), tooth, [-0.09 + index * 0.06, 0.04, 0.185], [0.2, 0, 0]);
  }
  for (let index = 0; index < 4; index += 1) {
    mesh(head, new THREE.ConeGeometry(0.014, 0.065, 4), tooth, [-0.09 + index * 0.06, -0.03, 0.205], [Math.PI - 0.2, 0, 0]);
  }
  // Eyes: small, close-set, reflective.
  for (const [x, material] of [
    [0.09, eye],
    [-0.09, eyeDim],
  ] as [number, THREE.Material][]) {
    sphere(head, 0.048, dark, [x, 0.09, 0.185], [1, 1, 0.6]);
    sphere(head, 0.027, material, [x, 0.09, 0.212]);
    sphere(head, 0.008, dark, [x, 0.09, 0.232]);
  }
  // Brow damage.
  mesh(head, new THREE.BoxGeometry(0.14, 0.025, 0.03), furDark, [0.09, 0.15, 0.185], [0, 0, 0.18]);
  mesh(head, new THREE.BoxGeometry(0.1, 0.02, 0.03), furDark, [-0.11, 0.155, 0.18], [0, 0, -0.25]);

  const clips = buildGrimbleClips();
  return {
    root,
    parts: { hips, torso, head, jaw, armL, armR, legL, legR },
    clips,
  };
}

function quatTrack(
  node: string,
  frames: [number, [number, number, number]][],
): THREE.QuaternionKeyframeTrack {
  const values: number[] = [];
  const times = frames.map(([time]) => time);
  const euler = new THREE.Euler();
  const quat = new THREE.Quaternion();
  for (const [, rotation] of frames) {
    euler.set(rotation[0], rotation[1], rotation[2]);
    quat.setFromEuler(euler);
    values.push(quat.x, quat.y, quat.z, quat.w);
  }
  return new THREE.QuaternionKeyframeTrack(`${node}.quaternion`, times, values);
}

function posTrack(
  node: string,
  base: [number, number, number],
  frames: [number, [number, number, number]][],
): THREE.VectorKeyframeTrack {
  const times = frames.map(([time]) => time);
  const values: number[] = [];
  for (const [, offset] of frames) {
    values.push(base[0] + offset[0], base[1] + offset[1], base[2] + offset[2]);
  }
  return new THREE.VectorKeyframeTrack(`${node}.position`, times, values);
}

function buildGrimbleClips(): THREE.AnimationClip[] {
  const idle = new THREE.AnimationClip('Idle', 4.2, [
    posTrack('hips', [0, 0.34, 0], [
      [0, [0, 0, 0]],
      [1.4, [0, 0.014, 0]],
      [2.8, [0, 0.004, 0]],
      [4.2, [0, 0, 0]],
    ]),
    quatTrack('torso', [
      [0, [0, 0, 0]],
      [2.1, [0.015, 0.03, 0.015]],
      [4.2, [0, 0, 0]],
    ]),
    quatTrack('head', [
      [0, [0, 0.1, 0]],
      [1.2, [0.04, 0.38, 0.04]],
      [2.2, [0.02, -0.2, -0.03]],
      [3.2, [0.05, 0.12, 0.02]],
      [4.2, [0, 0.1, 0]],
    ]),
    quatTrack('armR', [
      [0, [0, 0, 0]],
      [2.0, [-0.18, 0, -0.06]],
      [4.2, [0, 0, 0]],
    ]),
    quatTrack('jaw', [
      [0, [0, 0, 0]],
      [2.6, [0.12, 0, 0]],
      [2.9, [0.02, 0, 0]],
      [4.2, [0, 0, 0]],
    ]),
  ]);

  const crawl = new THREE.AnimationClip('Crawl', 1.4, [
    quatTrack('armL', [
      [0, [0.52, 0, 0.08]],
      [0.7, [-0.5, 0, -0.04]],
      [1.4, [0.52, 0, 0.08]],
    ]),
    quatTrack('armR', [
      [0, [-0.5, 0, -0.08]],
      [0.7, [0.52, 0, 0.04]],
      [1.4, [-0.5, 0, -0.08]],
    ]),
    quatTrack('legL', [
      [0, [0.2, 0, 0]],
      [0.7, [-0.28, 0, 0]],
      [1.4, [0.2, 0, 0]],
    ]),
    quatTrack('legR', [
      [0, [-0.28, 0, 0]],
      [0.7, [0.2, 0, 0]],
      [1.4, [-0.28, 0, 0]],
    ]),
    posTrack('hips', [0, 0.34, 0], [
      [0, [0, 0, 0]],
      [0.35, [0, 0.035, 0]],
      [0.7, [0, 0, 0]],
      [1.05, [0, 0.035, 0]],
      [1.4, [0, 0, 0]],
    ]),
    quatTrack('head', [
      [0, [0.02, 0.1, 0]],
      [0.7, [0.05, -0.08, -0.02]],
      [1.4, [0.02, 0.1, 0]],
    ]),
    quatTrack('torso', [
      [0, [0, -0.06, 0]],
      [0.7, [0, 0.06, 0]],
      [1.4, [0, -0.06, 0]],
    ]),
    quatTrack('jaw', [
      [0, [0.08, 0, 0]],
      [1.4, [0.08, 0, 0]],
    ]),
  ]);

  const look = new THREE.AnimationClip('Look', 5.2, [
    quatTrack('head', [
      [0, [0, 0, 0]],
      [1.0, [0.04, 0.7, 0.05]],
      [1.8, [0.04, 0.7, 0.05]],
      [2.8, [-0.03, -0.62, -0.04]],
      [3.6, [-0.03, -0.62, -0.04]],
      [4.5, [0.02, 0.1, 0]],
      [5.2, [0, 0, 0]],
    ]),
    quatTrack('torso', [
      [0, [0, 0, 0]],
      [1.4, [0, 0.11, 0]],
      [3.0, [0, -0.1, 0]],
      [5.2, [0, 0, 0]],
    ]),
    quatTrack('jaw', [
      [0, [0.05, 0, 0]],
      [2.2, [0.15, 0, 0]],
      [2.8, [0.03, 0, 0]],
      [5.2, [0.05, 0, 0]],
    ]),
  ]);

  const scratch = new THREE.AnimationClip('Scratch', 1.5, [
    quatTrack('armR', [
      [0, [0, 0, 0]],
      [0.18, [-0.85, -0.2, -0.4]],
      [0.38, [0.35, 0.15, 0.18]],
      [0.56, [-0.95, -0.25, -0.45]],
      [0.78, [0.25, 0.1, 0.14]],
      [1.1, [0, 0, 0]],
      [1.5, [0, 0, 0]],
    ]),
    quatTrack('head', [
      [0, [0, 0.1, 0]],
      [0.4, [0.1, 0.25, 0.08]],
      [1.5, [0, 0.1, 0]],
    ]),
    quatTrack('jaw', [
      [0, [0.1, 0, 0]],
      [0.4, [0.35, 0, 0]],
      [0.8, [0.08, 0, 0]],
      [1.5, [0.1, 0, 0]],
    ]),
  ]);

  const reach = new THREE.AnimationClip('Reach', 2.2, [
    quatTrack('armL', [
      [0, [0, 0, 0]],
      [0.55, [-1.25, 0.2, 0.3]],
      [1.5, [-1.4, 0.18, 0.35]],
      [2.2, [-0.2, 0, 0]],
    ]),
    quatTrack('armR', [
      [0, [0, 0, 0]],
      [0.55, [-1.25, -0.2, -0.3]],
      [1.5, [-1.4, -0.18, -0.35]],
      [2.2, [-0.2, 0, 0]],
    ]),
    quatTrack('head', [
      [0, [0, 0, 0]],
      [0.7, [0.12, 0, 0.03]],
      [2.2, [0, 0, 0]],
    ]),
    quatTrack('jaw', [
      [0, [0.15, 0, 0]],
      [0.8, [0.4, 0, 0]],
      [2.2, [0.12, 0, 0]],
    ]),
  ]);

  const drop = new THREE.AnimationClip('Drop', 0.9, [
    posTrack('hips', [0, 0.34, 0], [
      [0, [0, 0.7, 0]],
      [0.35, [0, -0.12, 0]],
      [0.55, [0, 0.03, 0]],
      [0.9, [0, 0, 0]],
    ]),
    quatTrack('torso', [
      [0, [-0.55, 0, 0]],
      [0.4, [0.12, 0, 0]],
      [0.9, [0, 0, 0]],
    ]),
    quatTrack('armL', [
      [0, [-1.1, 0, 0.5]],
      [0.45, [-0.3, 0, 0.2]],
      [0.9, [0, 0, 0]],
    ]),
    quatTrack('armR', [
      [0, [-1.1, 0, -0.5]],
      [0.45, [-0.3, 0, -0.2]],
      [0.9, [0, 0, 0]],
    ]),
    quatTrack('head', [
      [0, [-0.4, 0, 0.1]],
      [0.6, [0.1, 0, 0]],
      [0.9, [0, 0, 0]],
    ]),
  ]);

  const jumpscare = new THREE.AnimationClip('Jumpscare', 1.5, [
    quatTrack('armL', [
      [0, [0, 0, 0]],
      [0.18, [-1.75, 0.35, 0.85]],
      [0.9, [-1.9, 0.3, 1.0]],
      [1.5, [-0.4, 0, 0.3]],
    ]),
    quatTrack('armR', [
      [0, [0, 0, 0]],
      [0.18, [-1.75, -0.35, -0.85]],
      [0.9, [-1.9, -0.3, -1.0]],
      [1.5, [-0.4, 0, -0.3]],
    ]),
    quatTrack('jaw', [
      [0, [0, 0, 0]],
      [0.15, [0.75, 0, 0]],
      [1.1, [0.62, 0, 0]],
      [1.5, [0.15, 0, 0]],
    ]),
    quatTrack('head', [
      [0, [0, 0, 0]],
      [0.2, [-0.25, 0, 0.08]],
      [0.9, [-0.1, 0.05, -0.05]],
      [1.5, [0, 0, 0]],
    ]),
    posTrack('hips', [0, 0.34, 0], [
      [0, [0, 0, 0]],
      [0.25, [0, 0.14, 0]],
      [1.5, [0, 0, 0]],
    ]),
  ]);

  const retreat = new THREE.AnimationClip('Retreat', 1.5, [
    quatTrack('armL', [
      [0, [-0.3, 0, 0.1]],
      [0.75, [0.42, 0, 0.1]],
      [1.5, [-0.3, 0, 0.1]],
    ]),
    quatTrack('armR', [
      [0, [0.42, 0, -0.1]],
      [0.75, [-0.3, 0, -0.1]],
      [1.5, [0.42, 0, -0.1]],
    ]),
    quatTrack('legL', [
      [0, [-0.3, 0, 0]],
      [0.75, [0.18, 0, 0]],
      [1.5, [-0.3, 0, 0]],
    ]),
    quatTrack('legR', [
      [0, [0.18, 0, 0]],
      [0.75, [-0.3, 0, 0]],
      [1.5, [0.18, 0, 0]],
    ]),
    quatTrack('head', [
      [0, [0.05, 0.5, 0]],
      [0.75, [0.1, -0.35, 0]],
      [1.5, [0.05, 0.5, 0]],
    ]),
  ]);

  return [idle, crawl, look, scratch, reach, drop, jumpscare, retreat];
}

function easeInOut(t: number): number {
  const value = Math.max(0, Math.min(1, t));
  return value * value * (3 - 2 * value);
}

function lerpPose(from: StagePose, to: StagePose, t: number): StagePose {
  let yawDelta = to.yaw - from.yaw;
  while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
  while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
  return {
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t,
    z: from.z + (to.z - from.z) * t,
    yaw: from.yaw + yawDelta * t,
    pitch: from.pitch + (to.pitch - from.pitch) * t,
    scale: from.scale + (to.scale - from.scale) * t,
  };
}
