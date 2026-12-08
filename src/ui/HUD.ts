import type { DoorState, GameMode, VentStatus } from '../game/types';
import type { InputManager } from '../game/InputManager';
import { Screen, h, setText } from './Screen';

export interface HudState {
  night: number;
  mode: GameMode;
  hourLabel: string;
  clockProgress: number;
  power: number;
  drain: number;
  usage: number;
  powerState: 'normal' | 'warning' | 'critical' | 'out';
  doorLeft: DoorState;
  doorRight: DoorState;
  lightLeft: boolean;
  lightRight: boolean;
  tabletOpen: boolean;
  cameraName: string;
  cameraSignal: string;
  hint: string;
  subtitle: { speaker: string | null; text: string; progress: number } | null;
  animation: number;
  vent: VentStatus;
}

/**
 * In-game HUD: the wall clock, power telemetry, current camera, contextual hints
 * and subtitles. Every value is supplied by Game each frame; the HUD never reads
 * gameplay managers directly.
 */
export class HUD extends Screen {
  private nightLabel = h('span', 'hud-night');
  private time = h('span', 'hud-time');
  private clockFill = h('i', 'hud-clock-fill');
  private powerValue = h('b', 'hud-power-value');
  private powerBarFill = h('i', 'hud-power-fill');
  private usageBars: HTMLElement[] = [];
  private usageLabel = h('span', 'hud-usage-label');
  private ventStrip = h('div', 'hud-vent');
  private ventIcon = h('span', 'hud-vent-icon', '\u2713');
  private ventText = h('span', 'hud-vent-text', 'VENT SECURE');
  private ventDetail = h('span', 'hud-vent-detail', 'CENTRAL DUCT');
  private signal = h('span', 'hud-cam-signal');
  private camera = h('span', 'hud-cam-name');
  private hint = h('p', 'hud-hint');
  private subtitle = h('div', 'hud-subtitle');
  private subtitleSpeaker = h('em', 'hud-subtitle-speaker');
  private subtitleText = h('p', 'hud-subtitle-text');
  private subtitleFill = h('i', 'hud-subtitle-progress');
  private toastStack = h('div', 'hud-toasts');
  private lastHint = '';
  private hintTimer = 0;
  private lastCamera = '';

  constructor(parent: HTMLElement, private readonly input: InputManager) {
    super(parent, 'hud-screen');
    const hud = h('div', 'hud');
    const left = h('div', 'hud-left');
    const clockBlock = h('div', 'hud-clock');
    clockBlock.appendChild(h('span', 'hud-label', 'LOCAL TIME'));
    clockBlock.appendChild(this.time);
    clockBlock.appendChild(this.nightLabel);
    const clockTrack = h('div', 'hud-clock-track');
    clockTrack.appendChild(this.clockFill);
    clockBlock.appendChild(clockTrack);
    left.appendChild(clockBlock);

    const cameraBlock = h('div', 'hud-camera');
    const camTop = h('div', 'hud-camera-top');
    camTop.appendChild(h('span', 'hud-label', 'SURVEILLANCE'));
    camTop.appendChild(this.signal);
    cameraBlock.appendChild(camTop);
    cameraBlock.appendChild(this.camera);
    left.appendChild(cameraBlock);
    hud.appendChild(left);

    const right = h('div', 'hud-right');
    const power = h('div', 'hud-power');
    const powerTop = h('div', 'hud-power-top');
    powerTop.appendChild(h('span', 'hud-label', 'POWER'));
    powerTop.appendChild(this.powerValue);
    power.appendChild(powerTop);
    const powerTrack = h('div', 'hud-power-track');
    powerTrack.appendChild(this.powerBarFill);
    power.appendChild(powerTrack);
    const usage = h('div', 'hud-usage');
    usage.appendChild(h('span', 'hud-label', 'USAGE'));
    const bars = h('div', 'hud-usage-bars');
    for (let index = 0; index < 5; index += 1) {
      const bar = h('i', 'hud-usage-bar');
      bars.appendChild(bar);
      this.usageBars.push(bar);
    }
    usage.appendChild(bars);
    usage.appendChild(this.usageLabel);
    power.appendChild(usage);
    right.appendChild(power);
    this.ventStrip.append(this.ventIcon, this.ventText, this.ventDetail);
    this.ventStrip.setAttribute('aria-live', 'polite');
    right.appendChild(this.ventStrip);
    hud.appendChild(right);

    hud.appendChild(this.hint);
    this.subtitle.appendChild(this.subtitleSpeaker);
    this.subtitle.appendChild(this.subtitleText);
    const subtitleTrack = h('div', 'hud-subtitle-track');
    subtitleTrack.appendChild(this.subtitleFill);
    this.subtitle.appendChild(subtitleTrack);
    this.subtitle.style.opacity = '0';
    hud.appendChild(this.subtitle);
    hud.appendChild(this.toastStack);
    this.root.appendChild(hud);
  }

  update(state: HudState): void {
    setText(this.time, state.hourLabel);
    const mode =
      state.mode === 'custom' ? 'CUSTOM' : state.mode === 'night6' ? 'UNSCHEDULED' : `NIGHT ${state.night}`;
    setText(this.nightLabel, mode);
    this.clockFill.style.width = `${Math.round(state.clockProgress * 100)}%`;

    const power = Math.max(0, state.power);
    setText(this.powerValue, `${power.toFixed(power < 10 ? 1 : 0)}%`);
    this.powerBarFill.style.width = `${power}%`;
    this.powerBarFill.className = `hud-power-fill ${state.powerState}`;
    this.powerValue.className = `hud-power-value ${state.powerState}`;
    for (let index = 0; index < this.usageBars.length; index += 1) {
      this.usageBars[index].classList.toggle('on', index < state.usage);
    }
    this.usageLabel.textContent =
      state.powerState === 'out'
        ? 'OFFLINE'
        : `${state.drain.toFixed(3)} %/S`;
    this.usageLabel.className = `hud-usage-label ${state.powerState}`;

    const vent = state.vent;
    const ventState = vent.sealed ? 'sealed' : vent.alert;
    this.ventStrip.className = `hud-vent ${ventState}`;
    this.ventIcon.textContent =
      vent.sealed ? '\u25A0' : vent.alert === 'alert' ? '\u26A0' : vent.alert === 'motion' ? '\u25B2' : '\u2713';
    this.ventText.textContent = vent.sealed
      ? 'VENT SEALED'
      : vent.alert === 'alert'
        ? 'VENT ALERT'
        : vent.alert === 'motion'
          ? 'VENT MOTION'
          : 'VENT SECURE';
    const stageLabel =
      vent.stage === 'kitchen'
        ? 'KITCHEN DUCT'
        : vent.stage === 'junction'
          ? 'MAIN JUNCTION'
          : vent.stage === 'approach'
            ? 'OFFICE APPROACH'
            : vent.stage === 'grille'
              ? 'AT THE GRILLE'
              : vent.stage === 'breach'
                ? 'BREACH'
                : vent.stage === 'retreat'
                  ? 'RETREATING'
                  : 'CENTRAL DUCT';
    this.ventDetail.textContent = vent.sealed ? 'SHUTTER CLOSED' : stageLabel;

    const signalLabel = state.tabletOpen ? state.cameraSignal.toUpperCase() : 'STANDBY';
    setText(this.signal, signalLabel);
    this.signal.className = `hud-cam-signal ${state.tabletOpen ? 'live' : ''} ${state.cameraSignal}`;
    const camName = state.tabletOpen
      ? state.cameraName
      : this.input.isTouchDevice()
        ? 'TABLET CLOSED \u00b7 TAP THE TABLET CONTROL'
        : `TABLET CLOSED \u00b7 PRESS ${this.input.label('tablet')}`;
    if (camName !== this.lastCamera) {
      this.lastCamera = camName;
      setText(this.camera, camName);
    }

    if (state.hint && state.hint !== this.lastHint) {
      this.lastHint = state.hint;
      this.hint.textContent = state.hint;
      this.hint.classList.remove('visible');
      // Force a text change to restart the CSS animation.
      void this.hint.offsetWidth;
      this.hint.classList.add('visible');
      window.clearTimeout(this.hintTimer);
      this.hintTimer = window.setTimeout(() => {
        this.hint.classList.remove('visible');
      }, 4200);
    }

    const hasSubtitle = Boolean(state.subtitle && state.subtitle.text);
    this.hint.classList.toggle('suppressed', hasSubtitle);
    if (state.subtitle && state.subtitle.text) {
      this.subtitle.style.opacity = '1';
      setText(this.subtitleSpeaker, state.subtitle.speaker ?? '');
      setText(this.subtitleText, state.subtitle.text);
      this.subtitleFill.style.width = `${Math.round(state.subtitle.progress * 100)}%`;
    } else {
      this.subtitle.style.opacity = '0';
    }

    this.root.classList.toggle('power-warning', state.powerState === 'warning');
    this.root.classList.toggle('power-critical', state.powerState === 'critical' || state.powerState === 'out');
    this.root.dataset.animation = String(state.animation);
  }

  showHint(text: string): void {
    this.lastHint = text;
    this.hint.textContent = text;
    this.hint.classList.add('visible');
    window.clearTimeout(this.hintTimer);
    this.hintTimer = window.setTimeout(() => this.hint.classList.remove('visible'), 4200);
  }

  toast(title: string, detail = ''): void {
    const element = h('div', 'hud-toast');
    element.appendChild(h('strong', '', title));
    if (detail) element.appendChild(h('span', '', detail));
    this.toastStack.appendChild(element);
    window.setTimeout(() => {
      element.classList.add('leaving');
      window.setTimeout(() => element.remove(), 450);
    }, 3800);
  }

  protected onHide(): void {
    this.subtitle.style.opacity = '0';
    this.hint.classList.remove('visible');
  }
}
