import { describe, expect, it } from 'vitest';
import { GameClock } from '../game/GameClock';
import { GameEvents } from '../game/GameEvents';
import {
  MemoryCampaignStorage,
  SaveManager,
  SettingsManager,
  addCustomScore,
  applyNightCompletion,
  createDefaultSave,
  isNightUnlocked,
  migrateSave,
} from '../game/SaveManager';
import { NightManager } from '../systems/NightManager';

describe('GameClock', () => {
  it('starts at 12 AM and reaches 6 AM after exactly six in-game hours', () => {
    const clock = new GameClock(10);
    expect(clock.hourLabel).toBe('12 AM');
    expect(clock.hourIndex).toBe(0);
    expect(clock.totalSeconds).toBe(60);

    const labels: string[] = [clock.hourLabel];
    for (let second = 0; second < 60; second += 0.05) {
      const tick = clock.advance(0.05);
      if (tick.hourChanged) labels.push(tick.label);
    }
    expect(labels).toEqual(['12 AM', '1 AM', '2 AM', '3 AM', '4 AM', '5 AM', '6 AM']);
    expect(clock.isFinished).toBe(true);
    expect(clock.progress).toBe(1);
  });

  it('clamps a huge frame delta so tab stalls cannot skip hours', () => {
    const clock = new GameClock(10);
    const tick = clock.advance(300);
    expect(tick.hourChanged).toBe(false);
    expect(clock.elapsedSeconds).toBeCloseTo(0.25, 5);
    expect(clock.hourLabel).toBe('12 AM');
  });
});

describe('NightManager', () => {
  it('emits one completed event and stops running at 6 AM', () => {
    const events = new GameEvents();
    const night = new NightManager(events);
    let started = 0;
    let completed = 0;
    let hours = 0;
    events.on('NIGHT_STARTED', () => (started += 1));
    events.on('NIGHT_COMPLETED', () => (completed += 1));
    events.on('HOUR_CHANGED', () => (hours += 1));
    night.start(2, 'campaign', 10);
    expect(started).toBe(1);
    expect(night.getNight()).toBe(2);
    expect(night.getMode()).toBe('campaign');

    for (let step = 0; step < 300; step += 1) night.update(0.25);
    expect(completed).toBe(1);
    expect(night.isCompleted()).toBe(true);
    expect(night.isRunning()).toBe(false);
    expect(night.getHourLabel()).toBe('6 AM');
    expect(hours).toBe(6);

    night.update(50);
    expect(completed).toBe(1);
  });

  it('keeps custom levels independent and computes a paycheck', () => {
    const events = new GameEvents();
    const night = new NightManager(events);
    night.start(1, 'custom', 90, { barnaby: 20, marlow: 4, pepper: 0, vex: 11, grimble: 7 });
    expect(night.getCustomLevels()).toEqual({
      barnaby: 20,
      marlow: 4,
      pepper: 0,
      vex: 11,
      grimble: 7,
    });
    expect(night.paycheck(50)).toBe(0);
    night.start(3, 'campaign', 90);
    expect(night.paycheck(80)).toBeGreaterThan(0);
  });
});

describe('Save progression', () => {
  it('unlocks the next night and Custom Night after Night 5', () => {
    let save = createDefaultSave();
    expect(isNightUnlocked(save, 1)).toBe(true);
    expect(isNightUnlocked(save, 2)).toBe(false);

    save = applyNightCompletion(save, 1);
    expect(save.completedNights).toContain(1);
    expect(isNightUnlocked(save, 2)).toBe(true);
    expect(save.shiftsCompleted).toBe(1);

    for (let night = 2; night <= 5; night += 1) save = applyNightCompletion(save, night);
    expect(save.customNightUnlocked).toBe(true);
    expect(save.completedNights).toEqual([1, 2, 3, 4, 5]);
    expect(save.shiftsCompleted).toBe(5);
    // The sixth shift remains a secret, unlocked through the clippings.
    expect(save.night6Unlocked).toBe(false);
    expect(isNightUnlocked(save, 6)).toBe(false);
  });

  it('derives legacy shift statistics and keeps Night 6 clipping-locked', () => {
    const migrated = migrateSave({
      version: 1,
      unlockedNights: [1, 2, 3, 4, 5, 6],
      completedNights: [1, 2, 3, 4, 5],
      customNightUnlocked: true,
    });
    expect(migrated.shiftsCompleted).toBe(5);
    expect(migrated.night6Unlocked).toBe(false);
    expect(isNightUnlocked(migrated, 6)).toBe(false);
  });

  it('keeps failed custom runs on the score board', () => {
    const save = addCustomScore(createDefaultSave(), {
      date: 1,
      levels: { barnaby: 20, marlow: 20, pepper: 20, vex: 20, grimble: 20 },
      score: 4321,
      survivedSeconds: 95,
      powerRemaining: 0,
      victory: false,
      hoursSurvived: 1,
    });
    expect(save.bestCustomScores).toHaveLength(1);
    expect(save.bestCustomScores[0].victory).toBe(false);
    expect(save.bestCustomScores[0].score).toBe(4321);
  });

  it('does not infer the secret sixth night from a finished v2 campaign', () => {
    const migrated = migrateSave({
      version: 2,
      unlockedNights: [1, 2, 3, 4, 5, 6],
      completedNights: [1, 2, 3, 4, 5],
      customNightUnlocked: true,
      night6Unlocked: false,
    });
    expect(migrated.customNightUnlocked).toBe(true);
    expect(migrated.night6Unlocked).toBe(false);
    expect(migrated.unlockedNights).not.toContain(6);
    expect(isNightUnlocked(migrated, 6)).toBe(false);
  });

  it('preserves an explicitly unlocked sixth night across migration', () => {
    const migrated = migrateSave({
      version: 2,
      unlockedNights: [1, 2, 3, 4, 5, 6],
      completedNights: [1, 2, 3, 4, 5],
      customNightUnlocked: true,
      night6Unlocked: true,
    });
    expect(migrated.night6Unlocked).toBe(true);
    expect(isNightUnlocked(migrated, 6)).toBe(true);
  });

  it('migrates corrupt or missing data without throwing', () => {
    expect(() => migrateSave(null)).not.toThrow();
    expect(() => migrateSave({ version: 1, unlockedNights: 'bad' })).not.toThrow();
    const migrated = migrateSave({ version: 2, unlockedNights: [1, 2], completedNights: [1] });
    expect(migrated.version).toBe(2);
    expect(migrated.unlockedNights).toContain(1);
    expect(Array.isArray(migrated.achievements)).toBe(true);
  });

  it('persists campaign data across SaveManager instances', async () => {
    const storage = new MemoryCampaignStorage();
    const first = new SaveManager(storage);
    await first.load();
    await first.commit({ unlockedNights: [1, 2], completedNights: [1], shiftsCompleted: 1 });
    const second = new SaveManager(storage);
    const loaded = await second.load();
    expect(loaded.unlockedNights).toEqual([1, 2]);
    expect(loaded.completedNights).toEqual([1]);
    expect(loaded.shiftsCompleted).toBe(1);
  });

  it('sanitises invalid settings', () => {
    const settings = SettingsManager.sanitize({
      masterVolume: 7,
      mouseSensitivity: -4,
      brightness: 99,
      nightDuration: 5,
      graphicsPreset: 'INVALID' as never,
      performanceMode: 'yes' as never,
      bindings: { doorLeft: 'KeyZ' } as never,
    });
    expect(settings.masterVolume).toBeLessThanOrEqual(1);
    expect(settings.mouseSensitivity).toBeGreaterThan(0);
    expect(settings.brightness).toBeLessThanOrEqual(1.6);
    expect([60, 90, 120]).toContain(settings.nightDuration);
    expect(typeof settings.performanceMode).toBe('boolean');
    expect(SettingsManager.sanitize({ performanceMode: true }).performanceMode).toBe(true);
    expect(settings.bindings.doorLeft).toBe('KeyZ');
  });
});
