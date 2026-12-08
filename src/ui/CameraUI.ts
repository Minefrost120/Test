import type { CameraId } from '../game/types';
import type { InputManager } from '../game/InputManager';
import type { SecurityCameraManager } from '../cameras/SecurityCameraManager';
import { CameraMap } from '../cameras/CameraMap';
import { Screen, button, h } from './Screen';

/**
 * Tablet chrome: camera directory, clickable floor plan, signal diagnostics and
 * the keyboard/pointer hints. The live feed itself is the 3D tablet surface, so
 * this layer deliberately leaves the center of the screen clear.
 */
interface CameraCycleCallbacks {
  next: () => void;
  prev: () => void;
  close: () => void;
}

export class CameraUI extends Screen {
  private cameras: SecurityCameraManager;
  private list = h('div', 'cam-list');
  private map: CameraMap;
  private mapHost = h('div', 'cam-map-host');
  private signalText = h('p', 'cam-signal-text');
  private selectedLabel = h('p', 'cam-selected-label');
  private obstruction = h('div', 'cam-obstruction');
  private powerReadout = h('span', 'cam-power', 'PWR 100%');
  private buttons = new Map<CameraId, HTMLButtonElement>();
  private onSelect: (id: CameraId) => void;
  private footerTablet = h('span');
  private footerCycle = h('span');

  constructor(
    parent: HTMLElement,
    cameras: SecurityCameraManager,
    onSelect: (id: CameraId) => void,
    private readonly input: InputManager,
    private readonly cycle?: CameraCycleCallbacks,
  ) {
    super(parent, 'camera-screen');
    this.cameras = cameras;
    this.onSelect = onSelect;
    const shell = h('div', 'cam-shell');
    const head = h('header', 'cam-head');
    head.appendChild(h('span', 'cam-network', 'STARLIGHT SECURITY NETWORK'));
    head.appendChild(h('span', 'cam-head-sub', 'LIVE FEED / ANALOG UPLINK'));
    head.appendChild(this.powerReadout);
    head.appendChild(h('span', 'cam-clock', 'REC \u25cf'));
    const close = button('CLOSE TABLET', 'cam-close', () => this.cycle?.close());
    close.setAttribute('aria-label', 'Close security tablet');
    head.appendChild(close);
    shell.appendChild(head);

    const layout = h('div', 'cam-layout');
    const left = h('aside', 'cam-directory');
    left.appendChild(h('p', 'cam-panel-title', 'CAMERA DIRECTORY'));
    for (const id of cameras.getIds()) {
      const button = h('button', 'cam-item') as HTMLButtonElement;
      button.type = 'button';
      button.dataset.camera = id;
      button.appendChild(h('span', 'cam-item-number', id.slice(3)));
      button.appendChild(h('span', 'cam-item-name', cameras.getCameraLabel(id)));
      button.appendChild(h('span', 'cam-item-dot', '\u25cf'));
      button.addEventListener('click', () => this.onSelect(id));
      this.list.appendChild(button);
      this.buttons.set(id, button);
    }
    left.appendChild(this.list);
    const leftNote = h(
      'p',
      'cam-note',
      'KITCHEN FEED IS OBSTRUCTED. LISTEN FOR ACTIVITY. VENT FEEDS ARE INSIDE THE CEILING DUCTS \u00b7 CAM 12\u201314.',
    );
    left.appendChild(leftNote);
    layout.appendChild(left);

    const right = h('aside', 'cam-right');
    this.map = new CameraMap((id) => this.onSelect(id));
    this.mapHost.appendChild(this.map.element);
    right.appendChild(this.mapHost);
    const status = h('div', 'cam-status');
    status.appendChild(h('p', 'cam-panel-title', 'SIGNAL STATUS'));
    this.selectedLabel.className = 'cam-selected-label';
    this.signalText.className = 'cam-signal-text';
    status.append(this.selectedLabel, this.signalText);
    this.obstruction.className = 'cam-obstruction';
    this.obstruction.innerHTML = '';
    this.obstruction.appendChild(h('strong', '', 'SIGNAL OBSTRUCTED'));
    this.obstruction.appendChild(h('span', '', 'KITCHEN CAMERA OFFLINE \u00b7 AUDIO ONLY'));
    status.appendChild(this.obstruction);
    right.appendChild(status);
    layout.appendChild(right);
    shell.appendChild(layout);

    const footer = h('footer', 'cam-footer');
    const previous = button('PREV', 'cam-cycle', () => this.cycle?.prev());
    previous.setAttribute('aria-label', 'Previous camera');
    const next = button('NEXT', 'cam-cycle', () => this.cycle?.next());
    next.setAttribute('aria-label', 'Next camera');
    footer.append(previous, this.footerTablet, this.footerCycle, next);
    footer.appendChild(h('span', '', 'CLICK A ROOM ON THE PLAN'));
    shell.appendChild(footer);
    this.root.appendChild(shell);
    this.refreshBindings();
  }

  refreshBindings(): void {
    const touch = this.input.isTouchDevice();
    this.footerTablet.textContent = touch
      ? 'TABLET CONTROL \u00b7 CLOSE'
      : `${this.input.label('tablet')} \u00b7 CLOSE TABLET`;
    this.footerCycle.textContent = touch
      ? 'TAP A CAMERA OR USE PREV / NEXT'
      : `${this.input.label('prevCamera')} / ${this.input.label('nextCamera')} OR SCROLL \u00b7 CYCLE CAMERAS`;
  }

  update(selected: CameraId, tabletOpen: boolean): void {
    const signal = this.cameras.getSignalStatus(selected);
    for (const [id, button] of this.buttons) {
      button.classList.toggle('selected', id === selected);
      button.classList.toggle('sabotaged', this.cameras.isBeingSabotaged(id));
    }
    this.map.setSelected(selected);
    this.selectedLabel.textContent = this.cameras.getCameraName(selected);
    const vent = selected === 'CAM12' || selected === 'CAM13' || selected === 'CAM14';
    const status =
      signal === 'clear'
        ? vent
          ? 'DUCT FEED \u00b7 INTERNAL SURVEILLANCE'
          : 'SIGNAL CLEAR \u00b7 RECORDING'
        : signal === 'switching'
          ? 'SYNCING FEED\u2026'
          : signal === 'sabotaged'
            ? 'SIGNAL INTERFERENCE'
            : 'FEED OBSTRUCTED';
    this.signalText.textContent = status;
    this.signalText.className = `cam-signal-text ${signal}`;
    this.obstruction.classList.toggle('visible', signal === 'obstructed');
    this.root.classList.toggle('visible', tabletOpen);
    this.root.classList.toggle('is-visible', tabletOpen);
    document.body.classList.toggle('camera-open', tabletOpen);
  }

  setPower(power: number): void {
    this.powerReadout.textContent = `PWR ${Math.max(0, Math.round(power))}%`;
    this.powerReadout.classList.toggle('low', power <= 25);
  }

  protected onShow(): void {
    this.root.classList.add('visible');
  }

  protected onHide(): void {
    this.root.classList.remove('visible');
    document.body.classList.remove('camera-open');
  }
}
