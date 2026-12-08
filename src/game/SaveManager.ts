import {
  DEFAULT_BINDINGS,
  DEFAULT_SETTINGS,
  GAME_CONFIG,
  prefersPerformanceMode,
} from './GameConfig';
import type {
  CustomLevels,
  CustomScoreRecord,
  GameSettings,
  NightNumber,
  SaveData,
} from './types';

export interface CampaignStorage {
  read(): Promise<unknown | null>;
  write(data: unknown): Promise<void>;
  clear(): Promise<void>;
}

const DB_NAME = 'nightshift_afterhours';
const DB_STORE = 'campaign';
const DB_VERSION = 1;

class IndexedDbCampaignStorage implements CampaignStorage {
  private dbPromise: Promise<IDBDatabase> | null = null;

  private open(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;
    this.dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      let settled = false;
      let timer = 0;
      const fail = (error: Error) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        reject(error);
      };
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      timer = window.setTimeout(() => fail(new Error('IndexedDB open timed out')), 3000);
      request.onblocked = () => fail(new Error('IndexedDB is blocked by another tab'));
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(DB_STORE)) {
          db.createObjectStore(DB_STORE);
        }
      };
      request.onsuccess = () => {
        if (settled) {
          request.result.close();
          return;
        }
        settled = true;
        window.clearTimeout(timer);
        resolve(request.result);
      };
      request.onerror = () => fail(request.error ?? new Error('IndexedDB open failed'));
    });
    return this.dbPromise;
  }

  async read(): Promise<unknown | null> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(DB_STORE, 'readonly');
      const req = tx.objectStore(DB_STORE).get('campaign');
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error ?? new Error('IndexedDB read failed'));
    });
  }

  async write(data: unknown): Promise<void> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).put(data, 'campaign');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB write failed'));
    });
  }

  async clear(): Promise<void> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).delete('campaign');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB clear failed'));
    });
  }
}

class LocalStorageCampaignStorage implements CampaignStorage {
  async read(): Promise<unknown | null> {
    try {
      // Older builds used the legacy key; read it once so an upgrade migrates
      // the campaign rather than silently starting over.
      const raw =
        localStorage.getItem(GAME_CONFIG.saveKey) ??
        localStorage.getItem(GAME_CONFIG.legacySaveKey);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  async write(data: unknown): Promise<void> {
    localStorage.setItem(GAME_CONFIG.saveKey, JSON.stringify(data));
    localStorage.removeItem(GAME_CONFIG.legacySaveKey);
  }

  async clear(): Promise<void> {
    localStorage.removeItem(GAME_CONFIG.saveKey);
    localStorage.removeItem(GAME_CONFIG.legacySaveKey);
  }
}

export class MemoryCampaignStorage implements CampaignStorage {
  value: unknown | null = null;
  failRead = false;
  failWrite = false;

  async read(): Promise<unknown | null> {
    if (this.failRead) throw new Error('simulated read failure');
    return this.value;
  }

  async write(data: unknown): Promise<void> {
    if (this.failWrite) throw new Error('simulated write failure');
    this.value = JSON.parse(JSON.stringify(data));
  }

  async clear(): Promise<void> {
    this.value = null;
  }
}

export function createDefaultSave(): SaveData {
  return {
    version: 2,
    unlockedNights: [1],
    completedNights: [],
    customNightUnlocked: false,
    night6Unlocked: false,
    bestCustomScores: [],
    achievements: [],
    secrets: [],
    archive: [],
    jumpscares: [],
    endings: [],
    deaths: 0,
    shiftsCompleted: 0,
    highestNightStarted: 1,
    lastPlayedAt: 0,
    totalPlaySeconds: 0,
  };
}

function numberArray(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((v): v is number => typeof v === 'number' && Number.isFinite(v)))];
}

function stringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((v): v is string => typeof v === 'string'))];
}

function sanitizeLevels(value: unknown): CustomLevels {
  const candidate = (value ?? {}) as Partial<CustomLevels>;
  const clamp = (v: unknown) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(20, Math.round(v))) : 0;
  return {
    barnaby: clamp(candidate.barnaby),
    marlow: clamp(candidate.marlow),
    pepper: clamp(candidate.pepper),
    vex: clamp(candidate.vex),
    grimble: clamp(candidate.grimble),
  };
}

function sanitizeScores(value: unknown): CustomScoreRecord[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((entry): entry is Record<string, unknown> => typeof entry === 'object' && entry !== null)
    .map((entry) => ({
      date: typeof entry.date === 'number' ? entry.date : 0,
      levels: sanitizeLevels(entry.levels),
      score: typeof entry.score === 'number' && Number.isFinite(entry.score) ? entry.score : 0,
      survivedSeconds:
        typeof entry.survivedSeconds === 'number' && Number.isFinite(entry.survivedSeconds)
          ? entry.survivedSeconds
          : 0,
      powerRemaining:
        typeof entry.powerRemaining === 'number' && Number.isFinite(entry.powerRemaining)
          ? entry.powerRemaining
          : 0,
      victory: Boolean(entry.victory),
      hoursSurvived:
        typeof entry.hoursSurvived === 'number' && Number.isFinite(entry.hoursSurvived)
          ? entry.hoursSurvived
          : 0,
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);
}

/** Accepts any stored shape (including the legacy v1 payload) safely. */
export function migrateSave(raw: unknown): SaveData {
  const base = createDefaultSave();
  if (!raw || typeof raw !== 'object') return base;
  const data = raw as Record<string, unknown>;
  const completed = numberArray(data.completedNights).filter((n) => n >= 1 && n <= 6);
  const unlocked = numberArray(data.unlockedNights).filter((n) => n >= 1 && n <= 5);
  unlocked.push(1);
  for (const night of completed) {
    if (night < 5) unlocked.push(night + 1);
  }
  // Night 6 is exclusively a clipping secret. Older saves carry no clipping
  // flag, so they must recover the clippings before the sixth shift opens;
  // never infer access from Night 5 completion.
  const night6Unlocked =
    typeof data.night6Unlocked === 'boolean' ? data.night6Unlocked : false;
  if (night6Unlocked) unlocked.push(6);
  const standardCompleted = completed.filter((night) => night <= 5).length;
  const migrated: SaveData = {
    version: 2,
    unlockedNights: [...new Set(unlocked)].sort((a, b) => a - b),
    completedNights: [...new Set(completed)].sort((a, b) => a - b),
    customNightUnlocked: Boolean(data.customNightUnlocked) || completed.includes(5),
    night6Unlocked,
    bestCustomScores: sanitizeScores(data.bestCustomScores),
    achievements: stringArray(data.achievements),
    secrets: stringArray(data.secrets),
    archive: stringArray(data.archive),
    jumpscares: stringArray(data.jumpscares),
    endings: stringArray(data.endings),
    deaths: typeof data.deaths === 'number' && data.deaths >= 0 ? Math.floor(data.deaths) : 0,
    shiftsCompleted:
      typeof data.shiftsCompleted === 'number' && data.shiftsCompleted >= 0
        ? Math.floor(data.shiftsCompleted)
        : standardCompleted,
    highestNightStarted:
      typeof data.highestNightStarted === 'number'
        ? Math.max(1, Math.min(6, Math.floor(data.highestNightStarted)))
        : 1,
    lastPlayedAt: typeof data.lastPlayedAt === 'number' ? data.lastPlayedAt : 0,
    totalPlaySeconds:
      typeof data.totalPlaySeconds === 'number' && data.totalPlaySeconds >= 0
        ? data.totalPlaySeconds
        : 0,
  };
  return migrated;
}

export function isNightUnlocked(save: SaveData, night: number): boolean {
  if (night === 1) return true;
  if (night === 6) return save.night6Unlocked;
  return save.unlockedNights.includes(night);
}

export function nightPaycheck(night: number): number {
  return Math.round(
    (GAME_CONFIG.gameplay.nightPaycheckBase + night * GAME_CONFIG.gameplay.nightPaycheckStep) * 100,
  ) / 100;
}

export function applyNightCompletion(save: SaveData, night: number): SaveData {
  const completed = [...new Set([...save.completedNights, night])].sort((a, b) => a - b);
  const unlocked = new Set<number>([...save.unlockedNights, 1, night]);
  const next = night < 5 ? night + 1 : 5;
  unlocked.add(next);
  if (night >= 5) {
    return {
      ...save,
      completedNights: completed,
      unlockedNights: [...unlocked].sort((a, b) => a - b),
      customNightUnlocked: true,
      shiftsCompleted: save.shiftsCompleted + 1,
      lastPlayedAt: Date.now(),
    };
  }
  return {
    ...save,
    completedNights: completed,
    unlockedNights: [...unlocked].sort((a, b) => a - b),
    shiftsCompleted: save.shiftsCompleted + 1,
    lastPlayedAt: Date.now(),
  };
}

export function addCustomScore(save: SaveData, record: CustomScoreRecord): SaveData {
  const scores = [...save.bestCustomScores, record]
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);
  return { ...save, bestCustomScores: scores };
}

export function addAchievement(save: SaveData, id: string): SaveData {
  if (save.achievements.includes(id)) return save;
  return { ...save, achievements: [...save.achievements, id] };
}

export function addSecret(save: SaveData, id: string): SaveData {
  if (save.secrets.includes(id)) return save;
  return { ...save, secrets: [...save.secrets, id] };
}

export function addEnding(save: SaveData, id: string): SaveData {
  if (save.endings.includes(id)) return save;
  return { ...save, endings: [...save.endings, id], lastPlayedAt: Date.now() };
}

export function registerDeath(save: SaveData): SaveData {
  return { ...save, deaths: save.deaths + 1, lastPlayedAt: Date.now() };
}

/** Settings live in localStorage (small + synchronous), with validation. */
export class SettingsManager {
  static load(): GameSettings {
    try {
      const raw = localStorage.getItem(GAME_CONFIG.settingsKey);
      if (!raw) {
        return { ...SettingsManager.defaults(), performanceMode: prefersPerformanceMode() };
      }
      const parsed = JSON.parse(raw) as Partial<GameSettings>;
      return SettingsManager.sanitize(parsed);
    } catch {
      return { ...SettingsManager.defaults(), performanceMode: prefersPerformanceMode() };
    }
  }

  static defaults(): GameSettings {
    return { ...DEFAULT_SETTINGS, bindings: { ...DEFAULT_BINDINGS } };
  }

  static sanitize(raw: Partial<GameSettings>): GameSettings {
    const base = SettingsManager.defaults();
    const clamp = (value: unknown, min: number, max: number, fallback: number) =>
      typeof value === 'number' && Number.isFinite(value)
        ? Math.min(max, Math.max(min, value))
        : fallback;
    const preset = raw.graphicsPreset;
    const bindings = { ...base.bindings };
    if (raw.bindings && typeof raw.bindings === 'object') {
      for (const key of Object.keys(bindings) as (keyof typeof bindings)[]) {
        const value = raw.bindings[key];
        if (typeof value === 'string' && value.length > 0) bindings[key] = value;
      }
    }
    return {
      masterVolume: clamp(raw.masterVolume, 0, 1, base.masterVolume),
      musicVolume: clamp(raw.musicVolume, 0, 1, base.musicVolume),
      effectsVolume: clamp(raw.effectsVolume, 0, 1, base.effectsVolume),
      ambientVolume: clamp(raw.ambientVolume, 0, 1, base.ambientVolume),
      voiceVolume: clamp(raw.voiceVolume, 0, 1, base.voiceVolume),
      muted: typeof raw.muted === 'boolean' ? raw.muted : base.muted,
      mouseSensitivity: clamp(raw.mouseSensitivity, 0.2, 2.5, base.mouseSensitivity),
      brightness: clamp(raw.brightness, 0.55, 1.6, base.brightness),
      resolutionScale: clamp(raw.resolutionScale, 0.5, 1, base.resolutionScale),
      graphicsPreset:
        preset === 'LOW' || preset === 'MEDIUM' || preset === 'HIGH' || preset === 'ULTRA'
          ? preset
          : base.graphicsPreset,
      performanceMode:
        typeof raw.performanceMode === 'boolean'
          ? raw.performanceMode
          : prefersPerformanceMode(),
      nightDuration:
        typeof raw.nightDuration === 'number' &&
        (GAME_CONFIG.clock.durationOptions as readonly number[]).includes(raw.nightDuration)
          ? raw.nightDuration
          : base.nightDuration,
      reducedMotion: typeof raw.reducedMotion === 'boolean' ? raw.reducedMotion : base.reducedMotion,
      subtitles: typeof raw.subtitles === 'boolean' ? raw.subtitles : base.subtitles,
      fullscreen: typeof raw.fullscreen === 'boolean' ? raw.fullscreen : base.fullscreen,
      bindings,
    };
  }

  static save(settings: GameSettings): void {
    try {
      localStorage.setItem(GAME_CONFIG.settingsKey, JSON.stringify(settings));
    } catch {
      // A full/blocked storage should never break the game.
    }
  }
}

/**
 * Campaign save manager. Uses IndexedDB when available, falls back to
 * localStorage and finally to memory so a refresh never destroys unlocked nights.
 */
export class SaveManager {
  private storage: CampaignStorage;
  private fallback: CampaignStorage | null = null;
  private memory = new MemoryCampaignStorage();
  private writes: Promise<void> = Promise.resolve();
  data: SaveData = createDefaultSave();
  loadWarning: string | null = null;

  constructor(storage?: CampaignStorage) {
    if (storage) {
      this.storage = storage;
    } else if (typeof indexedDB !== 'undefined') {
      this.storage = new IndexedDbCampaignStorage();
      this.fallback = new LocalStorageCampaignStorage();
    } else {
      this.storage = new LocalStorageCampaignStorage();
    }
  }

  async load(): Promise<SaveData> {
    try {
      const raw = await this.storage.read();
      this.data = migrateSave(raw);
      return this.data;
    } catch (error) {
      this.loadWarning = 'Primary save store unavailable; using local fallback.';
      try {
        const raw = this.fallback ? await this.fallback.read() : await this.memory.read();
        this.data = migrateSave(raw);
        return this.data;
      } catch {
        this.loadWarning = 'Save data could not be read. Starting a fresh file.';
        this.data = createDefaultSave();
        return this.data;
      }
    }
  }

  async save(next?: Partial<SaveData>): Promise<void> {
    if (next) this.data = { ...this.data, ...next, version: 2 };
    this.data.lastPlayedAt = Date.now();
    // Serialise writes: story unlocks, deaths and shift completions can happen
    // in the same frame, and an older payload must never overwrite a newer one.
    const run = this.writes.then(() => this.writeCurrent());
    this.writes = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  private async writeCurrent(): Promise<void> {
    try {
      await this.storage.write(this.data);
      return;
    } catch {
      this.loadWarning = 'Primary save store unavailable; progress saved locally.';
    }
    try {
      if (this.fallback) await this.fallback.write(this.data);
      else await this.memory.write(this.data);
    } catch {
      this.loadWarning = 'Progress could not be persisted.';
    }
  }

  async commit(patch: Partial<SaveData>): Promise<SaveData> {
    this.data = { ...this.data, ...patch, version: 2 };
    await this.save();
    return this.data;
  }

  async reset(): Promise<SaveData> {
    this.data = createDefaultSave();
    try {
      await this.storage.clear();
    } catch {
      /* ignore */
    }
    try {
      if (this.fallback) await this.fallback.clear();
    } catch {
      /* ignore */
    }
    return this.data;
  }
}

export { GAME_CONFIG };
