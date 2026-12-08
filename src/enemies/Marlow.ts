import type { RoomId } from '../game/types';
import { EnemyAI } from './EnemyAI';

/**
 * MARLOW - west side stalker.
 * Taller, faster and more erratic than Barnaby. The left hallway light makes
 * him flinch backwards, but only while he is already at the door.
 */
export class MarlowAI extends EnemyAI {
  private twitchCooldown = 5;

  protected override canStartMove(): boolean {
    if (!super.canStartMove()) return false;
    return true;
  }

  protected override intervalMultiplier(): number {
    // Every so often he makes an unnaturally fast movement.
    const roll = this.rng();
    return roll < 0.2 ? 0.55 : 1;
  }

  protected override onArrivedInRoom(room: RoomId): void {
    if (room === 'west_hall' || room === 'west_corner') {
      this.enterWaiting(1.0 + this.rng() * 1.8);
    }
  }

  protected override onDefended(reason: string): void {
    if (reason.includes('light')) {
      // A light deterrent buys the player a longer break from him.
      this.enterWaiting(3.5);
    }
  }

  protected override specialUpdate(dt: number): void {
    if (!this.ctx) return;
    this.twitchCooldown -= dt;
    if (this.twitchCooldown <= 0) {
      this.twitchCooldown = 8 + this.rng() * 8;
      if (
        (this.enemy.currentRoom === 'arcade' || this.enemy.currentRoom === 'backstage') &&
        !this.isCurrentlyWatched()
      ) {
        this.ctx.onCue(this.enemy, 'servo');
      }
    }
  }
}
