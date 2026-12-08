import type { GameSettings, GraphicsPreset } from '../game/types';
import type { EndingId } from './types';

export interface UIState {
  chapterLabel: string;
  chapterTitle: string;
  roomName: string;
  objectiveText: string;
  objectiveDetail: string;
  objectiveIndex: number;
  objectiveTotal: number;
  battery: number;
  stamina: number;
  evidence: number;
  evidenceTotal: number;
  secrets: number;
  secretsTotal: number;
  prompt: string | null;
  danger: number;
  hidden: boolean;
  paused: boolean;
  mode: 'explore' | 'story';
  sprinting: boolean;
  crouched: boolean;
  flashlightOn: boolean;
  recording: boolean;
  countdown: number;
  lockdown: number;
}

export interface ChoiceOption {
  id: EndingId;
  title: string;
  detail: string;
  disabled?: boolean;
}

export interface EndingPresentation {
  id: EndingId;
  title: string;
  subtitle: string;
  paragraphs: string[];
  stats: string[];
}

export interface FreeRoamUICallbacks {
  pause: () => void;
  resume: () => void;
  exit: () => void;
  restart: () => void;
  settings: (settings: GameSettings) => void;
  interact: () => void;
  flashlight: () => void;
  crouch: () => void;
  skipCinematic: () => void;
  closeModal: () => void;
  archive: () => void;
  keypadSubmit: (code: string) => void;
  stopRecording: () => void;
  endingChoice: (id: EndingId) => void;
  endingClose: () => void;
  continuePortrait: () => void;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/**
 * DOM HUD and panels for free-roam. It is mounted beside the campaign UI, not
 * inside it, and owns every free-roam control so the office HUD stays asleep.
 */
export class FreeRoamUI {
  readonly root: HTMLDivElement;
  private readonly callbacks: FreeRoamUICallbacks;
  private readonly chapterLabel: HTMLElement;
  private readonly chapterTitle: HTMLElement;
  private readonly roomName: HTMLElement;
  private readonly countdown: HTMLElement;
  private readonly objectiveText: HTMLElement;
  private readonly objectiveDetail: HTMLElement;
  private readonly objectiveCount: HTMLElement;
  private readonly batteryFill: HTMLElement;
  private readonly staminaFill: HTMLElement;
  private readonly evidenceCount: HTMLElement;
  private readonly prompt: HTMLElement;
  private readonly promptKey: HTMLElement;
  private readonly subtitle: HTMLElement;
  private readonly subtitleSpeaker: HTMLElement;
  private readonly subtitleText: HTMLElement;
  private readonly subtitleProgress: HTMLElement;
  private readonly toast: HTMLElement;
  private readonly toastTitle: HTMLElement;
  private readonly toastBody: HTMLElement;
  private readonly danger: HTMLElement;
  private readonly crosshair: HTMLElement;
  private readonly stats: HTMLElement;
  private readonly touchLayer: HTMLElement;
  private readonly joystickBase: HTMLElement;
  private readonly joystickKnob: HTMLElement;
  private readonly lookZone: HTMLElement;
  private readonly sprintButton: HTMLButtonElement;
  private readonly crouchButton: HTMLButtonElement;
  private readonly flashlightButton: HTMLButtonElement;
  private readonly cinematic: HTMLElement;
  private readonly cinematicBar: HTMLElement;
  private readonly cinematicCaption: HTMLElement;
  private readonly cinematicSkip: HTMLButtonElement;
  private readonly pausePanel: HTMLElement;
  private readonly pauseObjective: HTMLElement;
  private readonly settingsPanel: HTMLElement;
  private readonly modal: HTMLElement;
  private readonly modalBody: HTMLElement;
  private readonly modalTitle: HTMLElement;
  private readonly modalKicker: HTMLElement;
  private readonly modalClose: HTMLButtonElement;
  private readonly fade: HTMLElement;
  private readonly loading: HTMLElement;
  private readonly loadingTitle: HTMLElement;
  private readonly loadingSub: HTMLElement;
  private readonly rotate: HTMLElement;
  private readonly subtitleStop: HTMLButtonElement;
  private settings: GameSettings | null = null;
  private joystickPointer: number | null = null;
  private lookPointer: number | null = null;
  private lookLastX = 0;
  private lookLastY = 0;
  private touchSprint = false;
  private joystickX = 0;
  private joystickY = 0;
  private keypadValue = '';
  private keypadDisplay: HTMLElement | null = null;
  private keypadError: HTMLElement | null = null;
  private keypadKeyHandler: ((event: KeyboardEvent) => void) | null = null;
  private pauseOpen = false;
  private settingsOpen = false;
  private modalOpen = false;
  private cinematicActive = false;
  private rotateDismissed = false;
  private toastTimer = 0;
  private lastPrompt = '';
  private lastSubtitle = '';
  private lastObjective = '';
  private lastRoom = '';
  private lastChapter = '';

  constructor(parent: HTMLElement, callbacks: FreeRoamUICallbacks) {
    this.callbacks = callbacks;
    this.root = el('div', 'fr-ui');
    this.root.id = 'freeroam-ui';
    this.root.setAttribute('aria-live', 'off');

    const vignette = el('div', 'fr-vignette');
    this.danger = el('div', 'fr-danger');
    this.root.append(vignette, this.danger);

    const top = el('header', 'fr-top');
    const chapterWrap = el('div', 'fr-chapter');
    this.chapterLabel = el('p', 'fr-kicker', 'THE AFTERMATH');
    this.chapterTitle = el('h2', 'fr-chapter-title', 'CHAPTER I');
    chapterWrap.append(this.chapterLabel, this.chapterTitle);
    const topRight = el('div', 'fr-top-right');
    this.roomName = el('p', 'fr-room', '—');
    this.countdown = el('div', 'fr-countdown');
    this.countdown.hidden = true;
    const pause = el('button', 'fr-icon-button', 'II');
    pause.type = 'button';
    pause.setAttribute('aria-label', 'Pause');
    pause.addEventListener('click', () => this.callbacks.pause());
    topRight.append(this.countdown, this.roomName, pause);
    top.append(chapterWrap, topRight);

    const objective = el('div', 'fr-objective');
    const objectiveHead = el('div', 'fr-objective-head');
    objectiveHead.append(el('span', 'fr-label', 'OBJECTIVE'), el('span', 'fr-objective-count', ''));
    this.objectiveCount = objectiveHead.lastElementChild as HTMLElement;
    this.objectiveText = el('p', 'fr-objective-text', '');
    this.objectiveDetail = el('p', 'fr-objective-detail', '');
    objective.append(objectiveHead, this.objectiveText, this.objectiveDetail);

    this.stats = el('div', 'fr-stats');
    const battery = el('div', 'fr-meter');
    battery.append(el('span', 'fr-meter-label', 'LIGHT'));
    const batteryTrack = el('div', 'fr-meter-track');
    this.batteryFill = el('span', 'fr-meter-fill battery');
    batteryTrack.appendChild(this.batteryFill);
    battery.appendChild(batteryTrack);
    const stamina = el('div', 'fr-meter');
    stamina.append(el('span', 'fr-meter-label', 'BREATH'));
    const staminaTrack = el('div', 'fr-meter-track');
    this.staminaFill = el('span', 'fr-meter-fill stamina');
    staminaTrack.appendChild(this.staminaFill);
    stamina.appendChild(staminaTrack);
    this.evidenceCount = el('span', 'fr-evidence-count', 'EVIDENCE 0');
    this.stats.append(battery, stamina, this.evidenceCount);

    this.crosshair = el('div', 'fr-crosshair');

    this.prompt = el('div', 'fr-prompt');
    this.promptKey = el('span', 'fr-prompt-key', 'E');
    this.prompt.append(this.promptKey, el('span', 'fr-prompt-text', ''));
    this.prompt.hidden = true;

    this.subtitle = el('div', 'fr-subtitles');
    this.subtitleSpeaker = el('span', 'fr-subtitle-speaker', '');
    this.subtitleText = el('span', 'fr-subtitle-text', '');
    this.subtitleProgress = el('span', 'fr-subtitle-progress');
    this.subtitleStop = el('button', 'fr-subtitle-stop', 'STOP');
    this.subtitleStop.type = 'button';
    this.subtitleStop.addEventListener('click', () => {
      this.callbacks.stopRecording();
      this.setSubtitle(null);
    });
    this.subtitle.append(this.subtitleSpeaker, this.subtitleText, this.subtitleProgress, this.subtitleStop);
    this.subtitle.hidden = true;

    this.toast = el('div', 'fr-toast');
    this.toastTitle = el('p', 'fr-toast-title', '');
    this.toastBody = el('p', 'fr-toast-body', '');
    this.toast.append(this.toastTitle, this.toastBody);
    this.toast.hidden = true;

    this.touchLayer = el('div', 'fr-touch');
    this.joystickBase = el('div', 'fr-joystick');
    this.joystickKnob = el('div', 'fr-joystick-knob');
    this.joystickBase.appendChild(this.joystickKnob);
    this.lookZone = el('div', 'fr-look-zone');
    this.lookZone.setAttribute('aria-label', 'Look area');
    this.sprintButton = this.touchButton('SPRINT', 'sprint');
    this.crouchButton = this.touchButton('CROUCH', 'crouch');
    this.flashlightButton = this.touchButton('LIGHT', 'flashlight');
    const interactButton = this.touchButton('USE', 'interact');
    interactButton.addEventListener('click', () => this.callbacks.interact());
    this.sprintButton.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this.touchSprint = true;
      this.sprintButton.classList.add('active');
    });
    const releaseSprint = (): void => {
      this.touchSprint = false;
      this.sprintButton.classList.remove('active');
    };
    this.sprintButton.addEventListener('pointerup', releaseSprint);
    this.sprintButton.addEventListener('pointercancel', releaseSprint);
    this.sprintButton.addEventListener('pointerleave', releaseSprint);
    this.crouchButton.addEventListener('click', () => {
      // One owner: the player's crouch toggle. The button's active class is
      // synchronised from the real state in update(), so touch and keyboard
      // crouch cannot fight each other.
      this.callbacks.crouch();
    });
    this.flashlightButton.addEventListener('click', () => this.callbacks.flashlight());
    const buttonRow = el('div', 'fr-touch-buttons');
    buttonRow.append(this.flashlightButton, this.sprintButton, this.crouchButton, interactButton);
    this.touchLayer.append(this.lookZone, this.joystickBase, buttonRow);
    this.bindTouch();

    this.cinematic = el('div', 'fr-cinematic');
    const cineTop = el('div', 'fr-cine-top');
    this.cinematicSkip = el('button', 'fr-skip-button', 'SKIP DRIVE');
    this.cinematicSkip.type = 'button';
    this.cinematicSkip.addEventListener('click', () => this.callbacks.skipCinematic());
    cineTop.append(el('span', 'fr-cine-kicker', 'ROUTE 9 · 11:48 PM'), this.cinematicSkip);
    const cineCaption = el('div', 'fr-cine-caption');
    this.cinematicCaption = el('p', '', '');
    cineCaption.append(this.cinematicCaption);
    const cineBar = el('div', 'fr-cine-bar');
    this.cinematicBar = el('span', 'fr-cine-fill');
    cineBar.appendChild(this.cinematicBar);
    const cineHint = el('p', 'fr-cine-hint', 'ESC OR SPACE TO SKIP');
    this.cinematic.append(cineTop, el('div', 'fr-letterbox top'), el('div', 'fr-letterbox bottom'), cineCaption, cineBar, cineHint);
    this.cinematic.hidden = true;

    this.pausePanel = el('section', 'fr-panel fr-pause');
    this.pausePanel.setAttribute('role', 'dialog');
    this.pausePanel.setAttribute('aria-modal', 'true');
    const pauseInner = el('div', 'fr-panel-inner');
    pauseInner.append(el('p', 'fr-kicker', 'NIGHTSHIFT · PAUSED'));
    const pauseTitle = el('h2', 'fr-panel-title', 'THE BUILDING WAITS');
    this.pauseObjective = el('p', 'fr-panel-copy', '');
    const pauseButtons = el('div', 'fr-panel-buttons');
    pauseButtons.append(
      this.panelButton('RESUME', () => this.callbacks.resume(), 'primary'),
      this.panelButton('CASE FILE', () => this.callbacks.archive()),
      this.panelButton('SETTINGS', () => this.openSettings()),
      this.panelButton('RESTART CHAPTER', () => this.callbacks.restart()),
      this.panelButton('LEAVE TO MENU', () => this.callbacks.exit()),
    );
    pauseInner.append(pauseTitle, this.pauseObjective, pauseButtons);
    this.pausePanel.appendChild(pauseInner);
    this.pausePanel.hidden = true;

    this.settingsPanel = el('section', 'fr-panel fr-settings');
    this.settingsPanel.hidden = true;
    this.root.append(
      top,
      objective,
      this.stats,
      this.crosshair,
      this.prompt,
      this.subtitle,
      this.toast,
      this.touchLayer,
      this.cinematic,
      this.pausePanel,
      this.settingsPanel,
    );

    this.modal = el('section', 'fr-modal');
    this.modal.setAttribute('role', 'dialog');
    this.modal.setAttribute('aria-modal', 'true');
    const modalInner = el('div', 'fr-modal-inner');
    const modalHead = el('div', 'fr-modal-head');
    this.modalKicker = el('p', 'fr-kicker', '');
    this.modalTitle = el('h2', 'fr-modal-title', '');
    this.modalClose = el('button', 'fr-modal-close', 'CLOSE');
    this.modalClose.type = 'button';
    this.modalClose.addEventListener('click', () => this.callbacks.closeModal());
    modalHead.append(this.modalKicker, this.modalTitle, this.modalClose);
    this.modalBody = el('div', 'fr-modal-body');
    modalInner.append(modalHead, this.modalBody);
    this.modal.appendChild(modalInner);
    this.modal.hidden = true;

    this.fade = el('div', 'fr-fade');
    this.loading = el('div', 'fr-loading');
    const loadingInner = el('div', 'fr-loading-inner');
    loadingInner.append(el('p', 'fr-kicker', 'THE AFTERMATH'));
    this.loadingTitle = el('h2', 'fr-loading-title', 'LOADING');
    this.loadingSub = el('p', 'fr-loading-sub', '');
    const loadingTrack = el('div', 'fr-loading-track');
    loadingTrack.appendChild(el('span', 'fr-loading-fill'));
    loadingInner.append(this.loadingTitle, this.loadingSub, loadingTrack);
    this.loading.appendChild(loadingInner);
    this.loading.hidden = true;

    this.rotate = el('div', 'fr-rotate');
    const rotateInner = el('div', 'fr-rotate-inner');
    rotateInner.append(
      el('p', 'fr-kicker', 'BETTER IN LANDSCAPE'),
      el('h2', 'fr-panel-title', 'ROTATE YOUR DEVICE'),
      el('p', 'fr-panel-copy', 'The corridors are wider than your phone. Turn the device sideways for the intended view.'),
      this.panelButton('CONTINUE IN PORTRAIT', () => {
        this.rotateDismissed = true;
        this.rotate.hidden = true;
        this.callbacks.continuePortrait();
      }),
    );
    this.rotate.appendChild(rotateInner);
    this.rotate.hidden = true;

    this.root.append(this.modal, this.fade, this.loading, this.rotate);
    parent.appendChild(this.root);
    this.setTouchCapable(matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0);
    this.updatePortrait();
    window.addEventListener('orientationchange', this.updatePortrait);
    window.addEventListener('resize', this.updatePortrait);
  }

  private touchButton(label: string, kind: string): HTMLButtonElement {
    const button = el('button', `fr-touch-button ${kind}`, label);
    button.type = 'button';
    button.setAttribute('aria-label', label);
    return button;
  }

  private panelButton(label: string, action: () => void, variant = ''): HTMLButtonElement {
    const button = el('button', `fr-panel-button ${variant}`.trim(), label);
    button.type = 'button';
    button.addEventListener('click', action);
    return button;
  }

  private updatePortrait = (): void => {
    const portrait = window.innerHeight > window.innerWidth && window.innerWidth < 900;
    this.rotate.hidden = !portrait || this.rotateDismissed || !this.root.classList.contains('touch');
  };

  setTouchCapable(touch: boolean): void {
    this.root.classList.toggle('touch', touch);
    this.touchLayer.hidden = !touch;
    this.updatePortrait();
  }

  get joystick(): { forward: number; right: number } {
    return { forward: -this.joystickY, right: this.joystickX };
  }

  get sprintHeld(): boolean {
    return this.touchSprint;
  }

  get crouchHeld(): boolean {
    // Crouch is a single toggled state on the player; there is no second,
    // continuously-held touch input that can pin it on.
    return false;
  }

  setCrouchState(crouched: boolean): void {
    // Visual sync only. Touch crouch is its own toggle so a keyboard crouch
    // cannot pin the mobile input state on forever.
    this.crouchButton.classList.toggle('active', crouched);
  }

  private bindTouch(): void {
    const zone = this.joystickBase;
    zone.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse') return;
      event.preventDefault();
      this.joystickPointer = event.pointerId;
      zone.setPointerCapture(event.pointerId);
      this.moveJoystick(event);
    });
    zone.addEventListener('pointermove', (event) => {
      if (event.pointerId !== this.joystickPointer) return;
      event.preventDefault();
      this.moveJoystick(event);
    });
    const end = (event: PointerEvent): void => {
      if (event.pointerId !== this.joystickPointer) return;
      this.joystickPointer = null;
      this.joystickX = 0;
      this.joystickY = 0;
      this.joystickKnob.style.transform = 'translate(-50%, -50%)';
    };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);

    this.lookZone.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse') return;
      event.preventDefault();
      this.lookPointer = event.pointerId;
      this.lookLastX = event.clientX;
      this.lookLastY = event.clientY;
      this.lookZone.setPointerCapture(event.pointerId);
    });
    this.lookZone.addEventListener('pointermove', (event) => {
      if (event.pointerId !== this.lookPointer) return;
      event.preventDefault();
      const dx = event.clientX - this.lookLastX;
      const dy = event.clientY - this.lookLastY;
      this.lookLastX = event.clientX;
      this.lookLastY = event.clientY;
      this.onLook?.(dx, dy);
    });
    const endLook = (event: PointerEvent): void => {
      if (event.pointerId === this.lookPointer) this.lookPointer = null;
    };
    this.lookZone.addEventListener('pointerup', endLook);
    this.lookZone.addEventListener('pointercancel', endLook);
  }

  onLook: ((dx: number, dy: number) => void) | null = null;

  private moveJoystick(event: PointerEvent): void {
    const rect = this.joystickBase.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    let dx = event.clientX - centerX;
    let dy = event.clientY - centerY;
    const max = rect.width * 0.32;
    const length = Math.hypot(dx, dy);
    if (length > max) {
      dx = (dx / length) * max;
      dy = (dy / length) * max;
    }
    this.joystickX = dx / max;
    this.joystickY = dy / max;
    this.joystickKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  }

  show(): void {
    this.root.classList.add('visible');
  }

  hide(): void {
    this.root.classList.remove('visible');
  }

  setCinematic(active: boolean): void {
    this.cinematicActive = active;
    this.cinematic.hidden = !active;
    this.root.classList.toggle('cinematic', active);
    this.cinematicSkip.hidden = !active;
    if (active) {
      this.prompt.hidden = true;
      this.crosshair.hidden = true;
    } else {
      this.crosshair.hidden = false;
      this.cinematicCaption.textContent = '';
    }
  }

  setCinematicCaption(text: string): void {
    this.cinematicCaption.textContent = text;
  }

  setCinematicProgress(progress: number): void {
    this.cinematicBar.style.width = `${Math.round(progress * 100)}%`;
  }

  setPaused(paused: boolean): void {
    this.pauseOpen = paused;
    this.pausePanel.hidden = !paused;
    if (!paused) {
      this.settingsOpen = false;
      this.settingsPanel.hidden = true;
    }
  }

  isPaused(): boolean {
    return this.pauseOpen;
  }

  isSettingsOpen(): boolean {
    return this.settingsOpen;
  }

  showPause(objective: string, mode: 'explore' | 'story'): void {
    this.pauseObjective.textContent =
      mode === 'explore' ? 'Explore Mode · no threats · progress saved' : `CURRENT OBJECTIVE — ${objective}`;
    this.setPaused(true);
  }

  openSettings(): void {
    if (!this.settings) return;
    this.settingsOpen = true;
    this.settingsPanel.hidden = false;
    this.buildSettings();
  }

  closeSettings(): void {
    this.settingsOpen = false;
    this.settingsPanel.hidden = true;
  }

  applySettings(settings: GameSettings): void {
    this.settings = { ...settings, bindings: { ...settings.bindings } };
    // Do not rebuild an open settings panel here: this method runs on every
    // input event, and replacing the DOM would drop the slider mid-drag.
  }

  private buildSettings(): void {
    const settings = this.settings;
    if (!settings) return;
    this.settingsPanel.replaceChildren();
    const inner = el('div', 'fr-panel-inner fr-settings-inner');
    inner.append(el('p', 'fr-kicker', 'ACCESSIBILITY + PERFORMANCE'));
    inner.append(el('h2', 'fr-panel-title', 'SETTINGS'));
    const grid = el('div', 'fr-settings-grid');
    const slider = (
      label: string,
      key: 'masterVolume' | 'musicVolume' | 'effectsVolume' | 'ambientVolume' | 'voiceVolume' | 'brightness' | 'mouseSensitivity',
      min: number,
      max: number,
      step: number,
    ): void => {
      const row = el('label', 'fr-setting');
      const head = el('span', 'fr-setting-head');
      head.append(el('span', '', label));
      const value = el('span', 'fr-setting-value', formatSetting(settings[key]));
      head.appendChild(value);
      const range = el('input', 'fr-range');
      range.type = 'range';
      range.min = String(min);
      range.max = String(max);
      range.step = String(step);
      range.value = String(settings[key]);
      range.addEventListener('input', () => {
        // Read the latest settings rather than the snapshot this panel was
        // built from, so moving a second slider cannot undo the first.
        const next = { ...this.settings, [key]: Number(range.value) } as GameSettings;
        value.textContent = formatSetting(Number(range.value));
        this.settings = next;
        this.callbacks.settings(next);
      });
      row.append(head, range);
      grid.appendChild(row);
    };
    slider('Master volume', 'masterVolume', 0, 1, 0.01);
    slider('Ambience', 'ambientVolume', 0, 1, 0.01);
    slider('Sound effects', 'effectsVolume', 0, 1, 0.01);
    slider('Voice', 'voiceVolume', 0, 1, 0.01);
    slider('Music', 'musicVolume', 0, 1, 0.01);
    slider('Brightness', 'brightness', 0.6, 1.5, 0.01);
    slider('Look sensitivity', 'mouseSensitivity', 0.35, 2.2, 0.01);

    const graphicsRow = el('label', 'fr-setting');
    graphicsRow.append(el('span', 'fr-setting-head', 'Graphics'));
    const select = el('select', 'fr-select');
    for (const preset of ['LOW', 'MEDIUM', 'HIGH', 'ULTRA'] as GraphicsPreset[]) {
      const option = el('option', '', preset);
      option.value = preset;
      option.selected = settings.graphicsPreset === preset;
      select.appendChild(option);
    }
    select.addEventListener('change', () => {
      const next: GameSettings = {
        ...(this.settings ?? settings),
        graphicsPreset: select.value as GraphicsPreset,
        performanceMode: select.value === 'LOW',
      };
      this.settings = next;
      this.callbacks.settings(next);
    });
    graphicsRow.appendChild(select);
    grid.appendChild(graphicsRow);

    const subtitleRow = el('label', 'fr-setting fr-check');
    const checkbox = el('input');
    checkbox.type = 'checkbox';
    checkbox.checked = settings.subtitles;
    checkbox.addEventListener('change', () => {
      const next: GameSettings = { ...(this.settings ?? settings), subtitles: checkbox.checked };
      this.settings = next;
      this.callbacks.settings(next);
    });
    subtitleRow.append(checkbox, el('span', '', 'Subtitles for recordings and voices'));
    grid.appendChild(subtitleRow);

    const reduceRow = el('label', 'fr-setting fr-check');
    const reduce = el('input');
    reduce.type = 'checkbox';
    reduce.checked = settings.reducedMotion;
    reduce.addEventListener('change', () => {
      const next: GameSettings = { ...(this.settings ?? settings), reducedMotion: reduce.checked };
      this.settings = next;
      this.callbacks.settings(next);
    });
    reduceRow.append(reduce, el('span', '', 'Reduce camera sway and flashes'));
    grid.appendChild(reduceRow);

    inner.append(grid);
    const buttons = el('div', 'fr-panel-buttons');
    buttons.append(
      this.panelButton('BACK', () => this.closeSettings(), 'primary'),
      this.panelButton('LEAVE TO MENU', () => this.callbacks.exit()),
    );
    inner.appendChild(buttons);
    this.settingsPanel.appendChild(inner);
  }

  setSubtitle(line: { speaker: string; text: string } | null, progress = 0): void {
    if (!line) {
      this.subtitle.hidden = true;
      this.lastSubtitle = '';
      return;
    }
    const key = `${line.speaker}:${line.text}`;
    if (key !== this.lastSubtitle) {
      this.subtitle.hidden = false;
      this.subtitleSpeaker.textContent = line.speaker;
      this.subtitleText.textContent = line.text;
      this.lastSubtitle = key;
    }
    this.subtitleProgress.style.width = `${Math.round(Math.max(0, Math.min(1, progress)) * 100)}%`;
  }

  setRecording(active: boolean): void {
    this.subtitleStop.hidden = !active;
  }

  toastMessage(title: string, body: string): void {
    this.toast.hidden = false;
    this.toastTitle.textContent = title;
    this.toastBody.textContent = body;
    this.toast.classList.remove('show');
    // Force a reflow so repeated toasts replay the animation.
    void this.toast.offsetWidth;
    this.toast.classList.add('show');
    if (this.toastTimer) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toast.classList.remove('show');
      this.toast.hidden = true;
    }, 4200);
  }

  update(state: UIState): void {
    if (this.chapterTitle.textContent !== state.chapterTitle) {
      this.chapterTitle.textContent = state.chapterTitle;
    }
    const chapterLabel = state.mode === 'explore' ? 'EXPLORE MODE' : state.chapterLabel;
    if (this.lastChapter !== chapterLabel) {
      this.chapterLabel.textContent = chapterLabel;
      this.lastChapter = chapterLabel;
    }
    if (this.lastRoom !== state.roomName) {
      this.roomName.textContent = state.roomName;
      this.lastRoom = state.roomName;
    }
    if (this.lastObjective !== `${state.objectiveText}|${state.objectiveDetail}|${state.objectiveIndex}`) {
      this.objectiveText.textContent = state.objectiveText;
      this.objectiveDetail.textContent = state.objectiveDetail;
      this.objectiveCount.textContent =
        state.objectiveTotal > 0 ? `${Math.min(state.objectiveIndex + 1, state.objectiveTotal)} / ${state.objectiveTotal}` : '';
      this.lastObjective = `${state.objectiveText}|${state.objectiveDetail}|${state.objectiveIndex}`;
    }
    this.batteryFill.style.width = `${Math.round(state.battery * 100)}%`;
    this.staminaFill.style.width = `${Math.round(state.stamina * 100)}%`;
    this.batteryFill.classList.toggle('low', state.battery < 0.22);
    this.staminaFill.classList.toggle('low', state.stamina < 0.2);
    const evidence =
      state.mode === 'explore'
        ? `SECRETS ${state.secrets} / ${state.secretsTotal}`
        : `EVIDENCE ${state.evidence} / ${state.evidenceTotal}`;
    if (this.evidenceCount.textContent !== evidence) this.evidenceCount.textContent = evidence;
    const prompt = state.hidden
      ? 'LEAVE HIDING PLACE'
      : state.prompt;
    if (prompt !== this.lastPrompt) {
      this.prompt.hidden = !prompt;
      if (prompt) {
        const match = prompt.match(/^\[([^\]]+)\]\s*(.*)$/);
        this.promptKey.textContent = match ? match[1] : this.root.classList.contains('touch') ? 'USE' : 'E';
        (this.prompt.lastElementChild as HTMLElement).textContent = match ? match[2] : prompt;
      }
      this.lastPrompt = prompt ?? '';
    }
    this.promptKey.hidden = this.root.classList.contains('touch');
    const emergency = state.countdown > 0
      ? { label: 'SHUTDOWN', seconds: state.countdown }
      : state.lockdown > 0
        ? { label: 'LOCKDOWN', seconds: state.lockdown }
        : null;
    this.countdown.hidden = !emergency;
    if (emergency) {
      const total = Math.max(0, Math.ceil(emergency.seconds));
      this.countdown.textContent = `${emergency.label} ${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
      this.countdown.classList.toggle('critical', total <= 10);
    } else {
      this.countdown.classList.remove('critical');
    }
    this.crosshair.classList.toggle('hidden', state.hidden || this.cinematicActive);
    this.danger.style.opacity = String(Math.min(0.72, state.danger * 0.72));
    this.flashlightButton.classList.toggle('active', state.flashlightOn);
    this.sprintButton.classList.toggle('active', state.sprinting || this.touchSprint);
    this.crouchButton.classList.toggle('active', state.crouched);
    this.stats.classList.toggle('explore', state.mode === 'explore');
  }

  showDocument(options: {
    kicker: string;
    title: string;
    source?: string;
    date?: string;
    paragraphs: string[];
    footer?: string;
  }): void {
    this.detachKeypadKeys();
    this.modalOpen = true;
    this.modal.hidden = false;
    this.modalClose.hidden = false;
    this.modalKicker.textContent = options.kicker;
    this.modalTitle.textContent = options.title;
    this.modalBody.replaceChildren();
    const meta = el('div', 'fr-doc-meta');
    if (options.source) meta.appendChild(el('span', '', options.source));
    if (options.date) meta.appendChild(el('span', '', options.date));
    if (meta.childElementCount > 0) this.modalBody.appendChild(meta);
    for (const paragraph of options.paragraphs) this.modalBody.appendChild(el('p', 'fr-doc-paragraph', paragraph));
    if (options.footer) this.modalBody.appendChild(el('p', 'fr-doc-footer', options.footer));
  }

  showKeypad(title: string, prompt: string): void {
    this.detachKeypadKeys();
    this.modalOpen = true;
    this.modal.hidden = false;
    this.modalClose.hidden = true;
    this.modalKicker.textContent = 'SECURITY KEYPAD';
    this.modalTitle.textContent = title;
    this.modalBody.replaceChildren();
    this.modalBody.appendChild(el('p', 'fr-doc-paragraph', prompt));
    const display = el('div', 'fr-keypad-display', '____');
    this.keypadDisplay = display;
    this.keypadValue = '';
    const error = el('p', 'fr-keypad-error', '');
    this.keypadError = error;
    const pad = el('div', 'fr-keypad');
    for (const digit of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#']) {
      const key = el('button', 'fr-keypad-key', digit);
      key.type = 'button';
      key.addEventListener('click', () => this.keypadInput(digit));
      pad.appendChild(key);
    }
    // The keypad is also a keyboard control: digits type, Enter submits and
    // Backspace edits, so pointer-lock or keyboard-only players are not forced
    // to click twelve on-screen buttons.
    this.keypadKeyHandler = (event: KeyboardEvent) => {
      if (!this.modalOpen || !this.keypadDisplay) return;
      if (/^[0-9]$/.test(event.key)) {
        event.preventDefault();
        this.keypadInput(event.key);
      } else if (event.key === 'Backspace') {
        event.preventDefault();
        this.keypadValue = this.keypadValue.slice(0, -1);
        this.keypadDisplay.textContent = this.keypadValue.padEnd(4, '_').slice(0, 6);
      } else if (event.key === 'Enter') {
        event.preventDefault();
        this.callbacks.keypadSubmit(this.keypadValue);
      } else if (event.key === '*') {
        event.preventDefault();
        this.keypadInput('*');
      } else if (event.key === '#') {
        event.preventDefault();
        this.keypadInput('#');
      }
    };
    window.addEventListener('keydown', this.keypadKeyHandler);
    const actions = el('div', 'fr-keypad-actions');
    const clear = el('button', 'fr-panel-button', 'CLEAR');
    clear.type = 'button';
    clear.addEventListener('click', () => {
      this.keypadValue = '';
      display.textContent = '____';
    });
    const submit = el('button', 'fr-panel-button primary', 'ENTER');
    submit.type = 'button';
    submit.addEventListener('click', () => this.callbacks.keypadSubmit(this.keypadValue));
    actions.append(clear, submit);
    this.modalBody.append(display, pad, error, actions);
  }

  keypadResult(message: string | null): void {
    if (this.keypadError) this.keypadError.textContent = message ?? '';
    if (!message) this.closeModal();
  }

  private keypadInput(digit: string): void {
    if (!this.keypadDisplay) return;
    if (digit === '*') {
      this.keypadValue = '';
    } else if (digit === '#') {
      this.callbacks.keypadSubmit(this.keypadValue);
      return;
    } else if (this.keypadValue.length < 6) {
      this.keypadValue += digit;
    }
    this.keypadDisplay.textContent = this.keypadValue.padEnd(4, '_').slice(0, 6);
    if (this.keypadError) this.keypadError.textContent = '';
  }

  private detachKeypadKeys(): void {
    if (this.keypadKeyHandler) window.removeEventListener('keydown', this.keypadKeyHandler);
    this.keypadKeyHandler = null;
  }

  showChoices(options: ChoiceOption[]): void {
    this.detachKeypadKeys();
    this.modalOpen = true;
    this.modal.hidden = false;
    this.modalClose.hidden = true;
    this.modalKicker.textContent = 'THE FINAL DECISION';
    this.modalTitle.textContent = 'WHAT DO YOU LEAVE BEHIND?';
    this.modalBody.replaceChildren();
    this.modalBody.appendChild(
      el(
        'p',
        'fr-doc-paragraph',
        'The emergency exit is open. The archive is still running. Whatever you do now will be the version of this story that survives.',
      ),
    );
    const list = el('div', 'fr-choice-list');
    for (const option of options) {
      const button = el('button', `fr-choice ${option.disabled ? 'disabled' : ''}`.trim());
      button.type = 'button';
      button.disabled = Boolean(option.disabled);
      button.append(el('strong', '', option.title), el('span', '', option.detail));
      button.addEventListener('click', () => this.callbacks.endingChoice(option.id));
      list.appendChild(button);
    }
    this.modalBody.appendChild(list);
  }

  showEnding(ending: EndingPresentation): void {
    this.detachKeypadKeys();
    this.modalOpen = true;
    this.modal.hidden = false;
    this.modal.dataset.ending = ending.id;
    this.modalClose.hidden = true;
    this.modalKicker.textContent = 'THE AFTERMATH';
    this.modalTitle.textContent = ending.title;
    this.modalBody.replaceChildren();
    this.modalBody.appendChild(el('p', 'fr-ending-subtitle', ending.subtitle));
    for (const paragraph of ending.paragraphs) this.modalBody.appendChild(el('p', 'fr-doc-paragraph', paragraph));
    if (ending.stats.length > 0) {
      const stats = el('div', 'fr-ending-stats');
      for (const stat of ending.stats) stats.appendChild(el('span', '', stat));
      this.modalBody.appendChild(stats);
    }
    const actions = el('div', 'fr-panel-buttons');
    const replay = el('button', 'fr-panel-button primary', 'REPLAY THE AFTERMATH');
    replay.type = 'button';
    replay.addEventListener('click', () => this.callbacks.endingClose());
    const menu = el('button', 'fr-panel-button', 'RETURN TO MENU');
    menu.type = 'button';
    menu.addEventListener('click', () => this.callbacks.exit());
    actions.append(replay, menu);
    this.modalBody.appendChild(actions);
  }

  closeModal(): void {
    this.detachKeypadKeys();
    this.modalOpen = false;
    this.modal.hidden = true;
    this.modalBody.replaceChildren();
    this.keypadDisplay = null;
    this.keypadError = null;
  }

  isModalOpen(): boolean {
    return this.modalOpen;
  }

  showDeath(title: string, text: string, onRetry: () => void): void {
    this.detachKeypadKeys();
    this.modalOpen = true;
    this.modal.hidden = false;
    this.modalClose.hidden = true;
    this.modalKicker.textContent = 'SIGNAL LOST';
    this.modalTitle.textContent = title;
    this.modalBody.replaceChildren();
    this.modalBody.appendChild(el('p', 'fr-doc-paragraph', text));
    const actions = el('div', 'fr-panel-buttons');
    const retry = el('button', 'fr-panel-button primary', 'RETURN TO CHECKPOINT');
    retry.type = 'button';
    retry.addEventListener('click', onRetry);
    actions.appendChild(retry);
    this.modalBody.appendChild(actions);
  }

  setFade(amount: number): void {
    this.fade.style.opacity = String(Math.max(0, Math.min(1, amount)));
  }

  setEndingBeat(active: boolean, id?: EndingId): void {
    this.root.classList.toggle('ending-beat', active);
    if (id) this.root.dataset.ending = id;
  }

  showLoading(title: string, subtitle: string): void {
    this.loading.hidden = false;
    this.loadingTitle.textContent = title;
    this.loadingSub.textContent = subtitle;
    this.loading.classList.add('show');
  }

  hideLoading(): void {
    this.loading.classList.remove('show');
    this.loading.hidden = true;
  }

  dispose(): void {
    this.detachKeypadKeys();
    if (this.toastTimer) window.clearTimeout(this.toastTimer);
    window.removeEventListener('orientationchange', this.updatePortrait);
    window.removeEventListener('resize', this.updatePortrait);
    this.root.remove();
  }
}

function formatSetting(value: number): string {
  return `${Math.round(value * 100)}%`;
}
