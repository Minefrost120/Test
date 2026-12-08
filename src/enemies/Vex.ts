import type { RoomId } from '../game/types';
import { EnemyAI } from './EnemyAI';

/**
 * VEX - the pressure valve.
 *
 * Vex builds an aggression meter while ignored. Once he reaches the west
 * approach, ignoring him fills the meter fast; watching CAM 10 drains it.
 * Reaching 100 triggers a very recognizable warning sequence before he attacks.
 */
export class VexAI extends EnemyAI {
  private warningActive = false;
  private warningTimer = 0;
  private watchedGrace = 0;

  protected override canStartMove(): boolean {
    if (this.warningActive) return false;
    if (this.ctx?.tabletOpen && this.ctx.selectedCamera === 'CAM10') return false;
    return super.canStartMove();
  }

  protected override intervalMultiplier(): number {
    return this.enemy.meter > 70 ? 0.65 : 1;
  }

  protected override specialUpdate(dt: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const watchingStorage = ctx.tabletOpen && ctx.selectedCamera === 'CAM10';
    const nearApproach = this.enemy.currentRoom === 'west_hall' || this.enemy.currentRoom === 'west_corner';
    if (watchingStorage) {
      this.enemy.meter = Math.max(0, this.enemy.meter - 26 * dt);
      this.watchedGrace = 1.4;
      if (this.warningActive && this.enemy.meter < 72) {
        this.cancelWarning();
      }
      if (
        this.enemy.meter < 24 &&
        this.enemy.currentRoom === 'west_corner' &&
        this.enemy.state === 'AT_DOOR'
      ) {
        this.retreat('calmed by observation', true);
        this.enemy.meter = 0;
      }
    } else {
      this.watchedGrace = Math.max(0, this.watchedGrace - dt);
      const rate = nearApproach
        ? 3.2 + this.enemy.aggression * 0.42
        : 0.7 + this.enemy.aggression * 0.06;
      this.enemy.meter = Math.min(100, this.enemy.meter + rate * dt);
    }

    if (this.warningActive) {
      this.warningTimer -= dt;
      if (this.warningTimer <= 0) {
        this.warningActive = false;
        ctx.onVexWarning(this.enemy, false);
        if (this.enemy.state === 'AT_DOOR') {
          this.forceAttack();
        }
      }
    } else if (
      this.enemy.meter >= 100 &&
      this.enemy.currentRoom === this.enemy.def.approachRoom &&
      this.enemy.state === 'AT_DOOR'
    ) {
      this.startWarning();
    }
  }

  private startWarning(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    this.warningActive = true;
    this.warningTimer = this.enemy.def.warningTime;
    this.enemy.play('Stare', 0.15);
    ctx.onVexWarning(this.enemy, true);
    ctx.onCue(this.enemy, 'groan');
    ctx.onWarning(this.enemy, 'A rising metallic shriek from the west door.');
    ctx.events.emit('VEX_WARNING', { level: this.enemy.aggression });
  }

  private cancelWarning(): void {
    this.warningActive = false;
    this.warningTimer = 0;
    this.ctx?.onVexWarning(this.enemy, false);
  }

  /** Vex ignores the normal door timer and attacks once his meter peaks. */
  protected override updateAtDoor(dt: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    if (ctx.doors[this.enemy.def.side].isBlocking()) {
      this.retreat('defended by door', true);
      return;
    }
    this.enemy.play(this.warningActive ? 'Stare' : 'LookAround');
    const watched = ctx.tabletOpen && ctx.selectedCamera === 'CAM10';
    this.enemy.attackProgress = watched ? this.enemy.meter / 100 : this.enemy.meter / 100;
    this.enemy.faceToward(0, 1.4, 1.4);
    if (this.enemy.meter < 100) {
      this.attackTimer = Math.max(0, this.attackTimer);
    }
    void dt;
  }

  protected override retreat(reason: string, fromDoor: boolean): void {
    this.warningActive = false;
    this.warningTimer = 0;
    if (this.enemy.meter > 60) this.enemy.meter = 22;
    this.ctx?.onVexWarning(this.enemy, false);
    super.retreat(reason, fromDoor);
  }

  protected override onArrivedInRoom(room: RoomId): void {
    if (room === 'west_corner') {
      this.enterWaiting(1.8);
    }
  }

  protected override onDefended(_reason: string): void {
    this.enemy.meter = Math.min(this.enemy.meter, 25);
  }
}
