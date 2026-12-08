import type { RoomId } from '../game/types';
import { EnemyAI } from './EnemyAI';

/**
 * BARNABY - east side pressure.
 * Slow but relentless. He telegraphs with heavy footfalls, waits in the east
 * corner and can only be stopped by the right security door.
 */
export class BarnabyAI extends EnemyAI {
  private growlCooldown = 8;

  protected override specialUpdate(dt: number): void {
    if (!this.ctx) return;
    this.growlCooldown -= dt;
    if (
      this.growlCooldown <= 0 &&
      (this.enemy.currentRoom === 'east_hall' || this.enemy.currentRoom === 'east_corner')
    ) {
      this.growlCooldown = 7 + this.rng() * 7;
      this.ctx.onCue(this.enemy, 'groan');
    }
  }

  protected override onArrivedInRoom(room: RoomId): void {
    if (room === this.enemy.def.approachRoom) {
      // Heavy character takes longer to commit to the final approach.
      this.enterWaiting(1.4 + this.rng() * 1.4);
    }
  }

  protected override onDefended(_reason: string): void {
    // Barnaby does not get angry; he simply has to walk back around.
    this.enemy.aggression = Math.max(0, this.enemy.aggression - 0.15);
  }
}
