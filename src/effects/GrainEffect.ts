import * as THREE from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

/**
 * Final-frame cinematic grade: film grain, vignette, chromatic aberration,
 * exposure trim and a controlled glitch offset.
 */
export class GrainEffect {
  readonly pass: ShaderPass;
  private time = 0;

  constructor() {
    this.pass = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        uTime: { value: 0 },
        uGrain: { value: 0.03 },
        uVignette: { value: 0.55 },
        uAberration: { value: 0.0012 },
        uGlitch: { value: 0 },
        uBrightness: { value: 1 },
        uResolution: { value: new THREE.Vector2(1920, 1080) },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform sampler2D tDiffuse;
        uniform float uTime;
        uniform float uGrain;
        uniform float uVignette;
        uniform float uAberration;
        uniform float uGlitch;
        uniform float uBrightness;
        uniform vec2 uResolution;
        varying vec2 vUv;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
        }

        void main() {
          vec2 uv = vUv;
          float glitch = uGlitch;
          float tear = step(0.986 - glitch * 0.05, hash(vec2(floor(uv.y * 60.0), floor(uTime * 18.0))));
          uv.x += tear * (hash(vec2(uv.y, floor(uTime * 23.0))) - 0.5) * 0.02 * (0.4 + glitch);

          vec2 offset = vec2(uAberration + glitch * 0.004, 0.0);
          vec4 base = texture2D(tDiffuse, uv);
          vec3 color;
          color.r = texture2D(tDiffuse, uv + offset).r;
          color.g = base.g;
          color.b = texture2D(tDiffuse, uv - offset).b;

          color *= uBrightness;

          // Animated film grain (luma weighted, never pure white noise).
          float grain = hash(uv * uResolution + vec2(uTime * 61.3, uTime * 37.1)) - 0.5;
          color += grain * uGrain * (0.35 + 0.65 * (1.0 - base.r));

          // Vignette.
          float vignette = smoothstep(1.08, 0.26, length(uv - vec2(0.5)));
          color *= mix(1.0 - uVignette * 0.65, 1.0, vignette);

          // Gentle S-curve with a small shadow lift, so darkness keeps detail.
          color = (color - 0.5) * 1.03 + 0.507;

          gl_FragColor = vec4(max(color, vec3(0.0)), base.a);
        }
      `,
    });
  }

  setSize(width: number, height: number): void {
    this.pass.uniforms.uResolution.value.set(width, height);
  }

  update(dt: number): void {
    this.time += dt;
    this.pass.uniforms.uTime.value = this.time;
  }

  configure(options: { grain: number; aberration: number; vignette?: number; brightness?: number }): void {
    this.pass.uniforms.uGrain.value = options.grain;
    this.pass.uniforms.uAberration.value = options.aberration;
    if (options.vignette !== undefined) this.pass.uniforms.uVignette.value = options.vignette;
    if (options.brightness !== undefined) this.pass.uniforms.uBrightness.value = options.brightness;
  }

  setGlitch(value: number): void {
    this.pass.uniforms.uGlitch.value = Math.max(0, Math.min(1, value));
  }

  setBrightness(value: number): void {
    this.pass.uniforms.uBrightness.value = value;
  }

  dispose(): void {
    this.pass.dispose();
  }
}
