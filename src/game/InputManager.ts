import { DEFAULT_BINDINGS, formatKey } from './GameConfig';
import type { ControlAction, GameSettings } from './types';

const ACTIONS: ControlAction[] = [
  'doorLeft',
  'doorRight',
  'lightLeft',
  'lightRight',
  'tablet',
  'ventSeal',
  'pause',
  'nextCamera',
  'prevCamera',
  'restart',
  'debug',
];

/**
 * Keyboard action mapping with rebinding support. Bindings are code-based
 * (KeyboardEvent.code) so remapping survives layout changes.
 */
export class InputManager {
  private bindings: Record<ControlAction, string> = { ...DEFAULT_BINDINGS };
  private down = new Set<string>();
  private handlers = new Map<ControlAction, Set<() => void>>();
  private captureHandler: ((code: string) => boolean) | null = null;
  private enabled = true;

  constructor() {
    window.addEventListener('keydown', this.onKeyDown, { capture: true });
    window.addEventListener('keyup', this.onKeyUp, { capture: true });
    window.addEventListener('blur', this.onBlur);
  }

  applySettings(settings: GameSettings): void {
    this.bindings = { ...DEFAULT_BINDINGS, ...settings.bindings };
  }

  getBindings(): Record<ControlAction, string> {
    return { ...this.bindings };
  }

  getBinding(action: ControlAction): string {
    return this.bindings[action];
  }

  /** True for phones/tablets and touch laptops; used for touch-first hints. */
  isTouchDevice(): boolean {
    if (typeof window === 'undefined') return false;
    const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    return coarse || (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0);
  }

  label(action: ControlAction): string {
    return formatKey(this.bindings[action]);
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.down.clear();
  }

  /** Used by the rebinding UI; return true to consume the key. */
  beginCapture(handler: (code: string) => boolean): void {
    this.captureHandler = handler;
  }

  endCapture(): void {
    this.captureHandler = null;
  }

  on(action: ControlAction, handler: () => void): () => void {
    let set = this.handlers.get(action);
    if (!set) {
      set = new Set();
      this.handlers.set(action, set);
    }
    set.add(handler);
    return () => set?.delete(handler);
  }

  isDown(action: ControlAction): boolean {
    return this.down.has(this.bindings[action]);
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKeyDown, { capture: true });
    window.removeEventListener('keyup', this.onKeyUp, { capture: true });
    window.removeEventListener('blur', this.onBlur);
    this.handlers.clear();
  }

  private fire(action: ControlAction): void {
    const set = this.handlers.get(action);
    if (!set) return;
    for (const handler of [...set]) {
      try {
        handler();
      } catch (error) {
        console.error('[input] handler failed', error);
      }
    }
  }

  private isTypingTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return (
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      target.isContentEditable
    );
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    // Rebinding must work even while gameplay input is disabled (pause/menu).
    if (this.captureHandler && !this.isTypingTarget(event.target)) {
      if (this.captureHandler(event.code)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
      return;
    }
    if (!this.enabled || this.isTypingTarget(event.target)) return;
    if (event.repeat) {
      // Held doors are toggled, not repeated.
      return;
    }
    this.down.add(event.code);
    for (const action of ACTIONS) {
      if (this.bindings[action] === event.code) {
        if (event.code === 'Space' || event.code === 'Tab' || event.code.startsWith('Arrow')) {
          event.preventDefault();
        }
        if (action === 'debug') {
          // Debug overlay is gated by the game layer, never by input alone.
          event.preventDefault();
        }
        this.fire(action);
      }
    }
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    this.down.delete(event.code);
  };

  private onBlur = (): void => {
    this.down.clear();
  };
}
