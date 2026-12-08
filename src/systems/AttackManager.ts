import type { GameEvents } from '../game/GameEvents';
import type { Office } from '../office/Office';
import type { SecurityCameraManager } from '../cameras/SecurityCameraManager';

/**
 * Validates an attack from an animatronic at a security door.
 * A door that is physically down (or still closing past the blocking point)
 * stops the attack; otherwise it is lethal. Power failure forces both doors up,
 * so resolution correctly returns death.
 */
export class AttackManager {
  constructor(
    private readonly office: Office,
    private readonly events: GameEvents,
    private readonly isAcceptingAttacks: () => boolean,
  ) {}

  resolve(enemy: { def: { id: string; side: 'left' | 'right' } }): 'killed' | 'blocked' {
    if (!this.isAcceptingAttacks()) return 'blocked';
    if (this.office.isDoorBlocking(enemy.def.side)) return 'blocked';
    return 'killed';
  }

  /** Vex and blackout attacks bypass the normal booking flow. */
  forceResolve(side: 'left' | 'right'): 'killed' | 'blocked' {
    if (!this.isAcceptingAttacks()) return 'blocked';
    return this.office.isDoorBlocking(side) ? 'blocked' : 'killed';
  }

  getOffice(): Office {
    return this.office;
  }

  getEvents(): GameEvents {
    return this.events;
  }

  getCameraState(cameras: SecurityCameraManager): string {
    return cameras.getSignalStatus();
  }
}
