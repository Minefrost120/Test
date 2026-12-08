import type { DeathInfo, GameMode } from '../game/types';
import { ENEMY_DEFINITIONS } from '../enemies/EnemyDefinitions';
import { GRIMBLE_DEATH_LINE, GRIMBLE_TITLE } from '../game/GameConfig';
import { Screen, button, h } from './Screen';

interface GameOverCallbacks {
  retry: () => void;
  menu: () => void;
}

/**
 * Death screen. The enemy name, the recorded time of death and the shift number
 * come straight from the authoritative death event.
 */
export class GameOverScreen extends Screen {
  private callbacks: GameOverCallbacks;
  private enemyName = h('h2', 'death-enemy');
  private enemyLine = h('p', 'death-line');
  private hour = h('span', 'death-stat-value');
  private night = h('span', 'death-stat-value');
  private mode = h('span', 'death-stat-value');
  private staticLayer = h('div', 'death-static');

  constructor(parent: HTMLElement, callbacks: GameOverCallbacks) {
    super(parent, 'death-screen');
    this.callbacks = callbacks;
    const shell = h('div', 'death-shell');
    shell.appendChild(this.staticLayer);
    shell.appendChild(h('p', 'death-kicker', 'SHIFT TERMINATED'));
    shell.appendChild(this.enemyName);
    shell.appendChild(this.enemyLine);

    const stats = h('div', 'death-stats');
    const entries: [string, HTMLElement][] = [
      ['TIME OF DEATH', this.hour],
      ['NIGHT', this.night],
      ['MODE', this.mode],
    ];
    for (const [label, value] of entries) {
      const cell = h('div', 'death-stat');
      cell.appendChild(h('span', 'death-stat-label', label));
      cell.appendChild(value);
      stats.appendChild(cell);
    }
    shell.appendChild(stats);

    const actions = h('div', 'death-actions');
    actions.appendChild(button('Retry Shift', 'primary big', () => this.callbacks.retry()));
    actions.appendChild(button('Main Menu', 'ghost', () => this.callbacks.menu()));
    shell.appendChild(actions);
    shell.appendChild(
      h(
        'p',
        'death-note',
        'The security office is not permitted to comment on the cause of termination.',
      ),
    );
    this.root.appendChild(shell);
  }

  showDeath(death: DeathInfo, mode: GameMode = 'campaign'): void {
    const definition = death.enemyId === 'grimble' ? null : ENEMY_DEFINITIONS[death.enemyId];
    this.enemyName.textContent =
      death.enemyId === 'grimble' ? GRIMBLE_TITLE : definition ? definition.title.toUpperCase() : 'UNKNOWN';
    this.enemyLine.textContent =
      death.enemyId === 'grimble' ? GRIMBLE_DEATH_LINE : (definition?.deathLine ?? 'The shift ended early.');
    this.hour.textContent = death.hourLabel;
    this.night.textContent = String(death.night).padStart(2, '0');
    this.mode.textContent =
      mode === 'custom' ? 'CUSTOM NIGHT' : mode === 'night6' ? 'UNSCHEDULED' : 'CAMPAIGN';
    this.staticLayer.style.opacity = '0';
    this.show();
    // Short static wash after the jumpscare, then settle.
    window.setTimeout(() => {
      this.staticLayer.style.opacity = '0.55';
      window.setTimeout(() => {
        this.staticLayer.style.opacity = '0';
      }, 180);
    }, 20);
  }
}
