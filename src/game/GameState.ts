import { createStore } from 'zustand/vanilla';
import { DEFAULT_SETTINGS } from './GameConfig';
import { GAME_CONFIG } from './GameConfig';
import { createDefaultSave } from './SaveManager';
import type { UiState } from './types';

/**
 * The store is a read-only mirror of authoritative manager state for the DOM UI.
 * Gameplay simulation never reads its own state back from here.
 */
export interface UiStore extends UiState {
  apply: (partial: Partial<UiState>) => void;
  reset: () => void;
}

export const initialUiState = (): UiState => ({
  phase: 'boot',
  mode: 'campaign',
  night: 1,
  hourLabel: '12 AM',
  clockProgress: 0,
  power: GAME_CONFIG.power.initial,
  powerDrain: GAME_CONFIG.power.baseDrain,
  usageLevel: 1,
  powerState: 'normal',
  blackout: false,
  doorLeft: 'OPEN',
  doorRight: 'OPEN',
  lightLeft: false,
  lightRight: false,
  tabletOpen: false,
  ventSealed: false,
  ventStage: 'dormant',
  ventAlert: 'secure',
  ventActivity: 0,
  ventLevel: 0,
  cameraId: 'CAM01',
  cameraName: 'Main Stage',
  cameraStatic: false,
  hint: 'Click the desk tablet or press SPACE to check the cameras.',
  subtitle: null,
  subtitleSpeaker: null,
  subtitleProgress: 0,
  death: null,
  victory: null,
  customLevels: { barnaby: 10, marlow: 10, pepper: 8, vex: 9, grimble: 8 },
  save: createDefaultSave(),
  settings: { ...DEFAULT_SETTINGS, bindings: { ...DEFAULT_SETTINGS.bindings } },
  toast: null,
  fps: 60,
  debugVisible: false,
  bootMessage: 'Waking the building\u2026',
});

export const gameStore = createStore<UiStore>((set) => ({
  ...initialUiState(),
  apply: (partial) =>
    set((current) => {
      let changed = false;
      const next: Partial<UiState> = {};
      for (const key of Object.keys(partial) as (keyof UiState)[]) {
        const value = partial[key];
        if (value !== undefined && current[key] !== value) {
          (next as Record<string, unknown>)[key] = value;
          changed = true;
        }
      }
      return changed ? next : {};
    }),
  reset: () => set({ ...initialUiState(), save: gameStore.getState().save, settings: gameStore.getState().settings }),
}));

export function patchUi(partial: Partial<UiState>): void {
  gameStore.getState().apply(partial);
}
