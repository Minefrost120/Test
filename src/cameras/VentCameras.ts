import type { CameraId } from '../game/types';
import type { CameraDefinition } from '../world/Room';

export type VentCameraId = 'CAM12' | 'CAM13' | 'CAM14';

export const VENT_CAMERA_IDS: VentCameraId[] = ['CAM12', 'CAM13', 'CAM14'];

/**
 * Physical surveillance cameras inside the ceiling duct network. Their world
 * positions match the geometry built by VentNetwork, so the feeds are real
 * renders of the same duct Grimble crawls through.
 */
export const VENT_CAMERAS: Record<VentCameraId, CameraDefinition> = {
  CAM12: {
    id: 'CAM12',
    label: 'VENT 01 \u00b7 KITCHEN DUCT',
    position: { x: 15.65, y: 4.46, z: -13.3 },
    lookAt: { x: 11.3, y: 4.3, z: -13.3 },
    fov: 68,
  },
  CAM13: {
    id: 'CAM13',
    label: 'VENT 02 \u00b7 MAIN JUNCTION',
    position: { x: 7.45, y: 4.46, z: -8.62 },
    lookAt: { x: 12.3, y: 4.3, z: -8.6 },
    fov: 70,
  },
  CAM14: {
    id: 'CAM14',
    label: 'VENT 03 \u00b7 OFFICE APPROACH',
    position: { x: 0.08, y: 2.52, z: 2.45 },
    lookAt: { x: 0.02, y: 3.16, z: -0.82 },
    fov: 38,
  },
};

export function isVentCamera(id: CameraId): id is VentCameraId {
  return id === 'CAM12' || id === 'CAM13' || id === 'CAM14';
}
