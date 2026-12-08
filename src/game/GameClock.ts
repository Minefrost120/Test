import { GAME_CONFIG } from './GameConfig';

export interface ClockTick {
  hourChanged: boolean;
  label: string;
  progress: number;
  finished: boolean;
}

/**
 * Central game clock. Accumulates game-time only, with a hard clamp on delta
 * so that tab stalls can never skip an hour or a whole night.
 */
export class GameClock {
  readonly hourSeconds: number;
  private elapsed = 0;
  private finishedFlag = false;

  constructor(hourSeconds: number = GAME_CONFIG.clock.defaultHourSeconds) {
    this.hourSeconds = Math.max(10, hourSeconds);
  }

  get totalSeconds(): number {
    // The clock wraps at 12: 12 AM -> 6 AM is six hours, not minus six.
    const hours =
      ((GAME_CONFIG.clock.endHour - GAME_CONFIG.clock.startHour + 12) % 12) || 12;
    return this.hourSeconds * hours;
  }

  get elapsedSeconds(): number {
    return this.elapsed;
  }

  get remainingSeconds(): number {
    return Math.max(0, this.totalSeconds - this.elapsed);
  }

  /** 0 = 12 AM, 1 = 1 AM ... 6 = 6 AM. */
  get hourIndex(): number {
    return Math.min(6, Math.floor(this.elapsed / this.hourSeconds));
  }

  get hourLabel(): string {
    const index = this.hourIndex;
    if (index >= 6) return '6 AM';
    if (index === 0) return '12 AM';
    return `${index} AM`;
  }

  get progress(): number {
    return Math.min(1, this.elapsed / this.totalSeconds);
  }

  get isFinished(): boolean {
    return this.finishedFlag;
  }

  advance(dt: number): ClockTick {
    if (this.finishedFlag) {
      return {
        hourChanged: false,
        label: this.hourLabel,
        progress: this.progress,
        finished: true,
      };
    }
    const previousHour = this.hourIndex;
    const safeDt = Math.max(0, Math.min(dt, GAME_CONFIG.clock.maxFrameDelta));
    this.elapsed = Math.min(this.totalSeconds, this.elapsed + safeDt);
    if (this.elapsed >= this.totalSeconds) {
      this.finishedFlag = true;
    }
    return {
      hourChanged: this.hourIndex !== previousHour,
      label: this.hourLabel,
      progress: this.progress,
      finished: this.finishedFlag,
    };
  }

  reset(hourSeconds = this.hourSeconds): void {
    this.elapsed = 0;
    this.finishedFlag = false;
    if (hourSeconds !== this.hourSeconds) {
      // hourSeconds is readonly by design; a new clock is created per night.
      console.warn('[clock] create a new GameClock to change hour length');
    }
  }
}
