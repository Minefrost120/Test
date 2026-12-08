import type { SaveData } from '../game/types';
import type { FreeRoamSaveData } from '../freeroam/types';
import { GAME_CONFIG } from '../game/GameConfig';
import { Screen, button, h } from './Screen';

export interface MainMenuCallbacks {
  newGame: () => void;
  continueGame: () => void;
  nightSelect: () => void;
  customNight: () => void;
  extras: () => void;
  settings: () => void;
  explore: () => void;
  aftermath: () => void;
}

/**
 * Atmospheric title screen. The 3D restaurant behind it is a live scene; this
 * DOM layer only provides the title, progression summary and navigation.
 */
export class MainMenu extends Screen {
  private continueButton: HTMLButtonElement;
  private saveSummary: HTMLParagraphElement;
  private exploreButton: HTMLButtonElement;
  private aftermathButton: HTMLButtonElement;
  private aftermathNote: HTMLParagraphElement;
  private callbacks: MainMenuCallbacks;

  constructor(parent: HTMLElement, callbacks: MainMenuCallbacks) {
    super(parent, 'menu-screen');
    this.callbacks = callbacks;

    const shell = h('div', 'menu-shell');
    const top = h('div', 'menu-topline');
    top.appendChild(h('span', 'menu-brand', `${GAME_CONFIG.restaurant}`));
    top.appendChild(h('span', 'menu-brand-sub', 'NIGHT SECURITY DIVISION \u00b7 EST. 1986'));
    this.saveSummary = h('p', 'menu-save-summary', 'NO SHIFT RECORDED');
    top.appendChild(this.saveSummary);
    shell.appendChild(top);

    const center = h('div', 'menu-center');
    center.appendChild(h('p', 'menu-kicker', 'NIGHT SECURITY TERMINAL / v1.0'));
    const title = h('h1', 'menu-title');
    const night = h('span', 'menu-title-night', 'NIGHT');
    const shift = h('span', 'menu-title-shift', 'SHIFT');
    title.append(night, shift);
    center.appendChild(title);
    center.appendChild(h('p', 'menu-subtitle', 'A F T E R   H O U R S'));

    const menu = h('nav', 'menu-nav');
    menu.setAttribute('aria-label', 'Main menu');
    const newGame = button('New Game', 'menu-item primary', () => this.callbacks.newGame());
    this.continueButton = button('Continue', 'menu-item', () => this.callbacks.continueGame());
    const nights = button('Night Selection', 'menu-item', () => this.callbacks.nightSelect());
    const custom = button('Custom Night', 'menu-item', () => this.callbacks.customNight());
    const extras = button('Extras', 'menu-item', () => this.callbacks.extras());
    const settings = button('Settings', 'menu-item', () => this.callbacks.settings());
    const entries: [number, HTMLButtonElement][] = [
      [1, newGame],
      [2, this.continueButton],
      [3, nights],
      [4, custom],
      [5, extras],
      [6, settings],
    ];
    for (const [index, entry] of entries) {
      const row = h('div', 'menu-entry');
      row.appendChild(h('span', 'menu-index', String(index).padStart(2, '0')));
      row.appendChild(entry);
      menu.appendChild(row);
    }
    center.appendChild(menu);

    const freeRoam = h('div', 'menu-freeroam');
    freeRoam.appendChild(h('p', 'menu-freeroam-label', 'FREE ROAM'));
    const modes = h('div', 'menu-freeroam-modes');
    this.exploreButton = button('', 'menu-mode', () => this.callbacks.explore());
    this.exploreButton.append(
      h('span', 'menu-mode-title', 'Explore Mode'),
      h('span', 'menu-mode-sub', 'Walk the restaurant. No threats. Find what was left behind.'),
      h('span', 'menu-mode-chip', 'OPEN'),
    );
    this.aftermathButton = button('', 'menu-mode story', () => this.callbacks.aftermath());
    this.aftermathButton.append(
      h('span', 'menu-mode-title', 'Story Mode'),
      h('span', 'menu-mode-sub', 'THE AFTERMATH · three free-roam chapters'),
      h('span', 'menu-mode-chip', 'LOCKED'),
    );
    modes.append(this.exploreButton, this.aftermathButton);
    this.aftermathNote = h(
      'p',
      'menu-freeroam-note',
      'Story Mode unlocks after Night 6. The original six-night campaign is unchanged.',
    );
    freeRoam.append(modes, this.aftermathNote);
    center.appendChild(freeRoam);
    shell.appendChild(center);

    const side = h('aside', 'menu-side');
    side.appendChild(h('p', 'menu-side-label', 'SHIFT NOTES'));
    side.appendChild(
      h(
        'p',
        'menu-side-copy',
        'Doors and lights draw power. The tablet draws power. Watch the halls. Trust the schedule, not the voices.',
      ),
    );
    const rule = h('div', 'menu-rule');
    side.appendChild(rule);
    side.appendChild(h('p', 'menu-side-small', 'NOTICE TO STAFF'));
    side.appendChild(
      h(
        'p',
        'menu-side-copy dim',
        'The sixth shift is not on the printed schedule. If you find reference to it, do not discuss it with the characters.',
      ),
    );
    shell.appendChild(side);

    const footer = h('div', 'menu-footer');
    footer.appendChild(h('span', '', `${GAME_CONFIG.restaurant} \u00b7 AFTER HOURS`));
    footer.appendChild(h('span', '', 'KEYBOARD + MOUSE OR TOUCH \u00b7 HEADPHONES RECOMMENDED'));
    footer.appendChild(h('span', 'menu-version', `BUILD ${GAME_CONFIG.version}`));
    shell.appendChild(footer);

    this.root.appendChild(shell);
  }

  update(save: SaveData, freeRoam?: FreeRoamSaveData): void {
    const standardNights = save.completedNights.filter((night) => night <= 5).length;
    const latest =
      standardNights > 0
        ? `NIGHTS COMPLETE ${standardNights} / 5 \u00b7 DEATHS ${save.deaths}`
        : save.highestNightStarted > 1
          ? `SHIFT IN PROGRESS \u00b7 NIGHT ${save.highestNightStarted}`
          : 'NO SHIFT RECORDED';
    this.saveSummary.textContent = latest;
    const hasProgress = save.highestNightStarted > 1 || save.completedNights.length > 0;
    this.continueButton.disabled = !hasProgress;
    this.continueButton.title = hasProgress ? 'Continue from your latest unlocked night' : 'No campaign progress yet';

    const storyUnlocked = save.completedNights.includes(6) || Boolean(freeRoam?.storyUnlocked);
    this.aftermathButton.disabled = !storyUnlocked;
    this.aftermathButton.classList.toggle('locked', !storyUnlocked);
    const chip = this.aftermathButton.querySelector('.menu-mode-chip');
    const unlockedChapters = freeRoam
      ? ([1, 2, 3] as const).filter((chapter) => freeRoam.chapters[chapter].unlocked).length
      : storyUnlocked
        ? 1
        : 0;
    if (chip) chip.textContent = storyUnlocked ? `${unlockedChapters} / 3 CHAPTERS` : 'NIGHT 6';
    this.aftermathButton.title = storyUnlocked
      ? 'Continue THE AFTERMATH'
      : 'Complete Night 6 to unlock Story Mode.';
    this.aftermathNote.textContent = storyUnlocked
      ? 'Three chapters unlocked in order. Checkpoints save automatically.'
      : 'Story Mode unlocks after Night 6. The original six-night campaign is unchanged.';
    const secrets = freeRoam?.exploreSecrets.length ?? 0;
    const exploreSub = this.exploreButton.querySelector('.menu-mode-sub');
    if (exploreSub) {
      exploreSub.textContent = secrets > 0
        ? `Walk the restaurant. ${secrets} secret${secrets === 1 ? '' : 's'} recovered.`
        : 'Walk the restaurant. No threats. Find what was left behind.';
    }
  }
}
