import { aggressionT, GAME_CONFIG, lerp, NIGHT_PROFILES } from '../game/GameConfig';
import type { CustomLevels, EnemyId, NightNumber } from '../game/types';

export type EnemyLevels = Record<EnemyId, number>;

/**
 * Individual difficulty profiles per night. Custom Night supplies its own
 * levels. No single global multiplier is used; each character has its own
 * interval and attack window curve.
 */
export class DifficultyManager {
  private night: NightNumber = 1;
  private levels: EnemyLevels = pickRoomEnemies(NIGHT_PROFILES[1]);
  private grimbleLevel = NIGHT_PROFILES[1].grimble;
  private custom = false;

  setNight(night: NightNumber): void {
    this.night = night;
    this.custom = false;
    const profile = NIGHT_PROFILES[night];
    this.levels = pickRoomEnemies(profile);
    this.grimbleLevel = profile.grimble;
  }

  setCustomLevels(levels: Partial<CustomLevels>): void {
    this.custom = true;
    this.levels = {
      barnaby: clampLevel(levels.barnaby ?? 0),
      marlow: clampLevel(levels.marlow ?? 0),
      pepper: clampLevel(levels.pepper ?? 0),
      vex: clampLevel(levels.vex ?? 0),
    };
    this.grimbleLevel = clampLevel(levels.grimble ?? 0);
  }

  getNight(): NightNumber {
    return this.night;
  }

  isCustom(): boolean {
    return this.custom;
  }

  getLevels(): EnemyLevels {
    return { ...this.levels };
  }

  /** All five AI levels, including the vent hunter, for UI and scoring. */
  getAllLevels(): CustomLevels {
    return { ...this.levels, grimble: this.grimbleLevel };
  }

  getLevel(enemy: EnemyId): number {
    return this.levels[enemy] ?? 0;
  }

  isActive(enemy: EnemyId): boolean {
    return this.getLevel(enemy) > 0;
  }

  /** Grimble is a vent AI with its own 0..20 level, independent of the four room AIs. */
  getGrimbleLevel(): number {
    return this.grimbleLevel;
  }

  isGrimbleActive(): boolean {
    return this.grimbleLevel > 0;
  }

  intervalFor(enemy: EnemyId, jitter = 1): number {
    const config = GAME_CONFIG.enemies[enemy];
    const [slow, fast] = config.moveInterval;
    const base = lerp(slow, fast, aggressionT(this.getLevel(enemy)));
    const variance = 1 + (jitter - 1) * 0.5;
    return Math.max(1.6, base * variance);
  }

  attackWindowFor(enemy: EnemyId, jitter = 1): number {
    const config = GAME_CONFIG.enemies[enemy];
    const [longest, shortest] = config.attackWindow;
    const base = lerp(longest, shortest, aggressionT(this.getLevel(enemy)));
    return Math.max(1.1, base * jitter);
  }

  jitterAmount(enemy: EnemyId): number {
    return GAME_CONFIG.enemies[enemy].jitter;
  }
}

function clampLevel(level: number): number {
  return Math.max(0, Math.min(20, Math.round(level)));
}

function pickRoomEnemies(profile: CustomLevels): EnemyLevels {
  return {
    barnaby: profile.barnaby,
    marlow: profile.marlow,
    pepper: profile.pepper,
    vex: profile.vex,
  };
}
