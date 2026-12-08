import type {
  ControlAction,
  CustomLevels,
  EnemyId,
  GameSettings,
  GraphicsPreset,
  NightNumber,
} from './types';

/**
 * Central balance + presentation configuration.
 * Every value here is a starting point and can be tuned without touching gameplay code.
 */
export const GAME_CONFIG = {
  title: 'NIGHTSHIFT: AFTER HOURS',
  restaurant: 'STARLIGHT FAMILY DINER',
  version: '1.0.0',
  saveKey: 'nightshift.afterhours.save.v2',
  legacySaveKey: 'nightshift.afterhours.save.v1',
  settingsKey: 'nightshift.afterhours.settings.v1',
  customScoreKey: 'nightshift.afterhours.customscores.v1',
  maxNight: 6 as NightNumber,

  clock: {
    defaultHourSeconds: 90,
    durationOptions: [60, 90, 120],
    startHour: 12,
    endHour: 6,
    /** Real-time seconds are clamped before being fed into the fixed simulation step. */
    maxFrameDelta: 0.25,
    fixedStep: 1 / 60,
  },

  power: {
    initial: 100,
    baseDrain: 0.035,
    tabletDrain: 0.055,
    doorDrain: 0.085,
    lightDrain: 0.065,
    ventDrain: 0.08,
    warningThreshold: 25,
    criticalThreshold: 10,
    lowPowerMessage: 'Power reserves low. Conserve where you can.',
    criticalPowerMessage: 'Critical power. The building is drawing too much.',
    failureDelayMin: 14,
    failureDelayMax: 34,
    failureWarningLead: 5.5,
  },

  office: {
    width: 9,
    depth: 7,
    height: 3.5,
    eyeHeight: 1.62,
    playerZ: 2.8,
    fov: 74,
    lookYawLimit: 0.58,
    // The central ceiling vent must be readable without the tablet. The extra
    // pitch is still clamped so the camera never rolls into the ceiling.
    lookPitchLimit: 0.6,
    mouseSmoothing: 9,
    doorOpenY: 4.25,
    doorClosedY: 1.4,
    doorTravelSeconds: 0.62,
    lightDuration: 4.2,
    lightFadeSeconds: 0.22,
    doorwayWidth: 2.0,
    doorwayHeight: 2.8,
    hallwayDoorZ: -2.0,
    tabletOpenSpeed: 7,
    baseFov: 72,
  },

  vent: {
    /** Seconds of electricity per stage, tightened by Grimble's AI level. */
    moveInterval: [24, 6] as [number, number],
    approachInterval: [19, 4.6] as [number, number],
    attackWindow: [9.5, 3.4] as [number, number],
    retreatDelay: 2.3,
    earlySealPatience: 13,
    breachDelay: 0.65,
    sealTravelSeconds: 0.55,
    warningLead: 3.2,
  },

  tablet: {
    feedWidth: 640,
    feedHeight: 360,
    switchStaticTime: 0.55,
    glitchChancePerSecond: 0.24,
    obstructedStatic: 0.72,
    maxFeedCameraDistance: 40,
  },

  gameplay: {
    startDelay: 1.4,
    hintDuration: 4,
    introPhoneDelay: 2.2,
    victoryHoldSeconds: 3.2,
    nightPaycheckBase: 64,
    nightPaycheckStep: 18.5,
    customBaseBonus: 120,
    customPerLevel: 9,
    customPerSecond: 0.35,
    customPowerBonus: 6,
    blackoutSurvivorBonus: 150,
  },

  enemies: {
    barnaby: {
      moveInterval: [12.5, 3.4] as [number, number],
      attackWindow: [7.5, 3.2] as [number, number],
      jitter: 0.35,
    },
    marlow: {
      moveInterval: [10.5, 2.9] as [number, number],
      attackWindow: [6.2, 2.6] as [number, number],
      jitter: 0.4,
    },
    pepper: {
      moveInterval: [11.0, 3.0] as [number, number],
      attackWindow: [6.0, 2.4] as [number, number],
      jitter: 0.45,
    },
    vex: {
      moveInterval: [9.0, 2.4] as [number, number],
      attackWindow: [5.0, 2.0] as [number, number],
      jitter: 0.5,
    },
  },

  graphics: {
    presets: {
      LOW: {
        shadows: false,
        shadowMapSize: 512,
        bloom: false,
        pixelRatioCap: 1,
        feedScale: 0.6,
        grain: 0.018,
        chromatic: 0.0006,
        dust: false,
        volumetricCones: false,
      },
      MEDIUM: {
        shadows: true,
        shadowMapSize: 1024,
        bloom: false,
        pixelRatioCap: 1.5,
        feedScale: 0.8,
        grain: 0.024,
        chromatic: 0.001,
        dust: false,
        volumetricCones: true,
      },
      HIGH: {
        shadows: true,
        shadowMapSize: 1024,
        bloom: true,
        pixelRatioCap: 2,
        feedScale: 1,
        grain: 0.03,
        chromatic: 0.0014,
        dust: true,
        volumetricCones: true,
      },
      ULTRA: {
        shadows: true,
        shadowMapSize: 2048,
        bloom: true,
        pixelRatioCap: 2,
        feedScale: 1.25,
        grain: 0.034,
        chromatic: 0.0018,
        dust: true,
        volumetricCones: true,
      },
    } satisfies Record<
      GraphicsPreset,
      {
        shadows: boolean;
        shadowMapSize: number;
        bloom: boolean;
        pixelRatioCap: number;
        feedScale: number;
        grain: number;
        chromatic: number;
        dust: boolean;
        volumetricCones: boolean;
      }
    >,
  },

  audio: {
    maxVoices: 24,
    refDistance: 2.4,
    rolloffFactor: 1.35,
    maxDistance: 26,
  },

  secrets: {
    rareEventInterval: [42, 96] as [number, number],
    rareEventChance: 0.4,
    cameraStaticMessageChance: 0.12,
  },
} as const;

export const DEFAULT_BINDINGS: Record<ControlAction, string> = {
  doorLeft: 'KeyA',
  doorRight: 'KeyD',
  lightLeft: 'KeyQ',
  lightRight: 'KeyE',
  tablet: 'Space',
  ventSeal: 'KeyV',
  pause: 'Escape',
  nextCamera: 'ArrowRight',
  prevCamera: 'ArrowLeft',
  restart: 'KeyR',
  debug: 'F3',
};

export const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 0.85,
  musicVolume: 0.55,
  effectsVolume: 0.9,
  ambientVolume: 0.7,
  voiceVolume: 0.95,
  muted: false,
  mouseSensitivity: 1,
  brightness: 1,
  resolutionScale: 1,
  graphicsPreset: 'HIGH',
  performanceMode: false,
  nightDuration: GAME_CONFIG.clock.defaultHourSeconds,
  reducedMotion: false,
  subtitles: true,
  fullscreen: false,
  bindings: { ...DEFAULT_BINDINGS },
};

/**
 * Conservative default for phones, tablets and older low-core machines. The
 * player can always override it in Settings; this only decides the first boot.
 */
export function prefersPerformanceMode(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const cores = navigator.hardwareConcurrency ?? 8;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  return coarse || cores <= 4 || memory <= 4;
}

export const ENEMY_IDS: EnemyId[] = ['barnaby', 'marlow', 'pepper', 'vex'];

export const GRIMBLE_NAME = 'Grimble the Mole';
export const GRIMBLE_TITLE = 'GRIMBLE THE MOLE';
export const GRIMBLE_DEATH_LINE =
  'Grimble came through the ceiling without making a sound. The ducts are empty now.';

export const ENEMY_LABELS: Record<EnemyId, string> = {
  barnaby: 'Barnaby the Bear',
  marlow: 'Marlow the Rabbit',
  pepper: 'Pepper the Hen',
  vex: 'Vex the Fox',
};

export const NIGHT_TITLES: Record<NightNumber, string> = {
  1: 'First Shift',
  2: 'The Long Hallway',
  3: 'After Closing',
  4: 'Static',
  5: 'The Last Door',
  6: 'After Hours',
};

export const NIGHT_INTROS: Record<
  NightNumber,
  { headline: string; body: string; phone: string }
> = {
  1: {
    headline: 'Welcome to the family',
    body: 'You have the overnight shift at the Starlight Family Diner. The previous guard left in a hurry. The training tape is on the desk.',
    phone: 'ORIENTATION RECORDING 01',
  },
  2: {
    headline: 'Everything is fine',
    body: 'The manager says the sounds in the kitchen are the compressors. Tonight there is a fifth sound in the ceiling, and it is following you.',
    phone: 'ORIENTATION RECORDING 02',
  },
  3: {
    headline: 'The building wakes up',
    body: 'All four characters are scheduled for maintenance tonight. Maintenance was cancelled. Nobody told the characters. Something else is using the ventilation.',
    phone: 'ORIENTATION RECORDING 03',
  },
  4: {
    headline: 'Rewind the tapes',
    body: 'The recordings are changing between viewings. One of them is addressed to you by name.',
    phone: 'ORIENTATION RECORDING 04',
  },
  5: {
    headline: 'One night remaining',
    body: 'The diner closes for good tomorrow. The stage is empty. The characters are not.',
    phone: 'FINAL TRAINING RECORDING',
  },
  6: {
    headline: 'After hours',
    body: 'There is no shift scheduled tonight. You came back anyway. Six o\u2019clock may not be an option.',
    phone: 'NO RECORDING FOUND',
  },
};

export const NIGHT_PROFILES: Record<NightNumber, CustomLevels> = {
  1: { barnaby: 3, marlow: 2, pepper: 0, vex: 0, grimble: 0 },
  2: { barnaby: 5, marlow: 4, pepper: 3, vex: 2, grimble: 3 },
  3: { barnaby: 8, marlow: 8, pepper: 6, vex: 7, grimble: 7 },
  4: { barnaby: 12, marlow: 12, pepper: 10, vex: 12, grimble: 11 },
  5: { barnaby: 16, marlow: 16, pepper: 15, vex: 17, grimble: 15 },
  6: { barnaby: 20, marlow: 20, pepper: 20, vex: 20, grimble: 20 },
};

export const CUSTOM_PRESETS: {
  id: string;
  name: string;
  levels: CustomLevels;
}[] = [
  { id: 'easy', name: 'Tourists', levels: { barnaby: 3, marlow: 3, pepper: 2, vex: 2, grimble: 1 } },
  { id: 'standard', name: 'Regulars', levels: { barnaby: 10, marlow: 10, pepper: 8, vex: 9, grimble: 8 } },
  { id: 'hard', name: 'Closing Crew', levels: { barnaby: 16, marlow: 16, pepper: 14, vex: 15, grimble: 14 } },
  { id: 'nightmare', name: 'No Vacancy', levels: { barnaby: 20, marlow: 20, pepper: 20, vex: 20, grimble: 20 } },
  { id: 'vexed', name: 'Fox Hunt', levels: { barnaby: 2, marlow: 2, pepper: 0, vex: 20, grimble: 0 } },
  { id: 'mole', name: 'Below Deck', levels: { barnaby: 2, marlow: 2, pepper: 2, vex: 2, grimble: 20 } },
];

export const ENEMY_DOOR_SIDE: Record<EnemyId, 'left' | 'right'> = {
  barnaby: 'right',
  marlow: 'left',
  pepper: 'right',
  vex: 'left',
};

export const KEY_LABELS: Record<string, string> = {
  Space: 'SPACE',
  Escape: 'ESC',
  ArrowLeft: 'LEFT',
  ArrowRight: 'RIGHT',
  ArrowUp: 'UP',
  ArrowDown: 'DOWN',
  ShiftLeft: 'L SHIFT',
  ShiftRight: 'R SHIFT',
  ControlLeft: 'L CTRL',
  ControlRight: 'R CTRL',
  AltLeft: 'L ALT',
  AltRight: 'R ALT',
  Enter: 'ENTER',
  Tab: 'TAB',
  Backspace: 'BACKSPACE',
};

export function formatKey(code: string): string {
  if (KEY_LABELS[code]) return KEY_LABELS[code];
  if (code.startsWith('Key')) return code.slice(3).toUpperCase();
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `NUM ${code.slice(6)}`;
  return code.toUpperCase();
}

/** Aggression is a 0..20 level; returns a t value from 0..1. */
export function aggressionT(level: number): number {
  return Math.max(0, Math.min(1, level / 20));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
