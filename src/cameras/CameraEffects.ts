import * as THREE from 'three';

/**
 * Shader for the tablet's live surveillance screen: scanlines, chromatic
 * ghosting, tape noise, rolling interference and a dark obstructed mode.
 */
export class CameraEffects {
  readonly material: THREE.ShaderMaterial;
  private staticBoost = 0;
  private boostTimer = 0;
  private time = 0;
  private faceTimer = 0;
  private shadowTimer = 0;

  constructor() {
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uFeed: { value: null },
        uTime: { value: 0 },
        uStatic: { value: 0 },
        uGlitch: { value: 0 },
        uObstructed: { value: 0 },
        uBrightness: { value: 2.35 },
        uFace: { value: 0 },
        uShadow: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          // Render-target textures are sampled top-down in Three.js; passing
          // the plane UVs straight through keeps the CCTV feed upright.
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform sampler2D uFeed;
        uniform float uTime;
        uniform float uStatic;
        uniform float uGlitch;
        uniform float uObstructed;
        uniform float uBrightness;
        uniform float uFace;
        uniform float uShadow;
        varying vec2 vUv;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        void main() {
          float t = uTime;
          float tick = floor(t * 24.0) / 24.0;
          vec2 uv = vUv;

          // Horizontal tape wobble and rare tearing.
          uv.x += sin(uv.y * 44.0 + tick * 7.0) * 0.0012;
          float tear = step(0.988 - uGlitch * 0.05, hash(vec2(floor(uv.y * 46.0), tick)));
          uv.x += tear * (hash(vec2(tick, floor(uv.y * 40.0))) - 0.5) * 0.09 * uGlitch;

          // Chromatic ghosting.
          vec2 ca = vec2(0.0016 + uGlitch * 0.006, 0.0);
          vec3 col;
          col.r = texture2D(uFeed, uv + ca).r;
          col.g = texture2D(uFeed, uv).g;
          col.b = texture2D(uFeed, uv - ca).b;

          // Night-vision-ish phosphor grade.
          col *= vec3(0.86, 1.02, 0.93) * uBrightness;

          // Interference noise.
          float noise = hash(uv * vec2(760.0, 480.0) + tick * 19.7);
          float scan = 0.9 + 0.1 * sin(uv.y * 780.0 + t * 3.0);
          col *= scan;
          col = mix(col, vec3(0.64, 0.78, 0.7) * (0.25 + noise * 0.9), uStatic * 0.72);

          // Rolling tracking band.
          float band = smoothstep(0.11, 0.0, abs(fract(uv.y + t * 0.08) - 0.5));
          col *= 0.94 + 0.06 * (1.0 - band);

          // Vignette (CRT housing shadow).
          float vig = smoothstep(0.92, 0.28, length(uv - 0.5));
          col *= mix(0.5, 1.0, vig);

          // Kitchen feed is visually blocked: almost no usable image.
          vec3 obstructed = vec3(0.012, 0.017, 0.014) + vec3(0.09, 0.12, 0.1) * noise;
          float shape = smoothstep(0.62, 0.0, length((uv - vec2(0.5, 0.4)) * vec2(1.2, 2.2)));
          obstructed += vec3(0.02, 0.04, 0.03) * shape;
          col = mix(col, obstructed, uObstructed);

          // Hallucinations. These are cosmetic: they never gate an attack and
          // they never hide a real threat long enough to cause a death.
          float sweep = smoothstep(0.16, 0.0, abs(fract(uv.x * 0.8 + t * 0.19) - 0.5));
          col *= 1.0 - uShadow * sweep * 0.55;
          if (uFace > 0.001) {
            vec2 fp = (uv - vec2(0.5, 0.53)) * vec2(1.65, 1.0);
            float head = smoothstep(0.30, 0.19, length(fp));
            float eyeL = smoothstep(0.030, 0.004, length((uv - vec2(0.470, 0.565)) * vec2(2.3, 1.0)));
            float eyeR = smoothstep(0.030, 0.004, length((uv - vec2(0.530, 0.565)) * vec2(2.3, 1.0)));
            float mouth = smoothstep(0.016, 0.002, abs(uv.y - 0.452)) * smoothstep(0.075, 0.018, abs(uv.x - 0.5));
            col = mix(col, vec3(0.78, 0.75, 0.66), head * uFace * 0.62);
            col = mix(col, vec3(0.012, 0.014, 0.014), (eyeL + eyeR + mouth * 0.8) * uFace * 0.92);
          }

          // Subtle border darkening like a cheap LCD.
          float edge = smoothstep(0.0, 0.02, uv.x) * smoothstep(0.0, 0.02, uv.y)
                     * smoothstep(0.0, 0.02, 1.0 - uv.x) * smoothstep(0.0, 0.02, 1.0 - uv.y);
          col *= mix(0.85, 1.0, edge);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
      toneMapped: false,
      depthWrite: true,
    });
  }

  update(dt: number, params: { staticLevel: number; obstructed: boolean; sabotage?: boolean }): void {
    this.time += dt;
    this.boostTimer = Math.max(0, this.boostTimer - dt);
    this.staticBoost = Math.max(0, this.staticBoost - dt * 1.7);
    this.faceTimer = Math.max(0, this.faceTimer - dt);
    this.shadowTimer = Math.max(0, this.shadowTimer - dt);
    const uniforms = this.material.uniforms;
    const faceFlicker =
      this.faceTimer > 0 ? 0.55 + 0.45 * Math.abs(Math.sin(this.time * 27)) : 0;
    uniforms.uFace.value = faceFlicker;
    uniforms.uShadow.value = this.shadowTimer > 0 ? Math.min(1, this.shadowTimer * 2) : 0;
    const twitch = Math.random() < 0.035 ? 0.5 : 0;
    uniforms.uTime.value = this.time;
    uniforms.uStatic.value = Math.min(
      1,
      Math.max(params.staticLevel, this.staticBoost) + twitch * 0.2 + (params.sabotage ? 0.15 : 0),
    );
    uniforms.uGlitch.value = Math.min(
      1,
      (this.staticBoost > 0.1 ? 0.55 : 0.08) + (params.sabotage ? 0.4 : 0) + twitch,
    );
    uniforms.uObstructed.value = params.obstructed ? 0.93 : 0;
  }

  setFeed(texture: THREE.Texture): void {
    this.material.uniforms.uFeed.value = texture;
  }

  flashStatic(amount = 0.6): void {
    this.staticBoost = Math.max(this.staticBoost, amount);
    this.boostTimer = 1;
  }

  /** A brief face in the feed. Cosmetic only, decays on its own. */
  flashFace(seconds = 2.2): void {
    this.faceTimer = Math.max(this.faceTimer, seconds);
  }

  /** A shadow crossing the frame. Cosmetic only, decays on its own. */
  castShadow(seconds = 2.4): void {
    this.shadowTimer = Math.max(this.shadowTimer, seconds);
  }

  clearHallucinations(): void {
    this.faceTimer = 0;
    this.shadowTimer = 0;
    this.material.uniforms.uFace.value = 0;
    this.material.uniforms.uShadow.value = 0;
  }

  dispose(): void {
    this.material.dispose();
  }
}
