import { describe, expect, it } from 'vitest';
import { CHAPTER_ORDER, FREE_ROAM_CHAPTERS, EXPLORE_LEVEL, EXPLORE_SECRETS } from '../freeroam/Chapters';
import type { FreeRoamChapter, FreeRoamInteraction, FreeRoamLevel } from '../freeroam/types';
import { VOICE_MANIFEST } from '../audio/voice-manifest';

/**
 * Data-level progression audit. It simulates a player who can reach every room
 * whose locks they can open and use every interaction whose requirements are
 * met, then checks that all objectives, evidence, recordings and rooms resolve
 * without a dead end. Geometry and animation are covered by the browser tests.
 */

interface SimState {
  flags: Set<string>;
  items: Set<string>;
  evidence: Set<string>;
  rooms: Set<string>;
}

function interactionsFor(level: FreeRoamLevel, state: SimState): FreeRoamInteraction[] {
  return level.interactions.filter((interaction) => {
    const inRoom = level.rooms.some((room) => {
      if (!state.rooms.has(room.id)) return false;
      const pad = 1.6;
      return (
        interaction.x >= room.minX - pad &&
        interaction.x <= room.maxX + pad &&
        interaction.z >= room.minZ - pad &&
        interaction.z <= room.maxZ + pad
      );
    });
    if (!inRoom) return false;
    if (interaction.hiddenUntilFlag && !state.flags.has(interaction.hiddenUntilFlag)) return false;
    if (interaction.requiresFlag && !state.flags.has(interaction.requiresFlag)) return false;
    if (interaction.requiresItem && !state.items.has(interaction.requiresItem)) return false;
    if (interaction.requiresEvidence && !state.evidence.has(interaction.requiresEvidence)) return false;
    return true;
  });
}

function reachableRooms(level: FreeRoamLevel, state: SimState): Set<string> {
  const result = new Set<string>();
  const start = level.rooms.find(
    (room) => level.spawn.x >= room.minX && level.spawn.x <= room.maxX && level.spawn.z >= room.minZ && level.spawn.z <= room.maxZ,
  );
  if (!start) return result;
  const queue = [start.id];
  result.add(start.id);
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const door of level.doors) {
      if (door.a !== current && door.b !== current) continue;
      if (door.kind === 'locked' || door.kind === 'gate' || door.kind === 'elevator') {
        if (door.lockFlag && !state.flags.has(door.lockFlag) && !(door.lockItem && state.items.has(door.lockItem))) continue;
      }
      const next = door.a === current ? door.b : door.a;
      if (!result.has(next)) {
        result.add(next);
        queue.push(next);
      }
    }
  }
  return result;
}

function simulate(level: FreeRoamLevel, chapter: FreeRoamChapter | null): { final: SimState; used: Set<string> } {
  const state: SimState = { flags: new Set(), items: new Set(), evidence: new Set(), rooms: new Set() };
  const used = new Set<string>();
  const evidenceIds = new Set(chapter?.evidence.map((entry) => entry.id) ?? []);
  for (let pass = 0; pass < 30; pass += 1) {
    const before = `${[...state.flags].sort()}|${[...state.items].sort()}|${[...state.evidence].sort()}|${[...state.rooms].sort()}`;
    state.rooms = reachableRooms(level, state);
    for (const interaction of interactionsFor(level, state)) {
      if (used.has(interaction.id)) continue;
      used.add(interaction.id);
      if (interaction.setsFlag) state.flags.add(interaction.setsFlag);
      for (const item of interaction.grants ?? []) state.items.add(item);
      if (
        (interaction.kind === 'fuse' || interaction.kind === 'keycard' || interaction.kind === 'pickup') &&
        interaction.target &&
        !interaction.grants
      ) {
        state.items.add(interaction.target);
      }
      if (interaction.target && evidenceIds.has(interaction.target)) state.evidence.add(interaction.target);
      if (interaction.evidence && evidenceIds.has(interaction.evidence)) state.evidence.add(interaction.evidence);
      if (interaction.event === 'elevator') state.flags.add('c1_descend');
      if (interaction.event === 'chapter') {
        state.flags.add(chapter?.id === 2 ? 'c2_chapter_complete' : 'c3_chapter_complete');
      }
      if (interaction.event === 'shutdown') state.flags.add('c3_shutdown_ready');
      if (interaction.event === 'ending') state.flags.add('c3_ending');
    }
    // c3_survived is produced by the shutdown timer rather than an interaction.
    if (state.flags.has('c3_shutdown_ready')) state.flags.add('c3_survived');
    const after = `${[...state.flags].sort()}|${[...state.items].sort()}|${[...state.evidence].sort()}|${[...state.rooms].sort()}`;
    if (after === before) break;
  }
  return { final: state, used };
}

describe('THE AFTERMATH data integrity', () => {
  it('defines exactly three ordered chapters with unique content', () => {
    expect(CHAPTER_ORDER).toEqual([1, 2, 3]);
    const titles = new Set<string>();
    for (const id of CHAPTER_ORDER) {
      const chapter = FREE_ROAM_CHAPTERS[id];
      expect(chapter.id).toBe(id);
      expect(chapter.level.rooms.length).toBeGreaterThan(10);
      expect(chapter.duration).toMatch(/\d+[–-]\d+ minutes/);
      expect(titles.has(chapter.title)).toBe(false);
      titles.add(chapter.title);
      expect(new Set(chapter.evidence.map((entry) => entry.id)).size).toBe(chapter.evidence.length);
      expect(new Set(chapter.objectives.map((entry) => entry.id)).size).toBe(chapter.objectives.length);
    }
  });

  for (const id of CHAPTER_ORDER) {
    const chapter = FREE_ROAM_CHAPTERS[id];
    const level = chapter.level;

    it(`Chapter ${id} has solid rooms, doors, spawn and patrol routes`, () => {
      const roomIds = new Set(level.rooms.map((room) => room.id));
      expect(roomIds.size).toBe(level.rooms.length);
      for (const door of level.doors) {
        expect(roomIds.has(door.a), `${door.id} references ${door.a}`).toBe(true);
        expect(roomIds.has(door.b), `${door.id} references ${door.b}`).toBe(true);
      }
      const spawn = level.rooms.find(
        (room) => level.spawn.x >= room.minX && level.spawn.x <= room.maxX && level.spawn.z >= room.minZ && level.spawn.z <= room.maxZ,
      );
      expect(spawn, 'spawn must be inside a room').toBeTruthy();
      for (const hunter of level.hunters) {
        expect(hunter.patrol.length).toBeGreaterThan(0);
        for (const patrol of hunter.patrol) expect(roomIds.has(patrol), `${hunter.id} patrol ${patrol}`).toBe(true);
      }
      for (const hide of level.hideSpots) {
        const inside = level.rooms.some(
          (room) => hide.x >= room.minX - 2 && hide.x <= room.maxX + 2 && hide.z >= room.minZ - 2 && hide.z <= room.maxZ + 2,
        );
        expect(inside, `${hide.id} should be inside the level`).toBe(true);
      }
    });

    it(`Chapter ${id} has no unreachable rooms or progression dead ends`, () => {
      const { final, used } = simulate(level, chapter);
      expect([...final.rooms].sort()).toEqual(level.rooms.map((room) => room.id).sort());
      for (const objective of chapter.objectives) {
        const complete =
          (objective.flag ? final.flags.has(objective.flag) : false) ||
          (objective.evidence ? final.evidence.has(objective.evidence) : false) ||
          (objective.item ? final.items.has(objective.item) : false) ||
          (objective.reachRoom ? final.rooms.has(objective.reachRoom) : false);
        expect(complete, `${chapter.id}/${objective.id} cannot complete`).toBe(true);
      }
      for (const evidence of chapter.evidence) {
        expect(final.evidence.has(evidence.id), `${chapter.id} evidence ${evidence.id} has no source`).toBe(true);
      }
      for (const interaction of level.interactions) {
        expect(used.has(interaction.id), `${chapter.id} interaction ${interaction.id} is unreachable`).toBe(true);
      }
    });

    it(`Chapter ${id} has a voice clip for every recording`, () => {
      const clips = Object.keys(VOICE_MANIFEST.clips);
      for (const recording of chapter.recordings) {
        expect(recording.clips.length, `${recording.id} has no clips`).toBeGreaterThan(0);
        for (const clip of recording.clips) expect(clips, `${recording.id}/${clip} missing`).toContain(clip);
      }
      for (const evidence of chapter.evidence) {
        for (const line of evidence.transcript ?? []) expect(line.text.trim().length).toBeGreaterThan(0);
      }
    });
  }

  it('Explore Mode is threat-free, fully connected and every secret has a source', () => {
    expect(EXPLORE_LEVEL.hunters).toHaveLength(0);
    const { final } = simulate(EXPLORE_LEVEL, null);
    expect([...final.rooms].sort()).toEqual(EXPLORE_LEVEL.rooms.map((room) => room.id).sort());
    expect(EXPLORE_SECRETS.length).toBeGreaterThanOrEqual(18);
    const ids = new Set(EXPLORE_SECRETS.map((secret) => secret.id));
    expect(ids.size).toBe(EXPLORE_SECRETS.length);
    for (const secret of EXPLORE_SECRETS) {
      expect(EXPLORE_LEVEL.interactions.some((entry) => entry.target === secret.id)).toBe(true);
      expect(secret.paragraphs.length).toBeGreaterThan(0);
    }
    const clips = Object.keys(VOICE_MANIFEST.clips);
    for (const secret of EXPLORE_SECRETS) {
      for (const clip of secret.clips ?? []) expect(clips, `${secret.id}/${clip}`).toContain(clip);
    }
  });

  it('all free-roam voice cues resolve to generated clips', () => {
    const clips = Object.keys(VOICE_MANIFEST.clips);
    for (const id of CHAPTER_ORDER) {
      for (const recording of FREE_ROAM_CHAPTERS[id].recordings) {
        for (const clip of recording.clips) expect(clips).toContain(clip);
      }
    }
  });
});
