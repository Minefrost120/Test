import type { CustomLevels, SaveData } from '../game/types';
import { CUSTOM_PRESETS, ENEMY_LABELS, GRIMBLE_NAME } from '../game/GameConfig';
import { Screen, button, h } from './Screen';

interface CustomCallbacks {
  start: (levels: CustomLevels) => void;
  close: () => void;
}

const ENEMY_KEYS = ['barnaby', 'marlow', 'pepper', 'vex', 'grimble'] as const;
const ALL_LABELS: Record<string, string> = {
  ...ENEMY_LABELS,
  grimble: `${GRIMBLE_NAME} (CENTRAL VENT)`,
};

/**
 * Custom Night editor with five independent 0-20 AI levels, presets, a
 * randomiser and the persistent high-score board.
 */
export class CustomNightUI extends Screen {
  private callbacks: CustomCallbacks;
  private sliders = new Map<keyof CustomLevels, HTMLInputElement>();
  private values = new Map<keyof CustomLevels, HTMLElement>();
  private total = h('span', 'custom-total-value');
  private records = h('div', 'custom-records');
  private locked = h('div', 'custom-locked');
  private form = h('div', 'custom-form');
  private kicker = h('p', 'custom-kicker', 'UNLOCKED AFTER NIGHT 05');
  private startButton: HTMLButtonElement;
  private levels: CustomLevels = { barnaby: 10, marlow: 10, pepper: 8, vex: 9, grimble: 8 };

  constructor(parent: HTMLElement, callbacks: CustomCallbacks) {
    super(parent, 'custom-screen');
    this.callbacks = callbacks;
    const shell = h('div', 'custom-shell');
    const head = h('header', 'custom-head');
    head.appendChild(this.kicker);
    head.appendChild(h('h2', 'custom-title', 'CUSTOM NIGHT'));
    head.appendChild(
      h(
        'p',
        'custom-copy',
        'Set each character independently. Zero takes them offline. Twenty gives them the whole building.',
      ),
    );
    shell.appendChild(head);

    for (const key of ENEMY_KEYS) {
      const row = h('div', 'custom-slider-row');
      const label = h('label', 'custom-slider-label');
      label.appendChild(h('span', 'custom-enemy', ALL_LABELS[key]));
      const value = h('span', 'custom-level-value', '0');
      label.appendChild(value);
      row.appendChild(label);
      const input = h('input', 'custom-range') as HTMLInputElement;
      input.type = 'range';
      input.min = '0';
      input.max = '20';
      input.step = '1';
      input.value = String(this.levels[key]);
      input.addEventListener('input', () => {
        this.levels[key] = Number(input.value);
        this.sync();
      });
      row.appendChild(input);
      const hint = h('div', 'custom-range-labels');
      hint.appendChild(h('span', '', 'OFFLINE'));
      hint.appendChild(h('span', '', 'MAXIMUM'));
      row.appendChild(hint);
      this.form.appendChild(row);
      this.sliders.set(key, input);
      this.values.set(key, value);
    }

    const totalRow = h('div', 'custom-total');
    totalRow.appendChild(h('span', 'custom-total-label', 'COMBINED LEVEL'));
    totalRow.appendChild(this.total);
    this.form.appendChild(totalRow);

    const presets = h('div', 'custom-presets');
    presets.appendChild(h('p', 'custom-panel-title', 'CHALLENGE PRESETS'));
    for (const preset of CUSTOM_PRESETS) {
      const presetButton = button(preset.name, 'chip', () => {
        this.levels = { ...preset.levels };
        this.sync();
      });
      presets.appendChild(presetButton);
    }
    this.form.appendChild(presets);

    const tools = h('div', 'custom-tools');
    tools.appendChild(
      button('Randomize', 'ghost', () => {
        for (const key of ENEMY_KEYS) this.levels[key] = Math.floor(Math.random() * 21);
        this.sync();
      }),
    );
    tools.appendChild(
      button('Reset', 'ghost', () => {
        this.levels = { barnaby: 0, marlow: 0, pepper: 0, vex: 0, grimble: 0 };
        this.sync();
      }),
    );
    this.form.appendChild(tools);
    shell.appendChild(this.form);

    const side = h('aside', 'custom-side');
    side.appendChild(h('p', 'custom-panel-title', 'PERSONAL RECORDS'));
    side.appendChild(this.records);
    side.appendChild(h('p', 'custom-small', 'Scores are deterministic: difficulty, survival time, remaining power and completion.'));
    this.locked.className = 'custom-locked';
    this.locked.appendChild(h('h3', '', 'CUSTOM NIGHT LOCKED'));
    this.locked.appendChild(h('p', '', 'Complete Night 5 to unlock the custom difficulty board.'));
    side.appendChild(this.locked);
    shell.appendChild(side);

    const foot = h('footer', 'custom-foot');
    this.startButton = button('Start Custom Night', 'primary big', () => this.callbacks.start({ ...this.levels }));
    foot.appendChild(this.startButton);
    foot.appendChild(button('Back', 'ghost', () => this.callbacks.close()));
    shell.appendChild(foot);
    this.root.appendChild(shell);
  }

  private sync(): void {
    let total = 0;
    for (const key of ENEMY_KEYS) {
      const input = this.sliders.get(key);
      const value = this.values.get(key);
      if (input) input.value = String(this.levels[key]);
      if (value) value.textContent = String(this.levels[key]).padStart(2, '0');
      total += this.levels[key];
    }
    this.total.textContent = String(total);
    this.total.className = `custom-total-value ${total >= 75 ? 'danger' : total >= 40 ? 'warning' : ''}`;
  }

  showCustom(save: SaveData): void {
    const unlocked = save.customNightUnlocked;
    // Keep the difficulty board visible while locked so the player can see
    // what they are working toward; it stays inert and visibly dimmed.
    this.form.style.display = '';
    this.form.inert = !unlocked;
    this.form.classList.toggle('locked', !unlocked);
    this.root.classList.toggle('is-locked', !unlocked);
    this.kicker.textContent = unlocked ? 'UNLOCKED AFTER NIGHT 05' : 'LOCKED — COMPLETE NIGHT 05';
    this.locked.style.display = unlocked ? 'none' : '';
    this.startButton.disabled = !unlocked;
    this.records.innerHTML = '';
    if (save.bestCustomScores.length === 0) {
      this.records.appendChild(h('p', 'custom-empty', 'No custom runs recorded yet.'));
    } else {
      for (const [index, record] of save.bestCustomScores.slice(0, 5).entries()) {
        const row = h('div', 'custom-record');
        row.appendChild(h('span', 'custom-record-rank', String(index + 1).padStart(2, '0')));
        const info = h('span', 'custom-record-info');
        info.appendChild(h('span', 'custom-record-score', String(record.score)));
        info.appendChild(
          h(
            'span',
            'custom-record-levels',
            `B${record.levels.barnaby} M${record.levels.marlow} P${record.levels.pepper} V${record.levels.vex} G${record.levels.grimble} \u00b7 ${record.victory ? 'SURVIVED' : 'FAILED'}`,
          ),
        );
        row.appendChild(info);
        this.records.appendChild(row);
      }
    }
    this.sync();
    this.show();
  }
}
