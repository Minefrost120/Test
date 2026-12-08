import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { ARCHIVE_ENTRIES, NIGHT_RECORDINGS } from '../story/Lore';
import {
  ANIMATRONIC_VOICE,
  ANNOUNCEMENT_VOICE,
  NIGHT_VOICE,
  TAPE_VOICE,
  VOICE_CLIPS,
} from '../audio/VoiceLibrary';
import { SettingsManager } from '../game/SaveManager';

const ROOT = process.cwd();

describe('authored voice performances', () => {
  it('has a real MP3 for every manifest clip and no orphans', () => {
    const ids = Object.keys(VOICE_CLIPS);
    expect(ids.length).toBe(124);
    const files = new Set(
      ids.map((id) => path.resolve(ROOT, 'public', VOICE_CLIPS[id].file)).filter((file) => fs.existsSync(file)),
    );
    expect(files.size).toBe(ids.length);
    expect(fs.statSync(path.resolve(ROOT, 'public', 'audio', 'voice')).isDirectory()).toBe(true);
    for (const id of ids) {
      const clip = VOICE_CLIPS[id];
      expect(clip.file.endsWith(`${id}.mp3`)).toBe(true);
      expect(fs.statSync(path.resolve(ROOT, 'public', clip.file)).size).toBeGreaterThan(1000);
    }
  });

  it('keeps every night recording line aligned with its performance', () => {
    for (const night of [1, 2, 3, 4, 5, 6] as const) {
      const lines = NIGHT_RECORDINGS[night].lines;
      const ids = NIGHT_VOICE[night];
      expect(ids).toHaveLength(lines.length);
      ids.forEach((id, index) => {
        expect(VOICE_CLIPS[id].kind).toBe('phone');
        expect(VOICE_CLIPS[id].text).toBe(lines[index].text);
        expect(VOICE_CLIPS[id].speaker).toBe(lines[index].speaker);
      });
    }
  });

  it('keeps archive tapes and orientation copies aligned with their transcript', () => {
    for (const entry of ARCHIVE_ENTRIES) {
      if (entry.kind !== 'tape' || !entry.lines) continue;
      const ids = TAPE_VOICE[entry.id];
      expect(ids, entry.id).toBeDefined();
      expect(ids).toHaveLength(entry.lines.length);
      ids.forEach((id, index) => {
        if (!id) return;
        expect(VOICE_CLIPS[id].text).toBe(entry.lines![index].text);
      });
    }
  });

  it('gives every animatronic its own bank and distinct recordings', () => {
    const files = new Set<string>();
    for (const character of ['barnaby', 'marlow', 'pepper', 'vex', 'grimble'] as const) {
      const ids = ANIMATRONIC_VOICE[character];
      expect(ids.length).toBe(4);
      for (const id of ids) {
        expect(VOICE_CLIPS[id].speaker).toBe(character);
        expect(files.has(VOICE_CLIPS[id].file)).toBe(false);
        files.add(VOICE_CLIPS[id].file);
      }
    }
    expect(ANNOUNCEMENT_VOICE).toHaveLength(3);
    for (const id of ANNOUNCEMENT_VOICE) expect(VOICE_CLIPS[id].kind).toBe('announcement');
  });
});

describe('independent audio settings', () => {
  it('ships independent defaults for every bus plus mute and voice', () => {
    const defaults = SettingsManager.defaults();
    expect(defaults.voiceVolume).toBeGreaterThan(0);
    expect(defaults.muted).toBe(false);
    expect(defaults.masterVolume).toBeGreaterThan(0);
    expect(defaults.musicVolume).toBeGreaterThan(0);
    expect(defaults.effectsVolume).toBeGreaterThan(0);
    expect(defaults.ambientVolume).toBeGreaterThan(0);
  });

  it('sanitizes each bus independently and clamps invalid values', () => {
    const settings = SettingsManager.sanitize({
      masterVolume: 0.5,
      musicVolume: 0.1,
      effectsVolume: 0.9,
      ambientVolume: 0.25,
      voiceVolume: 0.65,
      muted: true,
    });
    expect(settings.masterVolume).toBe(0.5);
    expect(settings.musicVolume).toBe(0.1);
    expect(settings.effectsVolume).toBe(0.9);
    expect(settings.ambientVolume).toBe(0.25);
    expect(settings.voiceVolume).toBe(0.65);
    expect(settings.muted).toBe(true);
    const clamped = SettingsManager.sanitize({ voiceVolume: 14, muted: 'yes' as never });
    expect(clamped.voiceVolume).toBe(1);
    expect(clamped.muted).toBe(false);
  });
});
