import * as THREE from 'three';
import type { MaterialLibrary } from '../world/Materials';
import type { AudioManager } from '../game/AudioManager';
import type { FreeRoamAudio } from './FreeRoamAudio';
import { INTRO_VOICE } from './FreeRoamVoice';

export interface CinematicCallbacks {
  onSubtitle: (line: { speaker: string; text: string } | null) => void;
  onProgress: (progress: number) => void;
  onComplete: () => void;
}

const DURATION = 62;
const VOICE_TIMES = [5.5, 18, 30.5, 43];
const EYE_Y = 1.16;

/**
 * The rainy drive into Ashgrove. This is a non-interactive Three.js scene with
 * its own camera, windscreen droplets, wiper motion, headlights and weather.
 * It never asks the player to steer, and every path out lands beside the same
 * parked-car spawn used by Chapter One.
 */
export class FreeRoamCinematic {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(64, 16 / 9, 0.03, 420);
  private readonly callbacks: CinematicCallbacks;
  private readonly audio: AudioManager;
  private readonly freeRoamAudio: FreeRoamAudio;
  private elapsed = 0;
  private done = false;
  private audioReady = false;
  private voiceIndex = 0;
  private subtitleTimer = 0;
  private nextVoiceTime = 0;
  private lightningTimer = 8;
  private lightning = 0;
  private readonly ambient: THREE.HemisphereLight;
  private readonly flashLight: THREE.DirectionalLight;
  private readonly roadTexture: THREE.CanvasTexture;
  private readonly dropletTexture: THREE.CanvasTexture;
  private glassMaterial: THREE.MeshBasicMaterial | null = null;
  private readonly wiperLeft = new THREE.Group();
  private readonly wiperRight = new THREE.Group();
  private readonly rain: THREE.Points;
  private readonly headlights: THREE.SpotLight[] = [];
  private readonly cockpit = new THREE.Group();
  private readonly disposables: { dispose: () => void }[] = [];

  constructor(materials: MaterialLibrary, audio: AudioManager, freeRoamAudio: FreeRoamAudio, callbacks: CinematicCallbacks) {
    this.audio = audio;
    this.freeRoamAudio = freeRoamAudio;
    this.callbacks = callbacks;
    this.scene.background = new THREE.Color(0x020407);
    this.scene.fog = new THREE.FogExp2(0x020407, 0.012);
    this.camera.position.set(0, EYE_Y, 12);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.x = -0.045;
    // The cockpit is parented to the camera. The car stays around the player
    // while the road, trees and restaurant pass outside the glass.
    this.camera.add(this.cockpit);
    this.scene.add(this.camera);

    this.ambient = new THREE.HemisphereLight(0x2a3a4a, 0x020304, 0.35);
    this.scene.add(this.ambient);
    this.flashLight = new THREE.DirectionalLight(0xdfeaff, 0);
    this.flashLight.position.set(-18, 40, 18);
    this.scene.add(this.flashLight);

    this.roadTexture = makeRoadTexture();
    this.roadTexture.repeat.set(2, 40);
    this.roadTexture.wrapS = THREE.RepeatWrapping;
    this.roadTexture.wrapT = THREE.RepeatWrapping;
    const roadMaterial = new THREE.MeshStandardMaterial({
      map: this.roadTexture,
      color: 0x9a9a9a,
      roughness: 0.72,
      metalness: 0.18,
    });
    const road = new THREE.Mesh(new THREE.PlaneGeometry(9, 360), roadMaterial);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0, -150);
    this.scene.add(road);
    this.disposables.push(road.geometry, roadMaterial, this.roadTexture);

    const groundMaterial = new THREE.MeshStandardMaterial({ color: 0x070b08, roughness: 1 });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(180, 380), groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.035, -150);
    this.scene.add(ground);
    this.disposables.push(ground.geometry, groundMaterial);

    this.buildTrees(materials);
    this.buildCar(materials);
    this.buildRestaurant(materials);
    this.dropletTexture = makeDropletTexture();
    this.buildWindscreen();
    this.rain = this.buildRain();
    this.scene.add(this.rain);

    const lens = new THREE.PointLight(0xffd39a, 2.2, 4, 2);
    lens.position.set(0, 1.0 - EYE_Y, 0.2);
    this.cockpit.add(lens);
  }

  private buildTrees(materials: MaterialLibrary): void {
    const trunkGeometry = new THREE.CylinderGeometry(0.18, 0.26, 4.2, 6);
    const canopyGeometry = new THREE.ConeGeometry(1.5, 5.2, 6);
    const trunkMaterial = materials.solid(0x1c1712, 0.95, 0);
    const canopyMaterial = materials.solid(0x0b130d, 0.96, 0);
    const count = 72;
    const trunks = new THREE.InstancedMesh(trunkGeometry, trunkMaterial, count);
    const canopies = new THREE.InstancedMesh(canopyGeometry, canopyMaterial, count);
    const matrix = new THREE.Matrix4();
    let index = 0;
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < count / 2; i += 1) {
        const z = 18 - i * 6.4 - Math.random() * 3;
        const x = side * (7.5 + Math.random() * 11);
        const scale = 0.7 + Math.random() * 0.7;
        matrix.compose(
          new THREE.Vector3(x, 2.1 * scale, z),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.random() * Math.PI, 0)),
          new THREE.Vector3(scale, scale, scale),
        );
        trunks.setMatrixAt(index, matrix);
        matrix.compose(
          new THREE.Vector3(x, 4.8 * scale, z),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.random() * Math.PI, 0)),
          new THREE.Vector3(scale, scale, scale),
        );
        canopies.setMatrixAt(index, matrix);
        index += 1;
      }
    }
    trunks.count = index;
    canopies.count = index;
    this.scene.add(trunks, canopies);
    // The materials come from MaterialLibrary's shared cache and must outlive
    // this scene; only the geometry belongs to the cinematic.
    this.disposables.push(trunkGeometry, canopyGeometry);
  }

  private buildCar(materials: MaterialLibrary): void {
    const dashMaterial = materials.solid(0x0d0f12, 0.82, 0.08);
    const trimMaterial = materials.solid(0x1b1d20, 0.6, 0.3);
    const dash = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.34, 0.62), dashMaterial);
    dash.position.set(0, 0.74 - EYE_Y, -0.64);
    this.cockpit.add(dash);
    const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.5), trimMaterial);
    consoleBox.position.set(0, 0.88 - EYE_Y, -0.58);
    this.cockpit.add(consoleBox);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.025, 8, 24), trimMaterial);
    wheel.position.set(-0.38, 1.0 - EYE_Y, -0.55);
    wheel.rotation.x = 1.12;
    this.cockpit.add(wheel);
    const mirrorGeometry = new THREE.BoxGeometry(0.22, 0.1, 0.08);
    this.disposables.push(mirrorGeometry);
    for (const side of [-1, 1]) {
      const mirror = new THREE.Mesh(mirrorGeometry, trimMaterial);
      mirror.position.set(side * 0.46, 1.62 - EYE_Y, -0.6);
      mirror.rotation.z = side * 0.2;
      this.cockpit.add(mirror);
    }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 0.3), trimMaterial);
    roof.position.set(0, 2.15 - EYE_Y, -0.62);
    this.cockpit.add(roof);
    const radioFace = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.055, 0.03),
      new THREE.MeshBasicMaterial({ color: 0x16231a, toneMapped: false }),
    );
    radioFace.position.set(0, 0.94 - EYE_Y, -0.6);
    const radioDisplay = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.008, 0.012),
      new THREE.MeshBasicMaterial({ color: 0xd6a45c, toneMapped: false }),
    );
    radioDisplay.position.set(0, 0.952 - EYE_Y, -0.582);
    this.cockpit.add(radioFace, radioDisplay);
    this.disposables.push(
      dash.geometry,
      consoleBox.geometry,
      wheel.geometry,
      roof.geometry,
      radioFace.geometry,
      radioFace.material as THREE.Material,
      radioDisplay.geometry,
      radioDisplay.material as THREE.Material,
    );

    for (const side of [-1, 1]) {
      const light = new THREE.SpotLight(0xffe0b0, 78, 62, 0.46, 0.55, 1.35);
      light.position.set(side * 0.72, 0.66 - EYE_Y, -0.9);
      light.target.position.set(side * 0.9, -EYE_Y, -32);
      this.cockpit.add(light, light.target);
      this.headlights.push(light);
    }
    const dashboardGlow = new THREE.PointLight(0x8a3b2a, 0.9, 1.8, 2);
    dashboardGlow.position.set(-0.38, 1.02 - EYE_Y, -0.5);
    this.cockpit.add(dashboardGlow);
  }

  private buildRestaurant(materials: MaterialLibrary): void {
    const wallGeometry = new THREE.BoxGeometry(28, 9, 14);
    const wall = new THREE.Mesh(wallGeometry, materials.wallCream);
    wall.position.set(4, 4.5, -262);
    this.scene.add(wall);
    const roofGeometry = new THREE.BoxGeometry(30, 0.7, 15);
    const roof = new THREE.Mesh(roofGeometry, materials.darkMetal);
    roof.position.set(4, 9.2, -262);
    this.scene.add(roof);
    this.disposables.push(wallGeometry, roofGeometry);
    const windowGeometry = new THREE.PlaneGeometry(2.1, 1.5);
    this.disposables.push(windowGeometry);
    for (let i = 0; i < 5; i += 1) {
      const window = new THREE.Mesh(windowGeometry, materials.emissiveWarm);
      window.position.set(-5 + i * 4.4, 4.0, -254.9);
      this.scene.add(window);
    }
    const signTexture = makeSignTexture('STARLIGHT FAMILY DINER');
    const signMaterial = new THREE.MeshBasicMaterial({
      map: signTexture,
      transparent: true,
      toneMapped: false,
      color: 0xffb15c,
    });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(15, 2.4), signMaterial);
    sign.position.set(4, 7.8, -254.8);
    this.scene.add(sign);
    this.disposables.push(sign.geometry, signMaterial, signTexture);
    const lot = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 34),
      new THREE.MeshStandardMaterial({ color: 0x0b0d0f, roughness: 0.9 }),
    );
    lot.rotation.x = -Math.PI / 2;
    lot.position.set(4, 0.01, -248);
    this.scene.add(lot);
    this.disposables.push(lot.geometry, lot.material as THREE.Material);
    for (const side of [-1, 1]) {
      const poleGeometry = new THREE.CylinderGeometry(0.08, 0.1, 5.4, 6);
      const pole = new THREE.Mesh(poleGeometry, materials.darkMetal);
      pole.position.set(4 + side * 13, 2.7, -250);
      this.scene.add(pole);
      this.disposables.push(poleGeometry);
      const lamp = new THREE.PointLight(0xffb469, 4.2, 20, 2);
      lamp.position.set(4 + side * 13, 5.3, -250);
      this.scene.add(lamp);
    }
  }

  private buildWindscreen(): void {
    const glassMaterial = new THREE.MeshBasicMaterial({
      map: this.dropletTexture,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    this.glassMaterial = glassMaterial;
    this.dropletTexture.wrapS = THREE.RepeatWrapping;
    this.dropletTexture.wrapT = THREE.RepeatWrapping;
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.55), glassMaterial);
    glass.position.set(0, 1.38 - EYE_Y, -0.68);
    this.cockpit.add(glass);
    this.disposables.push(glass.geometry, glassMaterial, this.dropletTexture);

    const wiperMaterial = new THREE.MeshBasicMaterial({ color: 0x2e353a, toneMapped: false });
    for (const [group, side] of [
      [this.wiperLeft, -1],
      [this.wiperRight, 1],
    ] as [THREE.Group, number][]) {
      group.position.set(side * 0.42, 0.92 - EYE_Y, -0.665);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.44, 0.014), wiperMaterial);
      arm.position.y = 0.2;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.4, 0.016), wiperMaterial);
      blade.position.set(0.014, 0.22, 0.012);
      group.add(arm, blade);
      group.rotation.z = side * 0.55;
      this.cockpit.add(group);
      this.disposables.push(arm.geometry, blade.geometry);
    }
    this.disposables.push(wiperMaterial);
  }

  private buildRain(): THREE.Points {
    const count = 1100;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 40;
      positions[i * 3 + 1] = Math.random() * 20;
      positions[i * 3 + 2] = -Math.random() * 70;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
      color: 0x9db6c8,
      size: 0.055,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    });
    this.disposables.push(geometry, material);
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    return points;
  }

  setAudioReady(): void {
    if (this.audioReady) return;
    this.audioReady = true;
    this.freeRoamAudio.startCinematicBeds();
    void this.audio.preloadVoiceIds(INTRO_VOICE);
    // The subtitle timeline is independent of audio: the drive still reads
    // correctly if the browser only unlocks audio partway through.
  }

  update(dt: number): void {
    if (this.done) return;
    this.elapsed += dt;
    if (this.elapsed >= DURATION) {
      this.finish();
      return;
    }
    const t = this.elapsed / DURATION;
    const approach = smoothstep(0.02, 0.86, t);
    this.camera.position.z = 12 - approach * 250;
    this.camera.position.x = Math.sin(this.elapsed * 0.23) * 0.02;
    this.camera.position.y = EYE_Y + Math.sin(this.elapsed * 1.7) * 0.008;
    this.camera.rotation.z = Math.sin(this.elapsed * 0.37) * 0.006;
    const parked = t > 0.86;
    this.roadTexture.offset.y -= dt * (parked ? 0.001 : 0.038);
    this.rain.position.set(this.camera.position.x, 0, this.camera.position.z);
    if (this.glassMaterial) {
      this.dropletTexture.offset.x = Math.sin(this.elapsed * 0.21) * 0.012;
      this.dropletTexture.offset.y -= dt * (parked ? 0.0006 : 0.006);
    }
    for (const light of this.headlights) light.intensity = parked ? 34 : 78;

    const wiperSpeed = parked ? 0.9 : 2.2;
    const sweep = Math.sin(this.elapsed * wiperSpeed);
    this.wiperLeft.rotation.z = -0.6 + sweep * 0.62;
    this.wiperRight.rotation.z = 0.6 - sweep * 0.62;

    const positions = this.rain.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < positions.count; i += 1) {
      let y = positions.getY(i) - dt * 22;
      if (y < 0) y += 20;
      positions.setY(i, y);
    }
    positions.needsUpdate = true;

    this.lightningTimer -= dt;
    if (this.lightningTimer <= 0) {
      this.lightningTimer = 9 + Math.random() * 10;
      this.lightning = 1;
      this.freeRoamAudio.playThunder();
    }
    this.lightning = Math.max(0, this.lightning - dt * 2.8);
    const flash = this.lightning * this.lightning;
    this.flashLight.intensity = flash * 4.2;
    this.ambient.intensity = 0.32 + flash * 1.6;

    if (this.voiceIndex < VOICE_TIMES.length && this.elapsed >= (this.nextVoiceTime || VOICE_TIMES[this.voiceIndex])) {
      const id = INTRO_VOICE[this.voiceIndex];
      const lineIndex = this.voiceIndex;
      this.voiceIndex += 1;
      this.nextVoiceTime = VOICE_TIMES[this.voiceIndex] ?? Infinity;
      this.playVoiceLine(id, lineIndex);
    }
    if (this.subtitleTimer > 0) {
      this.subtitleTimer -= dt;
      if (this.subtitleTimer <= 0) this.callbacks.onSubtitle(null);
    }
    this.callbacks.onProgress(t);
  }

  private playVoiceLine(id: string, lineIndex: number): void {
    const lines = [
      { speaker: 'K. VOSS', text: 'If you are hearing this, you found the package. Good. I need you to understand what the restaurant was built on.' },
      { speaker: 'K. VOSS', text: 'The closure was not an accident. The equipment was not destroyed. It was moved. Down. Below the service floor.' },
      { speaker: 'K. VOSS', text: 'There is a room under the west stair. It was sealed before the building closed. The company calls it empty. It is not empty.' },
      { speaker: 'K. VOSS', text: 'Come back. Find the elevator. And whatever you do, do not let them know you remember.' },
    ];
    const line = lines[lineIndex] ?? null;
    if (line) {
      this.callbacks.onSubtitle(line);
      this.subtitleTimer = 5.6;
    }
    if (!this.audioReady) return;
    void this.audio.preloadVoiceIds([id]).then(() => {
      this.audio.playVoiceClip(id, { kind: 'phone', volume: 0.9, bus: 'voice' });
    });
  }

  finish(): void {
    if (this.done) return;
    this.done = true;
    this.callbacks.onSubtitle(null);
    this.audio.stopVoiceSources(0.3);
    this.freeRoamAudio.stopCinematicBeds(1.2);
    this.freeRoamAudio.playThunder();
    this.callbacks.onComplete();
  }

  skip(): void {
    this.finish();
  }

  resize(width: number, height: number): void {
    this.camera.aspect = Math.max(0.4, width / height);
    this.camera.updateProjectionMatrix();
  }

  render(renderer: THREE.WebGLRenderer): void {
    renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    this.freeRoamAudio.stopCinematicBeds(0.4);
    for (const item of this.disposables) item.dispose();
    this.scene.clear();
  }
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  const x = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return x * x * (3 - 2 * x);
}

function makeRoadTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0b0d0f';
    ctx.fillRect(0, 0, 128, 512);
    for (let i = 0; i < 2200; i += 1) {
      const shade = 18 + Math.floor(Math.random() * 20);
      ctx.fillStyle = `rgb(${shade},${shade + 1},${shade + 2})`;
      ctx.fillRect(Math.random() * 128, Math.random() * 512, 1.4, 1.4);
    }
    ctx.fillStyle = 'rgba(190,190,170,0.55)';
    ctx.fillRect(12, 0, 4, 512);
    ctx.fillRect(112, 0, 4, 512);
    ctx.fillStyle = 'rgba(210,200,160,0.7)';
    for (let y = 20; y < 512; y += 74) ctx.fillRect(61, y, 5, 34);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeDropletTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 512);
    for (let i = 0; i < 460; i += 1) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const radius = 0.7 + Math.random() * 2.4;
      const stretch = 1.5 + Math.random() * 2.8;
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
      gradient.addColorStop(0, 'rgba(205,228,240,0.58)');
      gradient.addColorStop(0.55, 'rgba(150,180,198,0.2)');
      gradient.addColorStop(1, 'rgba(120,150,170,0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.ellipse(x, y, radius, radius * stretch, 0, 0, Math.PI * 2);
      ctx.fill();
      if (Math.random() < 0.5) {
        ctx.strokeStyle = 'rgba(185,210,225,0.16)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(x, y + radius * stretch);
        ctx.lineTo(x + Math.random() * 2 - 1, y + radius * stretch + 8 + Math.random() * 22);
        ctx.stroke();
      }
    }
    // A few long, thin runnels read as rain rather than snow bokeh.
    for (let i = 0; i < 90; i += 1) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const length = 14 + Math.random() * 42;
      const gradient = ctx.createLinearGradient(x, y, x, y + length);
      gradient.addColorStop(0, 'rgba(190,215,228,0)');
      gradient.addColorStop(0.35, 'rgba(200,225,238,0.24)');
      gradient.addColorStop(1, 'rgba(190,215,228,0)');
      ctx.strokeStyle = gradient;
      ctx.lineWidth = 0.8 + Math.random() * 0.7;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (Math.random() - 0.5) * 3, y + length);
      ctx.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1.7, 1.7);
  return texture;
}

function makeSignTexture(text: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(0,0,0,0)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = '900 78px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#ffb15c';
    ctx.shadowBlur = 26;
    ctx.fillStyle = '#ffcf8f';
    ctx.fillText(text, 512, 78);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffe4bc';
    ctx.fillText(text, 512, 78);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
