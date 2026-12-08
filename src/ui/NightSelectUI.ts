import type { NightNumber, SaveData } from '../game/types';
import { NIGHT_PROFILES, NIGHT_TITLES } from '../game/GameConfig';
import { isNightUnlocked } from '../game/SaveManager';
import { Screen, button, h } from './Screen';

interface NightSelectCallbacks {
  start: (night: NightNumber) => void;
  close: () => void;
}

/**
 * Shift roster: all standard nights plus the secret sixth shift once unlocked.
 * Locked entries explain exactly what unlocks them instead of failing silently.
 */
export class NightSelectUI extends Screen {
  private callbacks: NightSelectCallbacks;
  private grid = h('div', 'night-grid');
  private note = h('p', 'night-note');

  constructor(parent: HTMLElement, callbacks: NightSelectCallbacks) {
    super(parent, 'nightselect-screen');
    this.callbacks = callbacks;
    const shell = h('div', 'nightselect-shell');
    const head = h('header', 'nightselect-head');
    head.appendChild(h('p', 'nightselect-kicker', 'SHIFT ROSTER'));
    head.appendChild(h('h2', 'nightselect-title', 'NIGHT SELECTION'));
    head.appendChild(
      h(
        'p',
        'nightselect-copy',
        'Individual difficulty profiles. Every night can be replayed and every character has its own curve.',
      ),
    );
    shell.appendChild(head);
    shell.appendChild(this.grid);
    shell.appendChild(this.note);
    const foot = h('footer', 'nightselect-foot');
    foot.appendChild(button('Back', 'ghost', () => this.callbacks.close()));
    shell.appendChild(foot);
    this.root.appendChild(shell);
  }

  showSelect(save: SaveData): void {
    this.grid.innerHTML = '';
    const nights: NightNumber[] = [1, 2, 3, 4, 5, 6];
    for (const night of nights) {
      const unlocked = isNightUnlocked(save, night);
      const completed = save.completedNights.includes(night);
      const secret = night === 6;
      const card = h('div', `night-card ${unlocked ? '' : 'locked'} ${completed ? 'completed' : ''} ${secret ? 'secret' : ''}`);
      card.appendChild(h('span', 'night-card-index', String(night).padStart(2, '0')));
      card.appendChild(h('h3', 'night-card-title', NIGHT_TITLES[night]));
      const levels = NIGHT_PROFILES[night];
      const roster = h('div', 'night-card-roster');
      for (const [key, value] of Object.entries(levels)) {
        const chip = h('span', `night-chip ${value === 0 ? 'inactive' : ''}`);
        chip.textContent = `${key.slice(0, 1).toUpperCase()} ${value}`;
        roster.appendChild(chip);
      }
      card.appendChild(roster);
      const status = h('p', 'night-card-status');
      status.textContent = completed
        ? 'COMPLETED \u00b7 REPLAY'
        : unlocked
          ? 'AVAILABLE'
          : secret
            ? 'LOCKED \u00b7 FIND ALL 3 CLIPPINGS'
            : `LOCKED \u00b7 COMPLETE NIGHT ${night - 1}`;
      card.appendChild(status);
      if (unlocked) {
        card.appendChild(button(completed ? 'Replay' : 'Start', 'primary night-card-button', () => this.callbacks.start(night)));
      }
      if (secret) card.appendChild(h('span', 'night-card-secret', 'UNSCHEDULED'));
      this.grid.appendChild(card);
    }
    this.note.textContent = save.night6Unlocked
      ? 'The sixth shift is unlocked. It is not on the printed schedule.'
      : 'Find the three hidden newspaper clippings in the office to unlock the sixth shift.';
    this.show();
  }
}
