import type { GameMode, NightNumber } from '../game/types';
import type { SaveManager } from '../game/SaveManager';
import {
  ARCHIVE_ENTRIES,
  DERIVED_SECRETS,
  SIXTH_GUEST_REQUIREMENTS,
  type StoryEntry,
  type StoryKind,
  type StoryUnlock,
} from '../story/Lore';

export interface StoryState {
  entries: StoryEntry[];
  files: StoryEntry[];
  tapes: StoryEntry[];
  bios: StoryEntry[];
  counts: { files: number; tapes: number; bios: number; total: number };
  totals: { files: number; tapes: number; bios: number; total: number };
  pendingSecrets: string[];
  secretEndingReady: boolean;
}

export interface StoryDiscoveryResult {
  ok: boolean;
  entries: StoryEntry[];
  reason?: string;
}

type EvaluationSource = 'start' | 'complete' | 'cascade';

/**
 * Owns persistent archive progress. Entries unlock only when the player has
 * actually reached the relevant shift, completed it, recovered the linked file
 * or performed the cross-reference. Nothing is revealed at boot.
 */
export class StoryManager {
  private unlocked: Set<string>;
  /** Serialises async archive writes so a shift start cannot race its finish. */
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly saves: SaveManager) {
    this.unlocked = new Set(saves.data.archive ?? []);
  }

  getEntry(id: string): StoryEntry | undefined {
    return ARCHIVE_ENTRIES.find((entry) => entry.id === id);
  }

  isUnlocked(id: string): boolean {
    this.syncFromSave();
    return this.unlocked.has(id);
  }

  archiveIds(): string[] {
    return [...this.unlocked];
  }

  getState(): StoryState {
    this.syncFromSave();
    const files = ARCHIVE_ENTRIES.filter(
      (entry) => entry.kind === 'file' && this.unlocked.has(entry.id),
    );
    const tapes = ARCHIVE_ENTRIES.filter(
      (entry) => entry.kind === 'tape' && this.unlocked.has(entry.id),
    );
    const bios = ARCHIVE_ENTRIES.filter(
      (entry) => entry.kind === 'bio' && this.unlocked.has(entry.id),
    );
    return {
      entries: ARCHIVE_ENTRIES,
      files,
      tapes,
      bios,
      counts: {
        files: files.length,
        tapes: tapes.length,
        bios: bios.length,
        total: files.length + tapes.length + bios.length,
      },
      totals: {
        files: ARCHIVE_ENTRIES.filter((entry) => entry.kind === 'file').length,
        tapes: ARCHIVE_ENTRIES.filter((entry) => entry.kind === 'tape').length,
        bios: ARCHIVE_ENTRIES.filter((entry) => entry.kind === 'bio').length,
        total: ARCHIVE_ENTRIES.length,
      },
      pendingSecrets: this.pendingSecrets(),
      secretEndingReady: this.secretEndingReady(),
    };
  }

  countOf(kind: StoryKind): { found: number; total: number } {
    this.syncFromSave();
    const entries = ARCHIVE_ENTRIES.filter((entry) => entry.kind === kind);
    return {
      found: entries.filter((entry) => this.unlocked.has(entry.id)).length,
      total: entries.length,
    };
  }

  /** Every shift's phone recording is filed once the player clocks in. */
  beginNight(night: NightNumber, mode: GameMode): Promise<StoryEntry[]> {
    return this.enqueue(async () => {
      this.syncFromSave();
      if (mode === 'custom') return [];
      const found = this.evaluate(night, mode, 'start');
      found.push(...this.evaluate(night, mode, 'cascade'));
      await this.persist(found);
      return found;
    });
  }

  completeNight(night: NightNumber, mode: GameMode): Promise<StoryEntry[]> {
    return this.enqueue(async () => {
      this.syncFromSave();
      if (mode === 'custom') return [];
      const found = this.evaluate(night, mode, 'complete');
      found.push(...this.evaluate(night, mode, 'cascade'));
      await this.persist(found);
      return found;
    });
  }

  canDiscover(id: string, night: number): string | null {
    const entry = this.getEntry(id);
    if (!entry || !entry.officeOnly) return 'This is not something you can pick up.';
    if (this.unlocked.has(id)) return 'You already recovered this file.';
    if (night < (entry.minNight ?? 1)) return 'The ink is too faded to read yet. Work another shift.';
    return null;
  }

  discover(id: string, night: number): Promise<StoryDiscoveryResult> {
    return this.enqueue(async () => {
      this.syncFromSave();
      const reason = this.canDiscover(id, night);
      if (reason) return { ok: false, entries: [], reason };
      const entry = this.getEntry(id);
      if (!entry) return { ok: false, entries: [], reason: 'No such file.' };
      this.unlocked.add(id);
      const found: StoryEntry[] = [entry];
      found.push(...this.evaluate(night, 'campaign', 'cascade'));
      await this.persist(found);
      return { ok: true, entries: found };
    });
  }

  /**
   * Conclusions earned by reading two sources together, not by finding a new
   * prop. The caller turns these into recoverable secrets.
   */
  pendingSecrets(): string[] {
    this.syncFromSave();
    const secrets = this.saves.data.secrets;
    return DERIVED_SECRETS.filter((derived) => {
      if (secrets.includes(derived.id)) return false;
      const files = derived.requiresFiles ?? [];
      const tapes = derived.requiresTapes ?? [];
      return (
        files.every((id) => this.unlocked.has(id)) && tapes.every((id) => this.unlocked.has(id))
      );
    }).map((derived) => derived.id);
  }

  secretEndingReady(): boolean {
    this.syncFromSave();
    const requirements = SIXTH_GUEST_REQUIREMENTS;
    if (requirements.completedNight6 && !this.saves.data.completedNights.includes(6)) return false;
    if (!requirements.files.every((id) => this.unlocked.has(id))) return false;
    if (!requirements.tapes.every((id) => this.unlocked.has(id))) return false;
    return requirements.secrets.every((id) => this.saves.data.secrets.includes(id));
  }

  private matches(
    unlock: StoryUnlock,
    night: number,
    source: EvaluationSource,
  ): boolean {
    switch (unlock.kind) {
      case 'night':
        return source === 'start' && night >= unlock.night;
      case 'complete':
        return source === 'complete' && night >= unlock.night;
      case 'files':
        return unlock.ids.every((id) => this.unlocked.has(id));
      case 'tapes':
        return unlock.ids.every((id) => this.unlocked.has(id));
      case 'clippings':
        return this.saves.data.secrets.filter((id) => id.startsWith('clipping_')).length >= unlock.count;
      default:
        return false;
    }
  }

  private evaluate(night: number, _mode: GameMode, source: EvaluationSource): StoryEntry[] {
    const found: StoryEntry[] = [];
    // Cascades are possible (a file unlocks a tape, a tape unlocks another
    // file). A small fixed number of passes is enough for this archive and
    // cannot loop forever.
    for (let pass = 0; pass < 6; pass += 1) {
      let changed = false;
      for (const entry of ARCHIVE_ENTRIES) {
        if (entry.officeOnly || this.unlocked.has(entry.id)) continue;
        if (entry.requires && !entry.requires.every((id) => this.unlocked.has(id))) continue;
        if (!this.matches(entry.unlock, night, source)) continue;
        this.unlocked.add(entry.id);
        found.push(entry);
        changed = true;
      }
      if (!changed) break;
    }
    return found;
  }

  /** Save data can be committed by other managers; the archive only grows. */
  private syncFromSave(): void {
    for (const id of this.saves.data.archive ?? []) this.unlocked.add(id);
  }

  private enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const next = this.queue.then(operation, operation);
    this.queue = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  private async persist(entries: StoryEntry[]): Promise<void> {
    if (entries.length === 0) return;
    const merged = [...new Set([...(this.saves.data.archive ?? []), ...this.unlocked])];
    this.unlocked = new Set(merged);
    await this.saves.commit({ archive: merged });
  }
}
