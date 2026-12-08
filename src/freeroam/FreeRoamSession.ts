import * as THREE from 'three';
import type { MaterialLibrary } from '../world/Materials';
import type { AudioManager } from '../game/AudioManager';
import type { GameSettings, GraphicsPreset } from '../game/types';
import { GAME_CONFIG } from '../game/GameConfig';
import { ENEMY_DEFINITIONS } from '../enemies/EnemyDefinitions';
import { buildAnimatronic, type AnimatronicModel } from '../enemies/AnimatronicBuilder';
import { FreeRoamSaveManager } from './FreeRoamSave';
import { FreeRoamWorld } from './FreeRoamWorld';
import { FreeRoamPlayer } from './FreeRoamPlayer';
import { FreeRoamNav } from './FreeRoamNav';
import { FreeRoamHunter, type HunterContext } from './FreeRoamHunter';
import { FreeRoamAudio } from './FreeRoamAudio';
import { FreeRoamUI, type ChoiceOption, type EndingPresentation, type UIState } from './FreeRoamUI';
import { FreeRoamCinematic } from './FreeRoamCinematic';
import { EXPLORE_LEVEL, EXPLORE_SECRETS, getChapter } from './Chapters';
import { CHAPTER_CALLS, ENDING_VOICE, FREE_ROAM_VOICE_BY_ID } from './FreeRoamVoice';
import type {
  ChapterId,
  EndingId,
  FreeRoamChapter,
  FreeRoamCheckpoint,
  FreeRoamEvidence,
  FreeRoamInteraction,
  FreeRoamLevel,
  FreeRoamRecording,
  FreeRoamRoom,
  FreeRoamMode,
} from './types';

export interface FreeRoamSessionCallbacks {
  onExit: () => void;
  onStoryMenu: () => void;
  onSettings: (settings: GameSettings) => void;
}

export interface FreeRoamSessionOptions {
  mode: FreeRoamMode;
  chapter: ChapterId;
  resume: boolean;
  renderer: THREE.WebGLRenderer;
  audio: AudioManager;
  materials: MaterialLibrary;
  settings: GameSettings;
  save: FreeRoamSaveManager;
  callbacks: FreeRoamSessionCallbacks;
}

const POWER_FLAGS: Record<ChapterId, string> = {
  1: 'c1_power',
  2: 'c2_power',
  3: 'c3_power',
};

const ENDING_CONTENT: Record<EndingId, Omit<EndingPresentation, 'id' | 'stats'>> = {
  escape: {
    title: 'ESCAPE',
    subtitle: 'The road out of Ashgrove · 4:12 AM',
    paragraphs: [
      'You come out through the old loading tunnel with the archive drive in your jacket and rain on your face. Behind you the site goes dark, floor by floor, as though someone is walking through it switching off the lights.',
      'You have enough to prove that Meridian lied. You do not have all of it. The names of the missing are still buried in a file you never opened, and the fifth platform is still down there, waiting.',
      'By morning, Meridian has a statement ready. The evidence is real. The question is whether anyone will read it.',
    ],
  },
  coverup: {
    title: 'THE COVER-UP',
    subtitle: 'The furnace room · 3:48 AM',
    paragraphs: [
      'You feed the files into the furnace one at a time. The paper curls, blackens, and the room fills with the smell of burning tape. The last thing to go is the photograph of the six employees in front of the stage.',
      'The site is quiet when you walk out. Whatever was down there can stay down there. You tell yourself that is mercy.',
      'In the morning, the closure is still a financial decision. The missing are still missing. You sleep, eventually.',
    ],
  },
  truth: {
    title: 'THE TRUTH',
    subtitle: 'A newsroom in the city · 9:06 AM',
    paragraphs: [
      'You send everything: the recordings, the personnel files, the photographs, the final recording, the company’s own incident report with the timestamps still attached. By noon, Meridian is a name in a headline.',
      'The company denies it. Then the archive surfaces. Then the families start calling. Delia Vance’s sister reads Wren’s name on the television and has to sit down.',
      'The truth is out. Not all of it. Enough. Somewhere under the restaurant, a room is still running, but for the first time in thirty years the lights above it belong to someone else.',
    ],
  },
  hidden: {
    title: 'THE HIDDEN RECORD',
    subtitle: 'Pattern origin · 0614',
    paragraphs: [
      'You do not send the files. You follow the pattern origin instead, back through the personnel numbers to the one name the company erased from every public record.',
      '0614 was never a guard. It was the first successful transfer. Cal Petrie died in the Moon Room. What walked out wore his number. The company gave it his name, his routine, his apartment, his job, and six nights of the restaurant to see whether it would hold.',
      'You were not copied from Cal. You were copied from the thing that came back. The fifth platform has been waiting for you to remember.',
      'Outside, the rain stops. In the dark glass of the archive room, your reflection is a fraction of a second late.',
    ],
  },
};

interface EndingSceneConfig {
  duration: number;
  power: number;
  fog: number;
  forward: number;
  rise: number;
  lookForward: number;
  lookY: number;
}

/** Each ending gets its own closing camera move, light level and fog colour. */
const ENDING_SCENE: Record<EndingId, EndingSceneConfig> = {
  escape: { duration: 2.6, power: 0.16, fog: 0x05090d, forward: 4.2, rise: 0.35, lookForward: 20, lookY: 2.1 },
  coverup: { duration: 2.8, power: 0.04, fog: 0x1a0803, forward: 0.6, rise: -0.65, lookForward: 2.2, lookY: 0.05 },
  truth: { duration: 2.8, power: 1, fog: 0x101821, forward: 1.8, rise: 2.4, lookForward: 24, lookY: 3.2 },
  hidden: { duration: 3.2, power: 0.025, fog: 0x010102, forward: 0.4, rise: 0, lookForward: -7, lookY: 1.35 },
};

interface SilhouetteHandle {
  root: THREE.Group;
  mixer: THREE.AnimationMixer;
  hiddenAfterFlag?: string;
}

/**
 * One free-roam play session. It owns the free-roam scene, player, hunters,
 * audio and UI, and is created/destroyed by Game when entering or leaving the
 * mode. The six-night campaign objects are never modified.
 */
export class FreeRoamSession {
  readonly mode: FreeRoamMode;
  chapter: ChapterId;
  private readonly options: FreeRoamSessionOptions;
  private readonly save: FreeRoamSaveManager;
  private readonly audio: AudioManager;
  private readonly materials: MaterialLibrary;
  private readonly renderer: THREE.WebGLRenderer;
  private settings: GameSettings;
  private ui: FreeRoamUI;

  private chapterDef: FreeRoamChapter | null = null;
  private level!: FreeRoamLevel;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private world!: FreeRoamWorld;
  private player!: FreeRoamPlayer;
  private nav!: FreeRoamNav;
  private hunters: FreeRoamHunter[] = [];
  private silhouettes: SilhouetteHandle[] = [];
  private apparition: SilhouetteHandle | null = null;
  private freeAudio!: FreeRoamAudio;
  private cinematic: FreeRoamCinematic | null = null;
  private flashlight: THREE.SpotLight | null = null;
  private flashlightTarget: THREE.Object3D | null = null;

  private flags = new Set<string>();
  private inventory: string[] = [];
  private evidence: string[] = [];
  private objectiveIndex = 0;
  private visitedRooms = new Set<string>();
  private usedInteractions = new Set<string>();
  private currentRoom: FreeRoamRoom | null = null;
  private currentInteraction: FreeRoamInteraction | null = null;
  private nearbyHideId: string | null = null;
  private pendingKeypad: FreeRoamInteraction | null = null;
  private recordingActive = false;
  private started = false;
  private paused = false;
  private dead = false;
  private deathShown = false;
  private caughtBy: FreeRoamHunter | null = null;
  private caughtTimer = 0;
  private ending = false;
  private endingChoiceOpen = false;
  private loading = false;
  private disposed = false;
  private finalSurvival = 0;
  private survivalClock = 0;
  private lockdown = 0;
  private saveWarningShown = false;
  private huntersFrozen = false;
  private endingBeat: {
    id: EndingId;
    elapsed: number;
    duration: number;
    start: THREE.Vector3;
    forward: THREE.Vector3;
  } | null = null;
  private rareTimer = 34;
  private rareTimeLeft = 0;
  private apparitionLook = 0;
  private checkpointTimer = 18;
  private saveTimer = 0;
  private uiTimer = 0;
  private playSeconds = 0;
  private pointing = false;
  private dragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private wasOutside = false;
  private wasLightning = false;
  private subtitleLine: { speaker: string; text: string } | null = null;
  private voiceClearTimer = 0;
  private canvas: HTMLCanvasElement;

  constructor(options: FreeRoamSessionOptions) {
    this.options = options;
    this.mode = options.mode;
    this.chapter = options.chapter;
    this.settings = options.settings;
    this.save = options.save;
    this.audio = options.audio;
    this.materials = options.materials;
    this.renderer = options.renderer;
    this.canvas = options.renderer.domElement;
    this.canvas.tabIndex = 0;
    const root = document.getElementById('ui-root');
    if (!root) throw new Error('UI root missing');
    this.ui = new FreeRoamUI(root, {
      pause: () => this.pause(),
      resume: () => this.resume(),
      exit: () => this.exitToMenu(),
      restart: () => this.restartFromCheckpoint(),
      settings: (next) => this.applySettings(next, true),
      interact: () => this.interact(),
      flashlight: () => this.player?.toggleFlashlight(),
      crouch: () => this.player?.toggleCrouch(),
      skipCinematic: () => this.cinematic?.skip(),
      closeModal: () => this.closeModal(),
      archive: () => this.openCaseFile(),
      keypadSubmit: (code) => this.submitKeypad(code),
      stopRecording: () => this.stopRecording(),
      endingChoice: (id) => this.resolveEnding(id),
      endingClose: () => this.returnToStoryMenu(),
      continuePortrait: () => undefined,
    });
    this.ui.applySettings(this.settings);
    this.ui.setRecording(false);
    this.ui.show();
    this.ui.setFade(1);
    this.bindInput();
    this.buildWorld();
    this.ui.setFade(0);
    if (this.mode === 'story' && this.chapter === 1 && !options.resume && !this.save.data.introSeen) {
      this.startCinematic();
    } else {
      this.startPlay();
    }
  }

  /* ------------------------------------------------------------------ */
  /* Level construction                                                  */
  /* ------------------------------------------------------------------ */

  private buildWorld(): void {
    this.disposeLevel();
    this.chapterDef = this.mode === 'story' ? getChapter(this.chapter) : null;
    this.level = this.mode === 'explore' ? EXPLORE_LEVEL : this.chapterDef!.level;
    this.flags = new Set(this.mode === 'explore' ? this.save.data.exploreFlags : []);
    this.inventory = [];
    this.evidence = [];
    this.usedInteractions = new Set(
      this.mode === 'explore' ? this.save.data.exploreInteractions : [],
    );
    this.objectiveIndex = 0;
    this.finalSurvival = 0;
    this.survivalClock = 0;
    this.lockdown = 0;
    this.rareTimeLeft = 0;
    this.rareTimer = 34;
    this.recordingActive = false;
    this.ending = false;
    this.endingBeat = null;
    this.endingChoiceOpen = false;
    this.dead = false;
    this.currentInteraction = null;
    this.nearbyHideId = null;
    this.pendingKeypad = null;
    this.ui.setRecording(false);
    this.ui.setSubtitle(null);

    const checkpoint = this.options.resume ? this.restoreData() : null;
    // The shutdown countdown is transient, but the checkpoint can be taken
    // while it is running. Re-arm it on resume so a death or reload mid-finale
    // cannot leave Chapter III permanently without c3_survived.
    if (
      this.mode === 'story' &&
      this.chapter === 3 &&
      this.flags.has('c3_shutdown_ready') &&
      !this.flags.has('c3_survived')
    ) {
      this.finalSurvival = 48;
    }
    this.world = new FreeRoamWorld(this.materials, this.level);
    this.scene = this.world.scene;
    this.world.setPowerFactor(this.mode === 'explore' ? 1 : this.flags.has(POWER_FLAGS[this.chapter]) ? 1 : 0.2);
    this.scene.background = new THREE.Color(this.level.background);
    this.camera = new THREE.PerspectiveCamera(74, this.aspect(), 0.045, 150);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);
    this.audio.attachListener(this.camera);
    this.createFlashlight();
    this.player = new FreeRoamPlayer(this.world);
    this.player.setSettings(this.settings);
    this.player.infiniteBattery = this.mode === 'explore';
    this.player.onFootstep = (kind) => this.freeAudio.footstep(kind);
    this.player.onFlashlightToggle = () => {
      this.audio.play('lightOn', { volume: 0.25, bus: 'effects' });
    };
    if (this.mode === 'explore') this.player.battery = 1;

    this.nav = new FreeRoamNav(this.world);
    this.hunters = [];
    for (const spec of this.mode === 'story' ? this.level.hunters : []) {
      const spawn = this.farthestPatrolRoom(spec.patrol);
      const hunter = new FreeRoamHunter(spec, this.materials, this.audio, this.nav, this.world, spawn);
      hunter.addToScene(this.scene);
      hunter.onCatch = (caught) => this.handleCaught(caught);
      if (this.audio.isReady) hunter.setAudioReady();
      this.hunters.push(hunter);
      void hunter;
    }
    this.buildSilhouettes();
    this.freeAudio = new FreeRoamAudio(this.audio, this.world, this.level);
    if (this.audio.isReady) this.freeAudio.start();

    const spawn = checkpoint ?? this.level.spawn;
    const safe = !this.world.isBlocked(spawn.x, spawn.z, 0.34, true);
    this.player.teleport(safe ? spawn.x : this.level.spawn.x, safe ? spawn.z : this.level.spawn.z, spawn.yaw);
    if (checkpoint && 'battery' in checkpoint) this.player.battery = checkpoint.battery;
    // Explore Mode shares Chapter One's room ids. Do not let a casual walk
    // through the diner pre-complete Story Mode's reach-room objectives.
    const savedRooms = this.mode === 'story' ? this.save.data.roomsVisited : [];
    this.visitedRooms = new Set(savedRooms.filter((id) => this.level.rooms.some((room) => room.id === id)));
    this.currentRoom = this.world.roomAt(this.player.position.x, this.player.position.z);
    if (this.currentRoom) this.visitRoom(this.currentRoom);
    for (const id of this.usedInteractions) this.world.setInteractionUsed(id);
    this.world.refreshDoors(this.flags, this.inventory);
    this.world.markVisibility(this.flags);
    this.applyRendererSettings();
    this.ui.applySettings(this.settings);
    this.ui.setFade(0);
    this.evaluateObjectives(true);
    this.player.enable(true);
  }

  private restoreData(): FreeRoamCheckpoint | null {
    const checkpoint = this.save.data.chapters[this.chapter]?.checkpoint;
    if (!checkpoint || checkpoint.chapter !== this.chapter) return null;
    this.flags = new Set(checkpoint.flags);
    this.inventory = [...checkpoint.inventory];
    this.evidence = [...checkpoint.evidence];
    this.usedInteractions = new Set(checkpoint.usedInteractions ?? []);
    this.objectiveIndex = checkpoint.objective;
    return checkpoint;
  }

  private farthestPatrolRoom(patrol: string[]): string {
    const spawn = this.level.spawn;
    let best = patrol[0] ?? '';
    let bestDistance = -1;
    for (const roomId of patrol) {
      const anchor = this.world.level.rooms.find((room) => room.id === roomId);
      if (!anchor) continue;
      const cx = (anchor.minX + anchor.maxX) / 2;
      const cz = (anchor.minZ + anchor.maxZ) / 2;
      const distance = Math.hypot(cx - spawn.x, cz - spawn.z);
      if (distance > bestDistance) {
        bestDistance = distance;
        best = roomId;
      }
    }
    return best;
  }

  private createFlashlight(): void {
    if (this.flashlight) {
      this.flashlight.removeFromParent();
      this.flashlightTarget?.removeFromParent();
    }
    const flashlight = new THREE.SpotLight(0xffeed0, 60, 30, 0.48, 0.58, 1.45);
    flashlight.position.set(0.1, -0.08, 0);
    flashlight.castShadow = this.shadowQuality();
    flashlight.shadow.mapSize.set(512, 512);
    flashlight.shadow.bias = -0.0012;
    flashlight.shadow.camera.near = 0.2;
    flashlight.shadow.camera.far = 28;
    const target = new THREE.Object3D();
    target.position.set(0, 0, -4);
    this.camera.add(flashlight, target);
    flashlight.target = target;
    this.flashlight = flashlight;
    this.flashlightTarget = target;
  }

  private shadowQuality(): boolean {
    const preset = this.effectivePreset();
    return preset === 'HIGH' || preset === 'ULTRA';
  }

  private buildSilhouettes(): void {
    this.silhouettes = [];
    for (const entry of this.level.silhouettes ?? []) {
      const definition = ENEMY_DEFINITIONS[entry.character];
      const model = buildAnimatronic(this.materials, definition.model);
      model.root.position.set(entry.x, 0, entry.z);
      model.root.rotation.y = entry.yaw;
      this.scene.add(model.root);
      const mixer = new THREE.AnimationMixer(model.root);
      const idle = model.clips.find((clip) => clip.name === 'Idle');
      if (idle) mixer.clipAction(idle).play();
      this.silhouettes.push({ root: model.root, mixer, hiddenAfterFlag: entry.hiddenAfterFlag });
    }
    if (this.mode === 'story') {
      const definition = ENEMY_DEFINITIONS.vex;
      const model = buildAnimatronic(this.materials, definition.model);
      model.root.visible = false;
      this.scene.add(model.root);
      const mixer = new THREE.AnimationMixer(model.root);
      const idle = model.clips.find((clip) => clip.name === 'Idle');
      if (idle) mixer.clipAction(idle).play();
      this.apparition = { root: model.root, mixer };
    }
  }

  private disposeLevel(): void {
    this.freeAudio?.stop(0.15);
    for (const hunter of this.hunters) hunter.dispose();
    this.hunters = [];
    for (const silhouette of this.silhouettes) {
      silhouette.mixer.stopAllAction();
      silhouette.root.traverse((object) => {
        if (object instanceof THREE.Mesh) object.geometry.dispose();
      });
      silhouette.root.removeFromParent();
    }
    this.silhouettes = [];
    if (this.apparition) {
      this.apparition.mixer.stopAllAction();
      this.apparition.root.traverse((object) => {
        if (object instanceof THREE.Mesh) object.geometry.dispose();
      });
      this.apparition.root.removeFromParent();
      this.apparition = null;
    }
    if (this.flashlight) {
      this.flashlight.removeFromParent();
      this.flashlight = null;
    }
    if (this.flashlightTarget) {
      this.flashlightTarget.removeFromParent();
      this.flashlightTarget = null;
    }
    this.world?.dispose();
    this.camera?.removeFromParent();
  }

  /* ------------------------------------------------------------------ */
  /* Flow                                                                */
  /* ------------------------------------------------------------------ */

  private startCinematic(): void {
    this.cinematic = new FreeRoamCinematic(this.materials, this.audio, this.freeAudio, {
      onSubtitle: (line) => this.showSubtitle(line),
      onProgress: (progress) => this.ui.setCinematicProgress(progress),
      onComplete: () => this.finishCinematic(),
    });
    this.cinematic.resize(window.innerWidth, window.innerHeight);
    this.freeAudio.stop(0.2);
    this.audio.attachListener(this.cinematic.camera);
    this.player.enable(false);
    this.ui.setCinematic(true);
    this.ui.setCinematicProgress(0);
    this.ui.setFade(0);
    if (this.audio.isReady) this.cinematic.setAudioReady();
    this.ui.toastMessage('PACKAGE RECOVERED', 'A recorded message begins. ESC or SPACE skips the drive.');
  }

  private finishCinematic(): void {
    if (!this.cinematic) return;
    this.save.markIntroSeen();
    this.cinematic.dispose();
    this.cinematic = null;
    this.audio.attachListener(this.camera);
    this.player.enable(true);
    this.ui.setCinematic(false);
    this.ui.setSubtitle(null);
    if (this.audio.isReady) this.freeAudio.start();
    this.ui.setFade(0);
    this.startPlay();
  }

  private startPlay(): void {
    this.started = true;
    this.ui.setFade(0);
    if (this.mode === 'story' && this.chapterDef) {
      this.ui.toastMessage(
        `CHAPTER ${roman(this.chapter)} — ${this.chapterDef.title}`,
        this.chapterDef.card,
      );
      window.setTimeout(() => this.playChapterCall(), 2400);
    } else {
      const remaining = Math.max(0, EXPLORE_SECRETS.length - this.save.data.exploreSecrets.length);
      this.ui.toastMessage(
        'EXPLORE MODE',
        remaining === 0
          ? 'Every secret has been found. The building is yours.'
          : `${remaining} secret${remaining === 1 ? '' : 's'} still waiting. No threats, no timers.`,
      );
    }
    if (!this.player.hidden) this.player.enable(true);
    this.saveCheckpoint(true);
    this.notifySaveWarning();
    this.updateInteractionPrompt();
    this.ui.update(this.uiState());
    if (!this.ui.root.classList.contains('touch')) {
      window.setTimeout(() => {
        if (!this.disposed && this.started && !this.paused) {
          this.ui.toastMessage('LOOK AROUND', 'WASD move · mouse look · E interact · F flashlight · Esc pause');
        }
      }, 7200);
    }
  }

  private playChapterCall(): void {
    if (this.disposed || this.mode !== 'story' || !this.started) return;
    const id = CHAPTER_CALLS[this.chapter];
    const line = FREE_ROAM_VOICE_BY_ID.get(id);
    if (!line) return;
    if (this.settings.subtitles) {
      this.ui.setSubtitle({ speaker: line.speaker, text: line.text });
      this.ui.update(this.uiState());
    }
    void this.audio.preloadVoiceIds([id]).then(() => {
      if (this.disposed) return;
      this.audio.playVoiceClip(id, {
        kind: 'phone',
        volume: 0.88,
        bus: 'voice',
        onEnded: () => {
          if (!this.recordingActive) this.ui.setSubtitle(null);
        },
      });
    });
    window.setTimeout(() => {
      if (!this.recordingActive) this.ui.setSubtitle(null);
    }, 12000);
  }

  private pause(): void {
    if (!this.started || this.paused || this.dead || this.ending || this.loading || this.cinematic) return;
    this.paused = true;
    this.player.enable(false);
    this.ui.showPause(this.objectiveText(), this.mode);
    this.ui.setPaused(true);
    this.audio.setDucked(true);
    this.audio.suspend();
    this.releasePointer();
    this.saveCheckpoint(true);
  }

  private resume(): void {
    if (!this.paused || this.dead || this.ending) return;
    this.paused = false;
    this.ui.setPaused(false);
    this.audio.resume();
    this.audio.setDucked(false);
    this.player.enable(true);
    this.requestPointer();
  }

  private exitToMenu(): void {
    if (this.disposed) return;
    this.commitProgress();
    this.dispose();
    this.options.callbacks.onExit();
  }

  private returnToStoryMenu(): void {
    if (this.disposed) return;
    this.commitProgress();
    this.dispose();
    this.options.callbacks.onStoryMenu();
  }

  private commitProgress(): void {
    if (this.mode === 'story' && this.started && !this.ending) this.saveCheckpoint();
    this.save.addPlayTime(this.playSeconds);
    this.playSeconds = 0;
    this.save.save();
    this.notifySaveWarning();
  }

  private notifySaveWarning(): void {
    if (this.saveWarningShown || !this.save.loadWarning) return;
    this.saveWarningShown = true;
    this.ui.toastMessage('SAVE WARNING', this.save.loadWarning);
  }

  private openCaseFile(): void {
    const chapters = [getChapter(1), getChapter(2), getChapter(3)];
    const paragraphs: string[] = [];
    const foundEvidence = chapters.flatMap((chapter) =>
      chapter.evidence.filter((entry) => this.save.data.evidence.includes(entry.id)),
    );
    const totalEvidence = chapters.reduce((total, chapter) => total + chapter.evidence.length, 0);
    if (foundEvidence.length === 0) {
      paragraphs.push('No case evidence has been recovered yet. Documents and recordings found in the world are filed here.');
    } else {
      paragraphs.push(`RECOVERED FILES — ${foundEvidence.length} / ${totalEvidence}`);
      for (const entry of foundEvidence) {
        paragraphs.push(`${entry.title} · ${entry.source}\n${entry.paragraphs[0]}`);
      }
    }

    const foundRecordings = chapters.flatMap((chapter) =>
      chapter.recordings.filter((entry) => this.save.data.recordings.includes(entry.id)),
    );
    if (foundRecordings.length > 0) {
      paragraphs.push(`RECOVERED RECORDINGS — ${foundRecordings.length}`);
      for (const recording of foundRecordings) {
        paragraphs.push(`${recording.title} · ${recording.speaker}`);
      }
    }

    if (this.inventory.length > 0) {
      paragraphs.push('CARRIED EQUIPMENT');
      paragraphs.push(this.inventory.map((item) => item.replace(/_/g, ' ').toUpperCase()).join(' · '));
    }
    if (this.mode === 'explore' && this.save.data.exploreSecrets.length > 0) {
      const titles = this.save.data.exploreSecrets
        .map((id) => EXPLORE_SECRETS.find((secret) => secret.id === id)?.title)
        .filter((title): title is string => Boolean(title));
      paragraphs.push(`SECRETS FILED — ${titles.length} / ${EXPLORE_SECRETS.length}`);
      if (titles.length > 0) paragraphs.push(titles.join(' · '));
    }
    this.showDocument({
      kicker: 'CASE FILE',
      title: 'THE AFTERMATH — WHAT YOU CARRY',
      paragraphs,
      footer: 'Everything here survives chapter transitions and checkpoint reloads.',
    });
  }

  private showDocument(options: Parameters<FreeRoamUI['showDocument']>[0]): void {
    this.releasePointer();
    this.player.enable(false);
    this.ui.showDocument(options);
  }

  private closeModal(): void {
    // The final choice and the death screen are terminal panels. Dismissing
    // them would consume the interaction (or hide the only retry button) and
    // leave the run with no way forward.
    if (this.ending || this.dead || this.endingChoiceOpen) return;
    this.pendingKeypad = null;
    this.ui.closeModal();
    if (!this.paused) {
      this.player.enable(true);
      this.requestPointer();
    }
  }

  /* ------------------------------------------------------------------ */
  /* Frame update                                                        */
  /* ------------------------------------------------------------------ */

  update(dt: number): void {
    if (this.disposed) return;
    // The shutdown countdown uses a wall clock, so it must stop while a modal,
    // pause, death or ending has control. Resetting the anchor on every
    // inactive frame keeps a long menu visit from draining the timer.
    if (
      this.cinematic ||
      this.loading ||
      this.paused ||
      !this.started ||
      this.dead ||
      this.ending ||
      this.ui.isModalOpen() ||
      this.ui.isSettingsOpen()
    ) {
      this.survivalClock = 0;
    }
    if (this.cinematic) {
      if (this.audio.isReady) this.cinematic.setAudioReady();
      this.cinematic.update(dt);
      return;
    }
    if (this.loading) return;
    if (this.paused || !this.started) {
      this.ui.setFade(0);
      return;
    }
    if (this.dead) {
      this.updateDeath(dt);
      return;
    }
    if (this.ending) {
      this.updateEndingBeat(dt);
      this.player.enable(false);
      this.releasePointer();
      return;
    }
    if (this.ui.isModalOpen()) {
      this.player.enable(false);
      // Pointer lock would put the browser cursor over the dialog while also
      // consuming every click, so documents, keypads and choices must release it.
      this.releasePointer();
      return;
    }
    if (this.endingChoiceOpen && !this.ui.isModalOpen()) {
      // Recover from a dismissed final-choice panel instead of leaving the
      // consumed interaction as a dead end.
      this.openEndingChoices();
      return;
    }
    if (this.ui.isSettingsOpen()) return;

    this.playSeconds += dt;
    this.saveTimer += dt;
    this.checkpointTimer += dt;
    this.uiTimer += dt;

    const joystick = this.ui.joystick;
    this.player.update(dt, {
      forward: joystick.forward,
      right: joystick.right,
      sprint: this.ui.sprintHeld,
      crouch: this.ui.crouchHeld,
    });
    this.player.applyCamera(this.camera, this.hiddenSpot());
    this.ui.setCrouchState(this.player.crouched);
    this.updateFlashlight(dt);
    const room = this.world.roomAt(this.player.position.x, this.player.position.z);
    this.currentRoom = room;
    if (room) this.visitRoom(room);
    this.world.update(dt, this.player.position.x, this.player.position.z, this.effectivePreset());
    this.world.setPowerFactor(this.mode === 'explore' ? 1 : this.flags.has(POWER_FLAGS[this.chapter]) ? 1 : 0.2);
    this.updateRare(dt, room);
    for (const silhouette of this.silhouettes) {
      silhouette.mixer.update(dt * 0.55);
      silhouette.root.visible = !silhouette.hiddenAfterFlag || !this.flags.has(silhouette.hiddenAfterFlag);
    }
    if (this.apparition) this.apparition.mixer.update(dt * 0.6);

    if (this.finalSurvival > 0) {
      const now = performance.now();
      if (!this.survivalClock) this.survivalClock = now;
      this.finalSurvival = Math.max(0, this.finalSurvival - (now - this.survivalClock) / 1000);
      this.survivalClock = now;
      if (this.finalSurvival === 0) {
        this.flags.add('c3_survived');
        this.world.refreshDoors(this.flags, this.inventory);
        this.ui.toastMessage('SHUTDOWN COMPLETE', 'Containment has released. The emergency exit is open.');
        this.audio.play('elevatorDing', { volume: 0.4, bus: 'effects' });
        this.evaluateObjectives();
        this.saveCheckpoint(true);
      }
    }
    if (this.lockdown > 0) this.lockdown = Math.max(0, this.lockdown - dt);

    const playerRoom = room?.id ?? '';
    const danger = this.computeDanger();
    const context: HunterContext = {
      playerX: this.player.position.x,
      playerZ: this.player.position.z,
      playerRoom,
      playerNoise: this.player.noise,
      playerHidden: this.player.hidden,
      hidingId: this.player.hidingId,
      flashlightOn: this.player.flashlightOn,
      playerYaw: this.player.yaw,
      playerPitch: this.player.pitch,
      flags: this.flags,
      aggressive: this.finalSurvival > 0 || this.lockdown > 0,
      paused: false,
    };
    if (this.audio.isReady) {
      for (const hunter of this.hunters) hunter.setAudioReady();
    }
    if (!this.huntersFrozen) {
      for (const hunter of this.hunters) hunter.update(dt, context);
    }

    const outside = Boolean(room?.outside);
    if (outside !== this.wasOutside) {
      this.wasOutside = outside;
      this.freeAudio.sting('windOutside', 0.2);
    }
    this.freeAudio.update(dt, {
      outside,
      danger: this.hunters.length > 0 ? danger : 0,
      paused: false,
      roomName: room?.name ?? '',
      x: this.player.position.x,
      z: this.player.position.z,
    });
    if (this.world.lightningActive && !this.wasLightning) {
      this.freeAudio.playThunder();
    }
    this.wasLightning = this.world.lightningActive;

    this.updateInteractionPrompt();
    this.evaluateObjectives();
    if (this.mode === 'story' && this.checkpointTimer >= 18) {
      this.checkpointTimer = 0;
      this.saveCheckpoint();
    }
    if (this.saveTimer >= 6) {
      this.saveTimer = 0;
      this.save.addPlayTime(this.playSeconds);
      this.playSeconds = 0;
      this.save.save();
      this.notifySaveWarning();
    }
    if (this.uiTimer >= 0.08) {
      this.uiTimer = 0;
      this.ui.update(this.uiState());
    }
    this.ui.setRecording(this.recordingActive && this.settings.subtitles);
  }

  private handleCaught(hunter: FreeRoamHunter): void {
    if (this.mode === 'explore' || this.dead || this.ending || this.disposed) return;
    this.dead = true;
    this.deathShown = false;
    this.caughtBy = hunter;
    this.caughtTimer = 0;
    this.player.enable(false);
    this.freeAudio.stopRecording();
    this.freeAudio.stop(0.35);
    this.audio.stopVoiceSources(0.08);
    this.ui.setSubtitle(null);
    this.ui.root.classList.add('fr-jumpscare');
    window.setTimeout(() => this.ui?.root.classList.remove('fr-jumpscare'), 1800);
    const scare =
      hunter.spec.id === 'barnaby'
        ? 'jumpscareBarnaby'
        : hunter.spec.id === 'marlow'
          ? 'jumpscareMarlow'
          : hunter.spec.id === 'pepper'
            ? 'jumpscarePepper'
            : 'jumpscareVex';
    const attack =
      hunter.spec.id === 'barnaby'
        ? 'attackBarnaby'
        : hunter.spec.id === 'marlow'
          ? 'attackMarlow'
          : hunter.spec.id === 'pepper'
            ? 'attackPepper'
            : 'attackVex';
    this.audio.play(scare, { volume: 0.95, bus: 'effects' });
    this.audio.play(attack, { volume: 0.7, bus: 'effects', rate: 0.9 });
    this.audio.play('jumpscareImpact', { volume: 0.75, bus: 'effects' });
  }

  private updateDeath(dt: number): void {
    this.caughtTimer += dt;
    if (this.caughtBy) {
      const position = this.caughtBy.root.position;
      const forward = this.caughtBy.root.rotation.y;
      const offsetX = Math.sin(forward) * 0.62;
      const offsetZ = Math.cos(forward) * 0.62;
      const shake = Math.min(0.08, this.caughtTimer * 0.02);
      this.camera.position.set(position.x + offsetX + (Math.random() - 0.5) * shake, 1.62, position.z + offsetZ + (Math.random() - 0.5) * shake);
      this.camera.lookAt(position.x, 1.9, position.z);
      this.camera.rotation.z += (Math.random() - 0.5) * 0.04;
    }
    if (!this.deathShown && this.caughtTimer > 1.45) {
      this.deathShown = true;
      this.releasePointer();
      this.ui.showDeath(
        'YOU WERE FOUND',
        'The building has a long memory. Return to your last checkpoint and try a quieter route.',
        () => this.restartFromCheckpoint(),
      );
    }
  }

  private computeDanger(): number {
    let danger = this.finalSurvival > 0 ? 0.28 : 0;
    for (const hunter of this.hunters) {
      if (!hunter.isVisible()) continue;
      const distance = hunter.getDistanceTo(this.player.position.x, this.player.position.z);
      if (distance > 18) continue;
      const proximity = 1 - distance / 18;
      const state = hunter.getState();
      danger = Math.max(danger, proximity * (state === 'chase' ? 1 : state === 'search' || state === 'investigate' ? 0.55 : 0.24));
    }
    if (this.player.hidden) danger = Math.max(danger, 0.12);
    return Math.min(1, danger);
  }

  private updateFlashlight(dt: number): void {
    if (!this.flashlight) return;
    const battery = this.player.battery;
    let intensity = 0;
    if (this.player.flashlightOn && battery > 0.015) {
      let flicker = 1;
      if (battery < 0.22 && !this.settings.reducedMotion) {
        flicker = 0.55 + Math.random() * 0.5;
      }
      intensity = 60 * flicker;
    }
    this.flashlight.intensity += (intensity - this.flashlight.intensity) * Math.min(1, dt * 16);
    this.flashlight.castShadow = this.shadowQuality();
    void dt;
  }

  private updateInteractionPrompt(): void {
    if (this.player.hidden) {
      this.currentInteraction = null;
      this.nearbyHideId = null;
      return;
    }
    const interaction = this.world.findInteraction(
      this.player.position.x,
      this.player.position.z,
      this.player.yaw,
      this.flags,
      2.7,
    );
    this.currentInteraction = interaction ?? this.findBlockedInteraction();
    this.nearbyHideId = this.world.findHideSpot(this.player.position.x, this.player.position.z, 1.7);
  }

  private findBlockedInteraction(): FreeRoamInteraction | null {
    let best: FreeRoamInteraction | null = null;
    let bestScore = Infinity;
    for (const interaction of this.level.interactions) {
      if (this.world.isInteractionUsed(interaction.id)) continue;
      if (interaction.hiddenUntilFlag && !this.flags.has(interaction.hiddenUntilFlag)) continue;
      if (interaction.hiddenAfterFlag && this.flags.has(interaction.hiddenAfterFlag)) continue;
      const dx = interaction.x - this.player.position.x;
      const dz = interaction.z - this.player.position.z;
      const distance = Math.hypot(dx, dz);
      if (distance > 2.7) continue;
      const forwardX = Math.sin(this.player.yaw);
      const forwardZ = Math.cos(this.player.yaw);
      const alignment = distance < 0.3 ? 1 : (dx * forwardX + dz * forwardZ) / distance;
      if (alignment < 0.2) continue;
      const score = distance + (1 - alignment) * 1.8;
      if (score < bestScore) {
        bestScore = score;
        best = interaction;
      }
    }
    return best;
  }

  private visitRoom(room: FreeRoamRoom): void {
    if (this.visitedRooms.has(room.id)) return;
    this.visitedRooms.add(room.id);
    if (this.mode === 'story') this.save.visitRoom(room.id);
    this.evaluateObjectives();
  }

  private hiddenSpot(): { x: number; z: number } | null {
    if (!this.player.hidden || !this.player.hidingId) return null;
    return this.world.hideSpotPositions.get(this.player.hidingId) ?? null;
  }

  /* ------------------------------------------------------------------ */
  /* Interaction                                                         */
  /* ------------------------------------------------------------------ */

  private interact(): void {
    if (this.cinematic) {
      this.cinematic.skip();
      return;
    }
    if (!this.started || this.paused || this.dead || this.ending || this.loading) return;
    if (this.ui.isModalOpen()) return;
    if (this.player.hidden) {
      this.exitHide();
      return;
    }
    if (this.currentInteraction) {
      this.useInteraction(this.currentInteraction);
      return;
    }
    if (this.nearbyHideId) {
      this.enterHide(this.nearbyHideId);
      return;
    }
    this.ui.toastMessage('NOTHING HERE', 'Move closer to a marked object, a door panel or a hiding place.');
    this.audio.play('buttonPress', { volume: 0.25, bus: 'effects', rate: 0.8 });
  }

  private useInteraction(interaction: FreeRoamInteraction): void {
    if (this.world.isInteractionUsed(interaction.id)) return;
    if (interaction.requiresFlag && !this.flags.has(interaction.requiresFlag)) {
      this.ui.toastMessage('NOT YET', 'That mechanism is still dead. Restore the section first.');
      this.audio.play('buttonPress', { volume: 0.3, bus: 'effects', rate: 0.75 });
      return;
    }
    if (interaction.requiresItem && !this.inventory.includes(interaction.requiresItem)) {
      this.ui.toastMessage('ACCESS DENIED', 'A restricted keycard is required.');
      this.audio.play('buttonPress', { volume: 0.3, bus: 'effects', rate: 0.75 });
      return;
    }
    if (interaction.requiresEvidence && !this.evidence.includes(interaction.requiresEvidence)) {
      this.ui.toastMessage('MISSING CONTEXT', 'Find the relevant document first.');
      this.audio.play('buttonPress', { volume: 0.3, bus: 'effects', rate: 0.75 });
      return;
    }
    if (interaction.kind === 'keypad' && interaction.code) {
      this.pendingKeypad = interaction;
      this.releasePointer();
      this.player.enable(false);
      this.ui.showKeypad(interaction.prompt, 'Enter the four-digit code. Listen for the lock release.');
      this.ui.setFade(0);
      return;
    }
    this.completeInteraction(interaction);
  }

  private submitKeypad(code: string): void {
    const interaction = this.pendingKeypad;
    if (!interaction) return;
    if (code.trim() !== (interaction.code ?? '').trim()) {
      this.ui.keypadResult('ACCESS DENIED — CHECK THE RECORDS');
      this.audio.play('buttonPress', { volume: 0.35, bus: 'effects', rate: 0.7 });
      return;
    }
    this.pendingKeypad = null;
    this.ui.keypadResult(null);
    this.player.enable(true);
    this.requestPointer();
    this.completeInteraction(interaction);
    this.audio.play('doorOpen', { volume: 0.38, bus: 'effects' });
  }

  private completeInteraction(interaction: FreeRoamInteraction): void {
    this.world.setInteractionUsed(interaction.id);
    this.usedInteractions.add(interaction.id);
    this.freeAudio.interaction(interaction.kind);
    if (interaction.setsFlag) this.flags.add(interaction.setsFlag);
    if (interaction.objective) this.flags.add(`obj:${interaction.objective}`);
    if (interaction.consumes) {
      for (const item of interaction.consumes) {
        const index = this.inventory.indexOf(item);
        if (index >= 0) this.inventory.splice(index, 1);
      }
    }
    if (interaction.grants) {
      for (const item of interaction.grants) {
        if (!this.inventory.includes(item)) this.inventory.push(item);
      }
    } else if (interaction.kind === 'fuse' || interaction.kind === 'keycard' || interaction.kind === 'pickup') {
      const item = interaction.target ?? interaction.grants?.[0];
      if (item && !this.inventory.includes(item)) this.inventory.push(item);
    }

    if (this.mode === 'explore') {
      this.completeExploreInteraction(interaction);
    } else {
      this.completeStoryInteraction(interaction);
    }
    this.world.refreshDoors(this.flags, this.inventory);
    this.world.markVisibility(this.flags);
    this.player.infiniteBattery = this.mode === 'explore';
    this.evaluateObjectives();
    if (this.mode === 'explore') {
      this.save.recordExploreState(this.flags, this.usedInteractions);
      this.notifySaveWarning();
    }
    this.saveCheckpoint(true);
    this.updateInteractionPrompt();
  }

  private completeExploreInteraction(interaction: FreeRoamInteraction): void {
    const secret = EXPLORE_SECRETS.find(
      (entry) => entry.id === interaction.target || entry.id === interaction.id,
    );
    if (secret) {
      this.save.addExploreSecret(secret.id);
      this.showDocument({
        kicker: 'SECRET RECOVERED',
        title: secret.title,
        source: secret.hint,
        paragraphs: secret.paragraphs,
        footer: `SECRET ${this.save.data.exploreSecrets.length} / ${EXPLORE_SECRETS.length}`,
      });
      if (secret.recordingId && secret.clips) {
        const recording: FreeRoamRecording = {
          id: secret.recordingId,
          chapter: 1,
          title: secret.title,
          speaker: secret.transcript?.[0]?.speaker ?? 'UNKNOWN',
          clips: secret.clips,
          transcript: secret.transcript ?? [],
        };
        this.save.addRecording(secret.recordingId);
        this.playRecording(recording);
      }
      return;
    }
    if (interaction.body) {
      this.showDocument({
        kicker: interaction.kind === 'panel' ? 'MECHANISM' : 'NOTE',
        title: interaction.prompt,
        paragraphs: [interaction.body],
      });
    }
  }

  private completeStoryInteraction(interaction: FreeRoamInteraction): void {
    const evidence = this.findEvidence(interaction);
    const recording = this.findRecording(interaction, evidence);
    if (evidence) {
      this.recordEvidence(evidence.id);
      this.showDocument({
        kicker: evidence.hidden ? 'HIDDEN EVIDENCE' : 'EVIDENCE RECOVERED',
        title: evidence.title,
        source: evidence.source,
        date: evidence.date,
        paragraphs: evidence.paragraphs,
        footer: interaction.body && interaction.body !== evidence.paragraphs[0]
          ? interaction.body
          : undefined,
      });
    } else if (interaction.body) {
      this.showDocument({
        kicker: interaction.kind === 'terminal' ? 'TERMINAL' : 'NOTE',
        title: interaction.prompt,
        paragraphs: [interaction.body],
      });
    } else if (interaction.grants?.length || interaction.kind === 'fuse' || interaction.kind === 'keycard') {
      this.ui.toastMessage('ITEM RECOVERED', interaction.prompt);
    }
    if (recording) {
      this.save.addRecording(recording.id);
      this.playRecording(recording);
    }
    this.handleEvent(interaction);
  }

  private findEvidence(interaction: FreeRoamInteraction): FreeRoamEvidence | null {
    if (!this.chapterDef) return null;
    const ids = [interaction.evidence, interaction.target].filter((id): id is string => Boolean(id));
    for (const id of ids) {
      const evidence = this.chapterDef.evidence.find((entry) => entry.id === id);
      if (evidence) return evidence;
    }
    return null;
  }

  private findRecording(
    interaction: FreeRoamInteraction,
    evidence: FreeRoamEvidence | null,
  ): FreeRoamRecording | null {
    if (!this.chapterDef) return null;
    const candidates = [interaction.target, evidence?.recordingId].filter((id): id is string => Boolean(id));
    for (const id of candidates) {
      const recording = this.chapterDef.recordings.find((entry) => entry.id === id);
      if (recording) return recording;
    }
    if (interaction.kind === 'recording' && evidence) {
      return {
        id: evidence.id,
        chapter: this.chapter,
        title: evidence.title,
        speaker: evidence.transcript?.[0]?.speaker ?? 'UNKNOWN',
        clips: evidence.recordingId ? [evidence.recordingId] : [],
        transcript: evidence.transcript ?? [],
      };
    }
    return null;
  }

  private recordEvidence(id: string): void {
    if (!this.evidence.includes(id)) this.evidence.push(id);
    this.save.addEvidence(id);
    const evidence = this.chapterDef?.evidence.find((entry) => entry.id === id);
    if (evidence?.hidden) this.ui.toastMessage('HIDDEN EVIDENCE', evidence.title);
  }

  private playRecording(recording: FreeRoamRecording): void {
    this.recordingActive = true;
    this.ui.setRecording(this.settings.subtitles);
    this.freeAudio.playRecording(
      recording,
      (line) => {
        this.showSubtitle(line);
      },
      () => {
        this.recordingActive = false;
        this.ui.setRecording(false);
        this.ui.setSubtitle(null);
      },
    );
  }

  private stopRecording(): void {
    this.freeAudio.stopRecording();
    this.recordingActive = false;
    this.ui.setRecording(false);
    this.ui.setSubtitle(null);
  }

  private showSubtitle(line: { speaker: string; text: string } | null): void {
    this.subtitleLine = line;
    if (!line) {
      if (this.voiceClearTimer) window.clearTimeout(this.voiceClearTimer);
      this.ui.setSubtitle(null);
      return;
    }
    if (this.settings.subtitles) this.ui.setSubtitle(line);
    if (this.voiceClearTimer) window.clearTimeout(this.voiceClearTimer);
    this.voiceClearTimer = window.setTimeout(() => {
      if (!this.recordingActive) this.ui.setSubtitle(null);
    }, 12000);
  }

  private handleEvent(interaction: FreeRoamInteraction): void {
    switch (interaction.event) {
      case 'power':
        this.world.setPowerFactor(1);
        this.audio.play('powerDown', { volume: 0.2, bus: 'effects', rate: 1.4 });
        this.freeAudio.sting('lightOn', 0.5);
        break;
      case 'shutdown':
        this.finalSurvival = 48;
        this.survivalClock = 0;
        this.flags.add('c3_shutdown_ready');
        this.hunters.forEach((hunter) => hunter.activate({
          playerX: this.player.position.x,
          playerZ: this.player.position.z,
          playerRoom: this.currentRoom?.id ?? '',
          playerNoise: 1,
          playerHidden: false,
          hidingId: null,
          flashlightOn: this.player.flashlightOn,
          playerYaw: this.player.yaw,
          playerPitch: this.player.pitch,
          flags: this.flags,
          aggressive: true,
          paused: false,
        }));
        this.ui.toastMessage('CONTAINMENT RELEASED', 'Survive until the shutdown completes.');
        this.audio.play('alarm', { volume: 0.5, bus: 'effects', rate: 0.62 });
        break;
      case 'alarm':
        this.lockdown = 60;
        this.ui.toastMessage('LOCKDOWN', 'The security system is awake. Keep moving.');
        this.audio.play('alarm', { volume: 0.55, bus: 'effects', rate: 0.7 });
        break;
      case 'elevator':
        if (this.mode === 'story') {
          this.flags.add('c1_descend');
          this.evaluateObjectives();
          this.transitionTo(2);
        }
        break;
      case 'chapter':
        if (this.mode === 'story') {
          this.flags.add(this.chapter === 2 ? 'c2_chapter_complete' : 'c3_chapter_complete');
          this.transitionTo((this.chapter + 1) as ChapterId);
        }
        break;
      case 'ending':
        this.openEndingChoices();
        break;
      case 'keypad':
        break;
      default:
        if (interaction.setsFlag === 'c1_route' || interaction.event === 'shelf' || interaction.event === 'panel') {
          this.audio.play('metalGroan', { volume: 0.35, bus: 'effects', rate: 0.9 });
        }
        break;
    }
  }

  private enterHide(id: string): void {
    const spot = this.world.hideSpotPositions.get(id);
    if (!spot) return;
    this.player.hide(id, spot.label);
    this.player.yaw = spot.yaw;
    this.player.position.set(spot.x, 0, spot.z);
    this.ui.toastMessage('HIDDEN', 'You can still hear it moving. Press E to leave.');
    this.audio.play('doorClose', { volume: 0.2, bus: 'effects', rate: 1.4 });
    this.updateInteractionPrompt();
  }

  private exitHide(): void {
    const spot = this.player.hidingId ? this.world.hideSpotPositions.get(this.player.hidingId) : null;
    this.player.exitHide();
    if (spot) {
      // The hiding prop itself is solid. Step outward until a free standing
      // position is found instead of dropping the player inside the furniture.
      let placed = false;
      for (const distance of [0.9, 1.2, 1.5, 1.8, 2.2]) {
        for (const turn of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) {
          const angle = spot.yaw + turn;
          const x = spot.x + Math.sin(angle) * distance;
          const z = spot.z + Math.cos(angle) * distance;
          if (this.world.isBlocked(x, z, 0.36, true)) continue;
          this.player.position.set(x, 0, z);
          placed = true;
          break;
        }
        if (placed) break;
      }
      if (!placed) this.player.position.set(spot.x + Math.sin(spot.yaw) * 0.9, 0, spot.z + Math.cos(spot.yaw) * 0.9);
      this.player.yaw = spot.yaw;
    }
    this.audio.play('doorOpen', { volume: 0.18, bus: 'effects', rate: 1.5 });
  }

  /* ------------------------------------------------------------------ */
  /* Progress and endings                                                */
  /* ------------------------------------------------------------------ */

  private evaluateObjectives(silent = false): void {
    if (this.mode !== 'story' || !this.chapterDef) return;
    let index = this.objectiveIndex;
    let advanced = false;
    while (index < this.chapterDef.objectives.length) {
      const objective = this.chapterDef.objectives[index];
      if (!this.isObjectiveComplete(objective)) break;
      this.flags.add(`obj:${objective.id}`);
      index += 1;
      advanced = true;
      if (!silent) this.ui.toastMessage('OBJECTIVE COMPLETE', objective.text);
    }
    if (index !== this.objectiveIndex) {
      this.objectiveIndex = index;
      this.checkpointTimer = 0;
      this.saveCheckpoint();
    } else if (advanced) {
      this.objectiveIndex = index;
    }
  }

  private isObjectiveComplete(objective: FreeRoamChapter['objectives'][number]): boolean {
    if (this.flags.has(`obj:${objective.id}`)) return true;
    if (objective.flag && this.flags.has(objective.flag)) return true;
    if (objective.evidence && this.evidence.includes(objective.evidence)) return true;
    if (objective.item && this.inventory.includes(objective.item)) return true;
    if (objective.reachRoom && this.visitedRooms.has(objective.reachRoom)) return true;
    return false;
  }

  private saveCheckpoint(force = false): void {
    if (this.mode !== 'story' || !this.started || this.ending || this.loading) return;
    if (!force && this.paused) return;
    this.save.saveCheckpoint({
      chapter: this.chapter,
      objective: this.objectiveIndex,
      x: this.player.position.x,
      z: this.player.position.z,
      yaw: this.player.yaw,
      flags: [...this.flags],
      inventory: [...this.inventory],
      evidence: [...this.evidence],
      usedInteractions: [...this.usedInteractions],
      battery: this.player.battery,
      savedAt: Date.now(),
    });
    this.notifySaveWarning();
  }

  private transitionTo(chapter: ChapterId): void {
    if (this.loading || this.disposed) return;
    if (this.mode !== 'story') return;
    this.loading = true;
    this.player.enable(false);
    this.ui.closeModal();
    this.ui.showLoading(
      chapter === 2 ? 'DESCENDING TO SUBLEVEL B' : 'THE ORIGINAL SITE',
      chapter === 2 ? 'The elevator remembers every floor.' : 'Route 9 · Meridian Industrial Property',
    );
    this.ui.setFade(1);
    this.save.completeChapter(this.chapter);
    this.save.unlockChapter(chapter);
    this.save.addPlayTime(this.playSeconds);
    this.playSeconds = 0;
    this.freeAudio?.stop(0.9);
    window.setTimeout(() => {
      if (this.disposed) return;
      this.chapter = chapter;
      this.options.resume = false;
      this.started = false;
      this.loading = false;
      this.buildWorld();
      this.ui.hideLoading();
      this.ui.setFade(0);
      this.startPlay();
    }, 1200);
  }

  private restartFromCheckpoint(): void {
    if (this.disposed) return;
    this.ui.closeModal();
    this.ending = false;
    this.endingBeat = null;
    this.endingChoiceOpen = false;
    this.dead = false;
    this.deathShown = false;
    this.caughtBy = null;
    this.paused = false;
    this.audio.resume();
    this.audio.setDucked(false);
    this.ui.root.classList.remove('fr-jumpscare');
    this.ui.setPaused(false);
    this.ui.setCinematic(false);
    this.ui.showLoading('RETURNING', 'Back to the last checkpoint.');
    this.options.resume = true;
    this.started = false;
    this.loading = true;
    this.buildWorld();
    window.setTimeout(() => {
      if (this.disposed) return;
      this.loading = false;
      this.ui.hideLoading();
      this.ui.setFade(0);
      this.startPlay();
    }, 450);
  }

  private openEndingChoices(): void {
    this.releasePointer();
    const keyCount = this.countKeyEvidence();
    const hiddenCount = this.countHiddenEvidence();
    const choices: ChoiceOption[] = [
      {
        id: 'escape',
        title: 'LEAVE WITH WHAT YOU HAVE',
        detail: 'Take the archive and walk away. Some of it will survive.',
      },
      {
        id: 'coverup',
        title: 'BURN THE ARCHIVE',
        detail: 'Destroy the evidence. The danger ends here. The truth does not.',
      },
      {
        id: 'truth',
        title: 'SEND EVERYTHING',
        detail:
          keyCount >= 9
            ? 'Enough names, dates and recordings to make the story impossible to bury.'
            : `Recover at least 9 key files first. You have ${keyCount}.`,
        disabled: keyCount < 9,
      },
    ];
    if (hiddenCount >= this.countHiddenTotal()) {
      choices.push({
        id: 'hidden',
        title: 'FOLLOW THE ERASED NAME',
        detail: 'Every erased record is in your hands. The archive has one more thing to show you.',
      });
    }
    this.endingChoiceOpen = true;
    this.player.enable(false);
    this.ui.showChoices(choices);
  }

  private resolveEnding(id: EndingId): void {
    if (!this.endingChoiceOpen) return;
    this.releasePointer();
    this.endingChoiceOpen = false;
    this.ending = true;
    this.ui.closeModal();
    this.flags.add('c3_ending');
    this.flags.add(`c3_ending_${id}`);
    this.evaluateObjectives();
    this.save.recordEnding(id);
    this.save.completeChapter(3);
    this.save.addPlayTime(this.playSeconds);
    this.playSeconds = 0;
    this.notifySaveWarning();
    this.hunters.forEach((hunter) => hunter.freeze());
    this.freeAudio.stopRecording();
    this.freeAudio.stop(0.6);
    this.audio.play('powerDown', { volume: 0.32, bus: 'effects', rate: 0.8 });
    this.startEndingBeat(id);
  }

  private startEndingBeat(id: EndingId): void {
    const config = ENDING_SCENE[id];
    const forward = new THREE.Vector3(Math.sin(this.player.yaw), 0, Math.cos(this.player.yaw));
    this.endingBeat = {
      id,
      elapsed: 0,
      duration: config.duration,
      start: this.camera.position.clone(),
      forward,
    };
    this.ui.setEndingBeat(true, id);
    this.world.setPowerFactor(config.power);
    if (this.flashlight) this.flashlight.intensity = 0;
    this.scene.background = new THREE.Color(config.fog);
    if (this.scene.fog instanceof THREE.FogExp2) this.scene.fog.color.set(config.fog);
  }

  private updateEndingBeat(dt: number): void {
    const beat = this.endingBeat;
    if (!beat) return;
    beat.elapsed += dt;
    const config = ENDING_SCENE[beat.id];
    const linear = Math.min(1, beat.elapsed / beat.duration);
    const t = 1 - (1 - linear) ** 3;
    const position = beat.start.clone()
      .addScaledVector(beat.forward, config.forward * t);
    position.y += config.rise * t;
    const target = beat.start.clone()
      .addScaledVector(beat.forward, config.lookForward)
      .add(new THREE.Vector3(0, config.lookY, 0));
    this.camera.position.copy(position);
    this.camera.lookAt(target);
    if (linear >= 1) {
      const id = beat.id;
      this.endingBeat = null;
      this.presentEnding(id);
    }
  }

  private presentEnding(id: EndingId): void {
    this.ui.setEndingBeat(false, id);
    const base = ENDING_CONTENT[id];
    const presentation: EndingPresentation = {
      ...base,
      id,
      stats: [
        `EVIDENCE ${this.save.data.evidence.length}`,
        `HIDDEN ${this.countHiddenEvidence()} / ${this.countHiddenTotal()}`,
        `ENDINGS ${this.save.data.endings.length} / 4`,
        `TIME ${formatTime(this.save.data.playSeconds)}`,
      ],
    };
    this.ui.showEnding(presentation);
    const clips = ENDING_VOICE[id] ?? [];
    const lines = clips
      .map((clip) => FREE_ROAM_VOICE_BY_ID.get(clip))
      .filter((line): line is NonNullable<typeof line> => Boolean(line))
      .map((line) => ({ speaker: line.speaker, text: line.text }));
    this.freeAudio.playEndingVoice(
      clips,
      lines,
      (line) => this.showSubtitle(line),
      () => this.ui.setSubtitle(null),
    );
  }

  private countKeyEvidence(): number {
    let count = 0;
    for (const chapter of [getChapter(1), getChapter(2), getChapter(3)]) {
      for (const evidence of chapter.evidence) {
        if (evidence.key && this.save.data.evidence.includes(evidence.id)) count += 1;
      }
    }
    return count;
  }

  private countHiddenEvidence(): number {
    let count = 0;
    for (const chapter of [getChapter(1), getChapter(2), getChapter(3)]) {
      for (const evidence of chapter.evidence) {
        if (evidence.hidden && this.save.data.evidence.includes(evidence.id)) count += 1;
      }
    }
    return count;
  }

  private countHiddenTotal(): number {
    return [getChapter(1), getChapter(2), getChapter(3)].reduce(
      (total, chapter) => total + chapter.evidence.filter((evidence) => evidence.hidden).length,
      0,
    );
  }

  /* ------------------------------------------------------------------ */
  /* Rare events                                                         */
  /* ------------------------------------------------------------------ */

  private updateRare(dt: number, room: FreeRoamRoom | null): void {
    if (this.mode !== 'story' || !this.apparition || this.ending || this.player.hidden) return;
    if (this.rareTimeLeft > 0) {
      this.rareTimeLeft -= dt;
      const root = this.apparition.root;
      const dx = root.position.x - this.player.position.x;
      const dz = root.position.z - this.player.position.z;
      const distance = Math.hypot(dx, dz);
      const forwardX = Math.sin(this.player.yaw);
      const forwardZ = Math.cos(this.player.yaw);
      const alignment = distance > 0.01 ? (dx / distance) * forwardX + (dz / distance) * forwardZ : 1;
      if (alignment > 0.9 && distance < 16) this.apparitionLook += dt;
      else this.apparitionLook = Math.max(0, this.apparitionLook - dt * 0.5);
      if (this.apparitionLook > 0.75 || this.rareTimeLeft <= 0) {
        root.visible = false;
        this.rareTimeLeft = 0;
        this.apparitionLook = 0;
        this.freeAudio.sting('whisper', 0.28);
        this.audio.play('electricSpark', { volume: 0.15, bus: 'effects' });
      }
      return;
    }
    this.rareTimer -= dt;
    if (this.rareTimer > 0) return;
    this.rareTimer = 34 + Math.random() * 48;
    const candidates = this.level.rooms.filter((candidate) => {
      if (candidate.id === room?.id) return false;
      const cx = (candidate.minX + candidate.maxX) / 2;
      const cz = (candidate.minZ + candidate.maxZ) / 2;
      const distance = Math.hypot(cx - this.player.position.x, cz - this.player.position.z);
      return distance > 7 && distance < 19;
    });
    const target = candidates[Math.floor(Math.random() * candidates.length)];
    if (!target) return;
    const root = this.apparition.root;
    root.position.set((target.minX + target.maxX) / 2, 0, (target.minZ + target.maxZ) / 2);
    const dx = this.player.position.x - root.position.x;
    const dz = this.player.position.z - root.position.z;
    root.rotation.y = Math.atan2(dx, dz);
    root.visible = true;
    this.rareTimeLeft = 5.5;
    this.apparitionLook = 0;
    this.freeAudio.sting('metalGroan', 0.22);
  }

  /* ------------------------------------------------------------------ */
  /* Audio / settings / lifecycle                                        */
  /* ------------------------------------------------------------------ */

  onAudioReady(): void {
    if (this.disposed) return;
    this.freeAudio?.start();
    this.freeAudio?.onAudioReady();
    for (const hunter of this.hunters) hunter.setAudioReady();
    if (this.cinematic) this.cinematic.setAudioReady();
  }

  applySettings(next: GameSettings, fromUi = false): void {
    this.settings = { ...next, bindings: { ...next.bindings } };
    this.player?.setSettings(this.settings);
    this.ui.applySettings(this.settings);
    this.applyRendererSettings();
    this.resize(window.innerWidth, window.innerHeight);
    this.options.callbacks.onSettings(this.settings);
    if (fromUi) this.audio.play('uiClick', { volume: 0.25, bus: 'effects' });
  }

  private applyRendererSettings(): void {
    const presetName = this.effectivePreset();
    const preset = GAME_CONFIG.graphics.presets[presetName];
    this.renderer.shadowMap.enabled = preset.shadows;
    this.renderer.toneMappingExposure = 1.08 * this.settings.brightness;
    if (this.flashlight) this.flashlight.castShadow = this.shadowQuality();
  }

  private effectivePreset(): GraphicsPreset {
    return this.settings.performanceMode ? 'LOW' : this.settings.graphicsPreset;
  }

  resize(width: number, height: number): void {
    if (!this.camera) return;
    this.camera.aspect = Math.max(0.4, width / height);
    this.camera.updateProjectionMatrix();
    this.cinematic?.resize(width, height);
    const preset = GAME_CONFIG.graphics.presets[this.effectivePreset()];
    const scale = Math.min(1, this.settings.resolutionScale);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.pixelRatioCap) * scale);
    this.renderer.setSize(width, height);
  }

  render(target: THREE.WebGLRenderer): void {
    if (this.disposed) return;
    if (this.cinematic) {
      this.cinematic.render(target);
      return;
    }
    if (this.loading || !this.scene) {
      target.setClearColor(0x020305, 1);
      target.clear();
      return;
    }
    target.render(this.scene, this.camera);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.save.addPlayTime(this.playSeconds);
    this.playSeconds = 0;
    this.save.save();
    this.unbindInput();
    this.releasePointer();
    this.cinematic?.dispose();
    this.cinematic = null;
    this.freeAudio?.stop(0.2);
    this.disposeLevel();
    this.ui.dispose();
    if (this.audio.isReady) {
      this.audio.resume();
      this.audio.setDucked(false);
    }
  }

  private aspect(): number {
    return Math.max(0.4, window.innerWidth / Math.max(240, window.innerHeight));
  }

  private lowDoorwayNear(): boolean {
    for (const door of this.level.doors) {
      if (!door.crouchOnly) continue;
      const x = door.axis === 'z' ? door.center : door.coord;
      const z = door.axis === 'z' ? door.coord : door.center;
      if (Math.hypot(x - this.player.position.x, z - this.player.position.z) < 2.4) return true;
    }
    return false;
  }

  private objectiveText(): string {
    if (this.mode === 'explore') return 'Explore the diner at your own pace.';
    const objective = this.chapterDef?.objectives[this.objectiveIndex];
    return objective?.text ?? 'The truth is waiting.';
  }

  private objectiveDetail(): string {
    if (this.mode === 'explore') {
      const remaining = Math.max(0, EXPLORE_SECRETS.length - this.save.data.exploreSecrets.length);
      return remaining > 0
        ? `${remaining} hidden detail${remaining === 1 ? '' : 's'} still undiscovered.`
        : 'Every hidden detail has been recovered.';
    }
    const objective = this.chapterDef?.objectives[this.objectiveIndex];
    return objective?.detail ?? 'The final decision is yours.';
  }

  private uiState(): UIState {
    const chapterLabel = this.mode === 'story' ? `CHAPTER ${roman(this.chapter)}` : 'EXPLORE MODE';
    const chapterTitle = this.mode === 'story'
      ? this.chapterDef?.title ?? 'THE AFTERMATH'
      : 'STARLIGHT FAMILY DINER';
    const room = this.currentRoom;
    let prompt: string | null = null;
    if (this.player.hidden) prompt = 'LEAVE HIDING PLACE';
    else if (this.currentInteraction) prompt = `[E] ${this.currentInteraction.prompt}`;
    else if (!this.player.crouched && this.lowDoorwayNear()) {
      prompt = '[C] Crouch to pass under the bulkhead';
    } else if (this.nearbyHideId) {
      const spot = this.world.hideSpotPositions.get(this.nearbyHideId);
      prompt = `[E] Hide — ${spot?.label ?? 'Hiding place'}`;
    }
    return {
      chapterLabel,
      chapterTitle,
      roomName: room?.name ?? 'UNKNOWN',
      objectiveText: this.objectiveText(),
      objectiveDetail: this.objectiveDetail(),
      objectiveIndex: this.objectiveIndex,
      objectiveTotal: this.mode === 'story' ? this.chapterDef?.objectives.length ?? 0 : 0,
      battery: this.player.battery,
      stamina: this.player.stamina,
      evidence: this.evidence.length,
      evidenceTotal: this.chapterDef?.evidence.length ?? 0,
      secrets: this.save.data.exploreSecrets.length,
      secretsTotal: EXPLORE_SECRETS.length,
      prompt,
      danger: this.hunters.length > 0 ? this.computeDanger() : 0,
      hidden: this.player.hidden,
      paused: this.paused,
      mode: this.mode,
      sprinting: this.player.isSprinting,
      crouched: this.player.crouched,
      flashlightOn: this.player.flashlightOn,
      countdown: this.finalSurvival,
      lockdown: this.lockdown,
      recording: this.recordingActive,
    };
  }

  /** Development-only inspection and fast-forward hooks used by Playwright. */
  debugState(): {
    mode: string;
    chapter: number;
    started: boolean;
    paused: boolean;
    dead: boolean;
    ending: boolean;
    cinematic: boolean;
    loading: boolean;
    objective: string;
    objectiveIndex: number;
    objectiveTotal: number;
    room: string;
    x: number;
    z: number;
    flags: string[];
    usedInteractions: string[];
    evidence: number;
    inventory: string[];
    secrets: number;
    endings: string[];
    hunters: number;
    viewX: number;
    viewZ: number;
    inputEnabled: boolean;
    heldKeys: string[];
    velocityX: number;
    velocityZ: number;
    survival: number;
    crouched: boolean;
    crouchToggled: boolean;
    flashlightOn: boolean;
    yaw: number;
    pitch: number;
  } {
    const direction = new THREE.Vector3();
    this.camera.getWorldDirection(direction);
    return {
      mode: this.mode,
      chapter: this.chapter,
      started: this.started,
      paused: this.paused,
      dead: this.dead,
      ending: this.ending,
      cinematic: Boolean(this.cinematic),
      loading: this.loading,
      objective: this.objectiveText(),
      objectiveIndex: this.objectiveIndex,
      objectiveTotal: this.chapterDef?.objectives.length ?? 0,
      room: this.currentRoom?.name ?? '',
      x: this.player.position.x,
      z: this.player.position.z,
      flags: [...this.flags],
      usedInteractions: [...this.usedInteractions],
      evidence: this.evidence.length,
      inventory: [...this.inventory],
      secrets: this.save.data.exploreSecrets.length,
      endings: [...this.save.data.endings],
      hunters: this.hunters.length,
      viewX: direction.x,
      viewZ: direction.z,
      inputEnabled: this.player.inputEnabled,
      heldKeys: this.player.heldKeys,
      velocityX: this.player.velocityX,
      velocityZ: this.player.velocityZ,
      survival: this.finalSurvival,
      crouched: this.player.crouched,
      crouchToggled: this.player.crouchToggled,
      flashlightOn: this.player.flashlightOn,
      yaw: this.player.yaw,
      pitch: this.player.pitch,
    };
  }

  debugTeleport(x: number, z: number): void {
    this.player.teleport(x, z, this.player.yaw);
    this.updateInteractionPrompt();
  }

  /** Fast-forward a room discovery for automated chapter-flow tests. */
  debugVisit(roomId: string): void {
    const room = this.level.rooms.find((entry) => entry.id === roomId);
    if (!room) return;
    this.visitedRooms.add(room.id);
    if (this.mode === 'story') this.save.visitRoom(room.id);
    this.evaluateObjectives();
  }

  debugInteract(): void {
    this.interact();
  }

  debugUse(id: string): void {
    const interaction = this.level.interactions.find((entry) => entry.id === id);
    if (!interaction || this.world.isInteractionUsed(interaction.id)) return;
    if (interaction.kind === 'keypad' && interaction.code) {
      this.pendingKeypad = interaction;
      this.completeInteraction(interaction);
      return;
    }
    this.completeInteraction(interaction);
  }

  debugSetFlag(flag: string): void {
    this.flags.add(flag);
    this.world.refreshDoors(this.flags, this.inventory);
    this.world.markVisibility(this.flags);
    this.evaluateObjectives();
    this.saveCheckpoint(true);
  }

  debugEnding(id: EndingId): void {
    if (this.ending) return;
    this.endingChoiceOpen = true;
    this.resolveEnding(id);
  }

  debugSkipCinematic(): void {
    this.cinematic?.skip();
  }

  debugKill(): void {
    const hunter = this.hunters[0];
    if (hunter) this.handleCaught(hunter);
  }

  debugFreezeHunters(): void {
    this.huntersFrozen = true;
    this.hunters.forEach((hunter) => hunter.freeze());
  }

  debugExit(): void {
    this.exitToMenu();
  }

  /* ------------------------------------------------------------------ */
  /* Input                                                               */
  /* ------------------------------------------------------------------ */

  private bindInput(): void {
    window.addEventListener('keydown', this.onKeyDown, { capture: true });
    window.addEventListener('keyup', this.onKeyUp, { capture: true });
    this.canvas.addEventListener('pointerdown', this.onCanvasPointerDown);
    document.addEventListener('mousemove', this.onMouseMove);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    this.canvas.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('beforeunload', this.onBeforeUnload);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.ui.onLook = (dx, dy) => this.player?.addTouchLook(dx, dy);
  }

  private unbindInput(): void {
    window.removeEventListener('keydown', this.onKeyDown, { capture: true });
    window.removeEventListener('keyup', this.onKeyUp, { capture: true });
    this.canvas.removeEventListener('pointerdown', this.onCanvasPointerDown);
    document.removeEventListener('mousemove', this.onMouseMove);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('beforeunload', this.onBeforeUnload);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    if (this.disposed) return;
    if (this.cinematic) {
      if (event.code === 'Escape' || event.code === 'Space') {
        event.preventDefault();
        this.cinematic.skip();
      }
      return;
    }
    if (this.dead) {
      // Escape must never dismiss the death panel: the retry button is the only
      // visible way forward, especially on touch devices without Enter.
      if (event.code === 'Escape') event.preventDefault();
      if (event.code === 'Enter' && this.deathShown) this.restartFromCheckpoint();
      return;
    }
    if (this.endingChoiceOpen) {
      // The final decision cannot be deferred; keep the panel and its choices.
      if (event.code === 'Escape') event.preventDefault();
      return;
    }
    if (event.code === 'Escape') {
      event.preventDefault();
      if (this.ending) return;
      if (this.ui.isSettingsOpen()) {
        this.ui.closeSettings();
        return;
      }
      if (this.ui.isModalOpen()) {
        this.closeModal();
        return;
      }
      if (this.paused) this.resume();
      else this.pause();
      return;
    }
    if (this.ending || this.loading || this.paused) return;
    if (this.ui.isModalOpen() || this.ui.isSettingsOpen()) return;
    if (event.code === 'KeyE' && !event.repeat) {
      event.preventDefault();
      this.interact();
      return;
    }
    const handled = this.player?.handleKey(event, true) ?? false;
    if (handled) event.preventDefault();
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    if (this.disposed || this.cinematic) return;
    const handled = this.player?.handleKey(event, false) ?? false;
    if (handled) event.preventDefault();
  };

  private onCanvasPointerDown = (event: PointerEvent): void => {
    if (this.cinematic || !this.started || this.paused || this.dead || this.ending || this.ui.isModalOpen()) return;
    if (event.pointerType !== 'mouse') return;
    this.dragging = true;
    this.lastPointerX = event.clientX;
    this.lastPointerY = event.clientY;
    this.requestPointer();
  };

  private requestPointer(): void {
    if (this.ui.root.classList.contains('touch') || document.pointerLockElement === this.canvas) return;
    try {
      const request = this.canvas.requestPointerLock();
      if (request && typeof request.catch === 'function') request.catch(() => undefined);
    } catch {
      /* pointer lock is optional; drag-look remains available */
    }
  }

  private releasePointer(): void {
    if (document.pointerLockElement === this.canvas) {
      try {
        document.exitPointerLock();
      } catch {
        /* ignore */
      }
    }
    this.pointing = false;
    this.dragging = false;
  }

  private onMouseMove = (event: MouseEvent): void => {
    if (this.disposed || this.cinematic || !this.started || this.paused || this.dead || this.ending || this.ui.isModalOpen()) return;
    if (document.pointerLockElement === this.canvas) {
      this.player.look(event.movementX, event.movementY);
    } else if (this.dragging) {
      const dx = event.clientX - this.lastPointerX;
      const dy = event.clientY - this.lastPointerY;
      this.lastPointerX = event.clientX;
      this.lastPointerY = event.clientY;
      this.player.look(dx, dy);
    }
  };

  private onPointerLockChange = (): void => {
    this.pointing = document.pointerLockElement === this.canvas;
  };

  private onContextMenu = (event: MouseEvent): void => {
    if (this.started) event.preventDefault();
  };

  private onBeforeUnload = (): void => {
    if (this.mode === 'story' && this.started && !this.ending) this.saveCheckpoint();
    this.save.addPlayTime(this.playSeconds);
    this.save.save();
  };

  private onVisibilityChange = (): void => {
    if (document.hidden && this.started && !this.paused && !this.ending && !this.dead) this.pause();
  };
}

function roman(chapter: number): string {
  return chapter === 1 ? 'I' : chapter === 2 ? 'II' : 'III';
}

function formatTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  return hours > 0 ? `${hours}H ${minutes}M` : `${minutes}M`;
}
