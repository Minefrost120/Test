import type {
  ChapterId,
  ChapterProgress,
  EndingId,
  FreeRoamCheckpoint,
  FreeRoamSaveData,
} from './types';

const STORAGE_KEY = 'nightshift.aftermath.save.v1';

function createChapterProgress(): ChapterProgress {
  return { unlocked: false, completed: false, checkpoint: null };
}

export function createDefaultFreeRoamSave(): FreeRoamSaveData {
  return {
    version: 1,
    storyUnlocked: false,
    chapters: {
      1: { ...createChapterProgress(), unlocked: false },
      2: createChapterProgress(),
      3: createChapterProgress(),
    },
    evidence: [],
    recordings: [],
    endings: [],
    exploreSecrets: [],
    exploreFlags: [],
    exploreInteractions: [],
    roomsVisited: [],
    playSeconds: 0,
    lastPlayedAt: 0,
    lastEnding: null,
    introSeen: false,
  };
}

function stringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((entry): entry is string => typeof entry === 'string'))];
}

function number(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function sanitizeCheckpoint(value: unknown): FreeRoamCheckpoint | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  const chapter = number(raw.chapter, 1);
  if (chapter !== 1 && chapter !== 2 && chapter !== 3) return null;
  return {
    chapter,
    objective: Math.max(0, Math.floor(number(raw.objective, 0))),
    x: number(raw.x, 0),
    z: number(raw.z, 0),
    yaw: number(raw.yaw, 0),
    flags: stringArray(raw.flags),
    inventory: stringArray(raw.inventory),
    evidence: stringArray(raw.evidence),
    usedInteractions: stringArray(raw.usedInteractions),
    battery: Math.max(0, Math.min(1, number(raw.battery, 1))),
    savedAt: number(raw.savedAt, 0),
  };
}

function sanitizeChapter(value: unknown): ChapterProgress {
  if (!value || typeof value !== 'object') return createChapterProgress();
  const raw = value as Record<string, unknown>;
  return {
    unlocked: Boolean(raw.unlocked),
    completed: Boolean(raw.completed),
    checkpoint: sanitizeCheckpoint(raw.checkpoint),
  };
}

export function migrateFreeRoamSave(raw: unknown): FreeRoamSaveData {
  const base = createDefaultFreeRoamSave();
  if (!raw || typeof raw !== 'object') return base;
  const data = raw as Record<string, unknown>;
  const chaptersRaw = (data.chapters ?? {}) as Record<string, unknown>;
  const chapters = {
    1: sanitizeChapter(chaptersRaw['1']),
    2: sanitizeChapter(chaptersRaw['2']),
    3: sanitizeChapter(chaptersRaw['3']),
  };
  // Chapter one is always available once Story Mode unlocks. A saved deep
  // chapter implies the earlier chapters were opened.
  if (chapters[2].unlocked || chapters[2].completed || chapters[2].checkpoint) {
    chapters[1].unlocked = true;
  }
  if (chapters[3].unlocked || chapters[3].completed || chapters[3].checkpoint) {
    chapters[1].unlocked = true;
    chapters[2].unlocked = true;
  }
  const endings = stringArray(data.endings).filter((id): id is EndingId =>
    ['escape', 'coverup', 'truth', 'hidden'].includes(id),
  );
  return {
    version: 1,
    storyUnlocked: Boolean(data.storyUnlocked),
    chapters,
    evidence: stringArray(data.evidence),
    recordings: stringArray(data.recordings),
    endings,
    exploreSecrets: stringArray(data.exploreSecrets),
    exploreFlags: stringArray(data.exploreFlags),
    exploreInteractions: stringArray(data.exploreInteractions),
    roomsVisited: stringArray(data.roomsVisited),
    playSeconds: Math.max(0, number(data.playSeconds, 0)),
    lastPlayedAt: number(data.lastPlayedAt, 0),
    lastEnding: typeof data.lastEnding === 'string' && ['escape', 'coverup', 'truth', 'hidden'].includes(data.lastEnding)
      ? (data.lastEnding as EndingId)
      : null,
    introSeen: Boolean(data.introSeen),
  };
}

/**
 * Separate persistence for the free-roam modes. It never writes to the
 * campaign SaveData, so unlocking chapters cannot alter the six-night file.
 */
export class FreeRoamSaveManager {
  data: FreeRoamSaveData = createDefaultFreeRoamSave();
  loadWarning: string | null = null;

  load(): FreeRoamSaveData {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      this.data = migrateFreeRoamSave(raw ? JSON.parse(raw) : null);
    } catch {
      this.loadWarning = 'The free-roam file could not be read. Starting a clean file.';
      this.data = createDefaultFreeRoamSave();
    }
    return this.data;
  }

  save(patch?: Partial<FreeRoamSaveData>): FreeRoamSaveData {
    if (patch) this.data = { ...this.data, ...patch, version: 1 };
    this.data.lastPlayedAt = Date.now();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      this.loadWarning = 'Free-roam progress could not be written to this browser.';
    }
    return this.data;
  }

  /** The campaign owns the unlock condition; this only records that we saw it. */
  syncStoryUnlock(campaignCompletedNight6: boolean): boolean {
    if (!campaignCompletedNight6) return false;
    const wasUnlocked = this.data.chapters[1].unlocked;
    if (!this.data.storyUnlocked) {
      this.data.storyUnlocked = true;
      this.save();
    }
    if (!wasUnlocked) {
      this.data.chapters[1].unlocked = true;
      this.save();
    }
    return true;
  }

  unlockChapter(chapter: ChapterId): void {
    this.data.chapters[chapter].unlocked = true;
    if (chapter > 1) this.data.chapters[(chapter - 1) as ChapterId].completed = true;
    this.save();
  }

  completeChapter(chapter: ChapterId): void {
    this.data.chapters[chapter].completed = true;
    // A finished chapter should offer REPLAY, not a checkpoint resume that
    // drops the player back at the final door.
    this.data.chapters[chapter].checkpoint = null;
    if (chapter < 3) this.data.chapters[(chapter + 1) as ChapterId].unlocked = true;
    this.save();
  }

  saveCheckpoint(checkpoint: FreeRoamCheckpoint): void {
    this.data.chapters[checkpoint.chapter].checkpoint = checkpoint;
    this.data.chapters[checkpoint.chapter].unlocked = true;
    this.save();
  }

  addEvidence(id: string): boolean {
    if (this.data.evidence.includes(id)) return false;
    this.data.evidence.push(id);
    this.save();
    return true;
  }

  addRecording(id: string): boolean {
    if (this.data.recordings.includes(id)) return false;
    this.data.recordings.push(id);
    this.save();
    return true;
  }

  recordExploreState(flags: Iterable<string>, interactions: Iterable<string>): void {
    this.data.exploreFlags = [...new Set(flags)];
    this.data.exploreInteractions = [...new Set(interactions)];
    this.save();
  }

  addExploreSecret(id: string): boolean {
    if (this.data.exploreSecrets.includes(id)) return false;
    this.data.exploreSecrets.push(id);
    this.save();
    return true;
  }

  visitRoom(id: string): void {
    if (this.data.roomsVisited.includes(id)) return;
    this.data.roomsVisited.push(id);
    this.save();
  }

  recordEnding(ending: EndingId): void {
    if (!this.data.endings.includes(ending)) this.data.endings.push(ending);
    this.data.lastEnding = ending;
    this.save();
  }

  markIntroSeen(): void {
    if (this.data.introSeen) return;
    this.data.introSeen = true;
    this.save();
  }

  addPlayTime(seconds: number): void {
    if (seconds <= 0) return;
    this.data.playSeconds += Math.floor(seconds);
  }

  resetChapter(chapter: ChapterId): void {
    this.data.chapters[chapter].checkpoint = null;
    this.save();
  }
}

export { STORAGE_KEY };
