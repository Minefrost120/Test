import type { AudioManager } from '../game/AudioManager';
import type { AudioAssetName } from '../audio/AudioAssets';
import type { FreeRoamLevel, FreeRoamRecording } from './types';
import type { FreeRoamWorld } from './FreeRoamWorld';
import type { PositionalAudio } from 'three';

interface AmbientContext {
  outside: boolean;
  danger: number;
  paused: boolean;
  roomName: string;
  x: number;
  z: number;
}

const AMBIENT_ONE_SHOTS: { name: AudioAssetName; volume: number; indoorOnly?: boolean }[] = [
  { name: 'metalGroan', volume: 0.34 },
  { name: 'pipeRattle', volume: 0.28, indoorOnly: true },
  { name: 'waterDrip', volume: 0.3, indoorOnly: true },
  { name: 'distanceSteps', volume: 0.24 },
  { name: 'backstageBang', volume: 0.2, indoorOnly: true },
  { name: 'whisper', volume: 0.14, indoorOnly: true },
];

/**
 * Free-roam audio director. It owns only free-roam loop ids and voice
 * sequencing so the campaign ambience director and phone system are never
 * started alongside it.
 */
export class FreeRoamAudio {
  private readonly audio: AudioManager;
  private readonly world: FreeRoamWorld;
  private level: FreeRoamLevel;
  private ambientTimer = 6;
  private heartbeat = 0;
  private recordingToken = 0;
  private recordingTimer = 0;
  private voiceToken = 0;
  private started = false;
  private outside = false;
  private cinematicBeds: string[] = [];
  private ambientOneShots: PositionalAudio[] = [];

  constructor(audio: AudioManager, world: FreeRoamWorld, level: FreeRoamLevel) {
    this.audio = audio;
    this.world = world;
    this.level = level;
  }

  setLevel(level: FreeRoamLevel): void {
    this.level = level;
  }

  start(): void {
    if (!this.audio.isReady || this.started) return;
    this.started = true;
    this.audio.startLoop('ambience', {
      id: 'fr-ambience',
      volume: 0.28,
      bus: 'ambient',
      fadeSeconds: 1.2,
    });
    this.audio.startLoop('buzz', {
      id: 'fr-buzz',
      volume: 0.035,
      bus: 'ambient',
      fadeSeconds: 0.8,
      rate: 0.94,
    });
    this.audio.startLoop('ventilation', {
      id: 'fr-vent',
      volume: 0.055,
      bus: 'ambient',
      fadeSeconds: 1.2,
    });
    this.audio.startLoop('rainHeavy', {
      id: 'fr-rain',
      volume: 0,
      bus: 'ambient',
      fadeSeconds: 1.6,
    });
    this.audio.startLoop('windOutside', {
      id: 'fr-wind',
      volume: 0,
      bus: 'ambient',
      fadeSeconds: 1.6,
    });
    this.audio.startLoop('heartbeat', {
      id: 'fr-heart',
      volume: 0,
      bus: 'effects',
      fadeSeconds: 0.5,
      rate: 0.82,
    });
  }

  stop(fade = 0.35): void {
    this.recordingToken += 1;
    this.voiceToken += 1;
    if (this.recordingTimer) window.clearTimeout(this.recordingTimer);
    this.recordingTimer = 0;
    for (const id of [
      'fr-ambience',
      'fr-buzz',
      'fr-vent',
      'fr-rain',
      'fr-wind',
      'fr-heart',
      ...this.cinematicBeds,
    ]) {
      if (this.audio.isLoopPlaying(id)) this.audio.stopLoop(id, fade);
    }
    this.cinematicBeds = [];
    for (const sound of this.ambientOneShots) this.audio.releasePositional(sound);
    this.ambientOneShots = [];
    this.started = false;
    this.audio.stopVoiceSources(0.12);
  }

  onAudioReady(): void {
    this.start();
  }

  update(dt: number, ctx: AmbientContext): void {
    if (!this.audio.isReady) return;
    this.start();
    this.outside = ctx.outside;
    const weather = ctx.outside ? 1 : 0;
    this.audio.setLoopVolume('fr-rain', 0.34 * weather, 1.2);
    this.audio.setLoopVolume('fr-wind', 0.17 * weather, 1.2);
    this.audio.setLoopVolume('fr-ambience', 0.26 * (1 - weather * 0.55), 1.2);
    this.audio.setLoopVolume('fr-vent', ctx.roomName.toLowerCase().includes('tunnel') ? 0.11 : 0.05, 1.2);
    this.audio.setLoopVolume('fr-buzz', 0.03 + (1 - weather) * 0.012, 0.8);
    this.heartbeat = ctx.danger;
    this.audio.setLoopVolume('fr-heart', ctx.danger > 0.15 ? 0.16 + ctx.danger * 0.28 : 0, 0.45);
    if (ctx.paused) return;
    this.ambientTimer -= dt;
    if (this.ambientTimer <= 0) {
      this.ambientTimer = 7 + Math.random() * 16;
      this.playAmbientOneShot(ctx);
    }
  }

  private playAmbientOneShot(ctx: AmbientContext): void {
    if (!this.audio.isReady) return;
    const options = AMBIENT_ONE_SHOTS.filter((entry) => !entry.indoorOnly || !ctx.outside);
    const choice = options[Math.floor(Math.random() * options.length)];
    if (!choice) return;
    const rooms = this.level.rooms;
    const room = rooms[Math.floor(Math.random() * rooms.length)];
    if (!room) return;
    const x = room.minX + Math.random() * (room.maxX - room.minX);
    const z = room.minZ + Math.random() * (room.maxZ - room.minZ);
    if (Math.hypot(x - ctx.x, z - ctx.z) > 24) return;
    const sound = this.audio.createPositional(choice.name, {
      volume: choice.volume,
      bus: 'ambient',
      refDistance: 2.4,
      rolloff: 1.6,
      maxDistance: 24,
    });
    if (!sound) return;
    sound.position.set(x, 1.1, z);
    this.world.group.add(sound);
    this.ambientOneShots = this.ambientOneShots.filter((entry) => entry.isPlaying);
    this.ambientOneShots.push(sound);
    sound.play();
  }

  footstep(kind: 'walk' | 'sprint' | 'crouch'): void {
    if (!this.audio.isReady) return;
    const loud = kind === 'sprint';
    this.audio.play(loud ? 'footstepHeavy' : 'footstepLight', {
      volume: kind === 'crouch' ? 0.07 : loud ? 0.24 : 0.15,
      bus: 'effects',
      rate: loud ? 1.06 : kind === 'crouch' ? 0.86 : 0.96,
    });
  }

  interaction(kind: string, success = true): void {
    if (!this.audio.isReady) return;
    if (!success) {
      this.audio.play('buttonPress', { volume: 0.34, bus: 'effects', rate: 0.8 });
      return;
    }
    switch (kind) {
      case 'keypad':
      case 'terminal':
        this.audio.play('cameraSwitch', { volume: 0.32, bus: 'effects', rate: 1.35 });
        this.audio.play('buttonPress', { volume: 0.3, bus: 'effects' });
        break;
      case 'breaker':
        this.audio.play('lightOn', { volume: 0.45, bus: 'effects' });
        this.audio.play('powerOut', { volume: 0.2, bus: 'effects', rate: 0.8 });
        break;
      case 'valve':
        this.audio.play('pipeRattle', { volume: 0.5, bus: 'effects', rate: 0.8 });
        break;
      case 'elevator':
        this.audio.play('elevatorDing', { volume: 0.5, bus: 'effects' });
        this.audio.play('doorOpen', { volume: 0.42, bus: 'effects', rate: 0.8 });
        break;
      case 'document':
      case 'note':
        this.audio.play('paper', { volume: 0.42, bus: 'effects' });
        break;
      case 'recording':
        this.audio.play('buttonPress', { volume: 0.4, bus: 'effects' });
        this.audio.play('static', { volume: 0.08, bus: 'effects' });
        break;
      case 'fuse':
      case 'keycard':
      case 'pickup':
        this.audio.play('buttonPress', { volume: 0.45, bus: 'effects', rate: 1.2 });
        break;
      case 'shutdown':
        this.audio.play('alarm', { volume: 0.35, bus: 'effects', rate: 0.68 });
        this.audio.play('powerDown', { volume: 0.5, bus: 'effects' });
        break;
      default:
        this.audio.play('doorOpen', { volume: 0.3, bus: 'effects', rate: 1.1 });
        break;
    }
  }

  sting(name: AudioAssetName, volume = 0.5): void {
    if (!this.audio.isReady) return;
    this.audio.play(name, { volume, bus: 'effects' });
  }

  playRecording(
    recording: FreeRoamRecording,
    onLine: (line: { speaker: string; text: string } | null) => void,
    onEnd: () => void,
  ): void {
    this.recordingToken += 1;
    const token = this.recordingToken;
    if (this.recordingTimer) window.clearTimeout(this.recordingTimer);
    this.recordingTimer = 0;
    const clipIds = recording.clips ?? [];
    const lines = recording.transcript ?? [];
    const total = Math.max(clipIds.length, lines.length);
    if (total === 0) {
      onEnd();
      return;
    }
    const playAt = (index: number): void => {
      if (token !== this.recordingToken) return;
      if (index >= total) {
        onLine(null);
        onEnd();
        return;
      }
      onLine(lines[index] ?? null);
      const id = clipIds[index];
      const fallback = () => {
        if (token !== this.recordingToken) return;
        this.recordingTimer = window.setTimeout(() => playAt(index + 1), 4300);
      };
      if (!id || !this.audio.isReady) {
        fallback();
        return;
      }
      void this.audio.preloadVoiceIds([id]).then(() => {
        if (token !== this.recordingToken) return;
        const played = this.audio.playVoiceClip(id, {
          kind: 'tape',
          volume: 0.88,
          bus: 'voice',
          onEnded: () => {
            if (token !== this.recordingToken) return;
            this.recordingTimer = window.setTimeout(() => playAt(index + 1), 380);
          },
        });
        if (!played) fallback();
      });
    };
    playAt(0);
  }

  stopRecording(): void {
    this.recordingToken += 1;
    if (this.recordingTimer) window.clearTimeout(this.recordingTimer);
    this.recordingTimer = 0;
    this.audio.stopVoiceSources(0.12);
  }

  playEndingVoice(
    clips: string[],
    lines: { speaker: string; text: string }[],
    onLine: (line: { speaker: string; text: string } | null) => void,
    onEnd: () => void,
  ): void {
    this.recordingToken += 1;
    const token = this.recordingToken;
    if (!this.audio.isReady) {
      onEnd();
      return;
    }
    const playAt = (index: number): void => {
      if (token !== this.recordingToken) return;
      if (index >= clips.length) {
        onLine(null);
        onEnd();
        return;
      }
      onLine(lines[index] ?? null);
      void this.audio.preloadVoiceIds([clips[index]]).then(() => {
        if (token !== this.recordingToken) return;
        const played = this.audio.playVoiceClip(clips[index], {
          kind: 'phone',
          volume: 0.9,
          bus: 'voice',
          onEnded: () => {
            if (token !== this.recordingToken) return;
            this.recordingTimer = window.setTimeout(() => playAt(index + 1), 420);
          },
        });
        if (!played) {
          this.recordingTimer = window.setTimeout(() => playAt(index + 1), 4600);
        }
      });
    };
    playAt(0);
  }

  playVoiceOver(id: string, line: { speaker: string; text: string }, onEnd: () => void): void {
    this.voiceToken += 1;
    const token = this.voiceToken;
    void this.audio.preloadVoiceIds([id]).then(() => {
      if (token !== this.voiceToken) return;
      const played = this.audio.playVoiceClip(id, {
        kind: 'phone',
        volume: 0.9,
        bus: 'voice',
        onEnded: () => {
          if (token === this.voiceToken) onEnd();
        },
      });
      if (!played) {
        window.setTimeout(() => {
          if (token === this.voiceToken) onEnd();
        }, 4800);
      }
    });
    void line;
  }

  startCinematicBeds(): void {
    if (!this.audio.isReady) return;
    this.cinematicBeds = ['fr-cine-rain', 'fr-cine-engine', 'fr-cine-wipers', 'fr-cine-radio'];
    this.audio.startLoop('rainHeavy', {
      id: 'fr-cine-rain',
      volume: 0.42,
      bus: 'ambient',
      fadeSeconds: 1,
    });
    this.audio.startLoop('carEngine', {
      id: 'fr-cine-engine',
      volume: 0.3,
      bus: 'ambient',
      fadeSeconds: 0.8,
      rate: 0.86,
    });
    this.audio.startLoop('wipers', {
      id: 'fr-cine-wipers',
      volume: 0.18,
      bus: 'effects',
      fadeSeconds: 0.6,
    });
    this.audio.startLoop('radioStatic', {
      id: 'fr-cine-radio',
      volume: 0.055,
      bus: 'ambient',
      fadeSeconds: 1.2,
    });
  }

  stopCinematicBeds(fade = 1.4): void {
    for (const id of this.cinematicBeds) {
      if (this.audio.isLoopPlaying(id)) this.audio.stopLoop(id, fade);
    }
    this.cinematicBeds = [];
  }

  playThunder(): void {
    if (!this.audio.isReady) return;
    this.audio.play('thunder', { volume: 0.52, bus: 'effects', delay: 0.35 });
  }

  tireSqueal(): void {
    this.sting('carDoor', 0.32);
  }
}
