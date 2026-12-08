import { GAME_CONFIG } from './GameConfig';

export type UpdateFn = (fixedDelta: number) => void;
export type RenderFn = (frameDelta: number, elapsed: number) => void;

/**
 * Fixed-step simulation with a clamped frame delta and a bounded catch-up.
 * Gameplay (power, AI, clock) only ever sees a stable 1/60 step, so behavior is
 * identical on a 60 Hz, 144 Hz or throttled display.
 */
export class GameLoop {
  private readonly fixedStep = GAME_CONFIG.clock.fixedStep;
  private readonly maxSteps = 8;
  private lastTime = 0;
  private accumulator = 0;
  private elapsed = 0;
  private rafId = 0;
  private running = false;
  private paused = false;

  constructor(private readonly update: UpdateFn, private readonly render: RenderFn) {}

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.accumulator = 0;
    this.rafId = requestAnimationFrame(this.frame);
  }

  stop(): void {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = 0;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (!paused) this.lastTime = performance.now();
  }

  isRunning(): boolean {
    return this.running;
  }

  private frame = (now: number): void => {
    if (!this.running) return;
    this.rafId = requestAnimationFrame(this.frame);
    const raw = (now - this.lastTime) / 1000;
    this.lastTime = now;
    if (this.paused) {
      this.render(0, this.elapsed);
      return;
    }
    const dt = Math.min(Math.max(raw, 0), GAME_CONFIG.clock.maxFrameDelta);
    this.elapsed += dt;
    this.accumulator += dt;
    let steps = 0;
    while (this.accumulator >= this.fixedStep && steps < this.maxSteps) {
      this.update(this.fixedStep);
      this.accumulator -= this.fixedStep;
      steps += 1;
    }
    // Dropping the backlog prevents a death spiral after a long stall.
    if (steps >= this.maxSteps) this.accumulator = 0;
    this.render(dt, this.elapsed);
  };
}
