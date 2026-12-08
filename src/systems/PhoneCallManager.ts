import type { AudioManager } from '../game/AudioManager';
import type { GameEvents } from '../game/GameEvents';
import type { NightNumber } from '../game/types';
import { NIGHT_RECORDINGS } from '../story/Lore';
import { getNightVoiceClipIds } from '../audio/VoiceLibrary';

interface Line {
  speaker: string;
  text: string;
}

/**
 * Plays a night's phone recording as actual spoken audio. Each line is a
 * separately generated performance, so the subtitle stays up for exactly as
 * long as the voice takes (plus a short breath) and each line can be stopped
 * independently when the call ends.
 */
export class PhoneCallManager {
  private lines: Line[] = [];
  private index = -1;
  private timer = 0;
  private ringing = false;
  private active = false;
  private currentDuration = 0;
  private staticLoop = '';
  private label = '';
  private night: NightNumber = 1;
  private loadToken = 0;
  private advancing = false;

  constructor(
    private readonly audio: AudioManager,
    private readonly events: GameEvents,
  ) {}

  start(night: NightNumber): void {
    this.stop();
    const recording = NIGHT_RECORDINGS[night] ?? NIGHT_RECORDINGS[1];
    this.lines = recording.lines;
    this.label = recording.label;
    this.night = night;
    this.index = -1;
    // The synthesized ring is 2.6s. Leave a short breath of silence before
    // the line begins so the voice never starts underneath the bell.
    this.timer = 2.85;
    this.ringing = true;
    this.active = true;
    this.audio.setDialogueMode(true);
    this.audio.stopPositionalVoices();
    this.audio.play('phoneRing', { volume: 0.7, bus: 'voice' });
    // Warm the whole recording while the phone rings. Missing performances
    // still produce subtitles and are reported by the audio diagnostics.
    void this.audio.preloadVoiceIds(getNightVoiceClipIds(night));
    this.events.emit('SUBTITLE', {
      speaker: recording.label,
      text: 'Incoming call…',
      duration: 2.85,
    });
  }

  update(dt: number): void {
    if (!this.active) return;
    this.timer -= dt;
    if (this.ringing) {
      if (this.timer <= 0) {
        this.ringing = false;
        this.staticLoop = this.audio.startLoop('phoneStatic', {
          id: 'phone-line',
          volume: 0.16,
          bus: 'voice',
        });
        this.timer = 0;
        void this.nextLine();
      }
      return;
    }
    if (this.timer <= 0 && !this.advancing) void this.nextLine();
  }

  private async nextLine(): Promise<void> {
    if (!this.active || this.advancing) return;
    this.advancing = true;
    const token = ++this.loadToken;
    this.index += 1;
    if (this.index >= this.lines.length) {
      this.advancing = false;
      this.finish();
      return;
    }
    const line = this.lines[this.index];
    const ids = getNightVoiceClipIds(this.night);
    const clipId = ids[this.index] ?? null;
    const buffer = clipId ? await this.audio.loadVoice(clipId) : null;
    if (!this.active || token !== this.loadToken) {
      this.advancing = false;
      return;
    }
    if (clipId && !buffer && !this.audio.isReady) {
      // The page was started from a click that has not finished unlocking
      // WebAudio yet. Retry this same line rather than skipping its voice.
      this.index -= 1;
      this.advancing = false;
      this.timer = 0.5;
      return;
    }
    const estimated = Math.max(3.4, Math.min(13, line.text.length / 13));
    const duration = buffer ? Math.max(2.4, this.audio.getVoiceDuration(clipId ?? '') + 0.65) : estimated;
    this.currentDuration = duration;
    this.timer = duration + 0.35;
    if (clipId && buffer) {
      this.audio.stopVoiceSources(0.04);
      this.audio.playVoiceClip(clipId, {
        kind: 'phone',
        volume: 0.95,
        bus: 'voice',
      });
    }
    this.events.emit('SUBTITLE', {
      speaker: line.speaker,
      text: line.text,
      duration,
    });
    this.advancing = false;
  }

  private finish(): void {
    this.active = false;
    this.timer = 0;
    this.index = this.lines.length;
    if (this.staticLoop) {
      this.audio.stopLoop(this.staticLoop, 0.4);
      this.staticLoop = '';
    }
    this.audio.setDialogueMode(false);
    this.events.emit('SUBTITLE', { speaker: null, text: '', duration: 0 });
  }

  stop(): void {
    this.active = false;
    this.ringing = false;
    this.timer = 0;
    this.index = -1;
    this.advancing = false;
    this.loadToken += 1;
    this.audio.stopVoiceSources(0.08);
    if (this.staticLoop) {
      this.audio.stopLoop(this.staticLoop, 0.15);
      this.staticLoop = '';
    }
    this.audio.setDialogueMode(false);
  }

  isActive(): boolean {
    return this.active;
  }

  getLabel(): string {
    return this.label;
  }

  getProgress(): number {
    if (!this.active || this.currentDuration <= 0) return 0;
    return Math.min(1, Math.max(0, 1 - (this.timer - 0.35) / this.currentDuration));
  }

}
