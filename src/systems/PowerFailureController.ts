import { GAME_CONFIG, aggressionT, lerp } from '../game/GameConfig';
import type { GameEvents } from '../game/GameEvents';
import type { Enemy } from '../enemies/Enemy';

export interface PowerFailureHooks {
  onWarning: (enemy: Enemy | null, secondsLeft: number) => void;
  onAttack: (enemy: Enemy) => void;
  onQuiet: () => void;
}

/**
 * Scripted zero-power encounter. Once the office dies, both doors are forced
 * open. The building goes quiet for a variable delay, a warning plays, and then
 * either something attacks from a corner or the shift ends. This is never an
 * instant loss at 0% power.
 */
export class PowerFailureController {
  private active = false;
  private stage: 'idle' | 'waiting' | 'warning' | 'attacked' | 'quiet' = 'idle';
  private timer = 0;
  private delay = 0;
  private warned = false;
  private target: Enemy | null = null;
  private hooks: PowerFailureHooks | null = null;

  constructor(
    private readonly events: GameEvents,
    private readonly rng: () => number = Math.random,
  ) {}

  begin(candidates: Enemy[], hooks: PowerFailureHooks): void {
    if (this.active) return;
    this.active = true;
    this.hooks = hooks;
    this.warned = false;
    this.target = this.pickTarget(candidates);
    if (!this.target) {
      this.stage = 'quiet';
      this.timer = Infinity;
      hooks.onQuiet();
      return;
    }
    const average = candidates.length
      ? candidates.reduce((sum, enemy) => sum + enemy.aggression, 0) / candidates.length
      : 0;
    const base = lerp(
      GAME_CONFIG.power.failureDelayMax,
      GAME_CONFIG.power.failureDelayMin,
      aggressionT(average),
    );
    this.delay = Math.max(7, base * (0.78 + this.rng() * 0.5));
    this.timer = this.delay;
    this.stage = 'waiting';
  }

  private pickTarget(candidates: Enemy[]): Enemy | null {
    const active = candidates.filter((enemy) => enemy.isActive);
    if (active.length === 0) return null;
    const weight = active.reduce((sum, enemy) => sum + Math.max(1, enemy.aggression), 0);
    let roll = this.rng() * weight;
    for (const enemy of active) {
      roll -= Math.max(1, enemy.aggression);
      if (roll <= 0) return enemy;
    }
    return active[active.length - 1];
  }

  update(dt: number): void {
    if (!this.active || !this.target) return;
    if (this.stage !== 'waiting' && this.stage !== 'warning') return;
    this.timer -= dt;
    const lead = GAME_CONFIG.power.failureWarningLead;
    if (!this.warned && this.timer <= lead) {
      this.warned = true;
      this.stage = 'warning';
      this.hooks?.onWarning(this.target, this.timer);
    }
    if (this.timer <= 0) {
      this.stage = 'attacked';
      this.active = false;
      this.hooks?.onAttack(this.target);
    }
  }

  isActive(): boolean {
    return this.active;
  }

  isWaiting(): boolean {
    return this.stage === 'waiting';
  }

  isWarning(): boolean {
    return this.stage === 'warning';
  }

  getStage(): string {
    return this.stage;
  }

  getTarget(): Enemy | null {
    return this.target;
  }

  getTimeLeft(): number {
    return Number.isFinite(this.timer) ? Math.max(0, this.timer) : 0;
  }

  /** Ends the blackout without an attack (6 AM or restart). */
  cancel(survived: boolean): void {
    if (!this.active && this.stage !== 'attacked') return;
    this.active = false;
    this.stage = 'idle';
    this.target = null;
    this.hooks = null;
    if (survived) this.events.emit('BLACKOUT_SURVIVED', undefined as never);
  }

  reset(): void {
    this.active = false;
    this.stage = 'idle';
    this.timer = 0;
    this.delay = 0;
    this.warned = false;
    this.target = null;
    this.hooks = null;
  }

  getScheduledDelay(): number {
    return this.delay;
  }
}
