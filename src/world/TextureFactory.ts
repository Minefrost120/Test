import * as THREE from 'three';

type Rng = () => number;

function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hex(value: string): string {
  return value;
}

/**
 * Procedural texture library. All art is generated from noise, brush strokes and
 * simple geometry, so the game ships without a single third-party image.
 */
export class TextureFactory {
  private cache = new Map<string, THREE.Texture>();
  private disposables: THREE.Texture[] = [];

  private canvas(size = 512): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas unavailable');
    return { canvas, ctx };
  }

  private finalize(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.Texture {
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeatX, repeatY);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    texture.needsUpdate = true;
    this.disposables.push(texture);
    return texture;
  }

  buildBaseSet(): void {
    this.wall('cream');
    this.wall('teal');
    this.wall('hall');
    this.tiles('cream', '#6b675e', 'kitchen');
    this.carpet('dining');
    this.carpet('arcade');
    this.carpet('office');
    this.concrete();
    this.ceiling();
    this.metal('steel');
    this.metal('rust');
    this.wood('desk');
  }

  buildDetailSet(): void {
    this.wood('stage');
    this.fabric('curtain');
    this.fabric('tablecloth');
    this.hazard();
    this.poster('star', 'STARLIGHT FAMILY DINER', 'OPEN LATE \u00b7 ALL ARE WELCOME');
    this.poster('safety', 'SAFETY FIRST', 'NEVER BLOCK THE EMERGENCY EXITS');
    this.poster('hiring', 'NOW HIRING', 'NIGHT SHIFT \u00b7 APPLY WITHIN');
    this.poster('missing', 'HAVE YOU SEEN US?', 'STARLIGHT CHARACTERS \u00b7 1987');
    this.screen('monitor');
    this.screen('arcade');
    this.screen('terminal');
    this.neon('STARLIGHT', '#ffb347');
  }

  wall(variant: 'cream' | 'teal' | 'hall'): THREE.Texture {
    const key = `wall-${variant}`;
    const cached = this.cache.get(key);
    if (cached) return cached;
    const { canvas, ctx } = this.canvas(512);
    const rand = mulberry32(variant === 'cream' ? 101 : variant === 'teal' ? 202 : 303);
    const base =
      variant === 'cream' ? '#b9ac93' : variant === 'teal' ? '#5c7d78' : '#8f958c';
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 512, 512);
    // Mottled paint layers
    for (let i = 0; i < 260; i += 1) {
      const x = rand() * 512;
      const y = rand() * 512;
      const r = 8 + rand() * 90;
      const shade = Math.floor(rand() * 40) - 20;
      ctx.fillStyle = `rgba(${shade > 0 ? 255 : 0},${shade > 0 ? 245 : 5},${shade > 0 ? 225 : 10},${0.012 + rand() * 0.03})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Vertical damp streaks
    for (let i = 0; i < 14; i += 1) {
      const x = rand() * 512;
      const gradient = ctx.createLinearGradient(x, 0, x + rand() * 24, 512);
      gradient.addColorStop(0, 'rgba(26,22,16,0.14)');
      gradient.addColorStop(0.5, 'rgba(26,22,16,0.04)');
      gradient.addColorStop(1, 'rgba(12,10,8,0.16)');
      ctx.fillStyle = gradient;
      ctx.fillRect(x, rand() * 80, 2 + rand() * 9, 220 + rand() * 260);
    }
    // Scuffs near the bottom
    for (let i = 0; i < 120; i += 1) {
      const x = rand() * 512;
      const y = 380 + rand() * 132;
      ctx.strokeStyle = `rgba(20,16,12,${0.04 + rand() * 0.16})`;
      ctx.lineWidth = 0.5 + rand() * 1.8;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + rand() * 40 - 20, y + rand() * 8);
      ctx.stroke();
    }
    // A tucked-away stain that reads as age, not gore.
    ctx.fillStyle = 'rgba(52,38,22,0.12)';
    ctx.beginPath();
    ctx.ellipse(120 + rand() * 260, 300 + rand() * 160, 44, 22, rand(), 0, Math.PI * 2);
    ctx.fill();
    const texture = this.finalize(canvas, 2, 2);
    this.cache.set(key, texture);
    return texture;
  }

  tiles(style: 'cream' | 'kitchen' | 'bathroom', grout: string, seedTag: string): THREE.Texture {
    const key = `tile-${style}-${seedTag}`;
    const cached = this.cache.get(key);
    if (cached) return cached;
    const { canvas, ctx } = this.canvas(512);
    const rand = mulberry32(seedTag.length * 91 + 17);
    ctx.fillStyle = grout;
    ctx.fillRect(0, 0, 512, 512);
    const tile = 64;
    const base = style === 'cream' ? [206, 196, 176] : style === 'kitchen' ? [176, 170, 152] : [148, 156, 154];
    for (let y = 0; y < 512; y += tile) {
      for (let x = 0; x < 512; x += tile) {
        const shift = Math.floor(rand() * 18) - 9;
        const dirt = rand() * 0.16;
        const r = Math.max(0, Math.min(255, base[0] + shift - dirt * 60));
        const g = Math.max(0, Math.min(255, base[1] + shift - dirt * 60));
        const b = Math.max(0, Math.min(255, base[2] + shift - dirt * 55));
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
        ctx.fillStyle = `rgba(255,255,250,${0.02 + rand() * 0.03})`;
        ctx.fillRect(x + 5, y + 5, tile - 12, 3);
      }
    }
    // Grime in the grout and a few cracks.
    for (let i = 0; i < 70; i += 1) {
      const x = rand() * 512;
      const y = rand() * 512;
      ctx.fillStyle = `rgba(40,34,24,${0.05 + rand() * 0.12})`;
      ctx.beginPath();
      ctx.arc(x, y, 2 + rand() * 16, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 5; i += 1) {
      let x = rand() * 512;
      let y = rand() * 512;
      ctx.strokeStyle = `rgba(30,26,22,${0.25 + rand() * 0.3})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let step = 0; step < 8; step += 1) {
        x += rand() * 26 - 13;
        y += rand() * 22;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(46,34,20,0.12)';
    ctx.beginPath();
    ctx.ellipse(120, 400, 110, 60, 0.2, 0, Math.PI * 2);
    ctx.fill();
    const texture = this.finalize(canvas, 1, 1);
    this.cache.set(key, texture);
    return texture;
  }

  carpet(theme: 'dining' | 'arcade' | 'office'): THREE.Texture {
    const key = `carpet-${theme}`;
    const cached = this.cache.get(key);
    if (cached) return cached;
    const { canvas, ctx } = this.canvas(512);
    const rand = mulberry32(theme === 'dining' ? 707 : theme === 'arcade' ? 808 : 909);
    const base = theme === 'dining' ? [82, 44, 44] : theme === 'arcade' ? [43, 44, 72] : [58, 55, 47];
    ctx.fillStyle = `rgb(${base.join(',')})`;
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 12000; i += 1) {
      const x = rand() * 512;
      const y = rand() * 512;
      const shade = rand() > 0.5 ? 255 : 0;
      ctx.fillStyle = `rgba(${shade},${shade},${shade},${rand() * 0.045})`;
      ctx.fillRect(x, y, 1 + rand() * 2, 1);
    }
    // Faded geometric motif
    ctx.strokeStyle = 'rgba(210,170,110,0.09)';
    ctx.lineWidth = 6;
    for (let x = 0; x < 512; x += 128) {
      for (let y = 0; y < 512; y += 128) {
        ctx.strokeRect(x + 20, y + 20, 88, 88);
      }
    }
    for (let i = 0; i < 14; i += 1) {
      ctx.fillStyle = `rgba(20,14,10,${0.05 + rand() * 0.12})`;
      ctx.beginPath();
      ctx.ellipse(rand() * 512, rand() * 512, 20 + rand() * 70, 12 + rand() * 40, rand() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    const texture = this.finalize(canvas, 1, 1);
    this.cache.set(key, texture);
    return texture;
  }

  concrete(): THREE.Texture {
    const cached = this.cache.get('concrete');
    if (cached) return cached;
    const { canvas, ctx } = this.canvas(512);
    const rand = mulberry32(4444);
    ctx.fillStyle = '#585a55';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 24000; i += 1) {
      const shade = rand() > 0.5 ? 230 : 10;
      ctx.fillStyle = `rgba(${shade},${shade},${shade},${rand() * 0.05})`;
      ctx.fillRect(rand() * 512, rand() * 512, 1 + rand() * 2, 1 + rand() * 2);
    }
    for (let i = 0; i < 18; i += 1) {
      ctx.strokeStyle = `rgba(20,22,20,${0.08 + rand() * 0.18})`;
      ctx.lineWidth = 1 + rand();
      let x = rand() * 512;
      let y = rand() * 512;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let step = 0; step < 6; step += 1) {
        x += rand() * 40 - 20;
        y += rand() * 30 - 10;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    const texture = this.finalize(canvas, 1, 1);
    this.cache.set('concrete', texture);
    return texture;
  }

  ceiling(): THREE.Texture {
    const cached = this.cache.get('ceiling');
    if (cached) return cached;
    const { canvas, ctx } = this.canvas(512);
    const rand = mulberry32(1212);
    ctx.fillStyle = '#8e8a7c';
    ctx.fillRect(0, 0, 512, 512);
    for (let x = 0; x < 512; x += 128) {
      for (let y = 0; y < 512; y += 128) {
        ctx.fillStyle = `rgba(${rand() > 0.5 ? 225 : 40},${rand() > 0.5 ? 220 : 44},${180},0.04)`;
        ctx.fillRect(x + 3, y + 3, 122, 122);
      }
    }
    // Water stain rings
    for (let i = 0; i < 5; i += 1) {
      const x = rand() * 512;
      const y = rand() * 512;
      for (let ring = 0; ring < 4; ring += 1) {
        ctx.strokeStyle = `rgba(80,60,30,${0.08 - ring * 0.015})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(x, y, 24 + ring * 16, 14 + ring * 11, 0.4, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = 'rgba(30,30,26,0.35)';
    ctx.lineWidth = 2;
    for (let x = 0; x <= 512; x += 128) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }
    for (let y = 0; y <= 512; y += 128) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    const texture = this.finalize(canvas, 1, 1);
    this.cache.set('ceiling', texture);
    return texture;
  }

  metal(variant: 'steel' | 'rust'): THREE.Texture {
    const key = `metal-${variant}`;
    const cached = this.cache.get(key);
    if (cached) return cached;
    const { canvas, ctx } = this.canvas(512);
    const rand = mulberry32(variant === 'steel' ? 5151 : 6262);
    ctx.fillStyle = variant === 'steel' ? '#787c7e' : '#6a5347';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 900; i += 1) {
      const y = rand() * 512;
      ctx.strokeStyle = `rgba(${rand() > 0.5 ? 235 : 20},${rand() > 0.5 ? 235 : 24},${rand() > 0.5 ? 240 : 22},${0.02 + rand() * 0.07})`;
      ctx.lineWidth = 0.5 + rand();
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y + rand() * 2 - 1);
      ctx.stroke();
    }
    if (variant === 'rust') {
      for (let i = 0; i < 22; i += 1) {
        const x = rand() * 512;
        const y = rand() * 512;
        const r = 6 + rand() * 34;
        const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
        gradient.addColorStop(0, 'rgba(122,58,24,0.75)');
        gradient.addColorStop(0.7, 'rgba(92,46,22,0.45)');
        gradient.addColorStop(1, 'rgba(60,34,18,0)');
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Rivets
    for (let x = 32; x < 512; x += 96) {
      for (let y = 32; y < 512; y += 96) {
        ctx.fillStyle = 'rgba(15,15,16,0.35)';
        ctx.beginPath();
        ctx.arc(x + rand() * 3, y + rand() * 3, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(220,220,210,0.12)';
        ctx.beginPath();
        ctx.arc(x - 1, y - 1, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const texture = this.finalize(canvas, variant === 'steel' ? 3 : 2, variant === 'steel' ? 3 : 2);
    this.cache.set(key, texture);
    return texture;
  }

  wood(variant: 'desk' | 'stage'): THREE.Texture {
    const key = `wood-${variant}`;
    const cached = this.cache.get(key);
    if (cached) return cached;
    const { canvas, ctx } = this.canvas(512);
    const rand = mulberry32(variant === 'desk' ? 7373 : 7474);
    const base = variant === 'desk' ? [86, 60, 39] : [108, 78, 52];
    ctx.fillStyle = `rgb(${base.join(',')})`;
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 90; i += 1) {
      const y = rand() * 512;
      const height = 1 + rand() * 7;
      ctx.fillStyle = `rgba(${rand() > 0.5 ? 40 : 170},${rand() > 0.5 ? 26 : 135},${rand() > 0.5 ? 14 : 96},${0.04 + rand() * 0.09})`;
      ctx.beginPath();
      for (let x = 0; x <= 512; x += 32) {
        ctx.lineTo(x, y + Math.sin(x * 0.02 + i) * 4);
        ctx.lineTo(x, y + Math.sin(x * 0.02 + i) * 4 + height);
      }
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(20,14,8,0.2)';
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.ellipse(rand() * 512, rand() * 512, 6, 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const texture = this.finalize(canvas, 2, 2);
    this.cache.set(key, texture);
    return texture;
  }

  fabric(kind: 'curtain' | 'tablecloth'): THREE.Texture {
    const key = `fabric-${kind}`;
    const cached = this.cache.get(key);
    if (cached) return cached;
    const { canvas, ctx } = this.canvas(256);
    const rand = mulberry32(kind === 'curtain' ? 811 : 812);
    ctx.fillStyle = kind === 'curtain' ? '#5c1f1f' : '#7a2a2a';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5000; i += 1) {
      ctx.fillStyle = `rgba(255,255,255,${rand() * 0.025})`;
      ctx.fillRect(rand() * 256, rand() * 256, 1, 1 + rand() * 3);
    }
    if (kind === 'tablecloth') {
      ctx.fillStyle = 'rgba(230,220,190,0.14)';
      for (let x = 0; x < 256; x += 32) ctx.fillRect(x, 0, 8, 256);
      for (let y = 0; y < 256; y += 32) ctx.fillRect(0, y, 256, 8);
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      for (let x = 0; x < 256; x += 24) ctx.fillRect(x, 0, 6, 256);
    }
    const texture = this.finalize(canvas, 3, 3);
    this.cache.set(key, texture);
    return texture;
  }

  hazard(): THREE.Texture {
    const cached = this.cache.get('hazard');
    if (cached) return cached;
    const { canvas, ctx } = this.canvas(256);
    ctx.fillStyle = '#1b1a16';
    ctx.fillRect(0, 0, 256, 256);
    ctx.save();
    ctx.translate(128, 128);
    ctx.rotate(-Math.PI / 4);
    ctx.fillStyle = '#c49a2a';
    for (let x = -260; x < 260; x += 64) ctx.fillRect(x, -260, 30, 520);
    ctx.restore();
    const rand = mulberry32(9191);
    for (let i = 0; i < 400; i += 1) {
      ctx.fillStyle = `rgba(0,0,0,${rand() * 0.2})`;
      ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
    }
    const texture = this.finalize(canvas, 4, 1);
    this.cache.set('hazard', texture);
    return texture;
  }

  poster(variant: 'star' | 'safety' | 'hiring' | 'missing', title: string, subtitle: string): THREE.Texture {
    const key = `poster-${variant}`;
    const cached = this.cache.get(key);
    if (cached) return cached;
    const width = 512;
    const height = 720;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas unavailable');
    const rand = mulberry32(variant.length * 313);
    const paper = variant === 'missing' ? '#cfc7ae' : '#e0d6b8';
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, width, height);
    // Aged paper surface
    for (let i = 0; i < 6000; i += 1) {
      ctx.fillStyle = `rgba(60,44,24,${rand() * 0.05})`;
      ctx.fillRect(rand() * width, rand() * height, 2, 2);
    }
    const accent = variant === 'missing' ? '#3a2a20' : variant === 'safety' ? '#b33a2b' : '#1f4a56';
    ctx.fillStyle = accent;
    ctx.fillRect(20, 20, width - 40, 8);
    ctx.fillRect(20, height - 28, width - 40, 8);
    ctx.fillStyle = '#1a1a17';
    ctx.textAlign = 'center';
    ctx.font = '600 20px "Courier New", monospace';
    ctx.fillText('STARLIGHT FAMILY DINER', width / 2, 78);
    ctx.font = '700 46px "Trebuchet MS", sans-serif';
    ctx.fillText(title, width / 2, 160, width - 70);
    ctx.font = '500 22px "Courier New", monospace';
    ctx.fillText(subtitle, width / 2, 208, width - 70);
    ctx.fillStyle = variant === 'missing' ? 'rgba(60,40,30,0.85)' : 'rgba(60,30,30,0.8)';
    if (variant === 'missing') {
      for (let i = 0; i < 4; i += 1) {
        const x = 90 + (i % 2) * 330;
        const y = 300 + Math.floor(i / 2) * 170;
        ctx.beginPath();
        ctx.arc(x + 40, y + 40, 44, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(x - 6, y + 90, 92, 60);
      }
      ctx.font = '600 18px "Courier New", monospace';
      ctx.fillText('IF FOUND, DO NOT APPROACH', width / 2, 600);
    } else if (variant === 'safety') {
      ctx.font = '700 120px "Trebuchet MS", sans-serif';
      ctx.fillText('!', width / 2, 380);
      ctx.font = '500 18px "Courier New", monospace';
      for (let line = 0; line < 5; line += 1) {
        ctx.fillText(
          ['KEEP AISLES CLEAR.', 'REPORT ODD NOISES.', 'NEVER LOCK THE STAGE.', 'CHECK DOORS AT 6 AM.', 'SMILE.'][line],
          width / 2,
          450 + line * 30,
        );
      }
    } else if (variant === 'hiring') {
      ctx.font = '700 80px "Trebuchet MS", sans-serif';
      ctx.fillText('NIGHTS', width / 2, 360);
      ctx.font = '500 20px "Courier New", monospace';
      ctx.fillText('FLEXIBLE HOURS \u00b7 QUIET WORKPLACE', width / 2, 420);
      ctx.fillText('APPLY AT THE FRONT COUNTER', width / 2, 452);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.strokeRect(120, 500, width - 240, 70);
      ctx.font = '600 20px "Courier New", monospace';
      ctx.fillText('ASK FOR MR. VOSS', width / 2, 545);
    } else {
      // Simple original mascot silhouettes
      ctx.fillStyle = 'rgba(50,40,30,0.75)';
      ctx.beginPath();
      ctx.arc(width / 2 - 90, 350, 52, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(width / 2 + 90, 350, 52, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(120,40,30,0.6)';
      ctx.beginPath();
      ctx.arc(width / 2, 330, 90, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(220,200,150,0.9)';
      ctx.beginPath();
      ctx.arc(width / 2 - 30, 315, 10, 0, Math.PI * 2);
      ctx.arc(width / 2 + 30, 315, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '600 20px "Courier New", monospace';
      ctx.fillStyle = '#241d16';
      ctx.fillText('FOUR FRIENDS. ONE STAGE. NO CURFEW.', width / 2, 500);
    }
    // Tape marks / torn corners
    ctx.fillStyle = 'rgba(220,205,160,0.65)';
    ctx.fillRect(0, 0, 60, 26);
    ctx.fillRect(width - 70, 0, 70, 26);
    ctx.fillStyle = 'rgba(40,30,20,0.25)';
    ctx.beginPath();
    ctx.moveTo(0, height);
    ctx.lineTo(48, height);
    ctx.lineTo(0, height - 60);
    ctx.fill();
    const texture = this.finalize(canvas);
    this.cache.set(key, texture);
    return texture;
  }

  screen(kind: 'monitor' | 'arcade' | 'terminal'): THREE.Texture {
    const key = `screen-${kind}`;
    const cached = this.cache.get(key);
    if (cached) return cached;
    const width = 512;
    const height = 320;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas unavailable');
    ctx.fillStyle = '#061210';
    ctx.fillRect(0, 0, width, height);
    const rand = mulberry32(kind === 'monitor' ? 616 : kind === 'arcade' ? 617 : 618);
    if (kind === 'arcade') {
      const colors = ['#ff5e3a', '#4be1a0', '#ffd24a', '#6aa6ff'];
      for (let i = 0; i < 16; i += 1) {
        ctx.fillStyle = colors[i % colors.length];
        ctx.globalAlpha = 0.55;
        ctx.fillRect(rand() * width, rand() * height, 20 + rand() * 80, 8 + rand() * 30);
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffd24a';
      ctx.font = '700 54px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('STAR', width / 2, 120);
      ctx.fillText('RUNNER', width / 2, 180);
      ctx.font = '500 20px "Courier New", monospace';
      ctx.fillText('INSERT COIN', width / 2, 250);
    } else if (kind === 'monitor') {
      ctx.fillStyle = '#7a3b26';
      ctx.font = '600 22px "Courier New", monospace';
      ctx.fillText('STARLIGHT SECURITY', 30, 42);
      ctx.fillStyle = '#9c8862';
      ctx.font = '400 16px "Courier New", monospace';
      for (let i = 0; i < 9; i += 1) {
        ctx.fillText(
          ['CAM 01 ....... OK', 'CAM 05 ....... OK', 'CAM 06 .......', 'DOOR L ... NORM', 'DOOR R ... NORM', 'POWER ... 100%', 'SHIFT ... OPEN', 'USER: NIGHT GUARD', '> _'][i],
          30,
          90 + i * 24,
        );
      }
      ctx.strokeStyle = 'rgba(190,160,110,0.2)';
      for (let y = 0; y < height; y += 3) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = '#4be1a0';
      ctx.font = '500 18px "Courier New", monospace';
      ctx.fillText('STARLIGHT OPERATIONS', 26, 40);
      const lines = [
        'OPENING CHECKLIST',
        '  STAGE LIGHTS ....... OK',
        '  KITCHEN ........... FAULT',
        '  CAMERA 11 .......... OK',
        '  STAFF DOOR ......... LOCKED',
        '  06:00 HANDOVER ..... PENDING',
      ];
      lines.forEach((line, index) => ctx.fillText(line, 26, 88 + index * 28));
    }
    // Scanlines + reflection
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (let y = 0; y < height; y += 4) ctx.fillRect(0, y, width, 2);
    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, 'rgba(255,255,255,0.05)');
    gradient.addColorStop(0.5, 'rgba(255,255,255,0.01)');
    gradient.addColorStop(1, 'rgba(255,255,255,0.06)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
    const texture = this.finalize(canvas);
    this.cache.set(key, texture);
    return texture;
  }

  neon(text: string, color: string): THREE.Texture {
    const key = `neon-${text}-${color}`;
    const cached = this.cache.get(key);
    if (cached) return cached;
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas unavailable');
    ctx.clearRect(0, 0, 1024, 256);
    ctx.textAlign = 'center';
    ctx.font = '700 116px "Trebuchet MS", sans-serif';
    ctx.shadowColor = color;
    ctx.shadowBlur = 34;
    ctx.fillStyle = color;
    ctx.fillText(text, 512, 150);
    ctx.shadowBlur = 12;
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '700 112px "Trebuchet MS", sans-serif';
    ctx.fillText(text, 512, 148);
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';
    const texture = this.finalize(canvas);
    this.cache.set(key, texture);
    return texture;
  }

  blank(): THREE.Texture {
    const cached = this.cache.get('blank');
    if (cached) return cached;
    const { canvas, ctx } = this.canvas(64);
    ctx.fillStyle = '#111111';
    ctx.fillRect(0, 0, 64, 64);
    const texture = this.finalize(canvas);
    this.cache.set('blank', texture);
    return texture;
  }

  get(key: string): THREE.Texture | undefined {
    return this.cache.get(key);
  }

  dispose(): void {
    for (const texture of this.disposables) texture.dispose();
    this.disposables = [];
    this.cache.clear();
  }

  // Unused param guard for readability of generated texture hex values.
  static readonly _hex = hex;
}
