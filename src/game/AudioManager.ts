import * as THREE from 'three';
import { DEFAULT_SETTINGS, GAME_CONFIG } from './GameConfig';
import type { GameSettings } from './types';
import { buildAudioAssets, type AudioAssetName } from '../audio/AudioAssets';
import { getVoiceClip, voiceFileUrl, type VoiceKind } from '../audio/VoiceLibrary';

type BusName = 'music' | 'effects' | 'ambient' | 'voice';

interface LoopHandle {
  id: string;
  name: AudioAssetName;
  source: AudioBufferSourceNode;
  gain: GainNode;
  bus: BusName;
  baseVolume: number;
}

interface PositionalHandle {
  sound: THREE.PositionalAudio;
  baseVolume: number;
  bus: 'music' | 'effects' | 'ambient' | 'voice';
  loop: boolean;
}

export interface PlayOptions {
  volume?: number;
  rate?: number;
  bus?: BusName;
  delay?: number;
  detune?: number;
  priority?: 'low' | 'normal' | 'high';
}

export interface LoopOptions {
  volume?: number;
  bus?: BusName;
  rate?: number;
  id?: string;
  fadeSeconds?: number;
}

export interface VoicePlayOptions {
  volume?: number;
  rate?: number;
  bus?: BusName;
  kind?: VoiceKind;
  delay?: number;
  onEnded?: () => void;
}

export interface AudioDiagnostics {
  ready: boolean;
  muted: boolean;
  contextState: string;
  masterGain: number;
  assetCount: number;
  voiceLoaded: number;
  voiceMissing: string[];
  loops: string[];
  activeSources: number;
  activeVoices: number;
  positionalSources: number;
  positionalOneShots: number;
  positionalLevels: {
    bus: string;
    baseVolume: number;
    effectiveVolume: number;
    gain: number;
    loop: boolean;
  }[];
  lastSound: string | null;
  lastVoice: string | null;
  log: string[];
  buses: Record<BusName, number>;
  settings: Pick<
    GameSettings,
    'masterVolume' | 'musicVolume' | 'effectsVolume' | 'ambientVolume' | 'voiceVolume' | 'muted'
  >;
}

/**
 * Central audio authority. Synthesized effects and decoded voice performances
 * share the same THREE.AudioContext so positional sounds and UI buses cannot
 * drift apart. No node is created before the player's first gesture.
 */
export class AudioManager {
  private context: AudioContext | null = null;
  listener: THREE.AudioListener | null = null;
  private assets = new Map<AudioAssetName, AudioBuffer>();
  private voiceBuffers = new Map<string, AudioBuffer>();
  private voiceLoads = new Map<string, Promise<AudioBuffer | null>>();
  private missingVoices = new Set<string>();
  private master: GainNode | null = null;
  private buses = new Map<BusName, GainNode>();
  private loops = new Map<string, LoopHandle>();
  private loopSeq = 0;
  private settings: GameSettings = { ...DEFAULT_SETTINGS };
  private readyFlag = false;
  private disposing = false;
  private duckFactor = 1;
  private dialogueDucking = false;
  private activeSources = new Map<AudioBufferSourceNode, GainNode>();
  private activeVoiceSources = new Set<AudioBufferSourceNode>();
  private positional = new Map<THREE.PositionalAudio, PositionalHandle>();
  private lastSound: string | null = null;
  private lastVoice: string | null = null;
  private paused = false;
  private readonly soundLog: string[] = [];

  get isReady(): boolean {
    return this.readyFlag;
  }

  async unlock(): Promise<void> {
    if (this.disposing) return;
    if (!this.listener) {
      this.listener = new THREE.AudioListener();
      this.context = this.listener.context;
    }
    if (!this.context) return;
    if (this.context.state === 'suspended') {
      try {
        await this.context.resume();
      } catch {
        // Ignore: retried on the next gesture.
      }
    }
    if (this.assets.size === 0) {
      try {
        this.assets = buildAudioAssets(this.context);
      } catch (error) {
        console.warn('[audio] asset synthesis failed', error);
      }
    }
    if (!this.master) this.createGraph();
    this.readyFlag = this.assets.size > 0;
    this.applyVolumes();
  }

  private createGraph(): void {
    const context = this.context;
    if (!context) return;
    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 20;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.22;
    compressor.connect(context.destination);
    this.master = context.createGain();
    this.master.gain.value = 0;
    this.master.connect(compressor);
    for (const name of ['music', 'effects', 'ambient', 'voice'] as BusName[]) {
      const gain = context.createGain();
      gain.gain.value = 0;
      gain.connect(this.master);
      this.buses.set(name, gain);
    }
  }

  attachListener(camera: THREE.Camera): void {
    if (!this.listener) return;
    if (this.listener.parent !== camera) camera.add(this.listener);
  }

  applySettings(settings: GameSettings): void {
    this.settings = settings;
    this.applyVolumes();
  }

  private effectiveMaster(): number {
    if (this.settings.muted) return 0;
    return Math.max(0, this.settings.masterVolume) * this.duckFactor;
  }

  private routePositionalToBus(sound: THREE.PositionalAudio, bus: 'music' | 'effects' | 'ambient' | 'voice'): void {
    const busNode = this.busNode(bus);
    if (!busNode) return;
    try {
      // THREE.PositionalAudio wires its gain straight to the destination in
      // its constructor. Re-route it so master mute and category sliders own
      // every positional loop as well as the one-shot effects.
      sound.gain.disconnect();
      sound.gain.connect(busNode);
    } catch {
      /* already routed */
    }
  }

  /** The one source of truth for category bus gain. */
  private busGainFor(bus: 'music' | 'effects' | 'ambient' | 'voice'): number {
    if (bus === 'voice') return this.settings.voiceVolume;
    if (bus === 'ambient') {
      return this.settings.ambientVolume * (this.dialogueDucking ? 0.55 : 0.8);
    }
    if (bus === 'music') return this.settings.musicVolume * (this.dialogueDucking ? 0.7 : 1);
    return this.settings.effectsVolume * (this.dialogueDucking ? 0.62 : 1);
  }

  private applyPositionalGain(handle: PositionalHandle, fadeSeconds = 0.08): void {
    // The bus applies the category setting. Applying it here too would square
    // the slider value and make effects/ambient changes behave non-linearly.
    const target = Math.max(0, handle.baseVolume);
    const context = this.context;
    const param = handle.sound.gain?.gain;
    if (!context || !param) {
      handle.sound.setVolume(target);
      return;
    }
    const now = context.currentTime;
    param.cancelScheduledValues(now);
    param.setValueAtTime(param.value, now);
    param.linearRampToValueAtTime(target, now + Math.max(0.01, fadeSeconds));
  }

  /**
   * The only supported way for a subsystem to change a positional sound's
   * level. The category bus owns the slider multiplier, so an animation write
   * cannot overwrite a later volume change.
   */
  setPositionalVolume(
    sound: THREE.PositionalAudio | null,
    baseVolume: number,
    fadeSeconds = 0.2,
  ): void {
    if (!sound) return;
    const handle = this.positional.get(sound);
    if (!handle) return;
    const next = Math.max(0, baseVolume);
    if (Math.abs(handle.baseVolume - next) < 0.002) return;
    handle.baseVolume = next;
    this.applyPositionalGain(handle, fadeSeconds);
  }

  private positionalOneShotCount(): number {
    let count = 0;
    for (const handle of this.positional.values()) if (!handle.loop) count += 1;
    return count;
  }

  getPositionalDiagnostics(): {
    bus: string;
    baseVolume: number;
    effectiveVolume: number;
    gain: number;
    loop: boolean;
  }[] {
    return [...this.positional.values()].map((handle) => ({
      bus: handle.bus,
      baseVolume: handle.baseVolume,
      effectiveVolume: handle.baseVolume * this.busGainFor(handle.bus),
      gain: handle.sound.gain?.gain.value ?? 0,
      loop: handle.loop,
    }));
  }

  private applyVolumes(): void {
    if (!this.context) return;
    const now = this.context.currentTime;
    const set = (node: GainNode | null, value: number) => {
      if (!node) return;
      const target = Math.max(0, value);
      node.gain.cancelScheduledValues(now);
      node.gain.setValueAtTime(node.gain.value, now);
      node.gain.linearRampToValueAtTime(target, now + 0.12);
    };
    set(this.master, this.effectiveMaster());
    set(this.buses.get('music') ?? null, this.busGainFor('music'));
    set(this.buses.get('effects') ?? null, this.busGainFor('effects'));
    set(this.buses.get('ambient') ?? null, this.busGainFor('ambient'));
    set(this.buses.get('voice') ?? null, this.busGainFor('voice'));
    for (const handle of this.positional.values()) this.applyPositionalGain(handle, 0.08);
    // Loops follow their bus automatically; their own base gain is preserved.
  }

  /** Freeze the whole graph for pause; timers and phone lines resume intact. */
  suspend(): void {
    this.paused = true;
    const context = this.context;
    if (!context || context.state !== 'running') return;
    void context.suspend().then(() => {
      // Resume may have been clicked before the suspend promise settled.
      if (!this.paused && context.state === 'suspended') void context.resume();
    });
  }

  resume(): void {
    this.paused = false;
    if (this.context?.state === 'suspended') void this.context.resume();
  }

  setDucked(ducked: boolean): void {
    this.duckFactor = ducked ? 0.28 : 1;
    this.applyVolumes();
  }

  /** Lower the room bed under a phone call, without touching effects or voice. */
  setDialogueMode(active: boolean): void {
    if (this.dialogueDucking === active) return;
    this.dialogueDucking = active;
    this.applyVolumes();
  }

  private busNode(bus: BusName): GainNode | null {
    return this.buses.get(bus) ?? null;
  }

  play(name: AudioAssetName, options: PlayOptions = {}): AudioBufferSourceNode | null {
    const context = this.context;
    const buffer = this.assets.get(name);
    const bus = this.busNode(options.bus ?? 'effects');
    if (!context || !buffer || !bus || !this.readyFlag) return null;
    if (this.activeSources.size >= GAME_CONFIG.audio.maxVoices && options.priority !== 'high') {
      return null;
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = options.rate ?? 1;
    if (options.detune) source.detune.value = options.detune;
    const gain = context.createGain();
    gain.gain.value = options.volume ?? 1;
    source.connect(gain);
    gain.connect(bus);
    const startAt = context.currentTime + Math.max(0, options.delay ?? 0);
    source.start(startAt);
    this.activeSources.set(source, gain);
    this.lastSound = name;
    this.recordSound(name);
    source.onended = () => {
      this.cleanupSource(source, gain);
    };
    return source;
  }

  startLoop(name: AudioAssetName, options: LoopOptions = {}): string {
    const context = this.context;
    if (!context || !this.readyFlag) return '';
    const id = options.id ?? `${name}:${++this.loopSeq}`;
    if (this.loops.has(id)) return id;
    const buffer = this.assets.get(name);
    const bus = this.busNode(options.bus ?? 'ambient');
    if (!buffer || !bus) return '';
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.playbackRate.value = options.rate ?? 1;
    const gain = context.createGain();
    const target = options.volume ?? 1;
    gain.gain.value = 0.0001;
    source.connect(gain);
    gain.connect(bus);
    source.start();
    const fade = Math.max(0.05, options.fadeSeconds ?? 0.7);
    gain.gain.setTargetAtTime(target, context.currentTime, fade / 3);
    this.loops.set(id, {
      id,
      name,
      source,
      gain,
      bus: options.bus ?? 'ambient',
      baseVolume: target,
    });
    this.lastSound = `loop:${name}`;
    this.recordSound(`loop:${name}`);
    return id;
  }

  stopLoop(id: string, fadeSeconds = 0.4): void {
    const handle = this.loops.get(id);
    const context = this.context;
    if (!handle || !context) return;
    this.loops.delete(id);
    const now = context.currentTime;
    handle.gain.gain.cancelScheduledValues(now);
    handle.gain.gain.setTargetAtTime(0.0001, now, Math.max(0.02, fadeSeconds / 3));
    const stopAt = now + Math.max(0.05, fadeSeconds);
    try {
      handle.source.stop(stopAt);
    } catch {
      /* already stopped */
    }
    handle.source.onended = () => {
      try {
        handle.source.disconnect();
        handle.gain.disconnect();
      } catch {
        /* ignore */
      }
    };
  }

  isLoopPlaying(id: string): boolean {
    return this.loops.has(id);
  }

  stopAllLoops(fadeSeconds = 0.3): void {
    for (const id of [...this.loops.keys()]) this.stopLoop(id, fadeSeconds);
  }

  setLoopVolume(id: string, volume: number, fade = 0.2): void {
    const handle = this.loops.get(id);
    const context = this.context;
    if (!handle || !context) return;
    handle.baseVolume = volume;
    handle.gain.gain.setTargetAtTime(Math.max(0.0001, volume), context.currentTime, fade);
  }

  stopSource(source: AudioBufferSourceNode | null, fadeSeconds = 0.05): void {
    if (!source) return;
    const gain = this.activeSources.get(source);
    if (gain && this.context) {
      const now = this.context.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0.0001, now, Math.max(0.01, fadeSeconds / 3));
      try {
        source.stop(now + fadeSeconds);
      } catch {
        /* already stopped */
      }
    }
  }

  stopAllSources(fadeSeconds = 0.08): void {
    for (const source of [...this.activeSources.keys()]) this.stopSource(source, fadeSeconds);
    for (const source of [...this.activeVoiceSources]) this.stopSource(source, fadeSeconds);
  }

  /**
   * Stop positional one-shots by default. Gameplay transitions that end a
   * shift pass includeLoops=true after stopping enemy/vent loop owners.
   */
  stopAllPositional(fadeSeconds = 0.12, includeLoops = false): void {
    for (const [sound, handle] of [...this.positional]) {
      if (handle.loop && !includeLoops) continue;
      this.stopPositional(sound, fadeSeconds);
    }
  }

  stopAll(fadeSeconds = 0.2): void {
    this.stopAllLoops(fadeSeconds);
    this.stopAllSources(fadeSeconds);
    this.stopAllPositional(fadeSeconds, true);
    this.activeVoiceSources.clear();
  }

  private cleanupSource(source: AudioBufferSourceNode, gain: GainNode): void {
    this.activeSources.delete(source);
    this.activeVoiceSources.delete(source);
    try {
      source.disconnect();
      gain.disconnect();
    } catch {
      /* ignore */
    }
  }

  /* ------------------------------------------------------------------ */
  /* Voice performances                                                  */
  /* ------------------------------------------------------------------ */

  async loadVoice(id: string): Promise<AudioBuffer | null> {
    const context = this.context;
    if (!context) return null;
    const cached = this.voiceBuffers.get(id);
    if (cached) return cached;
    const pending = this.voiceLoads.get(id);
    if (pending) return pending;
    const clip = getVoiceClip(id);
    if (!clip) {
      this.missingVoices.add(id);
      return null;
    }
    const load = fetch(voiceFileUrl(clip.file))
      .then(async (response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const bytes = await response.arrayBuffer();
        return await context.decodeAudioData(bytes);
      })
      .then((buffer) => {
        this.voiceBuffers.set(id, buffer);
        this.missingVoices.delete(id);
        // Archive playback can touch dozens of lines over a session. Keep a
        // bounded decode cache; active sources retain their own buffer.
        while (this.voiceBuffers.size > 48) {
          const oldest = this.voiceBuffers.keys().next().value as string | undefined;
          if (!oldest || oldest === id) break;
          this.voiceBuffers.delete(oldest);
        }
        return buffer;
      })
      .catch((error: unknown) => {
        this.missingVoices.add(id);
        console.warn(`[audio] voice clip unavailable: ${id}`, error);
        return null;
      })
      .finally(() => {
        this.voiceLoads.delete(id);
      });
    this.voiceLoads.set(id, load);
    return load;
  }

  async preloadVoiceIds(ids: string[]): Promise<void> {
    await Promise.all(ids.map((id) => this.loadVoice(id)));
  }

  getVoiceDuration(id: string): number {
    return this.voiceBuffers.get(id)?.duration ?? 0;
  }

  /**
   * Play a real spoken line. Filters make the phone and the characters sound
   * like they belong in the room rather than like a clean narration track.
   */
  playVoiceClip(id: string, options: VoicePlayOptions = {}): boolean {
    const context = this.context;
    const buffer = this.voiceBuffers.get(id);
    if (!context || !buffer || !this.readyFlag) return false;
    if (this.dialogueDucking && options.kind !== 'phone') return false;
    const clip = getVoiceClip(id);
    if (!clip) return false;
    const kind = options.kind ?? clip.kind;
    const bus = this.busNode(options.bus ?? 'voice');
    if (!bus) return false;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const rate = options.rate ?? 1;
    source.playbackRate.value = rate;
    const gain = context.createGain();
    gain.gain.value = options.volume ?? 1;
    if (kind === 'phone') {
      const highpass = context.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.value = 260;
      highpass.Q.value = 0.7;
      const lowpass = context.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 3400;
      lowpass.Q.value = 0.8;
      source.connect(highpass);
      highpass.connect(lowpass);
      lowpass.connect(gain);
    } else if (kind === 'tape') {
      const lowpass = context.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 5000;
      source.connect(lowpass);
      lowpass.connect(gain);
    } else if (kind === 'announcement') {
      // Building PA: narrow band and hard saturation.
      const highpass = context.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.value = 320;
      const lowpass = context.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 2800;
      lowpass.Q.value = 1.1;
      const shaper = context.createWaveShaper();
      const curve = new Float32Array(256);
      for (let i = 0; i < curve.length; i += 1) {
        const x = (i / (curve.length - 1)) * 2 - 1;
        curve[i] = Math.tanh(x * 3.2);
      }
      shaper.curve = curve;
      shaper.oversample = '2x';
      source.connect(highpass);
      highpass.connect(lowpass);
      lowpass.connect(shaper);
      shaper.connect(gain);
    } else if (kind === 'animatronic') {
      const lowpass = context.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 2400;
      const shaper = context.createWaveShaper();
      const curve = new Float32Array(256);
      for (let i = 0; i < curve.length; i += 1) {
        const x = (i / (curve.length - 1)) * 2 - 1;
        curve[i] = Math.tanh(x * 2.4);
      }
      shaper.curve = curve;
      shaper.oversample = '2x';
      source.connect(lowpass);
      lowpass.connect(shaper);
      shaper.connect(gain);
    } else {
      source.connect(gain);
    }
    gain.connect(bus);
    const delay = Math.max(0, options.delay ?? 0);
    source.start(context.currentTime + delay);
    this.activeSources.set(source, gain);
    this.activeVoiceSources.add(source);
    this.lastVoice = id;
    this.lastSound = `voice:${id}`;
    this.recordSound(`voice:${id}`);
    source.onended = () => {
      this.cleanupSource(source, gain);
      options.onEnded?.();
    };
    return true;
  }

  /** Positional voice line for animatronics. Uses a low-pass and no dry mix. */
  createPositionalVoice(
    id: string,
    options: {
      volume?: number;
      rate?: number;
      refDistance?: number;
      rolloff?: number;
      maxDistance?: number;
    } = {},
  ): THREE.PositionalAudio | null {
    const buffer = this.voiceBuffers.get(id);
    const context = this.context;
    if (!this.listener || !context || !this.readyFlag || !buffer) return null;
    if (this.dialogueDucking) return null;
    if (this.positionalOneShotCount() >= GAME_CONFIG.audio.maxVoices) return null;
    const sound = new THREE.PositionalAudio(this.listener);
    sound.setBuffer(buffer);
    sound.setLoop(false);
    // The voice banks are human performances; the speaker is not human. Band-
    // limit and saturate every positional line so it reads as a damaged
    // animatronic rather than a person standing in the room.
    const lowpass = context.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 2300;
    lowpass.Q.value = 0.9;
    const shaper = context.createWaveShaper();
    const curve = new Float32Array(256);
    for (let i = 0; i < curve.length; i += 1) {
      const x = (i / (curve.length - 1)) * 2 - 1;
      curve[i] = Math.tanh(x * 1.8);
    }
    shaper.curve = curve;
    shaper.oversample = '2x';
    sound.setFilters([lowpass, shaper]);
    const base = options.volume ?? 0.7;
    sound.setVolume(base);
    sound.setPlaybackRate(options.rate ?? 0.9);
    sound.setRefDistance(options.refDistance ?? 2.4);
    sound.setRolloffFactor(options.rolloff ?? 1.45);
    try {
      sound.setMaxDistance(options.maxDistance ?? 26);
    } catch {
      /* older typings */
    }
    this.routePositionalToBus(sound, 'voice');
    this.positional.set(sound, { sound, baseVolume: base, bus: 'voice', loop: false });
    this.recordSound(`voice:${id}`);
    sound.onEnded = () => this.releasePositional(sound);
    return sound;
  }

  stopVoiceSources(fadeSeconds = 0.08): void {
    for (const source of [...this.activeVoiceSources]) this.stopSource(source, fadeSeconds);
    this.activeVoiceSources.clear();
  }

  /** Stop one positional source with a real output-gain fade. */
  stopPositional(sound: THREE.PositionalAudio, fadeSeconds = 0.12): void {
    if (!this.positional.has(sound)) return;
    this.positional.delete(sound);
    const fade = Math.max(0, fadeSeconds);
    const context = this.context;
    const param = sound.gain?.gain;
    if (context && param) {
      const now = context.currentTime;
      param.cancelScheduledValues(now);
      param.setValueAtTime(param.value, now);
      param.linearRampToValueAtTime(0.0001, now + fade);
      try {
        if (sound.isPlaying) sound.stop(fade + 0.02);
      } catch {
        /* already stopped */
      }
      window.setTimeout(() => this.releasePositional(sound), fade * 1000 + 80);
      return;
    }
    this.releasePositional(sound);
  }

  /** Cut animatronic positional lines when a phone call takes focus. */
  stopPositionalVoices(fadeSeconds = 0.1): void {
    for (const [sound, handle] of [...this.positional]) {
      if (handle.bus !== 'voice') continue;
      this.stopPositional(sound, fadeSeconds);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Positional sounds                                                   */
  /* ------------------------------------------------------------------ */

  createPositional(
    name: AudioAssetName,
    options: {
      volume?: number;
      loop?: boolean;
      refDistance?: number;
      rolloff?: number;
      maxDistance?: number;
      distanceModel?: DistanceModelType;
      rate?: number;
      bus?: 'music' | 'effects' | 'ambient' | 'voice';
    } = {},
  ): THREE.PositionalAudio | null {
    if (!this.listener || !this.readyFlag) return null;
    const buffer = this.assets.get(name);
    if (!buffer) return null;
    const sound = new THREE.PositionalAudio(this.listener);
    sound.setBuffer(buffer);
    sound.setLoop(options.loop ?? false);
    sound.setPlaybackRate(options.rate ?? 1);
    const base = options.volume ?? 1;
    const bus = options.bus ?? 'effects';
    if (!options.loop && this.positionalOneShotCount() >= GAME_CONFIG.audio.maxVoices) return null;
    sound.setVolume(base);
    sound.setRefDistance(options.refDistance ?? GAME_CONFIG.audio.refDistance);
    sound.setRolloffFactor(options.rolloff ?? GAME_CONFIG.audio.rolloffFactor);
    sound.setDistanceModel(options.distanceModel ?? 'inverse');
    try {
      sound.setMaxDistance(options.maxDistance ?? GAME_CONFIG.audio.maxDistance);
    } catch {
      /* older typings */
    }
    this.routePositionalToBus(sound, bus);
    this.positional.set(sound, { sound, baseVolume: base, bus, loop: options.loop ?? false });
    this.recordSound(options.loop ? `loop:${name}` : name);
    sound.onEnded = () => this.releasePositional(sound);
    return sound;
  }

  releasePositional(sound: THREE.PositionalAudio | null): void {
    if (!sound) return;
    this.positional.delete(sound);
    try {
      sound.parent?.remove(sound);
      sound.disconnect();
      // PositionalAudio.disconnect() tears down source/filter/panner but not
      // its own output gain, which we re-routed into a category bus.
      sound.gain.disconnect();
    } catch {
      /* ignore */
    }
  }

  getDiagnostics(): AudioDiagnostics {
    return {
      ready: this.readyFlag,
      muted: this.settings.muted,
      contextState: this.context?.state ?? 'closed',
      masterGain: this.master?.gain.value ?? 0,
      assetCount: this.assets.size,
      voiceLoaded: this.voiceBuffers.size,
      voiceMissing: [...this.missingVoices],
      loops: [...this.loops.keys()],
      activeSources: this.activeSources.size,
      activeVoices: this.activeVoiceSources.size,
      positionalSources: this.positional.size,
      positionalOneShots: this.positionalOneShotCount(),
      positionalLevels: this.getPositionalDiagnostics(),
      lastSound: this.lastSound,
      lastVoice: this.lastVoice,
      log: [...this.soundLog],
      buses: {
        music: this.buses.get('music')?.gain.value ?? 0,
        effects: this.buses.get('effects')?.gain.value ?? 0,
        ambient: this.buses.get('ambient')?.gain.value ?? 0,
        voice: this.buses.get('voice')?.gain.value ?? 0,
      },
      settings: {
        masterVolume: this.settings.masterVolume,
        musicVolume: this.settings.musicVolume,
        effectsVolume: this.settings.effectsVolume,
        ambientVolume: this.settings.ambientVolume,
        voiceVolume: this.settings.voiceVolume,
        muted: this.settings.muted,
      },
    };
  }

  clearSoundLog(): void {
    this.soundLog.length = 0;
  }

  private recordSound(entry: string): void {
    this.soundLog.push(entry);
    if (this.soundLog.length > 120) this.soundLog.splice(0, this.soundLog.length - 120);
  }

  async dispose(): Promise<void> {
    this.disposing = true;
    this.readyFlag = false;
    this.stopAll(0.05);
    this.assets.clear();
    this.voiceBuffers.clear();
    this.voiceLoads.clear();
    this.buses.clear();
    this.master = null;
    this.context = null;
    this.listener = null;
  }
}
