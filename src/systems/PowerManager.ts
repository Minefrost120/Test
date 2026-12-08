import { GAME_CONFIG } from '../game/GameConfig';
import type { GameEvents } from '../game/GameEvents';
import type { GameSettings } from '../game/types';

export interface PowerInput {
  tabletOpen: boolean;
  doorsClosed: number;
  lightsOn: number;
  /** The central vent shutter is its own electrical load. */
  sealed?: boolean;
}

export interface PowerStatus {
  power: number;
  drain: number;
  level: number;
  state: 'normal' | 'warning' | 'critical' | 'out';
}

/**
 * Sole authority over electricity. Uses game-time deltaTime only (never
 * setInterval), scales with settings and emits threshold events exactly once.
 */
export class PowerManager {
  private value: number = GAME_CONFIG.power.initial;
  private drain: number = GAME_CONFIG.power.baseDrain;
  private state: PowerStatus['state'] = 'normal';
  private failed = false;
  private suspended = false;
  private emitTimer = 0;

  constructor(private readonly events: GameEvents) {}

  reset(): void {
    this.value = GAME_CONFIG.power.initial;
    this.drain = GAME_CONFIG.power.baseDrain;
    this.state = 'normal';
    this.failed = false;
    this.suspended = false;
    this.emitTimer = 0;
  }

  getPower(): number {
    return this.value;
  }

  getDrain(): number {
    return this.drain;
  }

  getState(): PowerStatus['state'] {
    return this.state;
  }

  getUsageLevel(): number {
    return usageLevel(this.drain);
  }

  isOut(): boolean {
    return this.failed;
  }

  /** Victory: stop consuming, keep the displayed value. */
  setSuspended(suspended: boolean): void {
    this.suspended = suspended;
  }

  update(dt: number, input: PowerInput, _settings?: GameSettings): PowerStatus {
    if (this.suspended) return this.status();
    this.drain = this.calculateDrain(input);
    if (!this.failed) {
      this.value = Math.max(0, this.value - this.drain * dt);
    }
    this.recomputeState();

    this.emitTimer += dt;
    if (this.emitTimer > 0.15) {
      this.emitTimer = 0;
      this.events.emit('POWER_CHANGED', {
        power: this.value,
        drain: this.drain,
        level: this.getUsageLevel(),
      });
    }
    return this.status();
  }

  calculateDrain(input: PowerInput): number {
    const config = GAME_CONFIG.power;
    return (
      config.baseDrain +
      (input.tabletOpen ? config.tabletDrain : 0) +
      input.doorsClosed * config.doorDrain +
      input.lightsOn * config.lightDrain +
      (input.sealed ? config.ventDrain : 0)
    );
  }

  private recomputeState(): void {
    if (this.failed) return;
    const config = GAME_CONFIG.power;
    if (this.value <= 0) {
      this.value = 0;
      this.failed = true;
      this.state = 'out';
      this.events.emit('POWER_FAILURE', { power: 0 });
      return;
    }
    if (this.value <= config.criticalThreshold) {
      if (this.state !== 'critical' && this.state !== 'out') {
        this.state = 'critical';
        this.events.emit('POWER_CRITICAL', { power: this.value });
      }
      return;
    }
    if (this.value <= config.warningThreshold) {
      if (this.state === 'normal') {
        this.state = 'warning';
        this.events.emit('POWER_WARNING', { power: this.value });
      }
      return;
    }
    this.state = 'normal';
  }

  status(): PowerStatus {
    return {
      power: this.value,
      drain: this.drain,
      level: this.getUsageLevel(),
      state: this.state,
    };
  }

  /** Testing / debug helper; never called from gameplay code. */
  setForTesting(power: number, drain = GAME_CONFIG.power.baseDrain): void {
    this.value = Math.max(0, Math.min(100, power));
    this.drain = drain;
  }
}

function usageLevel(drain: number): number {
  // Five bars, like the reference era of office survival games. The extra bar
  // exists for the vent shutter: base + camera + vent already reads as three.
  if (drain > 0.35) return 5;
  if (drain > 0.25) return 4;
  if (drain > 0.15) return 3;
  if (drain > 0.06) return 2;
  return 1;
}
