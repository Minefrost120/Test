import { afterAll, describe, expect, it } from 'vitest';
import { CameraEffects } from '../cameras/CameraEffects';

const effects = new CameraEffects();

afterAll(() => effects.dispose());

describe('CameraEffects', () => {
  it('samples the render target upright, with no vertical UV flip', () => {
    const vertex = effects.material.vertexShader;
    expect(vertex).toContain('vUv = uv;');
    expect(vertex).not.toContain('1.0 - uv.y');
  });
});
