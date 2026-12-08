import { describe, expect, it } from 'vitest';
import { GAME_CONFIG } from '../game/GameConfig';
import { GameEvents } from '../game/GameEvents';
import { PowerManager, type PowerInput } from '../systems/PowerManager';

const baseInput: PowerInput = { tabletOpen: false, doorsClosed: 0, lightsOn: 0 };

function createPower() {
  const events = new GameEvents();
  const power = new PowerManager(events);
  return { events, power };
}

function simulate(power: PowerManager, seconds: number, input: PowerInput): void {
  const step = 1 / 60;
  for (let elapsed = 0; elapsed < seconds; elapsed += step) power.update(step, input);
}

describe('PowerManager', () => {
  it('starts full and drains exactly the documented base rate', () => {
    const { power } = createPower();
    expect(power.getPower()).toBe(100);
    expect(power.calculateDrain(baseInput)).toBeCloseTo(GAME_CONFIG.power.baseDrain, 6);
    simulate(power, 10, baseInput);
    expect(power.getPower()).toBeCloseTo(100 - GAME_CONFIG.power.baseDrain * 10, 4);
  });

  it('adds independent tablet, door, hallway-light and vent consumption', () => {
    const { power } = createPower();
    expect(power.calculateDrain({ ...baseInput, tabletOpen: true })).toBeCloseTo(0.035 + 0.055, 6);
    expect(power.calculateDrain({ ...baseInput, doorsClosed: 1 })).toBeCloseTo(0.12, 6);
    expect(power.calculateDrain({ ...baseInput, doorsClosed: 2 })).toBeCloseTo(0.205, 6);
    expect(power.calculateDrain({ ...baseInput, lightsOn: 1 })).toBeCloseTo(0.1, 6);
    expect(power.calculateDrain({ ...baseInput, sealed: true })).toBeCloseTo(0.115, 6);
    expect(
      power.calculateDrain({ tabletOpen: true, doorsClosed: 2, lightsOn: 2, sealed: true }),
    ).toBeCloseTo(0.035 + 0.055 + 0.17 + 0.13 + GAME_CONFIG.power.ventDrain, 6);
    expect(
      power.calculateDrain({ tabletOpen: true, doorsClosed: 2, lightsOn: 2, sealed: true }),
    ).toBeGreaterThan(0.25);
  });

  it('scales consumption with deltaTime and raises the usage level', () => {
    const { power } = createPower();
    const before = power.getPower();
    power.update(2, { tabletOpen: true, doorsClosed: 1, lightsOn: 1 });
    // base + tablet + one door + one light = 0.240 %/s
    expect(before - power.getPower()).toBeCloseTo(0.24 * 2, 5);
    expect(power.getUsageLevel()).toBe(3);

    power.update(2, { tabletOpen: true, doorsClosed: 2, lightsOn: 2 });
    expect(power.getUsageLevel()).toBe(5);

    power.update(2, { tabletOpen: true, doorsClosed: 2, lightsOn: 2, sealed: true });
    expect(power.getUsageLevel()).toBe(5);
  });

  it('emits warning, critical and failure exactly once', () => {
    const { events, power } = createPower();
    let warnings = 0;
    let criticals = 0;
    let failures = 0;
    events.on('POWER_WARNING', () => (warnings += 1));
    events.on('POWER_CRITICAL', () => (criticals += 1));
    events.on('POWER_FAILURE', () => (failures += 1));

    power.setForTesting(25.0001);
    power.update(0.1, baseInput);
    expect(warnings).toBe(1);
    expect(power.getState()).toBe('warning');

    power.setForTesting(10.0001);
    power.update(0.1, baseInput);
    expect(criticals).toBe(1);
    expect(power.getState()).toBe('critical');

    power.setForTesting(0.001);
    power.update(0.1, baseInput);
    expect(failures).toBe(1);
    expect(power.getPower()).toBe(0);
    expect(power.getState()).toBe('out');

    power.update(5, baseInput);
    expect(failures).toBe(1);
  });

  it('stops draining when suspended for victory', () => {
    const { power } = createPower();
    power.setSuspended(true);
    power.update(10, { tabletOpen: true, doorsClosed: 2, lightsOn: 2 });
    expect(power.getPower()).toBe(100);
  });
});
