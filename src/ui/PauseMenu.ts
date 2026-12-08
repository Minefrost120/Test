import type { GameMode } from '../game/types';
import type { InputManager } from '../game/InputManager';
import { Screen, button, h } from './Screen';

interface PauseCallbacks {
  resume: () => void;
  restart: () => void;
  settings: () => void;
  menu: () => void;
}

/**
 * Pause overlay. Simulation is fully stopped while it is open, including the
 * game clock, power drain and AI.
 */
export class PauseMenu extends Screen {
  private callbacks: PauseCallbacks;
  private subtitle = h('p', 'pause-subtitle');
  private note = h('p', 'pause-note');

  constructor(parent: HTMLElement, callbacks: PauseCallbacks, private readonly input: InputManager) {
    super(parent, 'pause-screen');
    this.callbacks = callbacks;
    const shell = h('div', 'pause-shell');
    shell.appendChild(h('p', 'pause-kicker', 'SHIFT SUSPENDED'));
    shell.appendChild(h('h2', 'pause-title', 'PAUSED'));
    shell.appendChild(this.subtitle);
    const actions = h('div', 'pause-actions');
    actions.appendChild(button('Resume', 'primary', () => this.callbacks.resume()));
    actions.appendChild(button('Restart Night', '', () => this.callbacks.restart()));
    actions.appendChild(button('Settings', '', () => this.callbacks.settings()));
    actions.appendChild(button('Main Menu', 'ghost', () => this.callbacks.menu()));
    shell.appendChild(actions);
    shell.appendChild(this.note);
    this.root.appendChild(shell);
    this.refreshBindings();
  }

  refreshBindings(): void {
    this.note.textContent = `Press ${this.input.label('pause')} to resume`;
  }

  showPause(night: number, mode: GameMode): void {
    this.refreshBindings();
    const modeLabel =
      mode === 'custom' ? 'CUSTOM NIGHT' : mode === 'night6' ? 'UNSCHEDULED SHIFT' : `NIGHT ${night}`;
    this.subtitle.textContent = `${modeLabel} \u00b7 The building is waiting`;
    this.show();
  }
}
