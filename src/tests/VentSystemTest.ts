import { describe, expect, it } from 'vitest';
import { VentAI, type VentAITick } from '../systems/VentAI';

function run(
  ai: VentAI,
  seconds: number,
  sealed = false,
  powerOut = false,
  step = 0.1,
): VentAITick[] {
  const ticks: VentAITick[] = [];
  for (let elapsed = 0; elapsed < seconds; elapsed += step) {
    ticks.push(ai.update(step, { sealed, powerOut }));
    if (ai.stage === 'dormant') break;
  }
  return ticks;
}

describe('VentAI', () => {
  it('is dormant on Night 1 and never attacks', () => {
    const ai = new VentAI();
    ai.reset(0, 1);
    expect(ai.isDormant()).toBe(true);
    expect(ai.stage).toBe('dormant');
    const ticks = run(ai, 120);
    expect(ticks.every((tick) => !tick.attacked)).toBe(true);
    expect(ai.stage).toBe('dormant');
  });

  it('moves through the real duct stages over time', () => {
    const ai = new VentAI();
    ai.reset(20, 5);
    expect(ai.stage).toBe('kitchen');
    run(ai, 9);
    expect(['kitchen', 'junction']).toContain(ai.stage);
    // Continue until the junction, then confirm the next stage is approach.
    run(ai, 12);
    expect(['junction', 'approach', 'grille', 'retreat']).toContain(ai.stage);
    expect(ai.stage).not.toBe('kitchen');
  });

  it('telegraphs at the grille before breaching and attacking', () => {
    const ai = new VentAI();
    ai.reset(20, 5);
    ai.forceStage('grille');
    expect(ai.status(false).alert).toBe('alert');
    const window = ai.getAttackWindow();
    expect(window).toBeGreaterThan(2);
    const ticks = run(ai, window + 2, false, false);
    expect(ticks.some((tick) => tick.stage === 'breach' || tick.attacked)).toBe(true);
    expect(ticks.some((tick) => tick.attacked)).toBe(true);
    expect(ai.stage).toBe('breach');
  });

  it('retreats when the player seals in time', () => {
    const ai = new VentAI();
    ai.reset(20, 5);
    ai.forceStage('grille');
    const ticks = run(ai, 2.5, true, false);
    expect(ticks.some((tick) => tick.defended)).toBe(true);
    expect(ai.stage).toBe('retreat');
    run(ai, 3.2, true, false);
    expect(ai.stage).toBe('kitchen');
  });

  it('does not let an early seal hold forever', () => {
    const ai = new VentAI();
    ai.reset(20, 5);
    run(ai, 14, true, false);
    expect(ai.stage).toBe('retreat');
    expect(ai.status(true).alert).toBe('secure');
  });

  it('releases the shutter and accelerates during a blackout', () => {
    const ai = new VentAI();
    ai.reset(20, 5);
    ai.forceStage('grille');
    const ticks = run(ai, 10, true, true);
    expect(ticks.some((tick) => tick.attacked)).toBe(true);
  });

  it('reports accessible alert states independent of colour', () => {
    const ai = new VentAI();
    ai.reset(10, 3);
    expect(ai.status(false).alert).toBe('secure');
    ai.forceStage('junction');
    expect(ai.status(false).alert).toBe('motion');
    ai.forceStage('approach');
    expect(ai.status(false).alert).toBe('alert');
    expect(ai.status(true).alert).toBe('secure');
    expect(ai.status(true).sealed).toBe(true);
  });
});
