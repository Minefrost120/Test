import type { MaterialLibrary } from '../world/Materials';
import { MaterialLibrary as Materials } from '../world/Materials';
import { TextureFactory } from '../world/TextureFactory';
import { GAME_CONFIG } from './GameConfig';

/**
 * Owns the generated texture/material libraries and reports boot progress so
 * the loading screen can show real work rather than a fake timer.
 */
export class AssetManager {
  readonly textures = new TextureFactory();
  materials: MaterialLibrary | null = null;
  progress = 0;
  bootWarning: string | null = null;

  async boot(onProgress?: (progress: number, label: string) => void): Promise<void> {
    const steps: { label: string; run: () => void }[] = [
      {
        label: 'Reading the building plans\u2026',
        run: () => {
          this.textures.buildBaseSet();
        },
      },
      {
        label: 'Staining the walls\u2026',
        run: () => this.textures.buildDetailSet(),
      },
      {
        label: 'Wiring the lights\u2026',
        run: () => {
          this.materials = new Materials(this.textures);
        },
      },
    ];
    for (let index = 0; index < steps.length; index += 1) {
      onProgress?.(index / steps.length, steps[index].label);
      // Yield to the browser so the boot screen can paint.
      await new Promise((resolve) => window.setTimeout(resolve, 16));
      try {
        steps[index].run();
      } catch (error) {
        this.bootWarning = `${steps[index].label.replace(/\u2026$/, '')} failed; using fallback materials.`;
        console.warn('[assets]', error);
        this.materials = this.materials ?? new Materials(this.textures);
      }
    }
    this.progress = 1;
    onProgress?.(1, `${GAME_CONFIG.restaurant} online.`);
  }

  dispose(): void {
    this.materials?.dispose();
    this.textures.dispose();
    this.materials = null;
    this.progress = 0;
  }
}
