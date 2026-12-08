import type { AudioAssetName } from './AudioAssets';
import { getAnimatronicVoiceClipIds } from './VoiceLibrary';

export interface CharacterAudioProfile {
  walkLoop: AudioAssetName;
  step: AudioAssetName;
  servo: AudioAssetName;
  breath: AudioAssetName;
  attack: AudioAssetName;
  voiceRate: number;
  voiceVolume: number;
  walkVolume: number;
  breathVolume: number;
  stepInterval: number;
  stepJitter: number;
  voiceInterval: [number, number];
  voiceChance: number;
}

/**
 * Four different machines, not four skins on one sound. Barnaby is weight and
 * low motor load; Marlow is quick, thin and too high; Pepper is kitchen
 * clatter; Vex drags and crackles. Their voice banks are sparse on purpose.
 */
export const CHARACTER_AUDIO: Record<'barnaby' | 'marlow' | 'pepper' | 'vex', CharacterAudioProfile> = {
  barnaby: {
    walkLoop: 'walkBarnaby',
    step: 'stepBarnaby',
    servo: 'servoBarnaby',
    breath: 'breathBarnaby',
    attack: 'attackBarnaby',
    voiceRate: 0.76,
    voiceVolume: 0.72,
    walkVolume: 0.38,
    breathVolume: 0.2,
    stepInterval: 0.95,
    stepJitter: 0.18,
    voiceInterval: [38, 76],
    voiceChance: 0.4,
  },
  marlow: {
    walkLoop: 'walkMarlow',
    step: 'stepMarlow',
    servo: 'servoMarlow',
    breath: 'breathMarlow',
    attack: 'attackMarlow',
    voiceRate: 1.13,
    voiceVolume: 0.5,
    walkVolume: 0.3,
    breathVolume: 0.12,
    stepInterval: 0.48,
    stepJitter: 0.1,
    voiceInterval: [30, 62],
    voiceChance: 0.48,
  },
  pepper: {
    walkLoop: 'walkPepper',
    step: 'stepPepper',
    servo: 'servoPepper',
    breath: 'breathPepper',
    attack: 'attackPepper',
    voiceRate: 0.98,
    voiceVolume: 0.45,
    walkVolume: 0.28,
    breathVolume: 0.11,
    stepInterval: 0.55,
    stepJitter: 0.16,
    voiceInterval: [34, 70],
    voiceChance: 0.38,
  },
  vex: {
    walkLoop: 'walkVex',
    step: 'stepVex',
    servo: 'servoVex',
    breath: 'breathVex',
    attack: 'attackVex',
    voiceRate: 0.88,
    voiceVolume: 0.55,
    walkVolume: 0.32,
    breathVolume: 0.15,
    stepInterval: 0.72,
    stepJitter: 0.22,
    voiceInterval: [26, 58],
    voiceChance: 0.5,
  },
};

export function getCharacterVoiceIds(character: keyof typeof CHARACTER_AUDIO): string[] {
  return getAnimatronicVoiceClipIds(character);
}

export function nextVoiceDelay(profile: CharacterAudioProfile, rng = Math.random): number {
  const [min, max] = profile.voiceInterval;
  return min + rng() * (max - min);
}
