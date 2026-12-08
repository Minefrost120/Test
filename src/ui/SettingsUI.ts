import type { ControlAction, GameSettings } from '../game/types';
import { DEFAULT_SETTINGS, formatKey, prefersPerformanceMode } from '../game/GameConfig';
import type { InputManager } from '../game/InputManager';
import { Screen, button, h } from './Screen';

interface SettingsCallbacks {
  onChange: (settings: GameSettings) => void;
  onClose: () => void;
}

const REMAPPABLE: { action: ControlAction; label: string }[] = [
  { action: 'doorLeft', label: 'Left door' },
  { action: 'doorRight', label: 'Right door' },
  { action: 'lightLeft', label: 'Left hallway light' },
  { action: 'lightRight', label: 'Right hallway light' },
  { action: 'tablet', label: 'Security tablet' },
  { action: 'pause', label: 'Pause' },
  { action: 'nextCamera', label: 'Next camera' },
  { action: 'prevCamera', label: 'Previous camera' },
  { action: 'restart', label: 'Restart shift' },
];

/**
 * Complete settings surface. Every change applies live and is persisted by the
 * Game coordinator; rebinding uses KeyboardEvent.code so layouts are stable.
 */
export class SettingsUI extends Screen {
  private input: InputManager;
  private callbacks: SettingsCallbacks;
  private body = h('div', 'settings-body');
  private draft: GameSettings = cloneDefaults();
  private capturing: ControlAction | null = null;

  constructor(parent: HTMLElement, input: InputManager, callbacks: SettingsCallbacks) {
    super(parent, 'settings-screen');
    this.input = input;
    this.callbacks = callbacks;
    const shell = h('div', 'settings-shell');
    const head = h('header', 'settings-head');
    const headCopy = h('div', '');
    headCopy.appendChild(h('p', 'settings-kicker', 'SYSTEM CONFIGURATION'));
    headCopy.appendChild(h('h2', 'settings-title', 'SETTINGS'));
    head.appendChild(headCopy);
    head.appendChild(button('Close', 'ghost', () => this.close()));
    shell.appendChild(head);
    shell.appendChild(this.body);
    const foot = h('footer', 'settings-foot');
    foot.appendChild(
      button('Restore Defaults', 'ghost', () => {
        this.draft = cloneDefaults();
        this.commit();
        this.rebuild();
      }),
    );
    foot.appendChild(h('span', 'settings-footnote', 'Changes apply immediately. Night duration applies to the next shift.'));
    foot.appendChild(button('Done', 'primary', () => this.close()));
    shell.appendChild(foot);
    this.root.appendChild(shell);
  }

  open(settings: GameSettings): void {
    this.draft = clone(settings);
    this.rebuild();
    this.show();
  }

  close(): void {
    this.input.endCapture();
    this.capturing = null;
    this.hide();
    this.callbacks.onClose();
  }

  private commit(): void {
    this.callbacks.onChange(clone(this.draft));
  }

  private rebuild(): void {
    this.body.innerHTML = '';
    const grid = h('div', 'settings-grid');

    /* Audio ------------------------------------------------------------- */
    const audio = this.section('AUDIO');
    this.range(audio, 'Master volume', this.draft.masterVolume, 0, 1, 0.01, (value) => {
      this.draft.masterVolume = value;
      this.commit();
    }, (value) => `${Math.round(value * 100)}%`);
    this.range(audio, 'Music volume', this.draft.musicVolume, 0, 1, 0.01, (value) => {
      this.draft.musicVolume = value;
      this.commit();
    }, (value) => `${Math.round(value * 100)}%`);
    this.range(audio, 'Effects volume', this.draft.effectsVolume, 0, 1, 0.01, (value) => {
      this.draft.effectsVolume = value;
      this.commit();
    }, (value) => `${Math.round(value * 100)}%`);
    this.range(audio, 'Environmental volume', this.draft.ambientVolume, 0, 1, 0.01, (value) => {
      this.draft.ambientVolume = value;
      this.commit();
    }, (value) => `${Math.round(value * 100)}%`);
    this.range(audio, 'Voice volume', this.draft.voiceVolume, 0, 1, 0.01, (value) => {
      this.draft.voiceVolume = value;
      this.commit();
    }, (value) => `${Math.round(value * 100)}%`);
    this.toggle(audio, 'Mute all audio', this.draft.muted, (value) => {
      this.draft.muted = value;
      this.commit();
    });
    audio.appendChild(
      h(
        'p',
        'settings-hint',
        'Master, music, effects, environment and voice are independent. Mute silences the whole mix without changing the saved levels.',
      ),
    );
    grid.appendChild(audio);

    /* Display ----------------------------------------------------------- */
    const display = this.section('DISPLAY');
    this.range(display, 'Brightness', this.draft.brightness, 0.55, 1.6, 0.05, (value) => {
      this.draft.brightness = value;
      this.commit();
    }, (value) => value.toFixed(2));
    this.range(display, 'Resolution scale', this.draft.resolutionScale, 0.5, 1, 0.05, (value) => {
      this.draft.resolutionScale = value;
      this.commit();
    }, (value) => `${Math.round(value * 100)}%`);
    this.select(display, 'Graphics preset', ['LOW', 'MEDIUM', 'HIGH', 'ULTRA'], this.draft.graphicsPreset, (value) => {
      this.draft.graphicsPreset = value as GameSettings['graphicsPreset'];
      this.commit();
    });
    this.toggle(display, 'Performance mode', this.draft.performanceMode, (value) => {
      this.draft.performanceMode = value;
      this.commit();
    });
    display.appendChild(
      h(
        'p',
        'settings-hint',
        'Performance mode skips shadows, bloom and film effects, lowers the live camera feed resolution and removes expensive UI blur. Recommended for older phones and laptops. It overrides the graphics preset while enabled; anti-aliasing updates on the next reload.',
      ),
    );
    this.toggle(display, 'Fullscreen', this.draft.fullscreen, (value) => {
      this.draft.fullscreen = value;
      void this.applyFullscreen(value);
      this.commit();
    });
    grid.appendChild(display);

    /* Gameplay ---------------------------------------------------------- */
    const gameplay = this.section('GAMEPLAY');
    this.range(gameplay, 'Mouse sensitivity', this.draft.mouseSensitivity, 0.2, 2.5, 0.05, (value) => {
      this.draft.mouseSensitivity = value;
      this.commit();
    }, (value) => value.toFixed(2));
    this.select(
      gameplay,
      'Night duration',
      ['60', '90', '120'],
      String(this.draft.nightDuration),
      (value) => {
        this.draft.nightDuration = Number(value);
        this.commit();
      },
      (value) => `${value} s / hour`,
    );
    this.toggle(gameplay, 'Reduced motion', this.draft.reducedMotion, (value) => {
      this.draft.reducedMotion = value;
      this.commit();
    });
    this.toggle(gameplay, 'Subtitles', this.draft.subtitles, (value) => {
      this.draft.subtitles = value;
      this.commit();
    });
    grid.appendChild(gameplay);

    /* Controls ---------------------------------------------------------- */
    const controls = this.section('CONTROLS');
    controls.classList.add('settings-controls');
    for (const entry of REMAPPABLE) {
      const row = h('div', 'settings-row');
      row.appendChild(h('span', 'settings-label', entry.label));
      const bindButton = button(
        formatKey(this.draft.bindings[entry.action]),
        'bind-button',
        () => this.beginCapture(entry.action, bindButton),
      );
      row.appendChild(bindButton);
      controls.appendChild(row);
    }
    controls.appendChild(
      h('p', 'settings-hint', 'Click a binding, then press any key. Escape cancels.'),
    );
    grid.appendChild(controls);

    this.body.appendChild(grid);
  }

  private beginCapture(action: ControlAction, bindButton: HTMLButtonElement): void {
    if (this.capturing) {
      this.input.endCapture();
      this.rebuild();
      return;
    }
    this.capturing = action;
    bindButton.textContent = 'PRESS KEY\u2026';
    bindButton.classList.add('capturing');
    this.input.beginCapture((code) => {
      if (code === 'Escape') {
        this.capturing = null;
        this.input.endCapture();
        this.rebuild();
        return true;
      }
      const previous = this.draft.bindings[action];
      for (const entry of REMAPPABLE) {
        if (entry.action !== action && this.draft.bindings[entry.action] === code) {
          this.draft.bindings[entry.action] = previous;
        }
      }
      this.draft.bindings[action] = code;
      this.capturing = null;
      this.input.endCapture();
      this.commit();
      this.rebuild();
      return true;
    });
  }

  private async applyFullscreen(value: boolean): Promise<void> {
    try {
      if (value && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else if (!value && document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      this.draft.fullscreen = Boolean(document.fullscreenElement);
      this.commit();
    }
  }

  private section(title: string): HTMLElement {
    const section = h('section', 'settings-section');
    section.appendChild(h('h3', 'settings-section-title', title));
    return section;
  }

  private range(
    parent: HTMLElement,
    label: string,
    value: number,
    min: number,
    max: number,
    step: number,
    onChange: (value: number) => void,
    format: (value: number) => string,
  ): void {
    const row = h('label', 'settings-row');
    row.appendChild(h('span', 'settings-label', label));
    const control = h('div', 'settings-range-control');
    const input = h('input', 'settings-range') as HTMLInputElement;
    input.type = 'range';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(value);
    const output = h('output', 'settings-output', format(value));
    input.addEventListener('input', () => {
      const next = Number(input.value);
      output.textContent = format(next);
      onChange(next);
    });
    control.append(input, output);
    row.appendChild(control);
    parent.appendChild(row);
  }

  private select(
    parent: HTMLElement,
    label: string,
    options: string[],
    value: string,
    onChange: (value: string) => void,
    format?: (value: string) => string,
  ): void {
    const row = h('label', 'settings-row');
    row.appendChild(h('span', 'settings-label', label));
    const select = h('select', 'settings-select') as HTMLSelectElement;
    for (const option of options) {
      const element = h('option', '', format ? format(option) : option) as HTMLOptionElement;
      element.value = option;
      select.appendChild(element);
    }
    select.value = value;
    select.addEventListener('change', () => onChange(select.value));
    row.appendChild(select);
    parent.appendChild(row);
  }

  private toggle(
    parent: HTMLElement,
    label: string,
    value: boolean,
    onChange: (value: boolean) => void,
  ): void {
    const row = h('label', 'settings-row');
    row.appendChild(h('span', 'settings-label', label));
    const control = h('input', 'settings-checkbox') as HTMLInputElement;
    control.type = 'checkbox';
    control.checked = value;
    control.addEventListener('change', () => onChange(control.checked));
    row.appendChild(control);
    parent.appendChild(row);
  }
}

function clone(settings: GameSettings): GameSettings {
  return { ...settings, bindings: { ...settings.bindings } };
}

function cloneDefaults(): GameSettings {
  return {
    ...DEFAULT_SETTINGS,
    // Restoring defaults should not turn the low-end path off for a phone.
    performanceMode: prefersPerformanceMode(),
    bindings: { ...DEFAULT_SETTINGS.bindings },
  };
}
