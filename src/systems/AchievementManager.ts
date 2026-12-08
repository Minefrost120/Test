import type { AchievementDefinition } from '../game/types';
import type { GameEvents } from '../game/GameEvents';
import type { SaveManager } from '../game/SaveManager';

export const ACHIEVEMENTS: AchievementDefinition[] = [
  {
    id: 'clock_out',
    name: 'Clock Out',
    description: 'Complete Night 1 at the Starlight Family Diner.',
  },
  {
    id: 'week_one',
    name: 'Week One',
    description: 'Survive all five standard nights.',
  },
  {
    id: 'after_hours',
    name: 'After Hours',
    description: 'Complete the unlisted sixth night.',
    secret: true,
  },
  {
    id: 'archivist',
    name: 'Archivist',
    description: 'Find all three hidden newspaper clippings.',
    secret: true,
  },
  {
    id: 'signal_lost',
    name: 'Signal Lost',
    description: 'Witness an unexplained camera transmission.',
    secret: true,
  },
  {
    id: 'unscheduled_outage',
    name: 'Unscheduled Outage',
    description: 'Survive a complete power failure until 6 AM.',
  },
  {
    id: 'frugal',
    name: 'Frugal',
    description: 'Finish a night with less than 5% power remaining.',
  },
  {
    id: 'close_call',
    name: 'Close Call',
    description: 'Block three attacks in a single night.',
  },
  {
    id: 'overtime',
    name: 'Overtime',
    description: 'Complete a Custom Night with a combined difficulty of 40 or more.',
  },
  {
    id: 'no_vacancy',
    name: 'No Vacancy',
    description: 'Complete a Custom Night with all four characters at 20.',
    secret: true,
  },
  {
    id: 'last_call',
    name: 'Last Call',
    description: 'Complete Night 5 and close the diner.',
  },
];

/**
 * Achievements are computed from authoritative Game events and persisted
 * immediately, so a refresh never loses an unlock. Duplicate unlocks are
 * ignored and never re-toast.
 */
export class AchievementManager {
  constructor(
    private readonly saveManager: SaveManager,
    private readonly events: GameEvents,
  ) {}

  has(id: string): boolean {
    return this.saveManager.data.achievements.includes(id);
  }

  getList(): AchievementDefinition[] {
    return ACHIEVEMENTS;
  }

  isUnlocked(id: string): boolean {
    return this.has(id);
  }

  async unlock(id: string): Promise<boolean> {
    if (this.has(id)) return false;
    const definition = ACHIEVEMENTS.find((entry) => entry.id === id);
    if (!definition) return false;
    const achievements = [...this.saveManager.data.achievements, id];
    await this.saveManager.commit({ achievements });
    this.events.emit('ACHIEVEMENT_UNLOCKED', { id, name: definition.name });
    return true;
  }

  /** Called once when a night is won. */
  async evaluateVictory(params: {
    night: number;
    mode: 'campaign' | 'custom' | 'night6';
    powerRemaining: number;
    survivedBlackout: boolean;
    customLevels?: { barnaby: number; marlow: number; pepper: number; vex: number };
  }): Promise<void> {
    if (params.mode === 'campaign') {
      if (params.night === 1) await this.unlock('clock_out');
      if (params.night === 5) {
        await this.unlock('week_one');
        await this.unlock('last_call');
      }
      if (params.powerRemaining < 5 && params.powerRemaining > 0) await this.unlock('frugal');
    }
    if (params.mode === 'night6') await this.unlock('after_hours');
    if (params.survivedBlackout) await this.unlock('unscheduled_outage');
    if (params.mode === 'custom' && params.customLevels) {
      const levels = params.customLevels;
      const sum = levels.barnaby + levels.marlow + levels.pepper + levels.vex;
      if (sum >= 40) await this.unlock('overtime');
      if (
        levels.barnaby === 20 &&
        levels.marlow === 20 &&
        levels.pepper === 20 &&
        levels.vex === 20
      ) {
        await this.unlock('no_vacancy');
      }
    }
  }

  evaluateBlocked(blockedThisNight: number): void {
    if (blockedThisNight >= 3) void this.unlock('close_call');
  }

  evaluateSecrets(secretIds: string[]): void {
    if (secretIds.includes('clipping_1987') && secretIds.includes('clipping_memo') && secretIds.includes('clipping_photo')) {
      void this.unlock('archivist');
    }
    if (secretIds.includes('rare_signal') || secretIds.includes('rare_figure')) {
      void this.unlock('signal_lost');
    }
  }

  resetRuntime(): void {
    /* Achievements are persistent; nothing per-night is held here. */
  }
}
