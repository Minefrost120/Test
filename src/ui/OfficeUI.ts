import type { DoorState, Side, VentAlert, GrimbleStage } from '../game/types';
import type { InputManager } from '../game/InputManager';
import { Screen, h } from './Screen';

export interface OfficeUiState {
  powerOut: boolean;
  tabletOpen: boolean;
  doorLeft: DoorState;
  doorRight: DoorState;
  lightLeft: boolean;
  lightRight: boolean;
  blackout: boolean;
  warning: boolean;
  ventSealed: boolean;
  ventAlert: VentAlert;
  ventStage: GrimbleStage;
  ventCanSeal: boolean;
}

interface OfficeCallbacks {
  door: (side: Side) => void;
  light: (side: Side) => void;
  tablet: () => void;
  vent: () => void;
  pause: () => void;
}

/**
 * Physical on-screen controls mirrored from the 3D desk/wall buttons. They are
 * always available so the game is playable without discovering the raycast
 * hotspots, and they display the exact same authoritative state.
 */
export class OfficeUI extends Screen {
  private input: InputManager;
  private callbacks: OfficeCallbacks;
  private doorButtons: Record<Side, HTMLButtonElement>;
  private lightButtons: Record<Side, HTMLButtonElement>;
  private doorLabels: Record<Side, HTMLElement>;
  private lightLabels: Record<Side, HTMLElement>;
  private tabletButton: HTMLButtonElement;
  private ventButton: HTMLButtonElement;
  private ventLabel: HTMLElement;
  private ventBadge: HTMLElement;
  private pauseButton: HTMLButtonElement;
  private pauseKey: HTMLElement;
  private blackoutLayer = h('div', 'blackout-layer');
  private blackoutText = h('p', 'blackout-text');
  private blackoutSub = h('p', 'blackout-sub');
  private warned = false;

  constructor(parent: HTMLElement, input: InputManager, callbacks: OfficeCallbacks) {
    super(parent, 'office-screen');
    this.input = input;
    this.callbacks = callbacks;
    const bar = h('div', 'office-controls');
    const left = this.buildSide('left', bar);
    const tablet = h('div', 'office-tablet-control');
    this.tabletButton = h('button', 'office-control office-tablet') as HTMLButtonElement;
    this.tabletButton.type = 'button';
    const tabletKey = h('kbd', '', 'SPACE');
    const tabletLabel = h('span', '', 'SECURITY TABLET');
    this.tabletButton.append(tabletKey, tabletLabel);
    this.tabletButton.addEventListener('click', () => {
      this.callbacks.tablet();
      this.tabletButton.blur();
    });
    tablet.appendChild(this.tabletButton);
    bar.appendChild(tablet);

    // Central vent seal: a separate electrical entrance between the two
    // hallway controls, mirroring the physical desk switch.
    const vent = h('div', 'office-center');
    this.ventButton = h('button', 'office-control office-vent') as HTMLButtonElement;
    this.ventButton.type = 'button';
    this.ventButton.setAttribute('aria-label', 'Toggle central vent seal');
    const ventKey = h('kbd', '', 'V');
    const ventCopy = h('span', 'office-control-copy');
    ventCopy.appendChild(h('span', 'office-control-name', 'VENT SEAL'));
    this.ventLabel = h('span', 'office-control-state', 'OPEN');
    ventCopy.appendChild(this.ventLabel);
    this.ventBadge = h('span', 'office-vent-badge secure', '\u2713 SECURE');
    this.ventButton.append(ventKey, ventCopy, this.ventBadge);
    this.ventButton.addEventListener('click', () => {
      this.callbacks.vent();
      this.ventButton.blur();
    });
    vent.appendChild(this.ventButton);
    bar.appendChild(vent);

    const right = this.buildSide('right', bar);
    this.pauseButton = h('button', 'office-control office-pause') as HTMLButtonElement;
    this.pauseButton.type = 'button';
    this.pauseButton.setAttribute('aria-label', 'Pause game');
    this.pauseKey = h('kbd', '', 'ESC');
    const pauseCopy = h('span', 'office-control-copy');
    pauseCopy.appendChild(h('span', 'office-control-name', 'MENU'));
    pauseCopy.appendChild(h('span', 'office-control-state', 'PAUSE'));
    this.pauseButton.append(this.pauseKey, pauseCopy);
    this.pauseButton.addEventListener('click', () => {
      this.callbacks.pause();
      this.pauseButton.blur();
    });
    bar.appendChild(this.pauseButton);
    this.doorButtons = { left: left.door, right: right.door };
    this.lightButtons = { left: left.light, right: right.light };
    this.doorLabels = { left: left.doorLabel, right: right.doorLabel };
    this.lightLabels = { left: left.lightLabel, right: right.lightLabel };
    this.root.appendChild(bar);

    const eyes = h('div', 'blackout-eyes');
    eyes.appendChild(h('i', 'blackout-eye'));
    eyes.appendChild(h('i', 'blackout-eye'));
    this.blackoutLayer.appendChild(eyes);
    this.blackoutLayer.appendChild(this.blackoutText);
    this.blackoutLayer.appendChild(this.blackoutSub);
    this.root.appendChild(this.blackoutLayer);
    this.refreshBindings();
  }

  private buildSide(
    side: Side,
    bar: HTMLElement,
  ): { door: HTMLButtonElement; light: HTMLButtonElement; doorLabel: HTMLElement; lightLabel: HTMLElement } {
    const group = h('div', `office-side ${side}`);
    const door = h('button', 'office-control office-door') as HTMLButtonElement;
    door.type = 'button';
    const doorKey = h('kbd', '', side === 'left' ? 'A' : 'D');
    const doorCopy = h('span', 'office-control-copy');
    doorCopy.appendChild(h('span', 'office-control-name', side === 'left' ? 'LEFT DOOR' : 'RIGHT DOOR'));
    const doorLabel = h('span', 'office-control-state', 'OPEN');
    doorCopy.appendChild(doorLabel);
    door.append(doorKey, doorCopy);
    door.addEventListener('click', () => {
      this.callbacks.door(side);
      door.blur();
    });

    const light = h('button', 'office-control office-light') as HTMLButtonElement;
    light.type = 'button';
    const lightKey = h('kbd', '', side === 'left' ? 'Q' : 'E');
    const lightCopy = h('span', 'office-control-copy');
    lightCopy.appendChild(h('span', 'office-control-name', side === 'left' ? 'LEFT LIGHT' : 'RIGHT LIGHT'));
    const lightLabel = h('span', 'office-control-state', 'OFF');
    lightCopy.appendChild(lightLabel);
    light.append(lightKey, lightCopy);
    light.addEventListener('click', () => {
      this.callbacks.light(side);
      light.blur();
    });

    group.append(door, light);
    bar.appendChild(group);
    return { door, light, doorLabel, lightLabel };
  }

  refreshBindings(): void {
    const set = (
      button: HTMLButtonElement,
      action: 'doorLeft' | 'doorRight' | 'lightLeft' | 'lightRight' | 'tablet' | 'ventSeal',
    ) => {
      const key = button.querySelector('kbd');
      if (key) key.textContent = this.input.label(action);
    };
    set(this.doorButtons.left, 'doorLeft');
    set(this.doorButtons.right, 'doorRight');
    set(this.lightButtons.left, 'lightLeft');
    set(this.lightButtons.right, 'lightRight');
    set(this.tabletButton, 'tablet');
    set(this.ventButton, 'ventSeal');
    this.pauseKey.textContent = this.input.label('pause');
  }

  update(state: OfficeUiState): void {
    for (const side of ['left', 'right'] as Side[]) {
      const door = state[side === 'left' ? 'doorLeft' : 'doorRight'];
      const closed = door === 'CLOSED' || door === 'CLOSING';
      const moving = door === 'CLOSING' || door === 'OPENING';
      this.doorButtons[side].classList.toggle('active', closed);
      this.doorButtons[side].classList.toggle('moving', moving);
      this.doorButtons[side].disabled = state.powerOut;
      this.doorLabels[side].textContent = state.powerOut ? 'NO POWER' : door;
      const light = side === 'left' ? state.lightLeft : state.lightRight;
      this.lightButtons[side].classList.toggle('active', light);
      this.lightButtons[side].disabled = state.powerOut;
      this.lightLabels[side].textContent = state.powerOut ? 'NO POWER' : light ? 'ON' : 'OFF';
    }
    this.tabletButton.classList.toggle('active', state.tabletOpen);
    this.tabletButton.disabled = state.powerOut;
    this.ventButton.classList.toggle('active', state.ventSealed);
    this.ventButton.classList.toggle('alert', state.ventAlert === 'alert' && !state.ventSealed);
    this.ventButton.classList.toggle('motion', state.ventAlert === 'motion' && !state.ventSealed);
    this.ventButton.disabled = state.powerOut || !state.ventCanSeal;
    this.ventLabel.textContent = state.powerOut
      ? 'NO POWER'
      : state.ventSealed
        ? 'SEALED'
        : state.ventAlert === 'alert'
          ? 'GRIMBLE AT GRILLE'
          : state.ventAlert === 'motion'
            ? 'MOTION DETECTED'
            : 'OPEN';
    this.ventBadge.textContent =
      state.ventSealed
        ? '\u25A0 SEALED'
        : state.ventAlert === 'alert'
          ? '\u26A0 ALERT'
          : state.ventAlert === 'motion'
            ? '\u25B2 MOTION'
            : '\u2713 SECURE';
    this.ventBadge.className = `office-vent-badge ${state.ventSealed ? 'sealed' : state.ventAlert}`;
    this.root.classList.toggle('tablet-open', state.tabletOpen);

    this.root.classList.toggle('blackout', state.blackout);
    this.warned = state.warning;
    this.blackoutLayer.classList.toggle('visible', state.blackout);
    this.blackoutLayer.classList.toggle('warning', state.warning);
    this.blackoutText.textContent = state.warning ? 'SOMETHING IS IN THE HALL' : state.blackout ? 'POWER OUT' : '';
    this.blackoutSub.textContent = state.warning
      ? 'Do not look away.'
      : state.blackout
        ? 'The doors and central vent are open. Wait for 6 AM.'
        : '';
  }

  getWarningState(): boolean {
    return this.warned;
  }
}
