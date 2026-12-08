import { expect, type Page } from '@playwright/test';

export interface NightshiftDevApi {
  finishNight: () => void;
  kill: () => void;
  unlock: () => Promise<void>;
  unlockStory: () => Promise<void>;
  startExplore: () => void;
  startStory: (chapter: 1 | 2 | 3, resume?: boolean) => void;
  freeRoamUnlockAll: () => void;
  freeRoamState: () => {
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
  } | null;
  freeRoamTeleport: (x: number, z: number) => void;
  freeRoamVisit: (roomId: string) => void;
  freeRoamInteract: () => void;
  freeRoamUse: (id: string) => void;
  freeRoamFlag: (flag: string) => void;
  freeRoamEnding: (id: 'escape' | 'coverup' | 'truth' | 'hidden') => void;
  freeRoamSkip: () => void;
  freeRoamKill: () => void;
  freeRoamFreezeHunters: () => void;
  exitFreeRoam: () => void;
  secret: (id: string) => void;
  startNight: (night: number, mode?: string) => void;
  ventStage: (stage: string) => void;
  ventSeal: (sealed: boolean) => void;
  power: (value: number) => void;
  ventState: () => { stage: string; sealed: boolean; alert: string } | null;
  ventAdvanceTo: (stage: string) => void;
  look: (dx: number, dy: number) => void;
  view: () => { yaw: number; pitch: number };
  quality: () => {
    preset: 'LOW' | 'MEDIUM' | 'HIGH' | 'ULTRA';
    performanceMode: boolean;
    pixelRatio: number;
    composer: boolean;
  };
  receipt: () => {
    net: number;
    gross: number;
    shiftLabel: string;
    stamp: string;
    finalShift: boolean;
    unscheduled: boolean;
    rareNote: string | null;
  } | null;
  archiveIds: () => string[];
  discoverFile: (id: string) => void;
  storyState: () => {
    counts: { files: number; tapes: number; bios: number; total: number };
    totals: { files: number; tapes: number; bios: number; total: number };
    secretEndingReady: boolean;
  };
  resume: () => void;
  audio: () => {
    ready: boolean;
    muted: boolean;
    contextState: string;
    masterGain: number;
    assetCount: number;
    voiceLoaded: number;
    voiceMissing: string[];
    loops: string[];
    activeSources: number;
    activeVoices: number;
    positionalSources: number;
    positionalOneShots: number;
    positionalLevels: {
      bus: string;
      baseVolume: number;
      effectiveVolume: number;
      gain: number;
      loop: boolean;
    }[];
    lastSound: string | null;
    lastVoice: string | null;
    log: string[];
    buses: { music: number; effects: number; ambient: number; voice: number };
    settings: {
      masterVolume: number;
      musicVolume: number;
      effectsVolume: number;
      ambientVolume: number;
      voiceVolume: number;
      muted: boolean;
    };
  };
  clearAudioLog: () => void;
  phone: () => { active: boolean; label: string; progress: number };
}

declare global {
  interface Window {
    __nightshift?: NightshiftDevApi;
  }
}

/**
 * Browser tests run on software WebGL in CI, so they use the low-end render
 * path. Seeding is done once per tab; later reloads exercise the settings the
 * test itself persisted.
 */
export const E2E_SETTINGS = {
  masterVolume: 0,
  musicVolume: 0,
  effectsVolume: 0,
  ambientVolume: 0,
  // Deliberately not LOW: performance mode must override this on its own.
  graphicsPreset: 'MEDIUM',
  resolutionScale: 0.5,
  performanceMode: true,
  reducedMotion: true,
  subtitles: true,
};

export async function preparePage(page: Page): Promise<void> {
  await page.addInitScript((settings) => {
    try {
      if (!sessionStorage.getItem('nightshift.e2e.seeded')) {
        localStorage.setItem('nightshift.afterhours.settings.v1', JSON.stringify(settings));
        sessionStorage.setItem('nightshift.e2e.seeded', '1');
      }
    } catch {
      // Storage can be unavailable on locked-down browser profiles.
    }
  }, E2E_SETTINGS);
}

export async function waitForMenu(page: Page): Promise<void> {
  await expect(page.locator('#boot-screen')).toBeHidden({ timeout: 75_000 });
  await expect(page.locator('.menu-screen.is-visible')).toBeVisible({ timeout: 75_000 });
  await page.waitForFunction(() => Boolean(window.__nightshift));
}

export async function bootToMenu(page: Page): Promise<void> {
  await preparePage(page);
  await page.goto('/');
  await waitForMenu(page);
}

export async function startNightOne(page: Page): Promise<void> {
  await bootToMenu(page);
  await page.getByRole('button', { name: 'New Game' }).click();
  await expect(page.locator('.intro-screen')).toBeVisible();
  await page.getByRole('button', { name: 'Clock In' }).click();
  await expect(page.locator('.hud-screen.is-visible')).toBeVisible({ timeout: 20_000 });
}

/** Campaign and Night 6 now end on the payroll receipt, not the summary card. */
export async function finishShift(page: Page): Promise<void> {
  await page.evaluate(() => window.__nightshift?.finishNight());
  await expect(page.locator('.paycheck-screen.is-visible')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.paycheck-paper')).toBeVisible();
}

/** Custom Night still uses the scored victory card. */
export async function finishCustomShift(page: Page): Promise<void> {
  await page.evaluate(() => window.__nightshift?.finishNight());
  await expect(page.locator('.win-screen.is-visible')).toBeVisible({ timeout: 30_000 });
}
