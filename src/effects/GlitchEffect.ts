/**
 * RGB-split CSS glitch overlay plus a numeric intensity that the compositor
 * grain pass reads. Short bursts only; never a sustained strobe.
 */
export class GlitchEffect {
  readonly element: HTMLDivElement;
  private timeLeft = 0;
  private duration = 0;
  private strength = 0;

  constructor(container: HTMLElement) {
    this.element = document.createElement('div');
    this.element.className = 'fx-glitch';
    this.element.setAttribute('aria-hidden', 'true');
    container.appendChild(this.element);
  }

  trigger(strength = 0.8, duration = 0.45): void {
    this.strength = Math.max(this.strength, Math.min(1, strength));
    this.duration = Math.max(this.duration, duration);
    this.timeLeft = Math.max(this.timeLeft, duration);
    this.element.classList.add('active');
    this.element.style.setProperty('--glitch-strength', String(this.strength));
  }

  update(dt: number): void {
    if (this.timeLeft <= 0) return;
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.duration = 0;
      this.strength = 0;
      this.element.classList.remove('active');
    }
  }

  getIntensity(): number {
    if (this.timeLeft <= 0 || this.duration <= 0) return 0;
    return this.strength * Math.min(1, this.timeLeft / (this.duration * 0.65));
  }

  clear(): void {
    this.timeLeft = 0;
    this.duration = 0;
    this.strength = 0;
    this.element.classList.remove('active');
  }

  dispose(): void {
    this.element.remove();
  }
}
