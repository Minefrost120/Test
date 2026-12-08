import type { EnemyRuntimeSnapshot } from '../game/types';

/**
 * Development-only telemetry. Game instantiates this exclusively behind
 * import.meta.env.DEV, and the F3 shortcut toggles it. It never exists in a
 * production build.
 */
export class DebugOverlay {
  readonly element: HTMLDivElement;
  private visible = false;
  private text = document.createElement('pre');
  private lines: string[] = [];

  constructor(parent: HTMLElement) {
    this.element = document.createElement('div');
    this.element.className = 'debug-overlay';
    this.element.setAttribute('aria-hidden', 'true');
    this.text.className = 'debug-text';
    this.element.appendChild(this.text);
    parent.appendChild(this.element);
  }

  toggle(): boolean {
    this.visible = !this.visible;
    this.element.classList.toggle('visible', this.visible);
    this.element.setAttribute('aria-hidden', String(!this.visible));
    return this.visible;
  }

  isVisible(): boolean {
    return this.visible;
  }

  update(params: {
    fps: number;
    night: number;
    mode: string;
    hour: string;
    phase: string;
    power: number;
    drain: number;
    usage: number;
    tabletOpen: boolean;
    doorLeft: string;
    doorRight: string;
    enemies: EnemyRuntimeSnapshot[];
    extra?: string;
  }): void {
    if (!this.visible) return;
    const lines: string[] = [
      `FPS        ${params.fps.toFixed(0)}`,
      `PHASE      ${params.phase}`,
      `SHIFT      ${params.mode} / NIGHT ${params.night}`,
      `CLOCK      ${params.hour}`,
      `POWER      ${params.power.toFixed(2)}%  DRAIN ${params.drain.toFixed(3)}%/s  USAGE ${params.usage}`,
      `TABLET     ${params.tabletOpen ? 'OPEN' : 'CLOSED'}`,
      `DOORS      L:${params.doorLeft}  R:${params.doorRight}`,
      '',
      'ENEMIES',
    ];
    for (const enemy of params.enemies) {
      lines.push(
        `  ${enemy.id.padEnd(8)} ${enemy.state.padEnd(11)} ${enemy.room.padEnd(11)} ` +
          `AI ${String(enemy.aggression).padStart(2)} CD ${enemy.cooldown.toFixed(1).padStart(4)} ` +
          `ATK ${(enemy.attackProgress * 100).toFixed(0).padStart(3)}%` +
          (enemy.meter !== undefined ? ` METER ${enemy.meter.toFixed(0)}` : ''),
      );
    }
    if (params.extra) lines.push('', params.extra);
    this.lines = lines;
    this.text.textContent = lines.join('\n');
  }

  getText(): string {
    return this.lines.join('\n');
  }

  dispose(): void {
    this.element.remove();
    this.lines = [];
  }
}
