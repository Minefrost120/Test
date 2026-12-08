import * as THREE from 'three';
import type { CameraId, RoomId } from '../game/types';
import type { GameEvents } from '../game/GameEvents';
import { ROOMS, ROOM_ORDER } from '../world/Room';
import { VENT_CAMERAS, VENT_CAMERA_IDS, isVentCamera } from './VentCameras';

interface FeedState {
  switchStatic: number;
  sabotage: number;
}

/**
 * Owns all fourteen surveillance cameras, including the three ventilation
 * feeds, the selected feed and transient signal problems. It never touches
 * enemy state; it only exposes what room the player is actually watching so
 * the AI can respect the rules.
 */
export class SecurityCameraManager {
  readonly cameras = new Map<CameraId, THREE.PerspectiveCamera>();
  readonly rooms = new Map<CameraId, RoomId>();
  private selected: CameraId = 'CAM01';
  private feedTimer = 0;
  private sabotage = new Map<CameraId, number>();
  private events: GameEvents;

  constructor(events: GameEvents) {
    this.events = events;
    for (const id of ROOM_ORDER) {
      const room = ROOMS[id];
      const camera = new THREE.PerspectiveCamera(room.camera.fov, 16 / 9, 0.08, 70);
      camera.position.set(room.camera.position.x, room.camera.position.y, room.camera.position.z);
      camera.lookAt(room.camera.lookAt.x, room.camera.lookAt.y, room.camera.lookAt.z);
      camera.updateProjectionMatrix();
      camera.name = room.camera.id;
      this.cameras.set(room.camera.id, camera);
      this.rooms.set(room.camera.id, room.id);
    }
    for (const id of VENT_CAMERA_IDS) {
      const definition = VENT_CAMERAS[id];
      const camera = new THREE.PerspectiveCamera(definition.fov, 16 / 9, 0.03, 50);
      camera.position.set(
        definition.position.x,
        definition.position.y,
        definition.position.z,
      );
      camera.lookAt(definition.lookAt.x, definition.lookAt.y, definition.lookAt.z);
      camera.updateProjectionMatrix();
      camera.name = definition.id;
      this.cameras.set(definition.id, camera);
    }
  }

  getSelectedId(): CameraId {
    return this.selected;
  }

  getSelectedCamera(): THREE.PerspectiveCamera {
    return this.cameras.get(this.selected) as THREE.PerspectiveCamera;
  }

  getSelectedRoom(): RoomId | null {
    return this.rooms.get(this.selected) ?? null;
  }

  getCamera(id: CameraId): THREE.PerspectiveCamera | undefined {
    return this.cameras.get(id);
  }

  getCameraLabel(id: CameraId): string {
    const room = this.rooms.get(id);
    if (room) return ROOMS[room].camera.label;
    if (isVentCamera(id)) return VENT_CAMERAS[id].label;
    return 'UNKNOWN';
  }

  getCameraName(id: CameraId): string {
    return `CAM ${id.slice(3)} \u2014 ${this.getCameraLabel(id)}`;
  }

  isObstructed(id: CameraId = this.selected): boolean {
    const room = this.rooms.get(id);
    return room ? Boolean(ROOMS[room].camera.obstructed) : false;
  }

  select(id: CameraId): boolean {
    if (!this.cameras.has(id)) return false;
    if (id === this.selected) return false;
    this.selected = id;
    this.feedTimer = 0.55;
    this.events.emit('CAMERA_CHANGED', {
      cameraId: id,
      room: this.rooms.get(id) ?? null,
    });
    return true;
  }

  next(direction = 1): boolean {
    const ids: CameraId[] = ['CAM01', 'CAM02', 'CAM03', 'CAM04', 'CAM05', 'CAM06', 'CAM07', 'CAM08', 'CAM09', 'CAM10', 'CAM11', ...VENT_CAMERA_IDS];
    const index = ids.indexOf(this.selected);
    const next = ids[(index + direction + ids.length) % ids.length];
    return this.select(next);
  }

  sabotageCamera(id: CameraId, seconds: number): void {
    if (!this.cameras.has(id)) return;
    const current = this.sabotage.get(id) ?? 0;
    this.sabotage.set(id, Math.max(current, seconds));
    if (id === this.selected) this.feedTimer = Math.max(this.feedTimer, 0.3);
  }

  update(dt: number): void {
    this.feedTimer = Math.max(0, this.feedTimer - dt);
    for (const [camera, remaining] of this.sabotage) {
      const next = remaining - dt;
      if (next <= 0) this.sabotage.delete(camera);
      else this.sabotage.set(camera, next);
    }
  }

  /** 0..1 amount of static the feed shader should mix in. */
  getStaticLevel(id: CameraId = this.selected): number {
    let level = this.feedTimer > 0 ? Math.min(1, this.feedTimer / 0.55) : 0;
    const sabotage = this.sabotage.get(id) ?? 0;
    if (sabotage > 0) level = Math.max(level, 0.55 + Math.min(0.4, sabotage * 0.15));
    return Math.min(1, level);
  }

  isBeingSabotaged(id: CameraId = this.selected): boolean {
    return (this.sabotage.get(id) ?? 0) > 0;
  }

  getSignalStatus(id: CameraId = this.selected): 'clear' | 'switching' | 'sabotaged' | 'obstructed' {
    if (this.isBeingSabotaged(id)) return 'sabotaged';
    if (this.getStaticLevel(id) > 0.05) return 'switching';
    if (this.isObstructed(id)) return 'obstructed';
    return 'clear';
  }

  reset(): void {
    this.selected = 'CAM01';
    this.feedTimer = 0;
    this.sabotage.clear();
    this.events.emit('CAMERA_CHANGED', { cameraId: 'CAM01', room: 'main_stage' });
  }

  getIds(): CameraId[] {
    return [...this.cameras.keys()];
  }

  dispose(): void {
    this.cameras.clear();
    this.rooms.clear();
    this.sabotage.clear();
  }
}
