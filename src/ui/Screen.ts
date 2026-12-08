/**
 * Minimal DOM screen base. UI screens are plain TypeScript so the game has no
 * framework runtime dependency beyond the required zustand state store.
 */
export class Screen {
  readonly root: HTMLDivElement;

  constructor(
    parent: HTMLElement,
    className: string,
  ) {
    this.root = document.createElement('div');
    this.root.className = `screen ${className}`;
    this.root.setAttribute('aria-hidden', 'true');
    parent.appendChild(this.root);
  }

  show(): void {
    this.root.classList.add('is-visible');
    this.root.setAttribute('aria-hidden', 'false');
    this.onShow();
  }

  hide(): void {
    this.root.classList.remove('is-visible');
    this.root.setAttribute('aria-hidden', 'true');
    this.onHide();
  }

  get isVisible(): boolean {
    return this.root.classList.contains('is-visible');
  }

  protected onShow(): void {
    /* override */
  }

  protected onHide(): void {
    /* override */
  }
}

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

export function button(
  label: string,
  className: string,
  onClick: () => void,
): HTMLButtonElement {
  const element = h('button', `ui-button ${className}`, label);
  element.type = 'button';
  element.addEventListener('click', (event) => {
    event.preventDefault();
    onClick();
    // Do not leave a focused button swallowing Space/Enter during gameplay.
    element.blur();
  });
  return element;
}

export function setText(element: Element, text: string): void {
  if (element.textContent !== text) element.textContent = text;
}

export function formatMoney(value: number): string {
  return `$${value.toFixed(2)}`;
}

export function pad(value: number, length = 2): string {
  return String(value).padStart(length, '0');
}
