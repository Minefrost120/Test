/**
 * Original audio assets, synthesized from scratch at runtime.
 *
 * No external samples are used: every buffer here is generated procedurally,
 * which keeps the game self-contained and the sound design wholly original.
 * Assets are deterministic (seeded RNG) so every playthrough sounds the same.
 */

export type AudioAssetName =
  | 'ambience'
  | 'fan'
  | 'hum'
  | 'kitchen'
  | 'buzz'
  | 'doorClose'
  | 'doorOpen'
  | 'lightOn'
  | 'lightOff'
  | 'cameraSwitch'
  | 'static'
  | 'footstepHeavy'
  | 'footstepLight'
  | 'servo'
  | 'phoneRing'
  | 'phoneVoice'
  | 'phoneStatic'
  | 'powerDown'
  | 'powerOut'
  | 'victory'
  | 'hourChime'
  | 'musicBox'
  | 'alarm'
  | 'whisper'
  | 'metalGroan'
  | 'ventClang'
  | 'ventScrape'
  | 'ventBreath'
  | 'ventBang'
  | 'grimbleScream'
  | 'paper'
  | 'heartbeat'
  | 'uiClick'
  | 'uiHover'
  | 'uiSelect'
  | 'receiptPrint'
  | 'stampThud'
  | 'jumpscareBarnaby'
  | 'jumpscareMarlow'
  | 'jumpscarePepper'
  | 'jumpscareVex'
  | 'jumpscareImpact'
  | 'buttonPress'
  | 'doorSlam'
  | 'monitorOpen'
  | 'monitorClose'
  | 'ventShutter'
  | 'ventRattle'
  | 'ventWarning'
  | 'ventCrawl'
  | 'ventImpact'
  | 'pipes'
  | 'pipeRattle'
  | 'distanceSteps'
  | 'childLaugh'
  | 'distantSinging'
  | 'backstageBang'
  | 'speakerBed'
  | 'menuDrone'
  | 'menuHum'
  | 'roomDining'
  | 'roomBackstage'
  | 'roomStage'
  | 'roomVent'
  | 'ventilation'
  | 'introduction'
  | 'sixAm'
  | 'receiptMotor'
  | 'receiptCut'
  | 'receiptHum'
  | 'stepBarnaby'
  | 'stepMarlow'
  | 'stepPepper'
  | 'stepVex'
  | 'walkBarnaby'
  | 'walkMarlow'
  | 'walkPepper'
  | 'walkVex'
  | 'servoBarnaby'
  | 'servoMarlow'
  | 'servoPepper'
  | 'servoVex'
  | 'breathBarnaby'
  | 'breathMarlow'
  | 'breathPepper'
  | 'breathVex'
  | 'attackBarnaby'
  | 'attackMarlow'
  | 'attackPepper'
  | 'attackVex'
  | 'rainHeavy'
  | 'windOutside'
  | 'waterDrip'
  | 'electricSpark'
  | 'carEngine'
  | 'wipers'
  | 'radioStatic'
  | 'thunder'
  | 'carDoor'
  | 'elevatorHum'
  | 'elevatorDing';

export type CharacterAudioId = 'barnaby' | 'marlow' | 'pepper' | 'vex';

export interface AudioAssetSpec {
  name: AudioAssetName;
  seconds: number;
  loop: boolean;
}

export const AUDIO_ASSETS: AudioAssetSpec[] = [
  { name: 'ambience', seconds: 9, loop: true },
  { name: 'fan', seconds: 2.5, loop: true },
  { name: 'hum', seconds: 2.5, loop: true },
  { name: 'kitchen', seconds: 8, loop: true },
  { name: 'buzz', seconds: 1.4, loop: true },
  { name: 'doorClose', seconds: 1.15, loop: false },
  { name: 'doorOpen', seconds: 1.0, loop: false },
  { name: 'lightOn', seconds: 0.7, loop: false },
  { name: 'lightOff', seconds: 0.3, loop: false },
  { name: 'cameraSwitch', seconds: 0.55, loop: false },
  { name: 'static', seconds: 3, loop: true },
  { name: 'footstepHeavy', seconds: 0.7, loop: false },
  { name: 'footstepLight', seconds: 0.45, loop: false },
  { name: 'servo', seconds: 0.85, loop: false },
  { name: 'phoneRing', seconds: 2.6, loop: false },
  { name: 'phoneVoice', seconds: 4.5, loop: true },
  { name: 'phoneStatic', seconds: 2.2, loop: true },
  { name: 'powerDown', seconds: 2.8, loop: false },
  { name: 'powerOut', seconds: 1.1, loop: false },
  { name: 'victory', seconds: 5.2, loop: false },
  { name: 'hourChime', seconds: 1.9, loop: false },
  { name: 'musicBox', seconds: 15, loop: true },
  { name: 'alarm', seconds: 2.4, loop: true },
  { name: 'whisper', seconds: 3.2, loop: false },
  { name: 'metalGroan', seconds: 2.6, loop: false },
  { name: 'ventClang', seconds: 1.3, loop: false },
  { name: 'ventScrape', seconds: 3.6, loop: true },
  { name: 'ventBreath', seconds: 4.2, loop: true },
  { name: 'ventBang', seconds: 1.1, loop: false },
  { name: 'grimbleScream', seconds: 2.2, loop: false },
  { name: 'paper', seconds: 0.55, loop: false },
  { name: 'heartbeat', seconds: 1.5, loop: true },
  { name: 'uiClick', seconds: 0.09, loop: false },
  { name: 'uiHover', seconds: 0.055, loop: false },
  { name: 'uiSelect', seconds: 0.24, loop: false },
  { name: 'receiptPrint', seconds: 2.6, loop: false },
  { name: 'stampThud', seconds: 0.55, loop: false },
  { name: 'jumpscareBarnaby', seconds: 1.9, loop: false },
  { name: 'jumpscareMarlow', seconds: 1.8, loop: false },
  { name: 'jumpscarePepper', seconds: 1.7, loop: false },
  { name: 'jumpscareVex', seconds: 1.8, loop: false },
  { name: 'jumpscareImpact', seconds: 1.2, loop: false },
  { name: 'buttonPress', seconds: 0.18, loop: false },
  { name: 'doorSlam', seconds: 1.3, loop: false },
  { name: 'monitorOpen', seconds: 0.8, loop: false },
  { name: 'monitorClose', seconds: 0.6, loop: false },
  { name: 'ventShutter', seconds: 1.2, loop: false },
  { name: 'ventRattle', seconds: 2.4, loop: true },
  { name: 'ventWarning', seconds: 2.8, loop: false },
  { name: 'ventCrawl', seconds: 3.2, loop: true },
  { name: 'ventImpact', seconds: 1.4, loop: false },
  { name: 'pipes', seconds: 3.8, loop: false },
  { name: 'pipeRattle', seconds: 2.2, loop: false },
  { name: 'distanceSteps', seconds: 3.4, loop: false },
  { name: 'childLaugh', seconds: 2.8, loop: false },
  { name: 'distantSinging', seconds: 7, loop: false },
  { name: 'backstageBang', seconds: 2.2, loop: false },
  { name: 'speakerBed', seconds: 3.5, loop: false },
  { name: 'menuDrone', seconds: 10, loop: true },
  { name: 'menuHum', seconds: 6, loop: true },
  { name: 'roomDining', seconds: 8, loop: true },
  { name: 'roomBackstage', seconds: 8, loop: true },
  { name: 'roomStage', seconds: 10, loop: true },
  { name: 'roomVent', seconds: 6, loop: true },
  { name: 'ventilation', seconds: 5, loop: true },
  { name: 'introduction', seconds: 3.2, loop: false },
  { name: 'sixAm', seconds: 4.2, loop: false },
  { name: 'receiptMotor', seconds: 2.6, loop: true },
  { name: 'receiptCut', seconds: 0.5, loop: false },
  { name: 'receiptHum', seconds: 3, loop: true },
  { name: 'stepBarnaby', seconds: 0.8, loop: false },
  { name: 'stepMarlow', seconds: 0.5, loop: false },
  { name: 'stepPepper', seconds: 0.6, loop: false },
  { name: 'stepVex', seconds: 0.72, loop: false },
  { name: 'walkBarnaby', seconds: 1.7, loop: true },
  { name: 'walkMarlow', seconds: 1.1, loop: true },
  { name: 'walkPepper', seconds: 1.0, loop: true },
  { name: 'walkVex', seconds: 1.4, loop: true },
  { name: 'servoBarnaby', seconds: 1.1, loop: false },
  { name: 'servoMarlow', seconds: 0.75, loop: false },
  { name: 'servoPepper', seconds: 0.7, loop: false },
  { name: 'servoVex', seconds: 0.9, loop: false },
  { name: 'breathBarnaby', seconds: 5.5, loop: true },
  { name: 'breathMarlow', seconds: 4.4, loop: true },
  { name: 'breathPepper', seconds: 4.2, loop: true },
  { name: 'breathVex', seconds: 4.8, loop: true },
  { name: 'attackBarnaby', seconds: 1.4, loop: false },
  { name: 'attackMarlow', seconds: 1.0, loop: false },
  { name: 'attackPepper', seconds: 0.9, loop: false },
  { name: 'attackVex', seconds: 1.1, loop: false },
  { name: 'rainHeavy', seconds: 8, loop: true },
  { name: 'windOutside', seconds: 9, loop: true },
  { name: 'waterDrip', seconds: 2.4, loop: false },
  { name: 'electricSpark', seconds: 1.1, loop: false },
  { name: 'carEngine', seconds: 3, loop: true },
  { name: 'wipers', seconds: 3, loop: true },
  { name: 'radioStatic', seconds: 4, loop: true },
  { name: 'thunder', seconds: 5, loop: false },
  { name: 'carDoor', seconds: 1, loop: false },
  { name: 'elevatorHum', seconds: 4, loop: true },
  { name: 'elevatorDing', seconds: 2, loop: false },
];

const TAU = Math.PI * 2;

function capitalise(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createBuffer(context: AudioContext, seconds: number, channels = 1): AudioBuffer {
  const sampleRate = context.sampleRate;
  return context.createBuffer(channels, Math.max(1, Math.floor(seconds * sampleRate)), sampleRate);
}

function fillStereo(
  buffer: AudioBuffer,
  generator: (time: number, channel: number, rand: () => number) => number,
  seed: number,
): void {
  const rand = mulberry32(seed);
  const left = buffer.getChannelData(0);
  const right = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : left;
  const rate = buffer.sampleRate;
  const randL = mulberry32(seed + 1);
  const randR = mulberry32(seed + 2);
  for (let i = 0; i < left.length; i += 1) {
    const t = i / rate;
    left[i] = generator(t, 0, randL);
    if (buffer.numberOfChannels > 1) right[i] = generator(t, 1, randR);
  }
  void rand;
}

function applyEdgeFade(buffer: AudioBuffer, fadeSeconds = 0.012): void {
  const fade = Math.max(1, Math.floor(buffer.sampleRate * fadeSeconds));
  for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < fade; i += 1) {
      const gain = i / fade;
      data[i] *= gain;
      data[data.length - 1 - i] *= gain;
    }
  }
}

function normalize(buffer: AudioBuffer, peak = 0.88): void {
  let max = 0;
  for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < data.length; i += 1) {
      const value = Math.abs(data[i]);
      if (value > max) max = value;
    }
  }
  if (max < 1e-6) return;
  const scale = peak / max;
  for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < data.length; i += 1) data[i] *= scale;
  }
}

function softClip(value: number): number {
  return Math.tanh(value * 1.6) * 0.72;
}

function saw(phase: number): number {
  return 2 * (phase - Math.floor(phase + 0.5));
}

function square(phase: number): number {
  return Math.sin(phase * TAU) >= 0 ? 1 : -1;
}

function onePoleLow(state: { value: number }, input: number, alpha: number): number {
  state.value += (input - state.value) * alpha;
  return state.value;
}

/** Simple 2nd-order-ish resonant band emphasis used for formants. */
function formantGain(freq: number, center: number, width: number): number {
  const d = (freq - center) / width;
  return 1 / (1 + d * d);
}

// ---------------------------------------------------------------------------
// Individual sound designs
// ---------------------------------------------------------------------------

function buildAmbience(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 9, 2);
  const rate = buffer.sampleRate;
  let clankAt = 1.6;
  const bins = new Float32Array(4);
  fillStereo(
    buffer,
    (t, channel) => {
      const rand = Math.random;
      const hum = Math.sin(TAU * 43 * t) * 0.09 + Math.sin(TAU * 57.3 * t) * 0.045;
      const rumble = Math.sin(TAU * 31.7 * t + channel) * 0.06;
      const n = rand() * 2 - 1;
      const noise = onePoleLow(
        { value: (bins[channel] += 0) },
        n,
        0.006,
      );
      bins[channel] = noise;
      // distant anomalous clank, slowly panning
      const cycle = t % 4.5;
      let clank = 0;
      if (cycle > clankAt - 0.1 && cycle < clankAt + 0.9) {
        const local = cycle - clankAt;
        const env = Math.exp(-local * 4.5);
        clank =
          (Math.sin(TAU * 620 * local) * 0.5 + Math.sin(TAU * 933 * local) * 0.3) *
          env *
          0.12;
      }
      const air = noise * 0.45;
      if (t < 0.1) clankAt = 1.9;
      return hum + rumble + air * 0.5 + clank * (channel === 0 ? 0.9 : 0.7);
    },
    8128,
  );
  void rate;
  applyEdgeFade(buffer, 0.25);
  normalize(buffer, 0.6);
  return buffer;
}

function buildFan(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 2.5, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(4411);
  const low = { value: 0 };
  let blade = 0;
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const noise = rand() * 2 - 1;
    const filtered = onePoleLow(low, noise, 0.08);
    blade = 0.55 + 0.45 * Math.sin(TAU * 23.5 * t);
    const whir = Math.sin(TAU * 118 * t) * 0.06 + Math.sin(TAU * 236 * t) * 0.025;
    data[i] = (filtered * 0.45 * blade + whir) * 0.7;
  }
  applyEdgeFade(buffer, 0.02);
  normalize(buffer, 0.55);
  return buffer;
}

function buildKitchen(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 8, 2);
  const rand = mulberry32(6405);
  const low = [{ value: 0 }, { value: 0 }];
  fillStereo(
    buffer,
    (t, channel) => {
      const noise = rand() * 2 - 1;
      const air = onePoleLow(low[channel], noise, 0.1);
      const fridge = Math.sin(TAU * 59.2 * t + channel * 0.7) * 0.055;
      const fluorescent = Math.sin(TAU * 118.4 * t) * 0.018;

      // A metal tray rattles twice per loop, with the channels slightly apart.
      let clatter = 0;
      for (const at of [1.55, 4.85]) {
        const local = t - at - channel * 0.035;
        if (local >= 0 && local < 0.5) {
          const env = Math.exp(-local * 11);
          clatter +=
            (Math.sin(TAU * 410 * local) * 0.22 +
              Math.sin(TAU * 731 * local) * 0.15 +
              (rand() * 2 - 1) * 0.2) *
            env;
        }
      }

      // Steam vent breathes near the end of the loop.
      const cycle = t % 6.2;
      let steam = 0;
      if (cycle > 4.9 && cycle < 6.0) {
        const env = Math.sin(((cycle - 4.9) / 1.1) * Math.PI);
        steam = onePoleLow(low[channel], noise, 0.55) * env * 0.18;
      }

      return air * 0.24 + fridge + fluorescent + clatter + steam;
    },
    6405,
  );
  applyEdgeFade(buffer, 0.12);
  normalize(buffer, 0.55);
  return buffer;
}

function buildHum(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 2.5, 1);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const mod = 0.85 + 0.15 * Math.sin(TAU * 0.7 * t);
    data[i] =
      (Math.sin(TAU * 60 * t) * 0.4 +
        Math.sin(TAU * 120 * t) * 0.22 +
        Math.sin(TAU * 180 * t) * 0.09 +
        Math.sin(TAU * 240.5 * t) * 0.04) *
      mod;
  }
  applyEdgeFade(buffer, 0.02);
  normalize(buffer, 0.5);
  return buffer;
}

function buildBuzz(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 1.4, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(911);
  const low = { value: 0 };
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const fl = 1 + 0.02 * Math.sin(TAU * 7.3 * t);
    const n = onePoleLow(low, rand() * 2 - 1, 0.2);
    const crackle = rand() > 0.9993 ? (rand() * 2 - 1) * 0.7 : 0;
    data[i] =
      (saw(t * 120 * fl) * 0.16 + Math.sin(TAU * 120 * t) * 0.18 + n * 0.14 + crackle) * 0.9;
  }
  applyEdgeFade(buffer, 0.02);
  normalize(buffer, 0.42);
  return buffer;
}

function buildDoor(ctx: AudioContext, opening: boolean): AudioBuffer {
  const buffer = createBuffer(ctx, opening ? 1.0 : 1.15, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(opening ? 771 : 991);
  const low = { value: 0 };
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const motorPhase = opening ? 105 + t * 90 : 150 - t * 65;
    const motorEnv = opening ? Math.min(1, t * 12) * Math.exp(-t * 3.0) : Math.min(1, t * 12) * Math.exp(-t * 2.2);
    const motor = saw(t * motorPhase * 2.2) * 0.16 * motorEnv + Math.sin(TAU * motorPhase * t) * 0.1 * motorEnv;
    const hitTime = opening ? 0.55 : 0.52;
    const local = t - hitTime;
    let clank = 0;
    if (local > 0) {
      const env = Math.exp(-local * 9);
      clank =
        (Math.sin(TAU * 82 * local) * 0.8 +
          Math.sin(TAU * 410 * local) * 0.3 +
          Math.sin(TAU * 683 * local) * 0.2) *
        env;
    }
    const rumble = Math.sin(TAU * 38 * t) * Math.min(0.2, t * 0.8) * Math.exp(-Math.max(0, t - 0.6) * 2);
    const grit = onePoleLow(low, rand() * 2 - 1, 0.25) * 0.12 * motorEnv;
    data[i] = motor + clank + rumble * 0.5 + grit;
  }
  normalize(buffer, 0.85);
  return buffer;
}

function buildLight(ctx: AudioContext, on: boolean): AudioBuffer {
  const buffer = createBuffer(ctx, on ? 0.7 : 0.3, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(on ? 555 : 556);
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const clickEnv = Math.exp(-t * 90);
    const clickNoise = (rand() * 2 - 1) * clickEnv * 0.8;
    const clickTone = Math.sin(TAU * 1800 * t) * clickEnv * 0.2;
    const buzzEnv = on ? Math.min(1, t * 55) * Math.exp(-t * 3.4) : 0;
    const buzz =
      (saw(t * 120) * 0.14 + Math.sin(TAU * 120 * t) * 0.16 + (rand() * 2 - 1) * 0.05) * buzzEnv;
    data[i] = clickNoise + clickTone + buzz;
  }
  normalize(buffer, 0.7);
  return buffer;
}

function buildCameraSwitch(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 0.55, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(606);
  let low = 0;
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const hissEnv = Math.min(1, t * 40) * Math.exp(-t * 6);
    low += ((rand() * 2 - 1) - low) * 0.35;
    const hiss = (rand() * 2 - 1) * hissEnv * 0.35 + low * hissEnv * 0.3;
    const beepAt = 0.12;
    let beep = 0;
    if (t > beepAt && t < beepAt + 0.09) {
      const local = t - beepAt;
      beep = Math.sin(TAU * 1180 * local) * Math.exp(-local * 26) * 0.3;
    }
    const click = t > 0.4 ? Math.sin(TAU * 640 * (t - 0.4)) * Math.exp(-(t - 0.4) * 70) * 0.25 : 0;
    data[i] = hiss + beep + click;
  }
  normalize(buffer, 0.72);
  return buffer;
}

function buildStatic(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 3, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(303);
  const low = { value: 0 };
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const n = rand() * 2 - 1;
    const filtered = onePoleLow(low, n, 0.5);
    const crackle = rand() > 0.998 ? (rand() * 2 - 1) * 1.2 : 0;
    const tonal = Math.sin(TAU * 15734 * t) * 0.02;
    data[i] = (n * 0.16 + filtered * 0.24 + crackle + tonal) * 0.8;
  }
  applyEdgeFade(buffer, 0.01);
  normalize(buffer, 0.5);
  return buffer;
}

function buildFootstep(ctx: AudioContext, heavy: boolean): AudioBuffer {
  const buffer = createBuffer(ctx, heavy ? 0.7 : 0.45, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(heavy ? 2211 : 2212);
  const low = { value: 0 };
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const thud = Math.sin(TAU * (heavy ? 54 : 78) * t) * Math.exp(-t * (heavy ? 11 : 18)) * 0.9;
    const noise = onePoleLow(low, rand() * 2 - 1, heavy ? 0.12 : 0.24) * Math.exp(-t * (heavy ? 8 : 15)) * 0.5;
    const servoAt = 0.18;
    let servo = 0;
    if (heavy && t > servoAt && t < servoAt + 0.2) {
      const local = t - servoAt;
      servo = Math.sin(TAU * (320 + local * 240) * local) * Math.exp(-local * 12) * 0.09;
    }
    const clank = t > 0.02 ? Math.sin(TAU * 340 * (t - 0.02)) * Math.exp(-(t - 0.02) * 30) * 0.08 : 0;
    data[i] = thud + noise + servo + clank;
  }
  normalize(buffer, heavy ? 0.82 : 0.65);
  return buffer;
}

function buildServo(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 0.85, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(717);
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const env = Math.min(1, t * 20) * Math.exp(-t * 3.4);
    const freq = 260 + Math.sin(t * 9) * 40 + t * 90;
    data[i] =
      (Math.sin(TAU * freq * t) * 0.3 + saw(t * freq * 0.5) * 0.06 + (rand() * 2 - 1) * 0.05) *
      env;
  }
  normalize(buffer, 0.55);
  return buffer;
}

function buildPhoneRing(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 2.6, 1);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const burstEnv =
      (t < 1.0 ? Math.min(1, t * 40) * Math.exp(-Math.max(0, t - 0.7) * 12) : 0) +
      (t > 1.5 && t < 2.5 ? Math.min(1, (t - 1.5) * 40) * Math.exp(-Math.max(0, t - 2.2) * 12) : 0);
    const ringMod = 0.5 + 0.5 * Math.sin(TAU * 22 * t);
    const tone =
      Math.sin(TAU * 440 * t) * 0.5 +
      Math.sin(TAU * 480 * t) * 0.4 +
      Math.sin(TAU * 880 * t) * 0.1;
    data[i] = tone * burstEnv * (0.6 + ringMod * 0.4) * 0.5;
  }
  normalize(buffer, 0.6);
  return buffer;
}

function buildPhoneVoice(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 4.5, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(1414);
  const low = { value: 0 };
  let cadence = 0;
  let formant = 520;
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    if (i % 4410 === 0) {
      cadence = 0.5 + rand() * 0.5;
      formant = 320 + rand() * 700;
    }
    const syllable = Math.max(0, Math.sin(TAU * (2.1 + cadence) * t)) ** 3;
    const raw = rand() * 2 - 1;
    const filtered = onePoleLow(low, raw, 0.15);
    const voiced = Math.sin(TAU * (110 + Math.sin(t * 3.1) * 12) * t) * 0.18;
    const f1 = formantGain(formant, 500, 220) + formantGain(formant, 1200, 320) * 0.5;
    const band = filtered * (0.25 + f1 * 0.9);
    const telephone = Math.sin(TAU * 3100 * t) * 0.008;
    data[i] = (voiced + band + telephone) * syllable * 0.85;
  }
  applyEdgeFade(buffer, 0.02);
  normalize(buffer, 0.5);
  return buffer;
}

function buildPhoneStatic(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 2.2, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(5150);
  const low = { value: 0 };
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const n = rand() * 2 - 1;
    const filtered = onePoleLow(low, n, 0.08);
    const hiss = filtered * 0.16 + n * 0.03;
    const tone = Math.sin(TAU * 1000 * t) * 0.006 + Math.sin(TAU * 3400 * t) * 0.004;
    const crackle = rand() > 0.9995 ? (rand() * 2 - 1) * 0.35 : 0;
    data[i] = hiss + tone + crackle;
  }
  applyEdgeFade(buffer, 0.02);
  normalize(buffer, 0.35);
  return buffer;
}

function buildPowerDown(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 2.8, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(808);
  const low = { value: 0 };
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const glide = 210 * Math.exp(-t * 0.7) + 36;
    const wobble = Math.sin(TAU * (glide + Math.sin(t * 14) * 4) * t);
    const env = Math.min(1, t * 8) * Math.exp(-t * 1.1);
    const fanDown = onePoleLow(low, rand() * 2 - 1, 0.05) * Math.exp(-t * 0.8) * 0.35;
    const clunk = t > 0.9 ? Math.sin(TAU * 45 * (t - 0.9)) * Math.exp(-(t - 0.9) * 6) * 0.6 : 0;
    data[i] = wobble * 0.22 * env + fanDown + clunk;
  }
  normalize(buffer, 0.8);
  return buffer;
}

function buildPowerOut(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 1.1, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(909);
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const zap = (rand() * 2 - 1) * Math.exp(-t * 16) * 0.9;
    const relay = Math.sin(TAU * 70 * t) * Math.exp(-t * 18) * 0.7;
    const spark = Math.sin(TAU * 2600 * t) * Math.exp(-t * 22) * 0.2;
    const fade = Math.max(0, 1 - t) * 0.4;
    data[i] = zap + relay + spark + (rand() * 2 - 1) * fade * 0.05;
  }
  normalize(buffer, 0.85);
  return buffer;
}

function addBell(
  data: Float32Array,
  rate: number,
  start: number,
  freq: number,
  duration: number,
  volume: number,
): void {
  const from = Math.floor(start * rate);
  const length = Math.floor(duration * rate);
  for (let i = 0; i < length; i += 1) {
    const index = from + i;
    if (index < 0 || index >= data.length) continue;
    const t = i / rate;
    const env = Math.exp(-t * 3.2) * Math.min(1, t * 180);
    const tone =
      Math.sin(TAU * freq * t) * 0.58 +
      Math.sin(TAU * freq * 2.01 * t) * 0.22 * Math.exp(-t * 1.5) +
      Math.sin(TAU * freq * 3.02 * t) * 0.1 * Math.exp(-t * 2.4) +
      Math.sin(TAU * freq * 4.2 * t) * 0.04 * Math.exp(-t * 3);
    data[index] += tone * env * volume;
  }
}

function buildVictory(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 5.2, 2);
  const data = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);
  const rate = buffer.sampleRate;
  const melody: [number, number][] = [
    [0.0, 261.63],
    [0.28, 329.63],
    [0.56, 392.0],
    [0.84, 523.25],
    [1.35, 392.0],
    [1.63, 523.25],
    [1.91, 659.25],
    [2.2, 783.99],
    [2.9, 659.25],
    [3.2, 523.25],
    [3.5, 392.0],
  ];
  for (const [start, freq] of melody) addBell(data, rate, start, freq, 3.2, 0.32);
  for (let i = 0; i < data.length; i += 1) {
    const t = i / rate;
    const pad =
      (Math.sin(TAU * 130.81 * t) * 0.05 + Math.sin(TAU * 196.0 * t) * 0.04) *
      Math.min(1, t * 1.5) *
      Math.exp(-Math.max(0, t - 2.6) * 1.4);
    data[i] += pad;
    right[i] = data[i] * 0.94;
  }
  normalize(buffer, 0.7);
  return buffer;
}

function buildHourChime(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 1.9, 2);
  const data = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);
  addBell(data, buffer.sampleRate, 0.0, 523.25, 1.6, 0.3);
  addBell(data, buffer.sampleRate, 0.42, 392.0, 1.4, 0.24);
  addBell(right, buffer.sampleRate, 0.05, 523.25, 1.6, 0.26);
  addBell(right, buffer.sampleRate, 0.47, 392.0, 1.4, 0.2);
  normalize(buffer, 0.5);
  return buffer;
}

function buildMusicBox(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 15, 1);
  const data = buffer.getChannelData(0);
  const rate = buffer.sampleRate;
  // Original minor-key lullaby in 3/4.
  const notes: [number, number][] = [
    [0.0, 440],
    [0.62, 523.25],
    [1.24, 659.25],
    [2.2, 880],
    [2.82, 659.25],
    [3.44, 523.25],
    [4.4, 698.46],
    [5.02, 659.25],
    [5.64, 523.25],
    [6.6, 493.88],
    [7.22, 440],
    [7.84, 392],
    [8.8, 440],
    [9.42, 523.25],
    [10.04, 698.46],
    [11.0, 659.25],
    [11.62, 523.25],
    [12.24, 440],
  ];
  for (const [start, freq] of notes) {
    addBell(data, rate, start, freq, 2.4, 0.24);
    addBell(data, rate, start + 0.012, freq * 1.003, 2.2, 0.1);
  }
  // Mechanical music-box noise.
  const rand = mulberry32(6161);
  const low = { value: 0 };
  for (let i = 0; i < data.length; i += 1) {
    const t = i / rate;
    const creak = onePoleLow(low, rand() * 2 - 1, 0.02) * 0.018;
    const motor = Math.sin(TAU * 3.1 * t) * 0.006;
    data[i] += creak + motor;
  }
  normalize(buffer, 0.5);
  return buffer;
}

function buildAlarm(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 2.4, 1);
  const data = buffer.getChannelData(0);
  const rate = buffer.sampleRate;
  for (let i = 0; i < data.length; i += 1) {
    const t = i / rate;
    const pulse = Math.pow(Math.max(0, Math.sin(TAU * 1.5 * t)), 2);
    const tone =
      Math.sin(TAU * 440 * t) * 0.16 +
      Math.sin(TAU * 554.37 * t) * 0.1 +
      Math.sin(TAU * 660 * t) * 0.05;
    const gate = t % 1.2 < 0.7 ? 1 : 0.15;
    data[i] = tone * (0.4 + pulse * 0.6) * gate;
  }
  applyEdgeFade(buffer, 0.02);
  normalize(buffer, 0.4);
  return buffer;
}

function buildWhisper(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 3.2, 2);
  const rand = mulberry32(7373);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);
  let lowL = 0;
  let lowR = 0;
  for (let i = 0; i < left.length; i += 1) {
    const t = i / buffer.sampleRate;
    const env = Math.min(1, t * 4) * Math.max(0, 1 - Math.max(0, t - 1.4) * 0.9);
    const f = 700 + Math.sin(t * 2.2) * 380 + Math.sin(t * 7.7) * 120;
    const nL = rand() * 2 - 1;
    const nR = rand() * 2 - 1;
    lowL += (nL - lowL) * 0.3;
    lowR += (nR - lowR) * 0.3;
    const f1 = formantGain(f, 550, 240) + formantGain(f, 1500, 380) * 0.5;
    left[i] = (lowL * (0.35 + f1) + Math.sin(TAU * f * t) * 0.04) * env * 0.5;
    right[i] = (lowR * (0.35 + f1 * 0.8) + Math.sin(TAU * f * 1.01 * t) * 0.03) * env * 0.42;
  }
  normalize(buffer, 0.45);
  return buffer;
}

function buildMetalGroan(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 2.6, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(8383);
  const low = { value: 0 };
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const env = Math.min(1, t * 3) * Math.exp(-t * 0.7);
    const freq = 76 + Math.sin(t * 1.7) * 9 - t * 3;
    const tone =
      Math.sin(TAU * freq * t) * 0.35 +
      Math.sin(TAU * freq * 2.7 * t) * 0.12 +
      Math.sin(TAU * freq * 5.1 * t) * 0.05;
    const grit = onePoleLow(low, rand() * 2 - 1, 0.02) * 0.1;
    data[i] = (tone + grit) * env;
  }
  normalize(buffer, 0.6);
  return buffer;
}

function buildVentClang(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 1.3, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(9494);
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const env = Math.exp(-t * 6);
    const ring =
      Math.sin(TAU * 456 * t) * 0.3 * Math.exp(-t * 3) +
      Math.sin(TAU * 921 * t) * 0.18 * Math.exp(-t * 4) +
      Math.sin(TAU * 1467 * t) * 0.08 * Math.exp(-t * 5);
    const hit = t < 0.03 ? (rand() * 2 - 1) * 0.8 : 0;
    data[i] = ring * env + hit;
  }
  normalize(buffer, 0.65);
  return buffer;
}

function buildVentScrape(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 3.6, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(31337);
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const cycle = t % 1.2;
    const env = Math.min(1, cycle * 18) * Math.exp(-cycle * 7);
    const scratch = (rand() * 2 - 1) * env * 0.4;
    const drag = Math.sin(TAU * (240 + Math.sin(t * 21) * 110) * t) * env * 0.16;
    const body = Math.sin(TAU * 43 * t) * 0.1 + Math.sin(TAU * 67 * t) * 0.05;
    const rattle = t > 1.9 && t < 2.25 ? Math.sin(TAU * 380 * (t - 1.9)) * Math.exp(-(t - 1.9) * 16) * 0.3 : 0;
    data[i] = scratch + drag + body + rattle;
  }
  applyEdgeFade(buffer, 0.18);
  normalize(buffer, 0.55);
  return buffer;
}

function buildVentBreath(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 4.2, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(4747);
  const low = { value: 0 };
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const cycle = t % 2.1;
    const inhale = cycle < 0.75 ? Math.sin((cycle / 0.75) * Math.PI) : 0;
    const exhale = cycle > 0.9 ? Math.sin(((cycle - 0.9) / 1.2) * Math.PI) : 0;
    const n = onePoleLow(low, rand() * 2 - 1, 0.06);
    const rasp = n * (inhale * 0.5 + exhale * 0.38);
    const motor = Math.sin(TAU * 52 * t) * 0.05 + Math.sin(TAU * 78 * t) * 0.025;
    data[i] = rasp * 1.8 + motor;
  }
  applyEdgeFade(buffer, 0.2);
  normalize(buffer, 0.4);
  return buffer;
}

function buildVentBang(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 1.1, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(5151);
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const env = Math.exp(-t * 9);
    const boom = Math.sin(TAU * 71 * t) * 0.55 + Math.sin(TAU * 118 * t) * 0.3;
    const ring = Math.sin(TAU * 780 * t) * 0.18 * Math.exp(-t * 4);
    const hit = t < 0.02 ? (rand() * 2 - 1) * 0.9 : 0;
    const rattle = t > 0.15 ? Math.sin(TAU * 310 * (t - 0.15)) * Math.exp(-(t - 0.15) * 10) * 0.2 : 0;
    data[i] = (boom + ring + rattle) * env + hit;
  }
  normalize(buffer, 0.8);
  return buffer;
}

function buildGrimbleScream(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 2.2, 2);
  const data = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);
  const rand = mulberry32(9090);
  const low = { value: 0 };
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const env = Math.min(1, t * 30) * Math.exp(-t * 1.05);
    const screech = Math.sin(TAU * (340 + Math.sin(t * 28) * 60 - t * 40) * t) * 0.45;
    const growl = saw(t * (48 - t * 9)) * 0.4 + Math.sin(TAU * (31 - t * 5) * t) * 0.5;
    const metallic = Math.sin(TAU * 2140 * t) * 0.14 * Math.exp(-t * 3);
    const grind = onePoleLow(low, rand() * 2 - 1, 0.16) * 0.42;
    data[i] = softClip(screech + growl + metallic + grind) * env;
    right[i] = softClip(screech * 0.92 + growl * 1.02 + metallic * 0.8 + grind * 0.9) * env;
  }
  normalize(buffer, 0.95);
  return buffer;
}

function buildPaper(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 0.55, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(1010);
  let low = 0;
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const env = Math.min(1, t * 30) * Math.exp(-t * 6.5);
    low += ((rand() * 2 - 1) - low) * 0.6;
    const rustle = (rand() * 2 - 1) * 0.25 + low * 0.5;
    data[i] = rustle * env;
  }
  normalize(buffer, 0.45);
  return buffer;
}

function buildHeartbeat(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 1.5, 1);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const first = Math.sin(TAU * 48 * t) * Math.exp(-t * 12) * 0.8;
    const secondT = Math.max(0, t - 0.23);
    const second = t > 0.23 ? Math.sin(TAU * 42 * secondT) * Math.exp(-secondT * 14) * 0.55 : 0;
    data[i] = first + second;
  }
  applyEdgeFade(buffer, 0.02);
  normalize(buffer, 0.7);
  return buffer;
}

function buildUi(ctx: AudioContext, select: boolean): AudioBuffer {
  const buffer = createBuffer(ctx, select ? 0.24 : 0.09, 1);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const env = Math.exp(-t * (select ? 22 : 60));
    const freq = select ? 720 : 1400;
    data[i] = (Math.sin(TAU * freq * t) * 0.4 + Math.sin(TAU * freq * 1.5 * t) * 0.14) * env;
  }
  normalize(buffer, 0.35);
  return buffer;
}

function buildHover(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 0.055, 1);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const env = Math.exp(-t * 90);
    data[i] = (Math.sin(TAU * 1750 * t) * 0.26 + Math.sin(TAU * 2620 * t) * 0.08) * env;
  }
  applyEdgeFade(buffer, 0.005);
  normalize(buffer, 0.22);
  return buffer;
}

function buildReceiptPrint(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 2.6, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(1986);
  let low = 0;
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    // Dot-matrix strikes repeat at the line rate, with paper feed underneath.
    const line = t % 0.19;
    const strike = Math.exp(-line * 90);
    const head = Math.sin(TAU * (1120 + Math.sin(t * 6.2) * 45) * t) * 0.055 * strike;
    const chatter = (rand() * 2 - 1) * strike * 0.19;
    low += ((rand() * 2 - 1) - low) * 0.08;
    const feed = low * 0.1 + Math.sin(TAU * 92 * t) * 0.03;
    const ratchet = t % 0.76 < 0.018 ? (rand() * 2 - 1) * 0.34 : 0;
    const fade = Math.min(1, t * 8) * Math.min(1, (2.6 - t) * 5);
    data[i] = (head + chatter + feed + ratchet) * fade;
  }
  applyEdgeFade(buffer, 0.02);
  normalize(buffer, 0.5);
  return buffer;
}

function buildStampThud(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 0.55, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(4417);
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const thud = Math.sin(TAU * 62 * t) * Math.exp(-t * 28) * 0.9;
    const slap = (rand() * 2 - 1) * Math.exp(-t * 55) * 0.55;
    const paper = (rand() * 2 - 1) * Math.exp(-t * 18) * 0.12;
    data[i] = thud + slap + paper;
  }
  applyEdgeFade(buffer, 0.015);
  normalize(buffer, 0.82);
  return buffer;
}

function buildJumpscare(ctx: AudioContext, kind: 'barnaby' | 'marlow' | 'pepper' | 'vex'): AudioBuffer {
  const buffer = createBuffer(ctx, kind === 'barnaby' ? 1.9 : 1.8, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(kind.length * 173 + kind.charCodeAt(0));
  const low = { value: 0 };
  const low2 = { value: 0 };
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const env = Math.min(1, t * 22) * Math.exp(-t * 1.15);
    let sample = 0;
    if (kind === 'barnaby') {
      const growl = saw(t * (74 - t * 12)) * 0.55 + Math.sin(TAU * (48 - t * 8) * t) * 0.5;
      const sub = Math.sin(TAU * 27 * t) * 0.5;
      const rasp = onePoleLow(low, rand() * 2 - 1, 0.09) * 0.6;
      sample = softClip(growl + sub * 0.8 + rasp) * env;
    } else if (kind === 'marlow') {
      const glide = 1500 * Math.exp(-t * 1.4) + 240;
      const scream = Math.sin(TAU * glide * t + Math.sin(t * 33) * 2.2) * 0.6;
      const overtone = Math.sin(TAU * (glide * 2.01) * t) * 0.2;
      const scrape = onePoleLow(low, rand() * 2 - 1, 0.4) * 0.3;
      sample = (scream + overtone + scrape) * env;
    } else if (kind === 'pepper') {
      const carrier = saw(t * (520 + Math.sin(t * 19) * 130)) * 0.5;
      const squawkMod = 0.35 + 0.65 * Math.abs(Math.sin(TAU * 17 * t));
      const beak = square(t * 1300) * 0.12 * Math.exp(-((t % 0.4) * 9));
      const noise = onePoleLow(low, rand() * 2 - 1, 0.5) * 0.25;
      sample = (carrier + beak + noise) * squawkMod * env;
    } else {
      const carrier = Math.sin(TAU * 260 * t + Math.sin(TAU * 880 * t) * 7);
      const metal = Math.sin(TAU * 1830 * t) * 0.22 * Math.exp(-t * 2.2);
      const gate = Math.sin(TAU * 11 * t) > -0.4 ? 1 : 0.12;
      const grind = onePoleLow(low2, rand() * 2 - 1, 0.22) * 0.35;
      sample = (carrier * 0.7 + metal + grind) * gate * env;
    }
    data[i] = sample;
  }
  normalize(buffer, 0.92);
  return buffer;
}

/* -------------------------------------------------------------------------- */
/* Expanded mix: character identities, rooms and interaction detail           */
/* -------------------------------------------------------------------------- */

const CHARACTER_SEEDS = { barnaby: 3101, marlow: 3102, pepper: 3103, vex: 3104 } as const;

function buildCharacterStep(ctx: AudioContext, kind: CharacterAudioId): AudioBuffer {
  const seconds = kind === 'barnaby' ? 0.8 : kind === 'marlow' ? 0.5 : kind === 'pepper' ? 0.6 : 0.72;
  const buffer = createBuffer(ctx, seconds, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(CHARACTER_SEEDS[kind]);
  const low = { value: 0 };
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    let sample = 0;
    if (kind === 'barnaby') {
      const thud = Math.sin(TAU * 46 * t) * Math.exp(-t * 8) * 0.85;
      const weight = Math.sin(TAU * 69 * t) * Math.exp(-t * 5) * 0.35;
      const cloth = onePoleLow(low, rand() * 2 - 1, 0.06) * Math.exp(-t * 7) * 0.3;
      const servo = t > 0.16 ? Math.sin(TAU * (154 + (t - 0.16) * 30) * (t - 0.16)) * Math.exp(-(t - 0.16) * 9) * 0.06 : 0;
      sample = thud + weight + cloth + servo;
    } else if (kind === 'marlow') {
      const tap = Math.sin(TAU * 138 * t) * Math.exp(-t * 24) * 0.72;
      const tick = Math.sin(TAU * 1680 * t) * Math.exp(-t * 55) * 0.18;
      const air = onePoleLow(low, rand() * 2 - 1, 0.35) * Math.exp(-t * 20) * 0.24;
      const whine = Math.sin(TAU * (520 + t * 380) * t) * Math.exp(-t * 12) * 0.1;
      sample = tap + tick + air + whine;
    } else if (kind === 'pepper') {
      const tap = Math.sin(TAU * 196 * t) * Math.exp(-t * 20) * 0.5;
      const clatter = Math.sin(TAU * 1120 * t) * Math.exp(-t * 26) * 0.16 +
        (t > 0.08 ? Math.sin(TAU * 1480 * (t - 0.08)) * Math.exp(-(t - 0.08) * 34) * 0.12 : 0);
      const rattle = onePoleLow(low, rand() * 2 - 1, 0.5) * Math.exp(-t * 14) * 0.2;
      sample = tap + clatter + rattle;
    } else {
      const thud = Math.sin(TAU * 62 * t) * Math.exp(-t * 12) * 0.55;
      const drag = onePoleLow(low, rand() * 2 - 1, 0.025) * Math.min(1, t * 20) * Math.exp(-t * 3.6) * 0.48;
      const grit = (rand() * 2 - 1) * Math.exp(-t * 30) * 0.08;
      const creak = Math.sin(TAU * (240 + Math.sin(t * 28) * 60) * t) * Math.exp(-t * 5) * 0.08;
      sample = thud + drag + grit + creak;
    }
    data[i] = sample;
  }
  normalize(buffer, kind === 'barnaby' ? 0.85 : 0.7);
  return buffer;
}

function buildWalkLoop(ctx: AudioContext, kind: CharacterAudioId): AudioBuffer {
  const seconds = kind === 'barnaby' ? 1.7 : kind === 'marlow' ? 1.1 : kind === 'pepper' ? 1.0 : 1.4;
  const buffer = createBuffer(ctx, seconds, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(CHARACTER_SEEDS[kind] + 50);
  const low = { value: 0 };
  const hits = kind === 'barnaby' ? [0.02, 0.87] : kind === 'marlow' ? [0.02, 0.39, 0.76] : kind === 'pepper' ? [0.02, 0.34, 0.67] : [0.02, 0.72];
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    let sample = 0;
    for (const at of hits) {
      const local = t - at;
      if (local < 0) continue;
      if (kind === 'barnaby') {
        sample += Math.sin(TAU * 49 * local) * Math.exp(-local * 10) * 0.5;
        sample += onePoleLow(low, rand() * 2 - 1, 0.035) * Math.exp(-local * 9) * 0.22;
      } else if (kind === 'marlow') {
        sample += Math.sin(TAU * 154 * local) * Math.exp(-local * 28) * 0.38;
        sample += Math.sin(TAU * 1960 * local) * Math.exp(-local * 60) * 0.08;
      } else if (kind === 'pepper') {
        sample += Math.sin(TAU * 220 * local) * Math.exp(-local * 22) * 0.28;
        sample += Math.sin(TAU * 1310 * local) * Math.exp(-local * 34) * 0.09;
      } else {
        sample += Math.sin(TAU * 67 * local) * Math.exp(-local * 14) * 0.3;
        sample += onePoleLow(low, rand() * 2 - 1, 0.02) * Math.exp(-local * 4) * 0.2;
      }
    }
    data[i] = sample;
  }
  applyEdgeFade(buffer, 0.04);
  normalize(buffer, 0.55);
  return buffer;
}

function buildCharacterServo(ctx: AudioContext, kind: CharacterAudioId): AudioBuffer {
  const seconds = kind === 'barnaby' ? 1.1 : kind === 'marlow' ? 0.75 : kind === 'pepper' ? 0.7 : 0.9;
  const buffer = createBuffer(ctx, seconds, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(CHARACTER_SEEDS[kind] + 90);
  const base = kind === 'barnaby' ? 150 : kind === 'marlow' ? 620 : kind === 'pepper' ? 860 : 240;
  const glide = kind === 'barnaby' ? 40 : kind === 'marlow' ? 260 : kind === 'pepper' ? -190 : 90;
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const env = Math.min(1, t * 24) * Math.exp(-t * (kind === 'barnaby' ? 2.8 : 3.8));
    const freq = base + Math.sin(t * (kind === 'marlow' ? 17 : 7)) * (base * 0.08) + t * glide;
    const tone = Math.sin(TAU * freq * t) * 0.28 + saw(t * freq * 0.5) * 0.06;
    const grit = onePoleLow({ value: 0 }, rand() * 2 - 1, kind === 'vex' ? 0.2 : 0.08) * 0.12;
    const tick = t > 0.06 && t < 0.11 ? Math.sin(TAU * 2400 * t) * 0.1 : 0;
    data[i] = (tone + grit + tick) * env;
  }
  normalize(buffer, 0.52);
  return buffer;
}

function buildCharacterBreath(ctx: AudioContext, kind: CharacterAudioId): AudioBuffer {
  const seconds = kind === 'barnaby' ? 5.5 : kind === 'marlow' ? 4.4 : kind === 'pepper' ? 4.2 : 4.8;
  const buffer = createBuffer(ctx, seconds, 2);
  const rand = mulberry32(CHARACTER_SEEDS[kind] + 170);
  const low = [{ value: 0 }, { value: 0 }];
  const period = kind === 'barnaby' ? 2.7 : kind === 'marlow' ? 1.55 : kind === 'pepper' ? 1.3 : 1.75;
  fillStereo(buffer, (t, channel) => {
    const cycle = t % period;
    const inhale = cycle < period * 0.32 ? Math.sin((cycle / (period * 0.32)) * Math.PI) : 0;
    const exhale = cycle > period * 0.45 ? Math.sin(((cycle - period * 0.45) / (period * 0.5)) * Math.PI) : 0;
    const air = onePoleLow(low[channel], rand() * 2 - 1, kind === 'barnaby' ? 0.035 : kind === 'marlow' ? 0.16 : 0.1);
    let sample = air * (inhale * 0.34 + exhale * 0.22);
    if (kind === 'barnaby') {
      sample += Math.sin(TAU * 37 * t) * 0.08 + Math.sin(TAU * 55 * t) * 0.025;
    } else if (kind === 'marlow') {
      sample += Math.sin(TAU * 740 * t + Math.sin(t * 8) * 0.6) * 0.015 * (inhale + exhale);
    } else if (kind === 'pepper') {
      const cluck = Math.max(0, Math.sin(TAU * 18 * t)) ** 12;
      sample += Math.sin(TAU * (310 + Math.sin(t * 41) * 90) * t) * cluck * 0.035;
    } else {
      sample += Math.sin(TAU * 63 * t) * 0.04 + (rand() > 0.998 ? (rand() * 2 - 1) * 0.08 : 0);
    }
    return sample;
  }, CHARACTER_SEEDS[kind] + 170);
  applyEdgeFade(buffer, 0.15);
  normalize(buffer, 0.38);
  return buffer;
}

function buildCharacterAttack(ctx: AudioContext, kind: CharacterAudioId): AudioBuffer {
  const buffer = createBuffer(ctx, kind === 'barnaby' ? 1.4 : 1.0, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(CHARACTER_SEEDS[kind] + 230);
  const low = { value: 0 };
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const env = Math.min(1, t * 30) * Math.exp(-t * 4.5);
    let sample = 0;
    if (kind === 'barnaby') {
      sample = softClip(Math.sin(TAU * (58 - t * 14) * t) * 0.8 + saw(t * 91) * 0.28 + onePoleLow(low, rand() * 2 - 1, 0.08) * 0.4);
    } else if (kind === 'marlow') {
      sample = Math.sin(TAU * (980 + Math.sin(t * 42) * 220) * t) * 0.5 + onePoleLow(low, rand() * 2 - 1, 0.4) * 0.28;
    } else if (kind === 'pepper') {
      sample = square(t * (420 + Math.sin(t * 25) * 140)) * 0.24 + Math.sin(TAU * 1600 * t) * 0.18 + onePoleLow(low, rand() * 2 - 1, 0.55) * 0.3;
    } else {
      sample = Math.sin(TAU * 170 * t + Math.sin(TAU * 620 * t) * 4) * 0.4 + Math.sin(TAU * 1730 * t) * 0.16 + onePoleLow(low, rand() * 2 - 1, 0.2) * 0.3;
    }
    data[i] = sample * env;
  }
  normalize(buffer, 0.85);
  return buffer;
}

function buildDoorSlam(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 1.3, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(7171);
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const hit = t < 0.025 ? (rand() * 2 - 1) * 1.1 : 0;
    const boom = Math.sin(TAU * 54 * t) * Math.exp(-t * 8) * 0.8;
    const metal = Math.sin(TAU * 448 * t) * Math.exp(-t * 3.2) * 0.22 + Math.sin(TAU * 917 * t) * Math.exp(-t * 4.8) * 0.12;
    const rattle = t > 0.18 ? Math.sin(TAU * 306 * (t - 0.18)) * Math.exp(-(t - 0.18) * 8) * 0.15 : 0;
    data[i] = hit + boom + metal + rattle;
  }
  normalize(buffer, 0.9);
  return buffer;
}

function buildButtonPress(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 0.18, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(8181);
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const click = (rand() * 2 - 1) * Math.exp(-t * 150) * 0.5;
    const body = Math.sin(TAU * 780 * t) * Math.exp(-t * 70) * 0.2;
    const spring = Math.sin(TAU * 190 * t) * Math.exp(-t * 40) * 0.08;
    data[i] = click + body + spring;
  }
  normalize(buffer, 0.55);
  return buffer;
}

function buildMonitor(ctx: AudioContext, opening: boolean): AudioBuffer {
  const buffer = createBuffer(ctx, opening ? 0.8 : 0.6, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(opening ? 9191 : 9192);
  const low = { value: 0 };
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const latch = t < 0.04 ? Math.sin(TAU * 1200 * t) * Math.exp(-t * 100) * 0.3 : 0;
    const motor = Math.sin(TAU * (opening ? 110 + t * 160 : 280 - t * 120) * t) * Math.min(1, t * 15) * Math.exp(-t * 4) * 0.16;
    const screen = onePoleLow(low, rand() * 2 - 1, 0.4) * Math.min(1, t * 8) * Math.exp(-t * 5) * 0.2;
    data[i] = latch + motor + screen;
  }
  normalize(buffer, 0.5);
  return buffer;
}

function buildVentShutter(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 1.2, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(2210);
  const low = { value: 0 };
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const motor = Math.sin(TAU * (95 + t * 70) * t) * Math.min(1, t * 12) * 0.16;
    const hitT = Math.max(0, t - 0.55);
    const hit = t > 0.55 ? Math.sin(TAU * 82 * hitT) * Math.exp(-hitT * 18) * 0.75 : 0;
    const ring = t > 0.55 ? Math.sin(TAU * 630 * hitT) * Math.exp(-hitT * 6) * 0.18 : 0;
    const rattle = onePoleLow(low, rand() * 2 - 1, 0.25) * Math.min(1, t * 10) * 0.1;
    data[i] = motor + hit + ring + rattle;
  }
  normalize(buffer, 0.8);
  return buffer;
}

function buildVentRattle(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 2.4, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(5511);
  const low = { value: 0 };
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const shake = 0.55 + 0.45 * Math.sin(TAU * 13 * t) + 0.2 * Math.sin(TAU * 31 * t);
    const metal = Math.sin(TAU * 247 * t) * 0.18 + Math.sin(TAU * 589 * t) * 0.1 + Math.sin(TAU * 1210 * t) * 0.04;
    const grit = onePoleLow(low, rand() * 2 - 1, 0.22) * 0.22;
    const knock = t % 0.8 < 0.03 ? (rand() * 2 - 1) * 0.3 : 0;
    data[i] = (metal * shake + grit) * Math.min(1, t * 4) * Math.min(1, (2.4 - t) * 3) + knock;
  }
  normalize(buffer, 0.55);
  return buffer;
}

function buildVentCrawl(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 3.2, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(6612);
  const low = { value: 0 };
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const cycle = t % 1.05;
    const drag = onePoleLow(low, rand() * 2 - 1, 0.03) * Math.min(1, cycle * 8) * Math.exp(-cycle * 5) * 0.42;
    const beat = Math.sin(TAU * (82 + Math.sin(t * 9) * 14) * t) * 0.12;
    const scrape = Math.sin(TAU * (300 + Math.sin(t * 23) * 120) * t) * Math.exp(-cycle * 7) * 0.08;
    const knock = cycle > 0.82 && cycle < 0.9 ? Math.sin(TAU * 460 * (cycle - 0.82)) * Math.exp(-(cycle - 0.82) * 40) * 0.2 : 0;
    data[i] = drag + beat + scrape + knock;
  }
  applyEdgeFade(buffer, 0.12);
  normalize(buffer, 0.5);
  return buffer;
}

function buildVentWarning(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 2.8, 2);
  const data = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);
  const rand = mulberry32(7713);
  const low = { value: 0 };
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const rise = Math.min(1, t / 2.1);
    const grind = onePoleLow(low, rand() * 2 - 1, 0.05) * rise * 0.2;
    const scrape = Math.sin(TAU * (180 + rise * 420 + Math.sin(t * 16) * 30) * t) * rise * 0.16;
    const pulse = Math.max(0, Math.sin(TAU * (2.2 + rise * 4) * t)) ** 4 * 0.16;
    const sub = Math.sin(TAU * 35 * t) * rise * 0.2;
    data[i] = grind + scrape + pulse + sub;
    right[i] = data[i] * 0.82 + Math.sin(TAU * 37 * t) * rise * 0.08;
  }
  normalize(buffer, 0.65);
  return buffer;
}

function buildVentImpact(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 1.4, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(8814);
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const hit = t < 0.02 ? (rand() * 2 - 1) * 1.1 : 0;
    const boom = Math.sin(TAU * 44 * t) * Math.exp(-t * 7) * 0.9;
    const duct = Math.sin(TAU * 182 * t) * Math.exp(-t * 4) * 0.3 + Math.sin(TAU * 711 * t) * Math.exp(-t * 5) * 0.15;
    const shake = t > 0.2 ? Math.sin(TAU * 280 * (t - 0.2)) * Math.exp(-(t - 0.2) * 6) * 0.18 : 0;
    data[i] = hit + boom + duct + shake;
  }
  normalize(buffer, 0.88);
  return buffer;
}

function buildPipes(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 3.8, 2);
  const rand = mulberry32(9915);
  fillStereo(buffer, (t, channel) => {
    let sample = Math.sin(TAU * 41 * t) * 0.035;
    for (const at of [0.4, 1.1, 2.35, 3.05]) {
      const local = t - at - channel * 0.02;
      if (local >= 0 && local < 0.9) {
        sample += (Math.sin(TAU * 390 * local) * 0.2 + Math.sin(TAU * 870 * local) * 0.1) * Math.exp(-local * 8);
      }
    }
    const drip = t > 2.9 && t < 3.1 ? Math.sin(TAU * 1300 * (t - 2.9)) * Math.exp(-(t - 2.9) * 30) * 0.12 : 0;
    return sample + drip + (rand() * 2 - 1) * 0.01;
  }, 9915);
  normalize(buffer, 0.45);
  return buffer;
}

function buildPipeRattle(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 2.2, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(10116);
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    let sample = 0;
    for (const at of [0.05, 0.32, 0.58, 0.81, 1.12]) {
      const local = t - at;
      if (local >= 0 && local < 0.4) sample += Math.sin(TAU * (540 + at * 300) * local) * Math.exp(-local * 18) * 0.3;
    }
    sample += (rand() * 2 - 1) * Math.exp(-t * 1.5) * 0.05;
    data[i] = sample;
  }
  normalize(buffer, 0.55);
  return buffer;
}

function buildDistanceSteps(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 3.4, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(11117);
  const low = { value: 0 };
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    let sample = 0;
    for (const at of [0.12, 0.68, 1.24, 1.86]) {
      const local = t - at;
      if (local < 0) continue;
      const env = Math.exp(-local * 12);
      sample += Math.sin(TAU * 58 * local) * env * 0.22;
      sample += onePoleLow(low, rand() * 2 - 1, 0.05) * env * 0.16;
      if (local > 0.16 && local < 0.3) sample += Math.sin(TAU * 380 * (local - 0.16)) * Math.exp(-(local - 0.16) * 20) * 0.05;
    }
    // Long, quiet tail sells the distance without a convolution reverb.
    data[i] = sample + Math.sin(TAU * 33 * t) * 0.015;
  }
  applyEdgeFade(buffer, 0.1);
  normalize(buffer, 0.4);
  return buffer;
}

function buildChildLaugh(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 2.8, 2);
  const rand = mulberry32(12118);
  const low = { value: 0 };
  fillStereo(buffer, (t, channel) => {
    const syllable = Math.max(0, Math.sin(TAU * 3.4 * t + channel * 0.02)) ** 2;
    const vibrato = Math.sin(TAU * 7.5 * t) * 18;
    const f0 = 330 + Math.sin(TAU * 1.7 * t) * 45 + vibrato;
    const voiced = Math.sin(TAU * f0 * t) * 0.2 + Math.sin(TAU * f0 * 2.01 * t) * 0.08;
    const breath = onePoleLow(low, rand() * 2 - 1, 0.5) * 0.12;
    const giggle = t > 0.4 && t < 2.3 ? Math.max(0, Math.sin(TAU * 6.2 * t)) ** 6 : 0;
    return (voiced * syllable + breath * giggle) * Math.min(1, t * 5) * Math.min(1, (2.8 - t) * 3);
  }, 12118);
  normalize(buffer, 0.38);
  return buffer;
}

function buildDistantSinging(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 7, 2);
  const rand = mulberry32(12617);
  const low = { value: 0 };
  // A wordless, half-remembered phrase sung by something that does not need
  // to breathe. Formants and room wash carry it; there is no intelligible lyric.
  fillStereo(buffer, (t, channel) => {
    const phrase = Math.max(0, Math.sin(Math.PI * (t / 7)));
    const noteA = t < 2.4 ? 196 : t < 4.2 ? 174.61 : t < 5.6 ? 146.83 : 164.81;
    const glide = Math.sin(TAU * 0.18 * t + channel * 0.6) * 2.2;
    const f0 = noteA + glide;
    const vowel = Math.sin(TAU * f0 * t) * 0.2 + Math.sin(TAU * f0 * 2 * t) * 0.06 + Math.sin(TAU * f0 * 3 * t) * 0.03;
    const formant =
      Math.sin(TAU * 730 * t + Math.sin(TAU * 3.1 * t) * 0.6) * 0.045 +
      Math.sin(TAU * 1090 * t) * 0.022 +
      Math.sin(TAU * 2440 * t) * 0.008;
    const air = onePoleLow(low, rand() * 2 - 1, 0.035) * 0.03;
    const pulse = 0.72 + 0.28 * Math.sin(TAU * 2.8 * t + channel);
    return (vowel + formant + air) * phrase * pulse * 0.7;
  }, 12617);
  applyEdgeFade(buffer, 0.5);
  normalize(buffer, 0.34);
  return buffer;
}

function buildBackstageBang(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 2.2, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(13119);
  const low = { value: 0 };
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const hit = Math.sin(TAU * 63 * t) * Math.exp(-t * 6) * 0.45;
    const crash = t > 0.08 ? onePoleLow(low, rand() * 2 - 1, 0.35) * Math.exp(-(t - 0.08) * 4) * 0.22 : 0;
    const ring = Math.sin(TAU * 390 * t) * Math.exp(-t * 2.5) * 0.1 + Math.sin(TAU * 830 * t) * Math.exp(-t * 3.4) * 0.05;
    data[i] = hit + crash + ring;
  }
  applyEdgeFade(buffer, 0.05);
  normalize(buffer, 0.55);
  return buffer;
}

function buildSpeakerBed(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 3.5, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(14120);
  const low = { value: 0 };
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const n = rand() * 2 - 1;
    const hiss = onePoleLow(low, n, 0.1) * 0.1;
    const hum = Math.sin(TAU * 120 * t) * 0.03 + Math.sin(TAU * 240 * t) * 0.012;
    const crackle = rand() > 0.9994 ? (rand() * 2 - 1) * 0.2 : 0;
    data[i] = (hiss + hum + crackle) * Math.min(1, t * 8) * Math.min(1, (3.5 - t) * 4);
  }
  normalize(buffer, 0.3);
  return buffer;
}

function buildMenuDrone(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 10, 2);
  fillStereo(buffer, (t, channel) => {
    const drift = 0.7 + 0.3 * Math.sin(TAU * 0.05 * t + channel);
    const low = Math.sin(TAU * 38 * t) * 0.12 + Math.sin(TAU * 57 * t + channel * 0.4) * 0.07;
    const air = Math.sin(TAU * 211 * t) * 0.008 + Math.sin(TAU * 317 * t) * 0.004;
    return (low + air) * drift;
  }, 15121);
  applyEdgeFade(buffer, 0.8);
  normalize(buffer, 0.5);
  return buffer;
}

function buildMenuHum(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 6, 1);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const mod = 0.85 + 0.15 * Math.sin(TAU * 0.3 * t);
    data[i] = (Math.sin(TAU * 60 * t) * 0.18 + Math.sin(TAU * 180 * t) * 0.05 + Math.sin(TAU * 240 * t) * 0.02) * mod;
  }
  applyEdgeFade(buffer, 0.2);
  normalize(buffer, 0.35);
  return buffer;
}

function buildRoomDining(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 8, 2);
  const rand = mulberry32(16122);
  const low = [{ value: 0 }, { value: 0 }];
  fillStereo(buffer, (t, channel) => {
    const murmur = onePoleLow(low[channel], rand() * 2 - 1, 0.018) * 0.22;
    const air = onePoleLow(low[channel], rand() * 2 - 1, 0.07) * 0.05;
    let clink = 0;
    for (const at of [1.7, 4.3]) {
      const local = t - at - channel * 0.04;
      if (local >= 0 && local < 0.5) clink += Math.sin(TAU * 1180 * local) * Math.exp(-local * 13) * 0.08;
    }
    return murmur + air + clink;
  }, 16122);
  applyEdgeFade(buffer, 0.4);
  normalize(buffer, 0.35);
  return buffer;
}

function buildRoomBackstage(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 8, 2);
  const rand = mulberry32(17123);
  const low = [{ value: 0 }, { value: 0 }];
  fillStereo(buffer, (t, channel) => {
    const air = onePoleLow(low[channel], rand() * 2 - 1, 0.01) * 0.05;
    let creak = 0;
    for (const at of [1.2, 5.4]) {
      const local = t - at - channel * 0.06;
      if (local >= 0 && local < 1.4) creak += Math.sin(TAU * (85 + local * 36) * local) * Math.sin((local / 1.4) * Math.PI) * 0.12;
    }
    const drip = t > 3.1 && t < 3.25 ? Math.sin(TAU * 900 * (t - 3.1)) * Math.exp(-(t - 3.1) * 40) * 0.09 : 0;
    return air + creak + drip;
  }, 17123);
  applyEdgeFade(buffer, 0.4);
  normalize(buffer, 0.32);
  return buffer;
}

function buildRoomStage(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 10, 2);
  const rate = buffer.sampleRate;
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);
  const notes: [number, number][] = [
    [0.8, 523.25], [2.2, 659.25], [4.0, 783.99], [6.4, 659.25], [8.0, 440],
  ];
  for (const [start, freq] of notes) {
    addBell(left, rate, start, freq, 2.8, 0.12);
    addBell(right, rate, start + 0.02, freq * 1.003, 2.8, 0.08);
  }
  const rand = mulberry32(18124);
  const low = { value: 0 };
  for (let i = 0; i < left.length; i += 1) {
    const t = i / rate;
    const air = onePoleLow(low, rand() * 2 - 1, 0.018) * 0.035;
    left[i] += air;
    right[i] += air * 0.8 + Math.sin(TAU * 31 * t) * 0.012;
  }
  applyEdgeFade(buffer, 0.5);
  normalize(buffer, 0.32);
  return buffer;
}

function buildRoomVent(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 6, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(19125);
  const low = { value: 0 };
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const rush = onePoleLow(low, rand() * 2 - 1, 0.03) * 0.2;
    const duct = Math.sin(TAU * 54 * t) * 0.04 + Math.sin(TAU * 81 * t) * 0.02;
    const rattle = t % 2.4 < 0.12 ? Math.sin(TAU * 340 * (t % 2.4)) * Math.exp(-(t % 2.4) * 22) * 0.1 : 0;
    data[i] = rush + duct + rattle;
  }
  applyEdgeFade(buffer, 0.3);
  normalize(buffer, 0.35);
  return buffer;
}

function buildVentilation(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 5, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(20126);
  const low = { value: 0 };
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const air = onePoleLow(low, rand() * 2 - 1, 0.05) * 0.11;
    const whir = Math.sin(TAU * 92 * t) * 0.02;
    data[i] = air + whir;
  }
  applyEdgeFade(buffer, 0.3);
  normalize(buffer, 0.3);
  return buffer;
}

function buildIntroduction(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 3.2, 2);
  const data = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);
  const rand = mulberry32(21127);
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const clock = t % 1.0 < 0.035 ? Math.sin(TAU * 2100 * (t % 1.0)) * Math.exp(-(t % 1.0) * 120) * 0.25 : 0;
    const motor = t > 0.8 ? Math.sin(TAU * (72 + (t - 0.8) * 45) * (t - 0.8)) * Math.min(1, (t - 0.8) * 4) * 0.12 : 0;
    const low = Math.sin(TAU * 39 * t) * Math.min(1, t * 1.4) * 0.16;
    data[i] = clock + motor + low + (rand() * 2 - 1) * 0.008;
    right[i] = data[i] * 0.92;
  }
  normalize(buffer, 0.5);
  return buffer;
}

function buildSixAm(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 4.2, 2);
  const data = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);
  const rate = buffer.sampleRate;
  for (const [start, freq] of [[0, 523.25], [0.42, 659.25], [0.84, 783.99], [1.3, 1046.5]] as [number, number][]) {
    addBell(data, rate, start, freq, 3.0, 0.28);
    addBell(right, rate, start + 0.008, freq * 1.002, 3.0, 0.24);
  }
  const rand = mulberry32(22128);
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const alarm = t > 1.8 ? Math.sin(TAU * 440 * t) * Math.max(0, Math.sin(TAU * 2 * t)) ** 2 * 0.08 : 0;
    const air = (rand() * 2 - 1) * 0.006;
    data[i] += alarm + air;
    right[i] += alarm + air;
  }
  normalize(buffer, 0.62);
  return buffer;
}

function buildReceiptMotor(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 2.6, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(23129);
  const low = { value: 0 };
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const motor = Math.sin(TAU * 78 * t) * 0.07 + saw(t * 39) * 0.025;
    const feed = onePoleLow(low, rand() * 2 - 1, 0.07) * 0.12;
    const step = t % 0.12 < 0.012 ? (rand() * 2 - 1) * 0.12 : 0;
    data[i] = (motor + feed + step) * Math.min(1, t * 6) * Math.min(1, (2.6 - t) * 6);
  }
  applyEdgeFade(buffer, 0.03);
  normalize(buffer, 0.4);
  return buffer;
}

function buildReceiptCut(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 0.5, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(24130);
  const low = { value: 0 };
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const snip = t < 0.03 ? (rand() * 2 - 1) * 0.5 : 0;
    const tear = onePoleLow(low, rand() * 2 - 1, 0.4) * Math.exp(-t * 12) * 0.35;
    const blade = Math.sin(TAU * 1800 * t) * Math.exp(-t * 60) * 0.12;
    data[i] = snip + tear + blade;
  }
  normalize(buffer, 0.4);
  return buffer;
}

function buildReceiptHum(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 3, 1);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    data[i] = Math.sin(TAU * 60 * t) * 0.06 + Math.sin(TAU * 120 * t) * 0.02 + Math.sin(TAU * 181 * t) * 0.008;
  }
  applyEdgeFade(buffer, 0.2);
  normalize(buffer, 0.28);
  return buffer;
}

function buildRainHeavy(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 8, 2);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);
  const rand = mulberry32(28132);
  const lowL = { value: 0 };
  const lowR = { value: 0 };
  for (let i = 0; i < left.length; i += 1) {
    const t = i / buffer.sampleRate;
    const washL = onePoleLow(lowL, rand() * 2 - 1, 0.18);
    const washR = onePoleLow(lowR, rand() * 2 - 1, 0.18);
    const drop = rand() < 0.003 ? (rand() * 2 - 1) * 0.34 : 0;
    const gust = 0.72 + Math.sin(TAU * 0.14 * t) * 0.18 + Math.sin(TAU * 0.37 * t + 1.2) * 0.1;
    left[i] = (washL * 0.42 + drop) * gust;
    right[i] = (washR * 0.4 + drop * 0.8) * gust;
  }
  applyEdgeFade(buffer, 0.3);
  normalize(buffer, 0.46);
  return buffer;
}

function buildWindOutside(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 9, 2);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);
  const rand = mulberry32(29133);
  const stateL = { value: 0 };
  const stateR = { value: 0 };
  for (let i = 0; i < left.length; i += 1) {
    const t = i / buffer.sampleRate;
    const swell = 0.35 + Math.sin(TAU * 0.09 * t) * 0.3 + Math.sin(TAU * 0.031 * t + 2) * 0.22;
    const lowL = onePoleLow(stateL, rand() * 2 - 1, 0.035);
    const lowR = onePoleLow(stateR, rand() * 2 - 1, 0.032);
    const whistle = Math.sin(TAU * (320 + Math.sin(t * 0.4) * 90) * t) * 0.008;
    left[i] = lowL * 0.45 * swell + whistle;
    right[i] = lowR * 0.43 * swell + whistle * 0.8;
  }
  applyEdgeFade(buffer, 0.4);
  normalize(buffer, 0.4);
  return buffer;
}

function buildWaterDrip(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 2.4, 2);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);
  const rand = mulberry32(30134);
  const drips = [0.18, 0.72, 1.08, 1.7, 2.12];
  for (const start of drips) {
    const freq = 900 + rand() * 1500;
    for (let i = 0; i < left.length; i += 1) {
      const t = i / buffer.sampleRate - start;
      if (t < 0) continue;
      const ping = Math.sin(TAU * freq * t) * Math.exp(-t * 24) * 0.22;
      const body = Math.sin(TAU * freq * 0.5 * t) * Math.exp(-t * 18) * 0.1;
      left[i] += ping + body;
      right[i] += (ping + body) * 0.82;
    }
  }
  for (let i = 0; i < left.length; i += 1) {
    left[i] += (rand() * 2 - 1) * 0.003;
    right[i] += (rand() * 2 - 1) * 0.003;
  }
  normalize(buffer, 0.4);
  return buffer;
}

function buildElectricSpark(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 1.1, 2);
  const data = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);
  const rand = mulberry32(31135);
  let burst = 0;
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    if (rand() < 0.0009) burst = 1;
    burst *= 0.9992;
    const crackle = burst * (rand() * 2 - 1) * 0.7;
    const zap = Math.sin(TAU * 1780 * t) * burst * 0.16;
    const hum = Math.sin(TAU * 60 * t) * Math.exp(-t * 1.8) * 0.05;
    data[i] = crackle + zap + hum;
    right[i] = data[i] * 0.92;
  }
  normalize(buffer, 0.55);
  return buffer;
}

function buildCarEngine(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 3, 2);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);
  const rand = mulberry32(32136);
  const low = { value: 0 };
  for (let i = 0; i < left.length; i += 1) {
    const t = i / buffer.sampleRate;
    const firing =
      Math.sin(TAU * 42 * t) * 0.22 +
      Math.sin(TAU * 84 * t + Math.sin(t * 9) * 0.2) * 0.11 +
      Math.sin(TAU * 126 * t) * 0.05;
    const road = onePoleLow(low, rand() * 2 - 1, 0.06) * 0.09;
    const modulation = 0.86 + Math.sin(TAU * 0.7 * t) * 0.1;
    left[i] = (firing + road) * modulation;
    right[i] = left[i] * 0.88;
  }
  applyEdgeFade(buffer, 0.04);
  normalize(buffer, 0.5);
  return buffer;
}

function buildWipers(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 3, 1);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(33137);
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const cycle = t % 1.5;
    const motor = 0.028 + Math.sin(TAU * 44 * t) * 0.012;
    const sweep = cycle < 1.1 ? Math.sin((cycle / 1.1) * Math.PI) : 0;
    const rubber = sweep * (0.05 + Math.sin(TAU * 210 * t) * 0.025 + (rand() * 2 - 1) * 0.01);
    const thunk = cycle < 0.02 ? Math.sin(TAU * 60 * cycle) * 0.18 : 0;
    data[i] = motor + rubber + thunk;
  }
  normalize(buffer, 0.32);
  return buffer;
}

function buildRadioStatic(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 4, 2);
  const data = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);
  const rand = mulberry32(34138);
  const low = { value: 0 };
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const hiss = onePoleLow(low, rand() * 2 - 1, 0.65) * 0.12;
    const carrier = Math.sin(TAU * (720 + Math.sin(TAU * 0.8 * t) * 60) * t) * 0.018;
    const fading = 0.45 + Math.sin(TAU * 0.27 * t + 1.3) * 0.35;
    data[i] = (hiss + carrier) * fading;
    right[i] = (hiss * 0.9 + carrier) * fading;
  }
  applyEdgeFade(buffer, 0.15);
  normalize(buffer, 0.22);
  return buffer;
}

function buildThunder(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 5, 2);
  const data = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);
  const rand = mulberry32(35139);
  const low = { value: 0 };
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const rumble = onePoleLow(low, rand() * 2 - 1, 0.012) * Math.exp(-t * 0.7) * 2.4;
    const crack = t < 0.12 ? (rand() * 2 - 1) * Math.exp(-t * 28) * 0.5 : 0;
    const roll = Math.sin(TAU * 32 * t) * Math.exp(-t * 0.9) * 0.1;
    data[i] = rumble + crack + roll;
    right[i] = data[i] * 0.88 + onePoleLow({ value: 0 }, rand() * 2 - 1, 0.01) * 0.4;
  }
  normalize(buffer, 0.72);
  return buffer;
}

function buildCarDoor(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 1, 2);
  const data = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);
  const rand = mulberry32(36140);
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const latch = t < 0.04 ? Math.sin(TAU * 180 * t) * Math.exp(-t * 80) * 0.35 : 0;
    const thud = Math.sin(TAU * 58 * t) * Math.exp(-t * 9) * 0.4;
    const seal = t > 0.18 ? (rand() * 2 - 1) * Math.exp(-(t - 0.18) * 14) * 0.08 : 0;
    data[i] = latch + thud + seal;
    right[i] = data[i] * 0.9;
  }
  normalize(buffer, 0.55);
  return buffer;
}

function buildElevatorHum(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 4, 1);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    data[i] =
      Math.sin(TAU * 58 * t) * 0.1 +
      Math.sin(TAU * 116 * t) * 0.04 +
      Math.sin(TAU * 174 * t + Math.sin(t * 2) * 0.3) * 0.018;
  }
  applyEdgeFade(buffer, 0.15);
  normalize(buffer, 0.3);
  return buffer;
}

function buildElevatorDing(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 2, 2);
  const data = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);
  addBell(data, buffer.sampleRate, 0.05, 880, 1.8, 0.3);
  addBell(right, buffer.sampleRate, 0.06, 884, 1.8, 0.28);
  addBell(data, buffer.sampleRate, 0.38, 660, 1.4, 0.2);
  addBell(right, buffer.sampleRate, 0.39, 664, 1.4, 0.18);
  normalize(buffer, 0.5);
  return buffer;
}

function buildJumpscareImpact(ctx: AudioContext): AudioBuffer {
  const buffer = createBuffer(ctx, 1.2, 2);
  const data = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);
  const rand = mulberry32(25131);
  for (let i = 0; i < data.length; i += 1) {
    const t = i / buffer.sampleRate;
    const hit = t < 0.012 ? (rand() * 2 - 1) * 1.2 : 0;
    const sub = Math.sin(TAU * 33 * t) * Math.exp(-t * 3.4) * 0.8;
    const crack = t > 0.04 ? onePoleLow({ value: 0 }, rand() * 2 - 1, 0.35) * Math.exp(-(t - 0.04) * 9) * 0.3 : 0;
    data[i] = hit + sub + crack;
    right[i] = data[i] * 0.9 + Math.sin(TAU * 37 * t) * Math.exp(-t * 3.4) * 0.08;
  }
  normalize(buffer, 0.9);
  return buffer;
}

/** Builds every buffer for the supplied context. */
export function buildAudioAssets(context: AudioContext): Map<AudioAssetName, AudioBuffer> {
  const assets = new Map<AudioAssetName, AudioBuffer>();
  assets.set('ambience', buildAmbience(context));
  assets.set('fan', buildFan(context));
  assets.set('hum', buildHum(context));
  assets.set('kitchen', buildKitchen(context));
  assets.set('buzz', buildBuzz(context));
  assets.set('doorClose', buildDoor(context, false));
  assets.set('doorOpen', buildDoor(context, true));
  assets.set('lightOn', buildLight(context, true));
  assets.set('lightOff', buildLight(context, false));
  assets.set('cameraSwitch', buildCameraSwitch(context));
  assets.set('static', buildStatic(context));
  assets.set('footstepHeavy', buildFootstep(context, true));
  assets.set('footstepLight', buildFootstep(context, false));
  assets.set('servo', buildServo(context));
  assets.set('phoneRing', buildPhoneRing(context));
  assets.set('phoneVoice', buildPhoneVoice(context));
  assets.set('phoneStatic', buildPhoneStatic(context));
  assets.set('powerDown', buildPowerDown(context));
  assets.set('powerOut', buildPowerOut(context));
  assets.set('victory', buildVictory(context));
  assets.set('hourChime', buildHourChime(context));
  assets.set('musicBox', buildMusicBox(context));
  assets.set('alarm', buildAlarm(context));
  assets.set('whisper', buildWhisper(context));
  assets.set('metalGroan', buildMetalGroan(context));
  assets.set('ventClang', buildVentClang(context));
  assets.set('ventScrape', buildVentScrape(context));
  assets.set('ventBreath', buildVentBreath(context));
  assets.set('ventBang', buildVentBang(context));
  assets.set('grimbleScream', buildGrimbleScream(context));
  assets.set('paper', buildPaper(context));
  assets.set('heartbeat', buildHeartbeat(context));
  assets.set('uiClick', buildUi(context, false));
  assets.set('uiHover', buildHover(context));
  assets.set('uiSelect', buildUi(context, true));
  assets.set('receiptPrint', buildReceiptPrint(context));
  assets.set('stampThud', buildStampThud(context));
  assets.set('jumpscareBarnaby', buildJumpscare(context, 'barnaby'));
  assets.set('jumpscareMarlow', buildJumpscare(context, 'marlow'));
  assets.set('jumpscarePepper', buildJumpscare(context, 'pepper'));
  assets.set('jumpscareVex', buildJumpscare(context, 'vex'));
  assets.set('jumpscareImpact', buildJumpscareImpact(context));
  assets.set('buttonPress', buildButtonPress(context));
  assets.set('doorSlam', buildDoorSlam(context));
  assets.set('monitorOpen', buildMonitor(context, true));
  assets.set('monitorClose', buildMonitor(context, false));
  assets.set('ventShutter', buildVentShutter(context));
  assets.set('ventRattle', buildVentRattle(context));
  assets.set('ventWarning', buildVentWarning(context));
  assets.set('ventCrawl', buildVentCrawl(context));
  assets.set('ventImpact', buildVentImpact(context));
  assets.set('pipes', buildPipes(context));
  assets.set('pipeRattle', buildPipeRattle(context));
  assets.set('distanceSteps', buildDistanceSteps(context));
  assets.set('childLaugh', buildChildLaugh(context));
  assets.set('distantSinging', buildDistantSinging(context));
  assets.set('backstageBang', buildBackstageBang(context));
  assets.set('speakerBed', buildSpeakerBed(context));
  assets.set('menuDrone', buildMenuDrone(context));
  assets.set('menuHum', buildMenuHum(context));
  assets.set('roomDining', buildRoomDining(context));
  assets.set('roomBackstage', buildRoomBackstage(context));
  assets.set('roomStage', buildRoomStage(context));
  assets.set('roomVent', buildRoomVent(context));
  assets.set('ventilation', buildVentilation(context));
  assets.set('introduction', buildIntroduction(context));
  assets.set('sixAm', buildSixAm(context));
  assets.set('receiptMotor', buildReceiptMotor(context));
  assets.set('receiptCut', buildReceiptCut(context));
  assets.set('receiptHum', buildReceiptHum(context));
  assets.set('rainHeavy', buildRainHeavy(context));
  assets.set('windOutside', buildWindOutside(context));
  assets.set('waterDrip', buildWaterDrip(context));
  assets.set('electricSpark', buildElectricSpark(context));
  assets.set('carEngine', buildCarEngine(context));
  assets.set('wipers', buildWipers(context));
  assets.set('radioStatic', buildRadioStatic(context));
  assets.set('thunder', buildThunder(context));
  assets.set('carDoor', buildCarDoor(context));
  assets.set('elevatorHum', buildElevatorHum(context));
  assets.set('elevatorDing', buildElevatorDing(context));
  for (const character of ['barnaby', 'marlow', 'pepper', 'vex'] as const) {
    assets.set(`step${capitalise(character)}` as AudioAssetName, buildCharacterStep(context, character));
    assets.set(`walk${capitalise(character)}` as AudioAssetName, buildWalkLoop(context, character));
    assets.set(`servo${capitalise(character)}` as AudioAssetName, buildCharacterServo(context, character));
    assets.set(`breath${capitalise(character)}` as AudioAssetName, buildCharacterBreath(context, character));
    assets.set(`attack${capitalise(character)}` as AudioAssetName, buildCharacterAttack(context, character));
  }
  return assets;
}
