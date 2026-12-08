import type { CameraId } from '../game/types';
import { OFFICE_BOUNDS, ROOMS, ROOM_ORDER } from '../world/Room';
import { VENT_CAMERAS, VENT_CAMERA_IDS } from './VentCameras';

const SVG_NS = 'http://www.w3.org/2000/svg';

interface MapEntry {
  roomId: string;
  group: SVGGElement;
  rect: SVGRectElement;
  camera?: CameraId;
}

/**
 * Clean top-down floor plan generated from the same room data as the 3D world,
 * so the map can never drift out of sync with the building.
 */
export class CameraMap {
  readonly element: SVGSVGElement;
  private entries: MapEntry[] = [];
  private ventDots = new Map<CameraId, SVGGElement>();
  private selected: CameraId | null = null;
  private onSelect: (id: CameraId) => void;

  constructor(onSelect: (id: CameraId) => void) {
    this.onSelect = onSelect;
    this.element = document.createElementNS(SVG_NS, 'svg');
    this.element.setAttribute('viewBox', '-20.5 -25.5 39 31.5');
    this.element.setAttribute('class', 'camera-map-svg');
    this.element.setAttribute('role', 'group');
    this.element.setAttribute('aria-label', 'Restaurant floor plan');
    this.build();
  }

  private build(): void {
    const bg = document.createElementNS(SVG_NS, 'rect');
    bg.setAttribute('x', '-20.5');
    bg.setAttribute('y', '-25.5');
    bg.setAttribute('width', '39');
    bg.setAttribute('height', '31.5');
    bg.setAttribute('class', 'map-backdrop');
    this.element.appendChild(bg);

    for (const id of ROOM_ORDER) {
      const room = ROOMS[id];
      const group = document.createElementNS(SVG_NS, 'g');
      group.setAttribute('class', 'map-room');
      group.setAttribute('tabindex', '0');
      group.setAttribute('role', 'button');
      group.setAttribute('aria-label', `View camera ${room.camera.id} ${room.name}`);
      const rect = document.createElementNS(SVG_NS, 'rect');
      rect.setAttribute('x', String(room.bounds.minX));
      rect.setAttribute('y', String(room.bounds.minZ));
      rect.setAttribute('width', String(room.bounds.maxX - room.bounds.minX));
      rect.setAttribute('height', String(room.bounds.maxZ - room.bounds.minZ));
      rect.setAttribute('rx', '0.18');
      rect.setAttribute('class', 'map-room-rect');
      rect.dataset.room = id;
      group.appendChild(rect);

      const label = document.createElementNS(SVG_NS, 'text');
      label.setAttribute('x', String((room.bounds.minX + room.bounds.maxX) / 2));
      label.setAttribute('y', String((room.bounds.minZ + room.bounds.maxZ) / 2 + 0.2));
      label.setAttribute('class', 'map-room-label');
      label.textContent = room.shortName.toUpperCase();
      group.appendChild(label);

      const camDot = document.createElementNS(SVG_NS, 'g');
      camDot.setAttribute('class', 'map-camera-dot');
      const circle = document.createElementNS(SVG_NS, 'circle');
      circle.setAttribute('cx', String(room.camera.position.x));
      circle.setAttribute('cy', String(room.camera.position.z));
      circle.setAttribute('r', '0.62');
      camDot.appendChild(circle);
      const cameraLabel = document.createElementNS(SVG_NS, 'text');
      cameraLabel.setAttribute('x', String(room.camera.position.x));
      cameraLabel.setAttribute('y', String(room.camera.position.z + 0.23));
      cameraLabel.setAttribute('class', 'map-camera-label');
      cameraLabel.textContent = room.camera.id.slice(3);
      camDot.appendChild(cameraLabel);
      group.appendChild(camDot);

      const activate = (event: Event) => {
        event.preventDefault();
        this.onSelect(room.camera.id);
      };
      group.addEventListener('click', activate);
      group.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') activate(event);
      });
      group.addEventListener('pointerenter', () => group.classList.add('hovered'));
      group.addEventListener('pointerleave', () => group.classList.remove('hovered'));

      this.entries.push({ roomId: id, group, rect, camera: room.camera.id });
      this.element.appendChild(group);
    }

    // The office itself (not a camera, but essential spatial context).
    const office = document.createElementNS(SVG_NS, 'g');
    office.setAttribute('class', 'map-office');
    const officeRect = document.createElementNS(SVG_NS, 'rect');
    officeRect.setAttribute('x', String(OFFICE_BOUNDS.minX));
    officeRect.setAttribute('y', String(OFFICE_BOUNDS.minZ));
    officeRect.setAttribute('width', String(OFFICE_BOUNDS.maxX - OFFICE_BOUNDS.minX));
    officeRect.setAttribute('height', String(OFFICE_BOUNDS.maxZ - OFFICE_BOUNDS.minZ));
    officeRect.setAttribute('rx', '0.18');
    office.appendChild(officeRect);
    const officeLabel = document.createElementNS(SVG_NS, 'text');
    officeLabel.setAttribute('x', '0');
    officeLabel.setAttribute('y', '0.35');
    officeLabel.setAttribute('class', 'map-office-label');
    officeLabel.textContent = 'YOU';
    office.appendChild(officeLabel);
    this.element.appendChild(office);

    // Ventilation network overlay: the ducts are not rooms, so they are drawn
    // as a separate dashed service route with their own camera markers.
    const vents = document.createElementNS(SVG_NS, 'g');
    vents.setAttribute('class', 'map-vents');
    const route = document.createElementNS(SVG_NS, 'polyline');
    route.setAttribute(
      'points',
      '15.9,-13.3 12.4,-13.3 12.4,-8.6 7,-8.6 7,-4.2 1.2,-4.2 1.2,-1.6 0.2,-0.9',
    );
    route.setAttribute('class', 'map-vent-route');
    vents.appendChild(route);
    for (const id of VENT_CAMERA_IDS) {
      const definition = VENT_CAMERAS[id];
      const group = document.createElementNS(SVG_NS, 'g');
      group.setAttribute('class', 'map-vent-cam');
      group.setAttribute('tabindex', '0');
      group.setAttribute('role', 'button');
      group.setAttribute('aria-label', `View ${definition.label}`);
      const circle = document.createElementNS(SVG_NS, 'circle');
      circle.setAttribute('cx', String(definition.position.x));
      circle.setAttribute('cy', String(definition.position.z));
      circle.setAttribute('r', '0.5');
      group.appendChild(circle);
      const label = document.createElementNS(SVG_NS, 'text');
      label.setAttribute('x', String(definition.position.x));
      label.setAttribute('y', String(definition.position.z + 0.18));
      label.setAttribute('class', 'map-vent-label');
      label.textContent = `V${id.slice(3)}`;
      group.appendChild(label);
      const activate = (event: Event) => {
        event.preventDefault();
        this.onSelect(id);
      };
      group.addEventListener('click', activate);
      group.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') activate(event);
      });
      vents.appendChild(group);
      this.ventDots.set(id, group);
    }
    this.element.appendChild(vents);

    const legend = document.createElementNS(SVG_NS, 'text');
    legend.setAttribute('x', '-19');
    legend.setAttribute('y', '4.9');
    legend.setAttribute('class', 'map-legend');
    legend.textContent = 'CLICK A ROOM \u00b7 \u2190 \u2192 CYCLE';
    this.element.appendChild(legend);
  }

  setSelected(cameraId: CameraId): void {
    this.selected = cameraId;
    const selectedRoom = ROOM_ORDER.find((id) => ROOMS[id].camera.id === cameraId);
    for (const [id, dot] of this.ventDots) {
      dot.classList.toggle('selected', id === cameraId);
    }
    for (const entry of this.entries) {
      const active = entry.camera === cameraId;
      entry.group.classList.toggle('selected', active);
      entry.rect.classList.toggle('selected', active);
      if (active && selectedRoom) {
        entry.group.setAttribute('aria-current', 'true');
      } else {
        entry.group.removeAttribute('aria-current');
      }
    }
  }

  getSelected(): CameraId | null {
    return this.selected;
  }
}
