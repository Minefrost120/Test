import * as THREE from 'three';
import type { AudioAssetName } from './AudioAssets';
import type { AudioManager } from '../game/AudioManager';

export interface SpatialOptions {
  volume?: number;
  loop?: boolean;
  refDistance?: number;
  rolloff?: number;
  maxDistance?: number;
  rate?: number;
  bus?: 'music' | 'effects' | 'ambient' | 'voice';
}

/**
 * Small convenience layer around THREE.PositionalAudio. It keeps positional
 * sounds parented to animated enemy groups so footsteps and servos actually
 * come from the direction the animatronic is in.
 */
export class SpatialAudio {
  private oneShotCooldowns = new Map<string, number>();

  constructor(private readonly audio: AudioManager) {}

  attachLoop(parent: THREE.Object3D, name: AudioAssetName, options: SpatialOptions = {}): THREE.PositionalAudio | null {
    const sound = this.audio.createPositional(name, { ...options, loop: true });
    if (!sound) return null;
    parent.add(sound);
    return sound;
  }

  playOnce(
    parent: THREE.Object3D,
    name: AudioAssetName,
    options: SpatialOptions = {},
    cooldownSeconds = 0,
    cooldownKey: string = name,
  ): void {
    const now = performance.now() / 1000;
    const key = `${parent.uuid}:${cooldownKey}`;
    const last = this.oneShotCooldowns.get(key) ?? -999;
    if (now - last < cooldownSeconds) return;
    this.oneShotCooldowns.set(key, now);
    const sound = this.audio.createPositional(name, { ...options, loop: false });
    if (!sound) return;
    parent.add(sound);
    sound.onEnded = () => {
      parent.remove(sound);
      this.audio.releasePositional(sound);
    };
    sound.play();
  }

  /** Real spoken animatronic line, positional and deliberately dry. */
  playVoice(
    parent: THREE.Object3D,
    clipId: string,
    options: SpatialOptions & { rate?: number } = {},
  ): THREE.PositionalAudio | null {
    const sound = this.audio.createPositionalVoice(clipId, options);
    if (!sound) return null;
    parent.add(sound);
    sound.play();
    return sound;
  }

  detach(parent: THREE.Object3D, sound: THREE.PositionalAudio | null, fadeSeconds = 0): void {
    if (!sound) return;
    if (fadeSeconds > 0) {
      this.audio.stopPositional(sound, fadeSeconds);
      return;
    }
    try {
      if (sound.isPlaying) sound.stop();
      parent.remove(sound);
    } catch {
      /* ignore */
    }
    this.audio.releasePositional(sound);
  }

  setLoopPlaying(sound: THREE.PositionalAudio | null, playing: boolean): void {
    if (!sound) return;
    if (playing && !sound.isPlaying) {
      sound.play();
    } else if (!playing && sound.isPlaying) {
      sound.pause();
    }
  }
}
