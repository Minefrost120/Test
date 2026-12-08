import { GAME_CONFIG, lerp } from '../game/GameConfig';
import type { GrimbleStage, VentStatus } from '../game/types';

export interface VentAIContext {
  /** The physical shutter is down and drawing power. */
  sealed: boolean;
  /** A blackout releases the shutter and shortcuts Grimble's patience. */
  powerOut: boolean;
}

export interface VentAITick {
  moved: boolean;
  attacked: boolean;
  defended: boolean;
  stageChanged: boolean;
  stage: GrimbleStage;
}

const ROOM_STAGES: GrimbleStage[] = ['kitchen', 'junction', 'approach', 'grille'];

function clampLevel(level: number): number {
  return Math.max(0, Math.min(20, Math.round(level)));
}

/**
 * Pure ventilation threat AI. It owns no Three.js objects so its timing,
 * sealing rules and attack window can be tested deterministically. Grimble's
 * renderer mirrors this state; the office only reads `status()`.
 *
 * Kitchen -> Junction -> Office Approach -> Grille -> Breach.
 * Sealing the vent pauses that progression and, once he is at the grille,
 * forces him to retreat. Sealing too early simply burns power.
 */
export class VentAI {
  stage: GrimbleStage = 'dormant';
  moving = false;
  moveProgress = 0;
  movingFrom: GrimbleStage = 'dormant';
  movingTo: GrimbleStage = 'dormant';
  retreatProgress = 0;
  retreating = false;

  private level = 0;
  private night = 1;
  private timer = 0;
  private attackTimer = 0;
  private breachTimer = 0;
  private sealedTime = 0;
  private attackPending = false;
  private stageChangedThisTick = false;

  reset(level: number, night: number): void {
    this.level = clampLevel(level);
    this.night = night;
    this.stage = this.level > 0 ? 'kitchen' : 'dormant';
    this.moving = false;
    this.moveProgress = 0;
    this.movingFrom = this.stage;
    this.movingTo = this.stage;
    this.retreating = false;
    this.retreatProgress = 0;
    this.attackTimer = 0;
    this.breachTimer = 0;
    this.sealedTime = 0;
    this.timer = this.level > 0 ? this.initialDelay() : 0;
    this.attackPending = false;
    this.stageChangedThisTick = false;
  }

  getLevel(): number {
    return this.level;
  }

  getNight(): number {
    return this.night;
  }

  isDormant(): boolean {
    return this.level <= 0 || this.stage === 'dormant';
  }

  update(dt: number, ctx: VentAIContext): VentAITick {
    this.stageChangedThisTick = false;
    const result: VentAITick = {
      moved: false,
      attacked: false,
      defended: false,
      stageChanged: false,
      stage: this.stage,
    };
    if (this.level <= 0 || this.stage === 'dormant') return result;

    if (this.stage === 'breach') {
      this.breachTimer = Math.max(0, this.breachTimer - dt);
      if (this.breachTimer <= 0 && !this.attackPending) {
        this.attackPending = true;
        result.attacked = true;
      }
      result.stage = this.stage;
      return result;
    }

    if (this.retreating) {
      this.retreatProgress = Math.min(1, this.retreatProgress + dt / 2.4);
      result.moved = true;
      if (this.retreatProgress >= 1) {
        this.retreating = false;
        this.setStage('kitchen');
        this.sealedTime = 0;
        this.timer = this.intervalFor('kitchen');
        result.stageChanged = true;
      }
      result.stage = this.stage;
      return result;
    }

    if (this.moving) {
      const duration = this.moveDuration(this.movingTo);
      this.moveProgress = Math.min(1, this.moveProgress + dt / duration);
      result.moved = true;
      if (this.moveProgress >= 1) {
        this.stage = this.movingTo;
        this.moving = false;
        this.stageChangedThisTick = true;
        result.stageChanged = true;
        this.onArrival();
      }
      result.stage = this.stage;
      return result;
    }

    const config = GAME_CONFIG.vent;
    const t = this.level / 20;

    if (ctx.powerOut) {
      // The shutter fails open. If he is already at the grille, the dead office
      // gives him a short, telegraphed finish.
      if (this.stage === 'grille') {
        this.attackTimer = Math.max(0, this.attackTimer - dt * 2);
        if (this.attackTimer <= 0) this.startBreach();
      } else if (this.stage === 'kitchen' || this.stage === 'junction' || this.stage === 'approach') {
        this.timer = Math.max(0, this.timer - dt * 2.5);
        if (this.timer <= 0) this.startMove(this.nextStage());
      }
      result.stage = this.stage;
      return result;
    }

    if (this.stage === 'grille') {
      if (ctx.sealed) {
        this.sealedTime += dt;
        if (this.sealedTime >= config.retreatDelay) {
          this.retreat();
          result.defended = true;
          result.stageChanged = true;
        }
      } else {
        this.sealedTime = 0;
        this.attackTimer = Math.max(0, this.attackTimer - dt);
        if (this.attackTimer <= 0) this.startBreach();
      }
      result.stage = this.stage;
      return result;
    }

    // Kitchen, junction and approach.
    if (ctx.sealed) {
      this.sealedTime += dt;
      const patience =
        this.stage === 'approach' ? 7.5 : config.earlySealPatience;
      if (this.sealedTime >= patience) this.retreat();
    } else {
      this.sealedTime = 0;
      this.timer -= dt;
      if (this.timer <= 0) {
        this.startMove(this.nextStage());
      }
    }

    if (this.moving) result.moved = true;
    result.stage = this.stage;
    return result;
  }

  status(sealed: boolean): VentStatus {
    const alert = this.alertFor(sealed);
    return {
      stage: this.stage,
      level: this.level,
      sealed,
      alert,
      activity: this.activityFor(),
      canSeal: this.stage !== 'breach',
      moving: this.moving || this.retreating,
    };
  }

  /** Development hook and E2E aid: jump straight to a vent stage. */
  forceStage(stage: GrimbleStage): void {
    if (this.level <= 0 && stage !== 'dormant') this.level = 10;
    this.stage = stage;
    this.moving = false;
    this.retreating = false;
    this.retreatProgress = 0;
    this.sealedTime = 0;
    this.stageChangedThisTick = true;
    if (stage === 'grille') this.attackTimer = this.attackWindow();
    if (stage === 'breach') this.breachTimer = GAME_CONFIG.vent.breachDelay;
    if (stage === 'approach') this.timer = this.approachInterval();
    if (stage === 'kitchen' || stage === 'junction') this.timer = this.intervalFor(stage);
  }

  /** A successful seal while he is pounding the grille pushes him back. */
  defend(): void {
    if (this.stage === 'grille') {
      this.retreat();
      this.stageChangedThisTick = true;
    }
  }

  getAttackWindow(): number {
    return this.attackWindow();
  }

  private initialDelay(): number {
    const t = this.level / 20;
    const base = lerp(18, 7, t);
    return base * (this.night === 2 ? 1.35 : 1);
  }

  private intervalFor(stage: GrimbleStage): number {
    const t = this.level / 20;
    const config = GAME_CONFIG.vent;
    if (stage === 'approach') return this.approachInterval();
    const base =
      stage === 'kitchen'
        ? lerp(config.moveInterval[0], config.moveInterval[1], t)
        : lerp(config.approachInterval[0] + 2, config.approachInterval[1], t);
    return base * (this.night === 2 ? 1.25 : 1);
  }

  private approachInterval(): number {
    const t = this.level / 20;
    return lerp(
      GAME_CONFIG.vent.approachInterval[0],
      GAME_CONFIG.vent.approachInterval[1],
      t,
    );
  }

  private attackWindow(): number {
    const t = this.level / 20;
    const [longest, shortest] = GAME_CONFIG.vent.attackWindow;
    return Math.max(2.4, lerp(longest, shortest, t) * (this.night === 2 ? 1.25 : 1));
  }

  private nextStage(): GrimbleStage {
    const index = ROOM_STAGES.indexOf(this.stage);
    return ROOM_STAGES[Math.min(ROOM_STAGES.length - 1, Math.max(0, index + 1))];
  }

  private moveDuration(stage: GrimbleStage): number {
    if (stage === 'approach') return 1.6;
    if (stage === 'grille') return 1.8;
    return 1.5;
  }

  private startMove(to: GrimbleStage): void {
    if (to === this.stage) return;
    this.movingFrom = this.stage;
    this.movingTo = to;
    this.moveProgress = 0;
    this.moving = true;
  }

  private onArrival(): void {
    if (this.stage === 'grille') {
      this.attackTimer = this.attackWindow();
    } else if (this.stage === 'approach') {
      this.timer = this.approachInterval();
    } else {
      this.timer = this.intervalFor(this.stage);
    }
  }

  private startBreach(): void {
    this.stage = 'breach';
    this.breachTimer = GAME_CONFIG.vent.breachDelay;
    this.attackPending = false;
    this.stageChangedThisTick = true;
  }

  private retreat(): void {
    this.stage = 'retreat';
    this.retreating = true;
    this.retreatProgress = 0;
    this.attackTimer = 0;
    this.sealedTime = 0;
    this.stageChangedThisTick = true;
  }

  private setStage(stage: GrimbleStage): void {
    this.stage = stage;
    this.moving = false;
    this.movingFrom = stage;
    this.movingTo = stage;
    this.moveProgress = 0;
    this.stageChangedThisTick = true;
  }

  private activityFor(): number {
    switch (this.stage) {
      case 'kitchen':
        return 0.18;
      case 'junction':
        return 0.42;
      case 'approach':
        return 0.72;
      case 'grille':
        return 1;
      case 'breach':
        return 1;
      case 'retreat':
        return 0.35;
      default:
        return 0;
    }
  }

  private alertFor(sealed: boolean): VentStatus['alert'] {
    if (sealed) return 'secure';
    if (this.stage === 'approach' || this.stage === 'grille' || this.stage === 'breach') {
      return 'alert';
    }
    if (
      this.moving ||
      this.retreating ||
      this.stage === 'junction'
    ) {
      return 'motion';
    }
    return 'secure';
  }
}
