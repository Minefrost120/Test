import * as THREE from 'three';
import type { InputManager } from '../game/InputManager';
import type { GameSettings, Side } from '../game/types';
import type { Office } from './Office';

export interface OfficeControlCallbacks {
  toggleDoor: (side: Side) => void;
  toggleLight: (side: Side) => void;
  toggleTablet: () => void;
  toggleVent: () => void;
  discoverSecret: (id: string) => void;
  nextCamera: () => void;
  prevCamera: () => void;
}

/**
 * Owns all direct player input for the office: rebindable keyboard shortcuts,
 * clamped pointer/touch look, and raycasting the 3D door/light/tablet/secret
 * hotspots. A short touch is a tap; a moving touch is a look drag.
 */
export class OfficeControls {
  private enabled = false;
  private unsubscribers: (() => void)[] = [];
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private hovered = false;
  private touchPointerId: number | null = null;
  private touchLastX = 0;
  private touchLastY = 0;
  private touchStartX = 0;
  private touchStartY = 0;
  private touchMoved = false;

  constructor(
    private readonly input: InputManager,
    private readonly office: Office,
    private readonly canvas: HTMLCanvasElement,
    private readonly callbacks: OfficeControlCallbacks,
    private readonly settings: () => GameSettings,
  ) {}

  enable(): void {
    if (this.enabled) return;
    this.enabled = true;
    this.input.setEnabled(true);
    this.unsubscribers.push(
      this.input.on('doorLeft', () => this.callbacks.toggleDoor('left')),
      this.input.on('doorRight', () => this.callbacks.toggleDoor('right')),
      this.input.on('lightLeft', () => this.callbacks.toggleLight('left')),
      this.input.on('lightRight', () => this.callbacks.toggleLight('right')),
      this.input.on('tablet', () => this.callbacks.toggleTablet()),
      this.input.on('ventSeal', () => this.callbacks.toggleVent()),
      // Pause is handled globally by Game so menu/settings screens share one path.
      this.input.on('nextCamera', () => this.callbacks.nextCamera()),
      this.input.on('prevCamera', () => this.callbacks.prevCamera()),
    );
    this.canvas.style.touchAction = 'none';
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('pointercancel', this.onPointerCancel);
    this.canvas.addEventListener('pointerleave', this.onPointerLeave);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false });
  }

  disable(): void {
    if (!this.enabled) return;
    this.enabled = false;
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    this.unsubscribers = [];
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointercancel', this.onPointerCancel);
    this.canvas.removeEventListener('pointerleave', this.onPointerLeave);
    this.canvas.removeEventListener('wheel', this.onWheel);
    this.canvas.style.cursor = 'default';
    this.touchPointerId = null;
    this.touchMoved = false;
    this.input.setEnabled(false);
  }

  private isTouchPointer(event: PointerEvent): boolean {
    return event.pointerType === 'touch' || event.pointerType === 'pen';
  }

  private onPointerDown = (event: PointerEvent): void => {
    if (!this.enabled) return;
    if (this.isTouchPointer(event)) {
      if (this.touchPointerId !== null) return;
      this.touchPointerId = event.pointerId;
      this.touchStartX = this.touchLastX = event.clientX;
      this.touchStartY = this.touchLastY = event.clientY;
      this.touchMoved = false;
      try {
        this.canvas.setPointerCapture(event.pointerId);
      } catch {
        // Synthetic pointers and some embedded webviews cannot be captured.
      }
      event.preventDefault();
      return;
    }
    if (event.button !== 0) return;
    this.activateAt(event.clientX, event.clientY, event);
  };

  private onPointerMove = (event: PointerEvent): void => {
    if (!this.enabled) return;
    if (this.isTouchPointer(event)) {
      if (this.touchPointerId !== event.pointerId) return;
      const dx = event.clientX - this.touchLastX;
      const dy = event.clientY - this.touchLastY;
      this.touchLastX = event.clientX;
      this.touchLastY = event.clientY;
      if (
        Math.hypot(event.clientX - this.touchStartX, event.clientY - this.touchStartY) > 8
      ) {
        this.touchMoved = true;
      }
      const sensitivity = this.settings().mouseSensitivity;
      this.office.addLook(dx * 1.35, dy * 1.35, sensitivity);
      event.preventDefault();
      return;
    }
    if (document.pointerLockElement === this.canvas) return;
    this.office.addLook(event.movementX, event.movementY, this.settings().mouseSensitivity);
    this.updateHover(event.clientX, event.clientY);
  };

  private onPointerUp = (event: PointerEvent): void => {
    if (!this.enabled || this.touchPointerId !== event.pointerId) return;
    this.touchPointerId = null;
    try {
      this.canvas.releasePointerCapture(event.pointerId);
    } catch {
      // Nothing to release for a synthetic pointer.
    }
    if (!this.touchMoved) this.activateAt(event.clientX, event.clientY, event);
    this.touchMoved = false;
    event.preventDefault();
  };

  private onPointerCancel = (event: PointerEvent): void => {
    if (this.touchPointerId !== event.pointerId) return;
    this.touchPointerId = null;
    this.touchMoved = false;
  };

  private onPointerLeave = (): void => {
    this.canvas.style.cursor = 'default';
    this.hovered = false;
  };

  private updateHover(clientX: number, clientY: number): void {
    const hovering = Boolean(this.raycast(clientX, clientY));
    if (hovering !== this.hovered) {
      this.hovered = hovering;
      this.canvas.style.cursor = hovering ? 'pointer' : 'default';
    }
  }

  private raycast(clientX: number, clientY: number): THREE.Intersection | null {
    if (this.office.tablet.isOpen()) return null;
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.office.camera);
    const hits = this.raycaster.intersectObjects(this.office.interactives, false);
    for (const hit of hits) {
      let node: THREE.Object3D | null = hit.object;
      while (node) {
        if (node.userData.action) return hit;
        node = node.parent;
      }
    }
    return null;
  }

  private activateAt(clientX: number, clientY: number, event: Event): void {
    const hit = this.raycast(clientX, clientY);
    if (!hit) return;
    let node: THREE.Object3D | null = hit.object;
    while (node) {
      const action = node.userData.action as string | undefined;
      if (action) {
        const side = node.userData.side as Side | undefined;
        if (action === 'door' && side) this.callbacks.toggleDoor(side);
        else if (action === 'light' && side) this.callbacks.toggleLight(side);
        else if (action === 'tablet') this.callbacks.toggleTablet();
        else if (action === 'vent') this.callbacks.toggleVent();
        else if (action === 'secret' && node.userData.secretId) {
          this.callbacks.discoverSecret(String(node.userData.secretId));
        }
        event.preventDefault();
        return;
      }
      node = node.parent;
    }
  }

  private onWheel = (event: WheelEvent): void => {
    if (!this.enabled) return;
    if (!this.office.tablet.isOpen()) return;
    event.preventDefault();
    if (event.deltaY > 0) this.callbacks.nextCamera();
    else this.callbacks.prevCamera();
  };
}
