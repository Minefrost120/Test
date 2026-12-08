import type { CameraId, DeathInfo, EnemyId, NightNumber, RoomId, Side } from './types';

/**
 * Strongly typed event payloads. Managers never mutate one another directly;
 * they announce changes here and the coordinating layer reacts.
 */
export interface GameEventMap {
  NIGHT_STARTED: { night: NightNumber; mode: 'campaign' | 'custom' | 'night6' };
  HOUR_CHANGED: { hour: number; label: string };
  CLOCK_PROGRESS: { progress: number };
  NIGHT_COMPLETED: { night: NightNumber; mode: 'campaign' | 'custom' | 'night6' };
  ENEMY_MOVED: { enemyId: EnemyId; from: RoomId; to: RoomId };
  ENEMY_AT_DOOR: { enemyId: EnemyId; side: Side; room: RoomId };
  ENEMY_RETREATED: { enemyId: EnemyId; room: RoomId; reason: string };
  ENEMY_STATE_CHANGED: { enemyId: EnemyId; from: string; to: string };
  ENEMY_ATTACKING: { enemyId: EnemyId; side: Side };
  ENEMY_WATCHED: { enemyId: EnemyId; room: RoomId };
  DOOR_CLOSED: { side: Side };
  DOOR_OPENED: { side: Side };
  LIGHT_ON: { side: Side };
  LIGHT_OFF: { side: Side };
  POWER_CHANGED: { power: number; drain: number; level: number };
  POWER_WARNING: { power: number };
  POWER_CRITICAL: { power: number };
  POWER_FAILURE: { power: 0 };
  POWER_RESTORED: never;
  CAMERA_CHANGED: { cameraId: CameraId; room: RoomId | null };
  TABLET_OPENED: { cameraId: CameraId };
  TABLET_CLOSED: { cameraId: CameraId };
  PLAYER_DIED: DeathInfo;
  PLAYER_SURVIVED: { night: NightNumber };
  ATTACK_BLOCKED: { enemyId: EnemyId; side: Side };
  VENT_STAGE_CHANGED: { stage: import('./types').GrimbleStage };
  VENT_SEAL_CHANGED: { sealed: boolean };
  VENT_DEFENDED: { stage: import('./types').GrimbleStage };
  VENT_ATTACK: { stage: import('./types').GrimbleStage };
  VEX_WARNING: { level: number };
  PEPPER_SABOTAGE: { cameraId: CameraId };
  RARE_EVENT: { id: string; title: string; room?: RoomId };
  SECRET_FOUND: { id: string; title: string };
  ACHIEVEMENT_UNLOCKED: { id: string; name: string };
  SUBTITLE: { speaker: string | null; text: string;
    duration: number };
  HINT: { text: string; duration: number };
  GAME_PAUSED: never;
  GAME_RESUMED: never;
  BLACKOUT_STARTED: never;
  BLACKOUT_WARNING: { secondsLeft: number };
  BLACKOUT_ATTACK: { enemyId: EnemyId | 'grimble' };
  BLACKOUT_SURVIVED: never;
  JUMPSCARE_STARTED: { enemyId: EnemyId | 'grimble' };
  JUMPSCARE_FINISHED: { enemyId: EnemyId | 'grimble' };
  SETTINGS_CHANGED: { key: string };
  SAVE_UPDATED: never;
}

type Listener<K extends keyof GameEventMap> = (payload: GameEventMap[K]) => void;

export class GameEvents {
  private listeners = new Map<keyof GameEventMap, Set<Listener<never>>>();

  on<K extends keyof GameEventMap>(event: K, listener: Listener<K>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(listener as Listener<never>);
    return () => {
      set?.delete(listener as Listener<never>);
    };
  }

  once<K extends keyof GameEventMap>(event: K, listener: Listener<K>): () => void {
    const off = this.on(event, (payload) => {
      off();
      listener(payload);
    });
    return off;
  }

  emit<K extends keyof GameEventMap>(event: K, payload: GameEventMap[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const listener of [...set]) {
      try {
        (listener as Listener<K>)(payload);
      } catch (error) {
        console.error(`[events] listener for ${String(event)} failed`, error);
      }
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}
