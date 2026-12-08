/**
 * Full-screen analog static, used for transitions, jumpscare impact and the
 * power-out sequence. It is a low-resolution canvas scaled up by CSS so the
 * cost stays negligible even while the renderer is working hard.
 */
export class StaticEffect {
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private level = 0;
  private decay = 0;
  private drawWidth = 160;
  private drawHeight = 90;
  private image: ImageData;
  private tick = 0;

  constructor(container: HTMLElement) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.drawWidth;
    this.canvas.height = this.drawHeight;
    this.canvas.className = 'fx-static';
    this.canvas.setAttribute('aria-hidden', 'true');
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas unavailable');
    this.ctx = ctx;
    this.image = ctx.createImageData(this.drawWidth, this.drawHeight);
    this.canvas.style.opacity = '0';
    container.appendChild(this.canvas);
  }

  flash(level = 0.8, decayPerSecond = 0.55): void {
    this.level = Math.max(this.level, level);
    this.decay = decayPerSecond;
  }

  setLevel(level: number): void {
    this.level = Math.max(0, Math.min(1, level));
  }

  update(dt: number): void {
    if (this.level <= 0.002) {
      if (this.canvas.style.opacity !== '0') this.canvas.style.opacity = '0';
      return;
    }
    this.level = Math.max(0, this.level - dt * this.decay);
    this.canvas.style.opacity = String(Math.min(1, this.level));
    this.tick += 1;
    const data = this.image.data;
    for (let i = 0; i < data.length; i += 4) {
      const value = Math.random() * 255;
      data[i] = value;
      data[i + 1] = value;
      data[i + 2] = value;
      data[i + 3] = 255;
    }
    this.ctx.putImageData(this.image, 0, 0);
    // Horizontal tracking tear, occasionally.
    if (this.tick % 11 === 0) {
      this.ctx.fillStyle = 'rgba(255,255,255,0.18)';
      this.ctx.fillRect(0, Math.random() * this.drawHeight, this.drawWidth, 1 + Math.random() * 2);
    }
  }

  dispose(): void {
    this.canvas.remove();
  }
}
