import { VOICE_MANIFEST } from './voice-manifest';

/**
 * Authored performances. The manifest is generated from the same Lore.ts the
 * subtitles and archive transcripts use, then the offline voice pipeline fills
 * the files in public/audio/voice. Nothing here is a placeholder: every entry
 * points at a real MP3, and the generation script refuses to write a manifest
 * for a missing clip.
 */
export type VoiceKind = 'phone' | 'tape' | 'animatronic' | 'announcement';

export interface VoiceClip {
  id: string;
  file: string;
  speaker: string;
  text: string;
  kind: VoiceKind;
  voice: string;
  rate: string;
  pitch: string;
}

export const VOICE_CLIPS = VOICE_MANIFEST.clips as Record<string, VoiceClip>;

export const NIGHT_VOICE: Record<number, string[]> = Object.fromEntries(
  Object.entries(VOICE_MANIFEST.nights).map(([night, ids]) => [
    Number(night),
    ids.filter((id) => Boolean(id)) as string[],
  ]),
);

export const TAPE_VOICE: Record<string, (string | null)[]> = Object.fromEntries(
  Object.entries(VOICE_MANIFEST.tapes).map(([id, ids]) => [id, [...ids]]),
);

export const ANIMATRONIC_VOICE: Record<string, string[]> = Object.fromEntries(
  Object.entries(VOICE_MANIFEST.animatronic).map(([id, ids]) => [
    id,
    ids.filter((clipId) => Boolean(clipId)) as string[],
  ]),
);

export const ANNOUNCEMENT_VOICE: string[] = [...VOICE_MANIFEST.announcements];

export const ALL_VOICE_IDS = Object.keys(VOICE_CLIPS);

export function getVoiceClip(id: string | null | undefined): VoiceClip | null {
  if (!id) return null;
  return VOICE_CLIPS[id] ?? null;
}

export function getNightVoiceClipIds(night: number): string[] {
  return NIGHT_VOICE[night] ?? [];
}

export function getTapeVoiceClipIds(entryId: string): (string | null)[] {
  return TAPE_VOICE[entryId] ?? [];
}

export function getAnimatronicVoiceClipIds(character: string): string[] {
  return ANIMATRONIC_VOICE[character] ?? [];
}

export function getAnnouncementVoiceClipIds(): string[] {
  return ANNOUNCEMENT_VOICE;
}

export function voiceFileUrl(file: string): string {
  return `${import.meta.env.BASE_URL}${file.replace(/^\/+/, '')}`;
}
