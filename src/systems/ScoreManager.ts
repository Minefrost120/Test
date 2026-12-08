import type { CustomLevels } from '../game/types';
import type { SaveManager } from '../game/SaveManager';
import { addCustomScore } from '../game/SaveManager';
import type { CustomScoreRecord, SaveData } from '../game/types';

export interface ScoreInput {
  levels: CustomLevels;
  survivedSeconds: number;
  powerRemaining: number;
  victory: boolean;
  hoursSurvived: number;
  night: number;
}

export interface ScoreBreakdown {
  base: number;
  time: number;
  power: number;
  victory: number;
  hours: number;
  total: number;
}

/**
 * Deterministic Custom Night scoring. The same run inputs always produce the
 * same score, with no hidden randomness, and every component is shown to the
 * player on the results screen.
 */
export class ScoreManager {
  compute(input: ScoreInput): ScoreBreakdown {
    const levels = Object.values(input.levels);
    const sum = levels.reduce((total, value) => total + value, 0);
    const base = sum * 40;
    const time = Math.round(input.survivedSeconds) * (1 + sum / 100);
    const power = Math.round(Math.max(0, Math.min(100, input.powerRemaining)) * 6);
    const victory = input.victory ? 3000 : 0;
    const hours = Math.round(input.hoursSurvived) * 150;
    return {
      base,
      time: Math.round(time),
      power,
      victory,
      hours,
      total: Math.round(base + time + power + victory + hours),
    };
  }

  buildRecord(input: ScoreInput, score: number): CustomScoreRecord {
    return {
      date: Date.now(),
      levels: { ...input.levels },
      score,
      survivedSeconds: Math.round(input.survivedSeconds),
      powerRemaining: Math.round(input.powerRemaining * 10) / 10,
      victory: input.victory,
      hoursSurvived: input.hoursSurvived,
    };
  }

  async save(saveManager: SaveManager, record: CustomScoreRecord): Promise<SaveData> {
    const next = addCustomScore(saveManager.data, record);
    await saveManager.save(next);
    saveManager.data = next;
    return next;
  }

  getBest(save: SaveData): CustomScoreRecord | null {
    return save.bestCustomScores[0] ?? null;
  }
}
