import type { CameraId, RoomId } from '../game/types';
import { ROOMS } from '../world/Room';
import { EnemyAI } from './EnemyAI';

/**
 * PEPPER - distraction and camera denial.
 * She exploits divided attention: if you are watching her room she freezes,
 * but the moment you look elsewhere she advances and claws at the feed.
 */
export class PepperAI extends EnemyAI {
  private sabotageCooldown = 9;

  protected override canStartMove(): boolean {
    // Direct observation pins her in place.
    if (this.isCurrentlyWatched()) return false;
    return true;
  }

  protected override intervalMultiplier(): number {
    // She is far more likely to move while the tablet occupies the player.
    return this.ctx?.tabletOpen ? 0.95 : 1.55;
  }

  protected override specialUpdate(dt: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    this.sabotageCooldown -= dt;
    if (!ctx.tabletOpen) return;
    if (ctx.watchedRoom === this.enemy.currentRoom) return;
    if (this.sabotageCooldown > 0) return;
    const distractable: CameraId[] = ['CAM02', 'CAM03', 'CAM05', 'CAM07', 'CAM09'];
    const camera =
      distractable.find((id) => id !== ctx.selectedCamera) ??
      (ctx.selectedCamera as CameraId);
    this.sabotageCooldown = 10 + ctx.rng() * 8;
    const duration = 1.4 + ctx.rng() * 1.6;
    ctx.onSabotage(camera, duration);
    ctx.events.emit('PEPPER_SABOTAGE', { cameraId: camera });
    ctx.onCue(this.enemy, 'clang');
    this.enemy.meter = 0;
  }

  protected override onArrivedInRoom(room: RoomId): void {
    if (room === 'kitchen') {
      const kitchenCamera = ROOMS.kitchen.camera.id;
      if (this.ctx && this.ctx.tabletOpen) {
        this.ctx.onSabotage(kitchenCamera, 2.2);
      }
    }
  }
}
