import * as THREE from 'three';
import type { TextureFactory } from './TextureFactory';

type SolidKey = string;

/**
 * Shared materials keep draw calls and GPU memory low. Anything repeated
 * across rooms pulls from this library instead of allocating a new material.
 */
export class MaterialLibrary {
  private materials = new Map<string, THREE.Material>();
  private solidCache = new Map<SolidKey, THREE.MeshStandardMaterial>();
  private disposables: THREE.Material[] = [];

  readonly wallCream: THREE.MeshStandardMaterial;
  readonly wallTeal: THREE.MeshStandardMaterial;
  readonly wallHall: THREE.MeshStandardMaterial;
  readonly wallTrim: THREE.MeshStandardMaterial;
  readonly wallTrimRed: THREE.MeshStandardMaterial;
  readonly floorTile: THREE.MeshStandardMaterial;
  readonly floorKitchen: THREE.MeshStandardMaterial;
  readonly floorDining: THREE.MeshStandardMaterial;
  readonly floorArcade: THREE.MeshStandardMaterial;
  readonly floorOffice: THREE.MeshStandardMaterial;
  readonly floorConcrete: THREE.MeshStandardMaterial;
  readonly ceiling: THREE.MeshStandardMaterial;
  readonly steel: THREE.MeshStandardMaterial;
  readonly rustyMetal: THREE.MeshStandardMaterial;
  readonly darkMetal: THREE.MeshStandardMaterial;
  readonly chrome: THREE.MeshStandardMaterial;
  readonly deskWood: THREE.MeshStandardMaterial;
  readonly stageWood: THREE.MeshStandardMaterial;
  readonly curtain: THREE.MeshStandardMaterial;
  readonly tablecloth: THREE.MeshStandardMaterial;
  readonly hazard: THREE.MeshStandardMaterial;
  readonly glassDark: THREE.MeshStandardMaterial;
  readonly plasticBlack: THREE.MeshStandardMaterial;
  readonly plasticWhite: THREE.MeshStandardMaterial;
  readonly paper: THREE.MeshStandardMaterial;
  readonly rubber: THREE.MeshStandardMaterial;
  readonly cable: THREE.MeshStandardMaterial;
  readonly soulBlack: THREE.MeshStandardMaterial;
  readonly emissiveWarm: THREE.MeshStandardMaterial;
  readonly emissiveRed: THREE.MeshStandardMaterial;
  readonly emissiveGreen: THREE.MeshStandardMaterial;
  readonly emissiveAmber: THREE.MeshStandardMaterial;
  readonly emissiveWhite: THREE.MeshStandardMaterial;
  readonly posterStar: THREE.MeshStandardMaterial;
  readonly posterSafety: THREE.MeshStandardMaterial;
  readonly posterHiring: THREE.MeshStandardMaterial;
  readonly posterMissing: THREE.MeshStandardMaterial;
  readonly screenMonitor: THREE.MeshStandardMaterial;
  readonly screenArcade: THREE.MeshStandardMaterial;
  readonly screenTerminal: THREE.MeshStandardMaterial;
  readonly neonSign: THREE.MeshStandardMaterial;
  readonly exitSign: THREE.MeshStandardMaterial;

  constructor(private readonly textures: TextureFactory) {
    const t = (key: string) => textures.get(key);

    this.wallCream = this.track(
      new THREE.MeshStandardMaterial({
        map: t('wall-cream'),
        bumpMap: t('wall-cream'),
        bumpScale: 0.06,
        color: 0xb4a892,
        roughness: 0.94,
        metalness: 0.02,
      }),
    );
    this.wallTeal = this.track(
      new THREE.MeshStandardMaterial({
        map: t('wall-teal'),
        bumpMap: t('wall-teal'),
        bumpScale: 0.05,
        color: 0x8fa7a2,
        roughness: 0.92,
      }),
    );
    this.wallHall = this.track(
      new THREE.MeshStandardMaterial({
        map: t('wall-hall'),
        bumpMap: t('wall-hall'),
        bumpScale: 0.05,
        color: 0x9a9e94,
        roughness: 0.96,
      }),
    );
    this.wallTrim = this.solid(0x4a3527, 0.7, 0.05);
    this.wallTrimRed = this.solid(0x5c2320, 0.75, 0.04);

    this.floorTile = this.track(
      new THREE.MeshStandardMaterial({
        map: t('tile-cream-kitchen'),
        bumpMap: t('tile-cream-kitchen'),
        bumpScale: 0.04,
        roughness: 0.68,
        metalness: 0.03,
      }),
    );
    this.floorKitchen = this.track(
      new THREE.MeshStandardMaterial({
        map: t('tile-cream-kitchen'),
        bumpMap: t('tile-cream-kitchen'),
        bumpScale: 0.04,
        color: 0xaab0a5,
        roughness: 0.6,
        metalness: 0.06,
      }),
    );
    this.floorDining = this.track(
      new THREE.MeshStandardMaterial({ map: t('carpet-dining'), roughness: 0.98 }),
    );
    this.floorArcade = this.track(
      new THREE.MeshStandardMaterial({ map: t('carpet-arcade'), roughness: 0.99 }),
    );
    this.floorOffice = this.track(
      new THREE.MeshStandardMaterial({ map: t('carpet-office'), roughness: 0.99 }),
    );
    this.floorConcrete = this.track(
      new THREE.MeshStandardMaterial({ map: t('concrete'), roughness: 0.92 }),
    );
    this.ceiling = this.track(
      new THREE.MeshStandardMaterial({ map: t('ceiling'), color: 0xb2ad9f, roughness: 0.98 }),
    );
    this.steel = this.track(
      new THREE.MeshStandardMaterial({
        map: t('metal-steel'),
        bumpMap: t('metal-steel'),
        bumpScale: 0.03,
        color: 0xa9b0b2,
        roughness: 0.46,
        metalness: 0.72,
      }),
    );
    this.rustyMetal = this.track(
      new THREE.MeshStandardMaterial({
        map: t('metal-rust'),
        bumpMap: t('metal-rust'),
        bumpScale: 0.05,
        color: 0x9c8574,
        roughness: 0.78,
        metalness: 0.48,
      }),
    );
    this.darkMetal = this.solid(0x2c2e30, 0.44, 0.8);
    this.chrome = this.solid(0xa9b3b7, 0.22, 0.95);
    this.deskWood = this.track(
      new THREE.MeshStandardMaterial({
        map: t('wood-desk'),
        bumpMap: t('wood-desk'),
        bumpScale: 0.02,
        roughness: 0.62,
        metalness: 0.04,
      }),
    );
    this.stageWood = this.track(
      new THREE.MeshStandardMaterial({ map: t('wood-stage'), roughness: 0.72 }),
    );
    this.curtain = this.track(
      new THREE.MeshStandardMaterial({ map: t('fabric-curtain'), roughness: 0.96 }),
    );
    this.tablecloth = this.track(
      new THREE.MeshStandardMaterial({ map: t('fabric-tablecloth'), roughness: 0.9 }),
    );
    this.hazard = this.track(
      new THREE.MeshStandardMaterial({
        map: t('hazard'),
        roughness: 0.6,
        metalness: 0.2,
      }),
    );
    this.glassDark = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x1b2a2a,
        roughness: 0.16,
        metalness: 0.4,
        transparent: true,
        opacity: 0.55,
      }),
    );
    this.plasticBlack = this.solid(0x17191b, 0.72, 0.1);
    this.plasticWhite = this.solid(0xbdb8a8, 0.8, 0.02);
    this.paper = this.solid(0xd9d0b4, 0.95, 0);
    this.rubber = this.solid(0x151515, 0.95, 0);
    this.cable = this.solid(0x1a1a1c, 0.9, 0.05);
    this.soulBlack = this.solid(0x020203, 0.6, 0.1);

    this.emissiveWarm = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xffe0a8,
        emissive: 0xffca76,
        emissiveIntensity: 1.5,
        roughness: 0.5,
      }),
    );
    this.emissiveRed = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x5c0d0d,
        emissive: 0xff2a1c,
        emissiveIntensity: 1.4,
        roughness: 0.4,
      }),
    );
    this.emissiveGreen = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x0c3016,
        emissive: 0x3dff7a,
        emissiveIntensity: 1.3,
        roughness: 0.4,
      }),
    );
    this.emissiveAmber = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x3a2408,
        emissive: 0xffab3d,
        emissiveIntensity: 1.5,
        roughness: 0.4,
      }),
    );
    this.emissiveWhite = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xd6e2e0,
        emissive: 0xdff3ef,
        emissiveIntensity: 1.1,
        roughness: 0.35,
      }),
    );
    this.posterStar = this.track(
      new THREE.MeshStandardMaterial({ map: t('poster-star'), roughness: 0.9 }),
    );
    this.posterSafety = this.track(
      new THREE.MeshStandardMaterial({ map: t('poster-safety'), roughness: 0.9 }),
    );
    this.posterHiring = this.track(
      new THREE.MeshStandardMaterial({ map: t('poster-hiring'), roughness: 0.9 }),
    );
    this.posterMissing = this.track(
      new THREE.MeshStandardMaterial({ map: t('poster-missing'), roughness: 0.9 }),
    );
    this.screenMonitor = this.track(
      new THREE.MeshStandardMaterial({
        map: t('screen-monitor'),
        emissiveMap: t('screen-monitor'),
        emissive: 0xffb98a,
        emissiveIntensity: 0.55,
        roughness: 0.4,
        color: 0xffffff,
      }),
    );
    this.screenArcade = this.track(
      new THREE.MeshStandardMaterial({
        map: t('screen-arcade'),
        emissiveMap: t('screen-arcade'),
        emissive: 0xa8dcff,
        emissiveIntensity: 0.9,
        roughness: 0.35,
      }),
    );
    this.screenTerminal = this.track(
      new THREE.MeshStandardMaterial({
        map: t('screen-terminal'),
        emissiveMap: t('screen-terminal'),
        emissive: 0x8affd0,
        emissiveIntensity: 0.75,
        roughness: 0.4,
      }),
    );
    this.neonSign = this.track(
      new THREE.MeshStandardMaterial({
        map: t('neon-STARLIGHT-#ffb347'),
        emissiveMap: t('neon-STARLIGHT-#ffb347'),
        emissive: 0xffb347,
        emissiveIntensity: 1.35,
        transparent: true,
        alphaTest: 0.08,
        roughness: 0.5,
        side: THREE.DoubleSide,
      }),
    );
    this.exitSign = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x1a0505,
        emissive: 0xff3a22,
        emissiveIntensity: 1.8,
        roughness: 0.5,
      }),
    );
  }

  /** Cached solid material; callers should not mutate shared instances. */
  solid(color: number, roughness = 0.8, metalness = 0.05): THREE.MeshStandardMaterial {
    const key = `${color}-${roughness}-${metalness}`;
    const cached = this.solidCache.get(key);
    if (cached) return cached;
    const material = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    this.track(material);
    this.solidCache.set(key, material);
    return material;
  }

  emissive(color: number, intensity = 1.2): THREE.MeshStandardMaterial {
    const key = `emissive-${color}-${intensity}`;
    const cached = this.solidCache.get(key);
    if (cached) return cached;
    const material = new THREE.MeshStandardMaterial({
      color: 0x111111,
      emissive: color,
      emissiveIntensity: intensity,
      roughness: 0.5,
    });
    this.track(material);
    this.solidCache.set(key, material);
    return material;
  }

  private track<T extends THREE.Material>(material: T): T {
    this.disposables.push(material);
    return material;
  }

  get(name: string): THREE.Material | undefined {
    return this.materials.get(name);
  }

  dispose(): void {
    for (const material of this.disposables) material.dispose();
    this.disposables = [];
    this.solidCache.clear();
    this.materials.clear();
  }
}
