import * as THREE from 'three';
import type { AudioManager } from '../game/AudioManager';
import type { GameEvents } from '../game/GameEvents';
import { GAME_CONFIG } from '../game/GameConfig';
import type { EnemyId, GameSettings } from '../game/types';
import type { Office } from '../office/Office';
import type { GlitchEffect } from './GlitchEffect';
import type { StaticEffect } from './StaticEffect';

export interface JumpscareSubject {
  id: EnemyId | 'grimble';
  name: string;
  group: THREE.Group;
  play(name: string, fade?: number): void;
  updateVisuals(dt: number): void;
  setVisible(visible: boolean): void;
  setState?(state: string): void;
}

export interface JumpscareDeps {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  office: Office;
  audio: AudioManager;
  glitch: GlitchEffect;
  staticEffect: StaticEffect;
  events: GameEvents;
  getSettings: () => GameSettings;
}

/**
 * Full 3D jumpscare: the actual animatronic model is reparented in front of the
 * player camera, its jumpscare clip plays, the synthesized scream is timed to
 * the lunge and the camera shakes. Accessibility settings reduce or remove the
 * violent motion and the static flash.
 */
export class JumpscareEffect {
  private active = false;
  private time = 0;
  private duration = 1.85;
  private subject: JumpscareSubject | null = null;
  private onComplete: (() => void) | null = null;
  private savedPosition = new THREE.Vector3();
  private savedQuaternion = new THREE.Quaternion();
  private savedScale = new THREE.Vector3(1, 1, 1);
  private soundPlayed = false;
  private impactPlayed = false;
  private readonly scareLight: THREE.PointLight;

  constructor(private readonly deps: JumpscareDeps) {
    // A hard key light on the face so the character reads through the dark
    // office while the 3D lunge is playing.
    this.scareLight = new THREE.PointLight(0xffd6ad, 7.5, 5, 2);
    this.scareLight.position.set(0.45, 0.35, 0.25);
    this.scareLight.visible = false;
    deps.camera.add(this.scareLight);
  }

  isActive(): boolean {
    return this.active;
  }

  play(subject: JumpscareSubject, onComplete: () => void): void {
    if (this.active) return;
    this.active = true;
    this.time = 0;
    this.subject = subject;
    this.onComplete = onComplete;
    this.soundPlayed = false;
    this.impactPlayed = false;
    this.savedPosition.copy(subject.group.position);
    this.savedQuaternion.copy(subject.group.quaternion);
    this.savedScale.copy(subject.group.scale);

    this.deps.camera.add(subject.group);
    subject.setVisible(true);
    if (subject.id === 'grimble') {
      // Grimble is a low, long crawler. Push him closer and scale him up so the
      // mole's claws and damaged snout fill the frame instead of the floor.
      subject.group.scale.setScalar(2);
      subject.group.position.set(0, -1.1, -1.85);
    } else {
      subject.group.position.set(0, -1.95, -1.05);
    }
    subject.group.quaternion.identity();
    subject.group.rotation.set(0, 0, 0);
    subject.play('Jumpscare', 0.02);
    this.scareLight.visible = true;
    this.deps.office.setCameraLocked(true);
    this.deps.office.addShake(this.reduced() ? 0.18 : 0.65, 1.2);
    if (!this.reduced()) {
      this.deps.glitch.trigger(0.65, 0.28);
      this.deps.staticEffect.flash(0.32, 2.6);
    }
  }

  update(dt: number): void {
    if (!this.active || !this.subject) return;
    this.time += dt;
    this.subject.updateVisuals(dt);
    const settings = this.deps.getSettings();
    const reduced = settings.reducedMotion;
    const t = Math.min(1, this.time / this.duration);

    if (!this.soundPlayed && this.time > 0.04) {
      this.soundPlayed = true;
      this.deps.audio.play('static', { volume: reduced ? 0.15 : 0.35, bus: 'effects' });
      this.deps.audio.startLoop('static', {
        id: 'jumpscare-static',
        volume: reduced ? 0.1 : 0.25,
        bus: 'effects',
      });
      const name =
        this.subject.id === 'grimble'
          ? 'grimbleScream'
          : (`jumpscare${this.subject.id[0].toUpperCase()}${this.subject.id.slice(1)}` as
              | 'jumpscareBarnaby'
              | 'jumpscareMarlow'
              | 'jumpscarePepper'
              | 'jumpscareVex');
      this.deps.audio.play(name, { volume: 0.95, bus: 'effects' });
      this.deps.audio.play('jumpscareImpact', { volume: 0.42, bus: 'effects', rate: 0.9 });
    }

    // Lunge: the model fills the screen, with a tiny lateral snap for impact.
    const lunge = this.easeOutCubic(Math.min(1, this.time / 0.42));
    const grimble = this.subject.id === 'grimble';
    const z = grimble ? -1.85 + lunge * 0.35 : -1.5 + lunge * 0.5;
    const jitter = reduced ? 0 : 0.008;
    this.subject.group.position.set(
      Math.sin(this.time * 63) * jitter,
      (grimble ? -1.1 : -1.98) + Math.sin(this.time * 47) * jitter,
      z,
    );
    this.subject.group.rotation.set(
      Math.sin(this.time * 29) * 0.03 * (reduced ? 0.2 : 1),
      Math.sin(this.time * 17) * 0.02,
      Math.sin(this.time * 41) * 0.02,
    );
    if (!this.impactPlayed && this.time > 0.34) {
      this.impactPlayed = true;
      this.deps.office.addShake(reduced ? 0.2 : 0.9, 0.7);
      this.deps.audio.play('jumpscareImpact', { volume: reduced ? 0.35 : 0.8, bus: 'effects' });
      this.deps.audio.play('static', { volume: reduced ? 0.08 : 0.24, bus: 'effects', rate: 1.12 });
      // A short mechanical punctuation belongs to the character, not to a
      // shared scream: the mole drags metal with him, the stage characters
      // snap a servo as the lunge lands.
      if (this.subject.id === 'grimble') {
        this.deps.audio.play('ventImpact', { volume: 0.55, bus: 'effects', rate: 0.82 });
        this.deps.audio.play('ventRattle', { volume: 0.24, bus: 'effects', rate: 1.1 });
      } else {
        this.deps.audio.play('servo', {
          volume: 0.3,
          bus: 'effects',
          rate: this.subject.id === 'barnaby' ? 0.66 : this.subject.id === 'marlow' ? 1.28 : 0.95,
        });
      }
      this.deps.events.emit('JUMPSCARE_STARTED', { enemyId: this.subject.id });
    }
    if (this.time >= this.duration) this.finish();
  }

  private finish(): void {
    const subject = this.subject;
    if (!subject) return;
    this.deps.audio.stopLoop('jumpscare-static', 0.1);
    // The scream and impact one-shots can outlive the 1.85s visual sequence.
    // Cut their tails so the death screen and retry are clean.
    this.deps.audio.stopAllSources(0.16);
    subject.group.removeFromParent();
    this.deps.scene.add(subject.group);
    subject.group.position.copy(this.savedPosition);
    subject.group.quaternion.copy(this.savedQuaternion);
    subject.group.scale.copy(this.savedScale);
    this.deps.office.setCameraLocked(false);
    this.scareLight.visible = false;
    this.active = false;
    this.subject = null;
    this.deps.glitch.clear();
    const callback = this.onComplete;
    this.onComplete = null;
    callback?.();
  }

  private reduced(): boolean {
    return this.deps.getSettings().reducedMotion;
  }

  private easeOutCubic(t: number): number {
    return 1 - Math.pow(1 - t, 3);
  }

  cancel(): void {
    if (!this.active) return;
    this.onComplete = null;
    this.finish();
  }

  getProgress(): number {
    return this.active ? Math.min(1, this.time / this.duration) : 0;
  }
}
