import type { GameMode, NightNumber, SaveData, VictoryInfo } from '../game/types';
import { NIGHT_TITLES } from '../game/GameConfig';
import type { ScoreBreakdown } from '../systems/ScoreManager';
import { Screen, button, formatMoney, h } from './Screen';

interface VictoryCallbacks {
  next: () => void;
  custom: () => void;
  menu: () => void;
}

interface VictoryDetails {
  save: SaveData;
  score?: ScoreBreakdown;
  customLevels?: { barnaby: number; marlow: number; pepper: number; vex: number };
}

/**
 * 6 AM completion screen: paycheck, remaining power, survival time, custom score
 * breakdown and the next unlocked shift.
 */
export class VictoryScreen extends Screen {
  private callbacks: VictoryCallbacks;
  private modeLabel = h('p', 'win-kicker');
  private title = h('h2', 'win-title');
  private alternate = h('div', 'win-alternate');
  private receipt = h('div', 'win-receipt');
  private nextButton: HTMLButtonElement;
  private customButton: HTMLButtonElement;
  private six = h('div', 'win-six', '6:00 AM');

  constructor(parent: HTMLElement, callbacks: VictoryCallbacks) {
    super(parent, 'win-screen');
    this.callbacks = callbacks;
    const shell = h('div', 'win-shell');
    const header = h('div', 'win-header');
    header.appendChild(this.six);
    const copy = h('div', 'win-header-copy');
    copy.appendChild(this.modeLabel);
    copy.appendChild(this.title);
    copy.appendChild(h('p', 'win-sub', 'The morning shift is late. The building is quiet.'));
    header.appendChild(copy);
    shell.appendChild(header);

    const body = h('div', 'win-body');
    body.appendChild(this.receipt);
    this.alternate.className = 'win-alternate';
    body.appendChild(this.alternate);
    shell.appendChild(body);

    const actions = h('div', 'win-actions');
    this.nextButton = button('Next Night', 'primary big', () => this.callbacks.next());
    this.customButton = button('Custom Night', '', () => this.callbacks.custom());
    actions.appendChild(this.nextButton);
    actions.appendChild(this.customButton);
    actions.appendChild(button('Main Menu', 'ghost', () => this.callbacks.menu()));
    shell.appendChild(actions);
    shell.appendChild(h('p', 'win-note', 'Your shift has been recorded. The characters have been notified.'));
    this.root.appendChild(shell);
  }

  showVictory(info: VictoryInfo, details: VictoryDetails): void {
    const { save } = details;
    const isCustom = info.mode === 'custom';
    this.modeLabel.textContent =
      info.mode === 'night6'
        ? 'UNSCHEDULED SHIFT COMPLETE'
        : isCustom
          ? 'CUSTOM NIGHT COMPLETE'
          : `NIGHT ${String(info.night).padStart(2, '0')} COMPLETE`;
    this.title.textContent = isCustom
      ? 'SHIFT SURVIVED'
      : info.mode === 'night6'
        ? 'AFTER HOURS'
        : NIGHT_TITLES[info.night as NightNumber] ?? 'SHIFT COMPLETE';
    this.six.textContent = info.alternate ? '6:00 AM' : isCustom ? 'SHIFT END' : '6:00 AM';

    this.receipt.innerHTML = '';
    const rows: [string, string][] = [];
    rows.push(['TIME SURVIVED', formatDuration(info.timeSurvived)]);
    rows.push(['POWER REMAINING', `${info.powerRemaining.toFixed(1)}%`]);
    if (isCustom) {
      rows.push(['CUSTOM SCORE', String(info.customScore ?? 0)]);
      if (details.customLevels) {
        const levels = details.customLevels;
        rows.push([
          'DIFFICULTY',
          `B${levels.barnaby} \u00b7 M${levels.marlow} \u00b7 P${levels.pepper} \u00b7 V${levels.vex}`,
        ]);
      }
    } else {
      rows.push(['PAYCHECK', formatMoney(info.paycheck)]);
    }
    rows.push([
      'SHIFTS COMPLETED',
      `${save.shiftsCompleted}${save.night6Unlocked ? ' \u00b7 SIXTH SHIFT UNLOCKED' : ''}`,
    ]);
    for (const [label, value] of rows) {
      const row = h('div', 'win-row');
      row.appendChild(h('span', 'win-row-label', label));
      row.appendChild(h('span', 'win-row-value', value));
      this.receipt.appendChild(row);
    }

    if (details.score && isCustom) {
      const breakdown = h('div', 'win-breakdown');
      const parts: [string, number][] = [
        ['DIFFICULTY', details.score.base],
        ['TIME', details.score.time],
        ['POWER', details.score.power],
        ['VICTORY', details.score.victory],
        ['HOURS', details.score.hours],
      ];
      for (const [label, value] of parts) {
        const row = h('div', 'win-breakdown-row');
        row.appendChild(h('span', '', label));
        row.appendChild(h('span', '', `+${value}`));
        breakdown.appendChild(row);
      }
      this.receipt.appendChild(breakdown);
    }

    this.alternate.innerHTML = '';
    if (info.alternate) {
      this.alternate.appendChild(h('p', 'win-alternate-label', 'ALTERNATE ENDING RECORDED'));
      this.alternate.appendChild(
        h(
          'p',
          'win-alternate-copy',
          'At 6 AM the doors opened by themselves. The stage was empty. On the desk was tomorrow\u2019s schedule, already signed. The diner has been closed for years.',
        ),
      );
      this.alternate.classList.add('visible');
    } else {
      this.alternate.classList.remove('visible');
    }

    const hasNext = info.nextNight !== null;
    this.nextButton.style.display = hasNext ? '' : 'none';
    this.nextButton.textContent = hasNext ? `Night ${info.nextNight}` : 'Next Night';
    this.nextButton.onclick = () => this.callbacks.next();
    const showCustom = info.mode !== 'custom' && save.customNightUnlocked;
    this.customButton.style.display = showCustom ? '' : 'none';
    this.show();
  }
}

function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}
