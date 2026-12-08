import type { CameraId, Side } from '../game/types';
import type { GameEvents } from '../game/GameEvents';
import type { Office } from '../office/Office';
import type { SecurityCameraManager } from '../cameras/SecurityCameraManager';
import type { PowerManager } from './PowerManager';

/**
 * Single entry point for all player interactions, whether they come from the
 * keyboard, the on-screen controls or a raycast click. Enforces phase/power
 * rules, plays feedback and publishes hints in one place.
 */
export class InteractionManager {
  private powerOut = false;
  private enabled = false;
  private tabletOpen = false;

  constructor(
    private readonly office: Office,
    private readonly cameras: SecurityCameraManager,
    private readonly power: PowerManager,
    private readonly events: GameEvents,
  ) {}

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  setPowerOut(powerOut: boolean): void {
    this.powerOut = powerOut;
    if (powerOut) this.tabletOpen = false;
  }

  isTabletOpen(): boolean {
    return this.office.tablet.isOpen();
  }

  toggleTablet(): boolean {
    if (!this.canAct()) return false;
    if (this.powerOut) {
      this.hint('No power. The tablet is dead.');
      return false;
    }
    const toggled = this.office.toggleTablet();
    if (toggled) this.tabletOpen = this.office.tablet.isOpen();
    return toggled;
  }

  closeTablet(): boolean {
    if (!this.office.tablet.isOpen()) return false;
    this.office.closeTablet();
    this.tabletOpen = false;
    return true;
  }

  toggleDoor(side: Side): boolean {
    if (!this.canAct()) return false;
    if (this.powerOut) {
      this.hint('The door motors are dead.');
      return false;
    }
    return this.office.toggleDoor(side);
  }

  toggleVent(): boolean {
    if (!this.canAct()) return false;
    if (this.powerOut) {
      this.hint('The vent shutter has no power.');
      return false;
    }
    const changed = this.office.toggleVent();
    if (changed) {
      this.hint(
        this.office.isVentSealed()
          ? 'Central vent sealed. The shutter is drawing power.'
          : 'Central vent open. The duct is exposed.',
      );
    }
    return changed;
  }

  toggleLight(side: Side): boolean {
    if (!this.canAct()) return false;
    if (this.powerOut) {
      this.hint('The hallway lights are out.');
      return false;
    }
    return this.office.toggleLight(side);
  }

  selectCamera(cameraId: CameraId): boolean {
    if (!this.canAct()) return false;
    if (!this.office.tablet.isOpen()) return false;
    return this.cameras.select(cameraId);
  }

  nextCamera(direction = 1): boolean {
    if (!this.canAct() || !this.office.tablet.isOpen()) return false;
    return this.cameras.next(direction);
  }

  isDoorBlocking(side: Side): boolean {
    return this.office.isDoorBlocking(side);
  }

  isLightOn(side: Side): boolean {
    return this.office.isLightOn(side);
  }

  getPowerOut(): boolean {
    return this.powerOut;
  }

  getCameras(): SecurityCameraManager {
    return this.cameras;
  }

  private canAct(): boolean {
    return this.enabled && !this.powerOut;
  }

  private hint(text: string): void {
    this.events.emit('HINT', { text, duration: 1.8 });
  }
}
