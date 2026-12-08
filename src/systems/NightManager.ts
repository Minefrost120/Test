import { GAME_CONFIG } from '../game/GameConfig';
import { GameClock } from '../game/GameClock';
import type { GameEvents } from '../game/GameEvents';
import type { CustomLevels, GameMode, NightNumber } from '../game/types';

/**
 * Owns the night lifecycle and the authoritative GameClock. The global clock is
 * separate from real time so tab stalls and high refresh rates can never skip an
 * hour or cut a night short.
 */
export class NightManager {
  private clock = new GameClock(GAME_CONFIG.clock.defaultHourSeconds);
  private night: NightNumber = 1;
  private mode: GameMode = 'campaign';
  private running = false;
  private completed = false;
  private customLevels: CustomLevels = { barnaby: 0, marlow: 0, pepper: 0, vex: 0, grimble: 0 };

  constructor(private readonly events: GameEvents) {}

  start(
    night: NightNumber,
    mode: GameMode,
    hourSeconds: number,
    customLevels?: CustomLevels,
  ): void {
    this.night = night;
    this.mode = mode;
    this.clock = new GameClock(hourSeconds);
    this.running = true;
    this.completed = false;
    if (customLevels) this.customLevels = { ...customLevels };
    this.events.emit('NIGHT_STARTED', { night, mode });
  }

  update(dt: number): { hourChanged: boolean; finished: boolean; label: string; progress: number } {
    if (!this.running) {
      return {
        hourChanged: false,
        finished: false,
        label: this.clock.hourLabel,
        progress: this.clock.progress,
      };
    }
    const tick = this.clock.advance(dt);
    this.events.emit('CLOCK_PROGRESS', { progress: tick.progress });
    if (tick.hourChanged) {
      this.events.emit('HOUR_CHANGED', { hour: this.clock.hourIndex, label: tick.label });
    }
    if (tick.finished && !this.completed) {
      this.completed = true;
      this.running = false;
      this.events.emit('NIGHT_COMPLETED', { night: this.night, mode: this.mode });
    }
    return {
      hourChanged: tick.hourChanged,
      finished: tick.finished,
      label: tick.label,
      progress: tick.progress,
    };
  }

  stop(): void {
    this.running = false;
  }

  reset(): void {
    this.running = false;
    this.completed = false;
    this.clock = new GameClock(GAME_CONFIG.clock.defaultHourSeconds);
  }

  isRunning(): boolean {
    return this.running;
  }

  isCompleted(): boolean {
    return this.completed;
  }

  getNight(): NightNumber {
    return this.night;
  }

  getMode(): GameMode {
    return this.mode;
  }

  getCustomLevels(): CustomLevels {
    return { ...this.customLevels };
  }

  getClock(): GameClock {
    return this.clock;
  }

  getHourLabel(): string {
    return this.clock.hourLabel;
  }

  getHourProgress(): number {
    return this.clock.progress;
  }

  getRemainingSeconds(): number {
    return this.clock.remainingSeconds;
  }

  getElapsedSeconds(): number {
    return this.clock.elapsedSeconds;
  }

  getHourIndex(): number {
    return this.clock.hourIndex;
  }

  getTitle(): string {
    return this.night === 6 ? 'AFTER HOURS' : `NIGHT ${this.night}`;
  }

  isLastStandardNight(): boolean {
    return this.night === 5 && this.mode === 'campaign';
  }

  paycheck(powerRemaining: number): number {
    if (this.mode === 'custom') return 0;
    if (this.mode === 'night6') return 0;
    const base = GAME_CONFIG.gameplay.nightPaycheckBase;
    const step = GAME_CONFIG.gameplay.nightPaycheckStep;
    const efficiency = Math.round(Math.max(0, powerRemaining) * 0.25 * 4) / 4;
    return Math.round((base + step * (this.night - 1) + efficiency) * 100) / 100;
  }

  nextNight(): NightNumber | null {
    if (this.mode !== 'campaign' || this.night >= 5) return null;
    return (this.night + 1) as NightNumber;
  }
}
