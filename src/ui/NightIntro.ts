import type { GameMode, NightNumber, SaveData } from '../game/types';
import type { InputManager } from '../game/InputManager';
import { NIGHT_INTROS, NIGHT_PROFILES, NIGHT_TITLES } from '../game/GameConfig';
import { Screen, button, h } from './Screen';

interface IntroCallbacks {
  start: () => void;
  back: () => void;
}

/**
 * Pre-shift briefing. The phone recording itself plays inside the night (with
 * subtitles) once the player starts, while this screen sets the tone and reminds
 * them of the controls.
 */
export class NightIntro extends Screen {
  private callbacks: IntroCallbacks;
  private nightLabel = h('p', 'intro-label');
  private title = h('h2', 'intro-title');
  private body = h('p', 'intro-copy');
  private phone = h('span', 'intro-phone-label');
  private roster = h('div', 'intro-roster');
  private keyDoors = h('kbd');
  private keyLights = h('kbd');
  private keyTablet = h('kbd');
  private keyPause = h('kbd');
  private startButton: HTMLButtonElement;
  private backButton: HTMLButtonElement;

  constructor(parent: HTMLElement, callbacks: IntroCallbacks, private readonly input: InputManager) {
    super(parent, 'intro-screen');
    this.callbacks = callbacks;

    const shell = h('div', 'intro-shell');
    const top = h('div', 'intro-top');
    top.appendChild(h('span', '', 'STARLIGHT FAMILY DINER'));
    top.appendChild(h('span', 'dim', 'SECURITY DIVISION / NIGHT SHIFT'));
    shell.appendChild(top);

    const card = h('div', 'intro-card');
    card.appendChild(this.nightLabel);
    card.appendChild(this.title);
    const rule = h('div', 'intro-rule');
    card.appendChild(rule);
    card.appendChild(this.body);

    const phoneRow = h('div', 'intro-phone');
    phoneRow.appendChild(h('span', 'intro-phone-icon', '\u25cf'));
    const phoneCopy = h('div', 'intro-phone-copy');
    phoneCopy.appendChild(h('span', 'dim', 'INCOMING RECORDING'));
    phoneCopy.appendChild(this.phone);
    phoneRow.appendChild(phoneCopy);
    card.appendChild(phoneRow);

    card.appendChild(h('p', 'intro-roster-label', 'ACTIVE CHARACTERS'));
    card.appendChild(this.roster);

    const actions = h('div', 'intro-actions');
    this.startButton = button('Clock In', 'primary big', () => this.callbacks.start());
    this.backButton = button('Back', 'ghost', () => this.callbacks.back());
    actions.append(this.startButton, this.backButton);
    card.appendChild(actions);

    const tips = h('div', 'intro-tips');
    const tipList: [HTMLElement, string][] = [
      [this.keyDoors, 'Left / right security door'],
      [this.keyLights, 'Left / right hallway light'],
      [this.keyTablet, 'Security tablet'],
      [this.keyPause, 'Pause'],
    ];
    for (const [key, label] of tipList) {
      const row = h('div', 'intro-tip');
      row.appendChild(key);
      row.appendChild(h('span', '', label));
      tips.appendChild(row);
    }
    card.appendChild(tips);
    this.refreshBindings();
    shell.appendChild(card);

    const side = h('aside', 'intro-side');
    side.appendChild(h('p', 'intro-side-label', 'SHIFT DIRECTIVE'));
    side.appendChild(
      h(
        'p',
        'intro-side-copy',
        'Remain in the office. Monitor all fourteen feeds. Manage the power. Reach 6 AM.',
      ),
    );
    side.appendChild(h('p', 'intro-side-label', 'REMEMBER'));
    side.appendChild(
      h(
        'p',
        'intro-side-copy',
        'A closed door is not a wall. It is a promise to the thing on the other side. Keep it only as long as you need.',
      ),
    );
    shell.appendChild(side);

    this.root.appendChild(shell);
  }

  showNight(night: NightNumber, mode: GameMode, save: SaveData): void {
    this.refreshBindings();
    const intro = NIGHT_INTROS[night];
    this.nightLabel.textContent =
      mode === 'night6' ? 'UNSCHEDULED SHIFT / 6' : mode === 'custom' ? 'CUSTOM NIGHT' : `NIGHT ${String(night).padStart(2, '0')}`;
    this.title.textContent = NIGHT_TITLES[night];
    this.body.textContent = intro.body;
    this.phone.textContent = intro.phone;
    this.roster.innerHTML = '';
    const levels = NIGHT_PROFILES[night];
    const names: [keyof typeof levels, string][] = [
      ['barnaby', 'Barnaby'],
      ['marlow', 'Marlow'],
      ['pepper', 'Pepper'],
      ['vex', 'Vex'],
    ];
    for (const [id, name] of names) {
      const level = levels[id];
      const row = h('div', `intro-character ${level === 0 ? 'inactive' : ''}`);
      row.appendChild(h('span', 'intro-character-name', name));
      row.appendChild(h('span', 'intro-character-state', level === 0 ? 'OFFLINE' : `LEVEL ${level}`));
      this.roster.appendChild(row);
    }
    this.startButton.textContent = mode === 'custom' ? 'Begin Custom Night' : 'Clock In';
    this.backButton.textContent = save.completedNights.length > 0 ? 'Back to menu' : 'Back';
    this.show();
    this.startButton.focus();
  }

  private refreshBindings(): void {
    if (this.input.isTouchDevice()) {
      this.keyDoors.textContent = 'TAP';
      this.keyLights.textContent = 'TAP';
      this.keyTablet.textContent = 'TAP';
      this.keyPause.textContent = 'MENU';
      return;
    }
    this.keyDoors.textContent = `${this.input.label('doorLeft')} / ${this.input.label('doorRight')}`;
    this.keyLights.textContent = `${this.input.label('lightLeft')} / ${this.input.label('lightRight')}`;
    this.keyTablet.textContent = this.input.label('tablet');
    this.keyPause.textContent = this.input.label('pause');
  }
}
