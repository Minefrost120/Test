import * as THREE from 'three';
import type { AudioManager } from '../game/AudioManager';
import type { RoomId } from '../game/types';
import { ROOMS } from '../world/Room';
import { SpatialAudio } from './SpatialAudio';
import { getAnnouncementVoiceClipIds } from './VoiceLibrary';

interface AmbienceContext {
  night: number;
  ventActivity: number;
  tabletOpen: boolean;
  powerOut: boolean;
}

interface RoomEmitter {
  room: RoomId;
  anchor: THREE.Object3D;
  loop: THREE.PositionalAudio | null;
}

/**
 * The restaurant is never silent. A low ventilation bed sits under the office,
 * each major room has its own positional room tone, and a scheduler drops in
 * creaks, pipes, distant steps and speaker announcements at irregular
 * intervals. None of these events touches gameplay state.
 */
export class AmbienceDirector {
  private readonly spatial: SpatialAudio;
  private readonly emitters: RoomEmitter[] = [];
  private readonly anchors: THREE.Object3D[] = [];
  private started = false;
  private menu = true;
  private suspended = false;
  private eventTimer = 9;
  private eventBag: (() => void)[] = [];
  private announcementIndex = 0;
  private announcementToken = 0;
  private officeVentId = '';
  private menuIds: string[] = [];

  constructor(
    private readonly audio: AudioManager,
    private readonly scene: THREE.Scene,
  ) {
    this.spatial = new SpatialAudio(audio);
  }

  /** Must be called after audio.unlock() so positional nodes can be created. */
  startGame(night: number): void {
    if (!this.audio.isReady) return;
    this.announcementToken += 1;
    this.stopMenu();
    this.menu = false;
    this.suspended = false;
    this.started = true;
    this.buildRoomEmitters();
    this.officeVentId = this.audio.startLoop('ventilation', {
      id: 'office-ventilation',
      volume: 0.17,
      bus: 'ambient',
      fadeSeconds: 1.2,
    });
    this.eventTimer = 8 + Math.random() * 10;
    this.rebuildEventBag(night);
    this.setVentActivity(0);
  }

  startMenu(): void {
    if (!this.audio.isReady || this.suspended) return;
    this.announcementToken += 1;
    this.stopGame();
    this.menu = true;
    this.started = true;
    if (this.menuIds.length > 0) {
      // AudioManager.stopAllLoops() may have torn these down from a menu
      // transition. The cache must not claim a loop that is no longer live.
      if (this.menuIds.every((id) => this.audio.isLoopPlaying(id))) return;
      this.stopMenuBed(0.15);
    }
    this.menuIds = [
      this.audio.startLoop('menuDrone', {
        id: 'menu-drone',
        volume: 0.24,
        bus: 'ambient',
        fadeSeconds: 1.8,
      }),
      this.audio.startLoop('menuHum', {
        id: 'menu-hum',
        volume: 0.08,
        bus: 'ambient',
        fadeSeconds: 1.8,
      }),
      this.audio.startLoop('musicBox', {
        id: 'menu-music',
        volume: 0.055,
        bus: 'music',
        rate: 0.74,
        fadeSeconds: 2.4,
      }),
      this.audio.startLoop('roomVent', {
        id: 'menu-vent',
        volume: 0.06,
        bus: 'ambient',
        rate: 0.9,
        fadeSeconds: 2,
      }),
    ].filter(Boolean);
    this.eventTimer = 12 + Math.random() * 16;
  }

  /** Called every frame in gameplay and menu/intro phases. */
  update(dt: number, context: AmbienceContext): void {
    if (!this.started || this.suspended) return;
    if (!this.menu) this.setVentActivity(context.ventActivity);
    this.eventTimer -= dt;
    if (this.eventTimer > 0) return;
    this.eventTimer = (this.menu ? 15 : 10) + Math.random() * (this.menu ? 26 : 18);
    if (this.menu) {
      this.menuEvent();
      return;
    }
    if (context.powerOut) return;
    if (this.eventBag.length === 0) this.rebuildEventBag(context.night);
    const event = this.eventBag.pop();
    event?.();
  }

  /** Rare cues called by the story's unexplained events. */
  playRare(
    kind: 'child_laugh' | 'speaker' | 'pipes' | 'backstage' | 'steps' | 'music_box' | 'singing',
  ): void {
    if (!this.started || this.suspended) return;
    switch (kind) {
      case 'child_laugh':
        this.atRoom('party', 'childLaugh', 0.3, 1.3, 0.92 + Math.random() * 0.12);
        break;
      case 'speaker':
        this.speakerAnnouncement();
        break;
      case 'pipes':
        this.atRoom('kitchen', 'pipeRattle', 0.34, 2.2, 0.9 + Math.random() * 0.16);
        break;
      case 'backstage':
        this.atRoom('backstage', 'backstageBang', 0.36, 1.7, 0.85 + Math.random() * 0.2);
        break;
      case 'steps':
        this.atRoom('dining', 'distanceSteps', 0.24, 2.8, 0.9 + Math.random() * 0.1);
        break;
      case 'music_box':
        this.atRoom('main_stage', 'musicBox', 0.11, 2.2, 0.78 + Math.random() * 0.08);
        break;
      case 'singing':
        this.atRoom('main_stage', 'distantSinging', 0.19, 3.2, 0.82 + Math.random() * 0.08);
        break;
    }
  }

  private buildRoomEmitters(): void {
    if (this.emitters.length > 0) return;
    const rooms: { room: RoomId; asset: 'roomDining' | 'roomBackstage' | 'roomStage' | 'roomVent'; volume: number; rate: number; height?: number }[] = [
      { room: 'dining', asset: 'roomDining', volume: 0.15, rate: 0.9 },
      { room: 'backstage', asset: 'roomBackstage', volume: 0.13, rate: 0.85 },
      { room: 'main_stage', asset: 'roomStage', volume: 0.1, rate: 0.8 },
      { room: 'party', asset: 'roomVent', volume: 0.12, rate: 0.8, height: 3.1 },
      { room: 'kitchen', asset: 'roomBackstage', volume: 0.12, rate: 0.73 },
      { room: 'west_hall', asset: 'roomStage', volume: 0.09, rate: 0.66 },
      { room: 'east_hall', asset: 'roomStage', volume: 0.09, rate: 0.62 },
      { room: 'west_corner', asset: 'roomDining', volume: 0.08, rate: 0.58 },
      { room: 'east_corner', asset: 'roomDining', volume: 0.08, rate: 0.56 },
      { room: 'storage', asset: 'roomBackstage', volume: 0.1, rate: 0.6 },
      { room: 'arcade', asset: 'roomDining', volume: 0.09, rate: 0.7 },
    ];
    for (const spec of rooms) {
      const room = ROOMS[spec.room];
      const anchor = new THREE.Object3D();
      anchor.name = `ambience-${spec.room}`;
      anchor.position.set(
        (room.bounds.minX + room.bounds.maxX) / 2,
        spec.height ?? 1.7,
        (room.bounds.minZ + room.bounds.maxZ) / 2,
      );
      this.scene.add(anchor);
      this.anchors.push(anchor);
      const loop = this.spatial.attachLoop(anchor, spec.asset, {
        volume: spec.volume,
        refDistance: 3.4,
        rolloff: 1.1,
        maxDistance: 32,
        rate: spec.rate,
        bus: 'ambient',
      });
      if (loop) loop.play();
      this.emitters.push({ room: spec.room, anchor, loop });
    }
  }

  private setVentActivity(activity: number): void {
    const clamped = Math.max(0, Math.min(1, activity));
    for (const emitter of this.emitters) {
      if (emitter.room === 'party') {
        this.audio.setPositionalVolume(emitter.loop, 0.07 + clamped * 0.18, 0.4);
      }
    }
    if (this.officeVentId) this.audio.setLoopVolume(this.officeVentId, 0.12 + clamped * 0.08, 0.5);
  }

  private rebuildEventBag(night: number): void {
    const bag: (() => void)[] = [
      () => this.atRoom('kitchen', 'pipes', 0.28, 3.4, 0.9 + Math.random() * 0.16),
      () => this.atRoom('kitchen', 'pipeRattle', 0.26, 2.4, 0.9 + Math.random() * 0.2),
      () => this.atRoom('west_hall', 'metalGroan', 0.3, 2.4, 0.8 + Math.random() * 0.2),
      () => this.atRoom('east_hall', 'distanceSteps', 0.22, 2.8, 0.88 + Math.random() * 0.16),
      () => this.atRoom('backstage', 'backstageBang', 0.3, 1.9, 0.85 + Math.random() * 0.2),
      () => this.atRoom('dining', 'distanceSteps', 0.2, 2.9, 0.92 + Math.random() * 0.1),
      () => this.atRoom('main_stage', 'metalGroan', 0.22, 2.8, 0.76 + Math.random() * 0.15),
      () => this.speakerAnnouncement(),
      () => this.atRoom('party', 'distantSinging', 0.16, 3.6, 0.8 + Math.random() * 0.08),
      () => this.audio.play('whisper', { volume: 0.18, bus: 'ambient', rate: 0.86 }),
      () => this.audio.play('static', { volume: 0.16, bus: 'ambient', rate: 0.9 }),
    ];
    if (night >= 2) {
      bag.push(() => this.atRoom('party', 'childLaugh', 0.24, 1.5, 0.9 + Math.random() * 0.12));
    }
    if (night >= 3) {
      bag.push(() => this.atRoom('main_stage', 'musicBox', 0.1, 2.4, 0.78 + Math.random() * 0.06));
    }
    // Fisher-Yates once per night rather than sorting with a random comparator.
    for (let i = bag.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    this.eventBag = bag;
  }

  private menuEvent(): void {
    const events: (() => void)[] = [
      () => this.audio.play('metalGroan', { volume: 0.16, bus: 'ambient', rate: 0.72 }),
      () => this.audio.play('pipes', { volume: 0.12, bus: 'ambient', rate: 0.78 }),
      () => this.audio.play('backstageBang', { volume: 0.13, bus: 'ambient', rate: 0.8 }),
      () => this.audio.play('distanceSteps', { volume: 0.1, bus: 'ambient', rate: 0.72 }),
      () => this.audio.play('buzz', { volume: 0.07, bus: 'ambient', rate: 0.66 }),
      () => this.audio.play('static', { volume: 0.08, bus: 'ambient', rate: 0.8 }),
      () => this.speakerAnnouncement(0.18),
    ];
    events[Math.floor(Math.random() * events.length)]?.();
  }

  private atRoom(
    room: RoomId,
    asset:
      | 'pipes'
      | 'pipeRattle'
      | 'distanceSteps'
      | 'metalGroan'
      | 'backstageBang'
      | 'childLaugh'
      | 'musicBox'
      | 'distantSinging'
      | 'ventImpact',
    volume: number,
    refDistance: number,
    rate: number,
  ): void {
    const emitter = this.emitters.find((candidate) => candidate.room === room);
    if (!emitter) return;
    this.spatial.playOnce(
      emitter.anchor,
      asset,
      { volume, refDistance, rolloff: 1.2, maxDistance: 36, rate, bus: 'ambient' },
      0,
      `ambience-${room}-${asset}`,
    );
  }

  private speakerAnnouncement(volume = 0.42): void {
    const ids = getAnnouncementVoiceClipIds();
    if (ids.length === 0) {
      this.audio.play('speakerBed', { volume: volume * 0.5, bus: 'effects' });
      return;
    }
    const id = ids[this.announcementIndex % ids.length];
    const token = this.announcementToken;
    this.announcementIndex += 1;
    this.audio.play('speakerBed', { volume: volume * 0.28, bus: 'ambient', rate: 0.85 });
    void this.audio.loadVoice(id).then((buffer) => {
      if (token !== this.announcementToken) return;
      if (!buffer || !this.started || this.suspended || this.menu) return;
      // The speakers are part of the building, not the office: play the
      // announcement through the voice bus rather than attaching it to a room.
      this.audio.playVoiceClip(id, {
        kind: 'announcement',
        volume,
        rate: 0.94,
      });
    });
  }

  /** Fade the gameplay beds without tearing down the menu machinery. */
  stopGameplay(fade = 0.9): void {
    this.announcementToken += 1;
    for (const emitter of this.emitters) {
      this.spatial.detach(emitter.anchor, emitter.loop, fade);
      emitter.loop = null;
    }
    this.emitters.length = 0;
    if (this.officeVentId) {
      this.audio.stopLoop(this.officeVentId, fade);
      this.officeVentId = '';
    }
  }

  stopMenuBed(fade = 0.7): void {
    for (const id of this.menuIds) if (id) this.audio.stopLoop(id, fade);
    this.menuIds = [];
  }

  stop(): void {
    this.started = false;
    this.suspended = true;
    this.stopGame();
    this.stopMenu();
  }

  setSuspended(suspended: boolean): void {
    this.suspended = suspended;
    if (suspended) {
      this.announcementToken += 1;
      this.stopGame();
      this.stopMenu();
    }
  }

  private stopGame(): void {
    this.stopGameplay(0.6);
    for (const anchor of this.anchors) anchor.removeFromParent();
    this.anchors.length = 0;
  }

  private stopMenu(): void {
    this.stopMenuBed(0.8);
  }

  dispose(): void {
    this.stop();
    for (const anchor of this.anchors) anchor.removeFromParent();
    this.anchors.length = 0;
  }
}
