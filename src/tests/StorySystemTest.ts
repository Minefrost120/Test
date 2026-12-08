import { describe, expect, it } from 'vitest';
import {
  MemoryCampaignStorage,
  SaveManager,
  createDefaultSave,
  migrateSave,
} from '../game/SaveManager';
import { StoryManager } from '../systems/StoryManager';
import { PAYROLL, buildPayroll, formatScrip, type PayrollInput } from '../systems/Payroll';
import {
  ARCHIVE_ENTRIES,
  DERIVED_SECRETS,
  NIGHT_RECORDINGS,
  SIXTH_GUEST_REQUIREMENTS,
} from '../story/Lore';

async function freshStory(): Promise<{ saves: SaveManager; story: StoryManager }> {
  const saves = new SaveManager(new MemoryCampaignStorage());
  await saves.load();
  return { saves, story: new StoryManager(saves) };
}

describe('Payroll receipt', () => {
  it('pays a six-hour shift at the posted rate', () => {
    const receipt = buildPayroll({
      night: 1,
      mode: 'campaign',
      powerRemaining: 100,
      shiftsCompleted: 0,
      archiveCount: 0,
    });
    expect(receipt.hours).toBe(PAYROLL.hours);
    expect(receipt.basePay).toBe(90);
    expect(receipt.differential).toBe(0);
    expect(receipt.efficiencyBonus).toBe(25);
    expect(receipt.gross).toBe(115);
    expect(receipt.deductions[0].amount).toBe(PAYROLL.uniformFee);
    expect(receipt.net).toBeCloseTo(receipt.gross - receipt.totalDeductions, 2);
    expect(receipt.shiftLabel).toContain('NIGHT 01');
    expect(receipt.currency).toContain('SCRIP');
  });

  it('scales the night differential and keeps the totals honest', () => {
    const receipt = buildPayroll({
      night: 4,
      mode: 'campaign',
      powerRemaining: 40,
      shiftsCompleted: 3,
      archiveCount: 5,
    });
    expect(receipt.differential).toBeCloseTo(4.5, 2);
    expect(receipt.efficiencyBonus).toBe(10);
    const deductionSum = receipt.deductions.reduce((sum, entry) => sum + entry.amount, 0);
    expect(receipt.totalDeductions).toBeCloseTo(deductionSum, 2);
    expect(receipt.net).toBeCloseTo(receipt.gross - deductionSum, 2);
    expect(formatScrip(receipt.net)).toMatch(/^SC \d+\.\d{2}$/);
  });

  it('marks the sixth shift as unscheduled without a roster premium', () => {
    const receipt = buildPayroll({
      night: 6,
      mode: 'night6',
      powerRemaining: 80,
      shiftsCompleted: 5,
      archiveCount: 12,
    });
    expect(receipt.unscheduled).toBe(true);
    expect(receipt.differential).toBe(0);
    expect(receipt.stamp).toBe('PENDING');
    expect(receipt.notice).toContain('NOT ON THE ROSTER');
    expect(receipt.shiftLabel).toContain('UNSCHEDULED');
  });

  it('labels the fifth campaign shift as the final one', () => {
    const receipt = buildPayroll({
      night: 5,
      mode: 'campaign',
      powerRemaining: 10,
      shiftsCompleted: 4,
      archiveCount: 9,
    });
    expect(receipt.finalShift).toBe(true);
    expect(receipt.notice).toContain('FINAL SHIFT');
    expect(receipt.stamp).toBe('APPROVED');
  });

  it('is deterministic, so a reload cannot reroll the unusual details', () => {
    const input: PayrollInput = {
      night: 3,
      mode: 'campaign',
      powerRemaining: 66,
      shiftsCompleted: 2,
      archiveCount: 7,
    };
    expect(buildPayroll(input)).toEqual(buildPayroll(input));
  });

  it('keeps the first shift ordinary no matter how much evidence was filed', () => {
    for (let archiveCount = 0; archiveCount < 33; archiveCount += 1) {
      const receipt = buildPayroll({
        night: 1,
        mode: 'campaign',
        powerRemaining: 100,
        shiftsCompleted: 0,
        archiveCount,
      });
      expect(receipt.rareNote).toBeNull();
    }
  });

  it('prints unusual details only occasionally and keeps their arithmetic honest', () => {
    const receipts = [];
    for (let night = 2; night <= 5; night += 1) {
      for (let shiftsCompleted = 0; shiftsCompleted < 8; shiftsCompleted += 1) {
        receipts.push(
          buildPayroll({
            night: night as PayrollInput['night'],
            mode: 'campaign',
            powerRemaining: 70,
            shiftsCompleted,
            archiveCount: 3,
          }),
        );
      }
    }
    const unusual = receipts.filter((receipt) => receipt.rareNote !== null);
    expect(unusual.length).toBeGreaterThan(0);
    expect(unusual.length).toBeLessThan(receipts.length);
    for (const receipt of unusual) {
      const deductionSum = receipt.deductions.reduce((sum, entry) => sum + entry.amount, 0);
      expect(receipt.totalDeductions).toBeCloseTo(deductionSum, 2);
      expect(receipt.net).toBeCloseTo(receipt.gross - deductionSum, 2);
    }
  });
});

describe('Story archive', () => {
  it('keeps every archive id unique and every entry readable', () => {
    const ids = new Set<string>();
    for (const entry of ARCHIVE_ENTRIES) {
      expect(ids.has(entry.id)).toBe(false);
      ids.add(entry.id);
      expect(entry.title.length).toBeGreaterThan(2);
      expect(entry.paragraphs.length).toBeGreaterThan(0);
      expect(entry.paragraphs.join(' ').length).toBeGreaterThan(30);
      if (entry.kind === 'tape') {
        expect(entry.lines?.length ?? 0).toBeGreaterThan(0);
      }
      for (const related of entry.related ?? []) {
        expect(ARCHIVE_ENTRIES.some((candidate) => candidate.id === related)).toBe(true);
      }
    }
  });

  it('files the night recording only when the shift is clocked in', async () => {
    const { story } = await freshStory();
    expect(story.isUnlocked('orientation_1')).toBe(false);
    const entries = await story.beginNight(1, 'campaign');
    expect(entries.map((entry) => entry.id)).toContain('orientation_1');
    expect(story.isUnlocked('orientation_2')).toBe(false);
    // The recording transcript is the one the phone actually plays.
    expect(NIGHT_RECORDINGS[1].lines.length).toBeGreaterThan(2);
  });

  it('unlocks paperwork and dossiers through completed nights, then cascades', async () => {
    const { story } = await freshStory();
    await story.completeNight(1, 'campaign');
    expect(story.isUnlocked('file_reopening')).toBe(true);
    expect(story.isUnlocked('file_missing_person')).toBe(true);
    expect(story.isUnlocked('bio_barnaby')).toBe(true);
    expect(story.isUnlocked('tape_voss')).toBe(false);

    await story.completeNight(2, 'campaign');
    expect(story.isUnlocked('file_incident_report')).toBe(true);
    expect(story.isUnlocked('tape_voss')).toBe(true);
    expect(story.isUnlocked('bio_marlow')).toBe(true);
  });

  it('gates office documents by night and recovers them only once', async () => {
    const { story } = await freshStory();
    const early = await story.discover('file_work_order', 1);
    expect(early.ok).toBe(false);
    expect(early.reason).toContain('another shift');

    const first = await story.discover('file_work_order', 2);
    expect(first.ok).toBe(true);
    const second = await story.discover('file_work_order', 2);
    expect(second.ok).toBe(false);
    expect(second.reason).toContain('already');
  });

  it('turns cross-referenced documents into an earned discovery', async () => {
    const { saves, story } = await freshStory();
    await story.discover('file_work_order', 2);
    expect(story.pendingSecrets()).not.toContain('secret_room6');
    await story.completeNight(2, 'campaign');
    expect(story.isUnlocked('file_insurance')).toBe(true);
    expect(story.isUnlocked('file_room6_note')).toBe(true);
    expect(story.pendingSecrets()).toContain('secret_room6');
    for (const derived of DERIVED_SECRETS) {
      expect(ARCHIVE_ENTRIES.some((entry) => entry.id === derived.id)).toBe(false);
    }
    await saves.commit({ secrets: ['secret_room6'] });
    expect(story.pendingSecrets()).not.toContain('secret_room6');
  });

  it('keeps the ending locked until every required piece is filed', async () => {
    const { saves, story } = await freshStory();
    expect(story.secretEndingReady()).toBe(false);
    await saves.commit({
      completedNights: [1, 2, 3, 4, 5, 6],
      secrets: SIXTH_GUEST_REQUIREMENTS.secrets,
      archive: [...SIXTH_GUEST_REQUIREMENTS.files, ...SIXTH_GUEST_REQUIREMENTS.tapes],
    });
    expect(story.secretEndingReady()).toBe(true);
    expect(story.getState().counts.tapes).toBe(SIXTH_GUEST_REQUIREMENTS.tapes.length);
    expect(story.getState().totals.files).toBeGreaterThan(5);
  });

  it('does not reveal the archive before anything is discovered', async () => {
    const { story } = await freshStory();
    const state = story.getState();
    expect(state.counts.total).toBe(0);
    expect(state.files).toHaveLength(0);
    expect(state.entries.length).toBe(ARCHIVE_ENTRIES.length);
    expect(state.secretEndingReady).toBe(false);
  });
});

describe('Save archiving', () => {
  it('defaults the archive and keeps recovered entries through migration', () => {
    expect(createDefaultSave().archive).toEqual([]);
    const migrated = migrateSave({
      version: 2,
      unlockedNights: [1, 2],
      completedNights: [1],
      archive: ['file_reopening', 'file_reopening', 'tape_delia'],
    });
    expect(migrated.archive).toEqual(['file_reopening', 'tape_delia']);
  });

  it('persists the archive across SaveManager instances', async () => {
    const storage = new MemoryCampaignStorage();
    const first = new SaveManager(storage);
    await first.load();
    await first.commit({ archive: ['file_reopening', 'bio_barnaby'] });
    const second = new SaveManager(storage);
    const loaded = await second.load();
    expect(loaded.archive).toEqual(['file_reopening', 'bio_barnaby']);
  });
});
