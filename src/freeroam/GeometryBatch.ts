import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Collects transformed geometry by material and merges it once. The free-roam
 * maps contain hundreds of props; drawing each crate and shelf separately would
 * cost more than the entire campaign. Colliders are recorded separately by the
 * prop builder, so merging never affects movement.
 */
export class GeometryBatch {
  private groups = new Map<THREE.Material, THREE.BufferGeometry[]>();

  add(geometry: THREE.BufferGeometry, material: THREE.Material, matrix?: THREE.Matrix4): void {
    const clone = geometry.clone();
    if (matrix) clone.applyMatrix4(matrix);
    if (clone.index) {
      const nonIndexed = clone.toNonIndexed();
      clone.dispose();
      this.push(nonIndexed, material);
      return;
    }
    this.push(clone, material);
  }

  private push(geometry: THREE.BufferGeometry, material: THREE.Material): void {
    for (const key of Object.keys(geometry.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv') {
        geometry.deleteAttribute(key);
      }
    }
    if (!geometry.getAttribute('uv')) {
      const count = geometry.getAttribute('position').count;
      geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    let list = this.groups.get(material);
    if (!list) {
      list = [];
      this.groups.set(material, list);
    }
    list.push(geometry);
  }

  flush(parent: THREE.Object3D, shadows = true): number {
    let meshes = 0;
    for (const [material, geometries] of this.groups) {
      if (geometries.length === 0) continue;
      const merged = mergeGeometries(geometries, false);
      for (const geometry of geometries) geometry.dispose();
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, material);
      mesh.castShadow = shadows;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      parent.add(mesh);
      meshes += 1;
    }
    this.groups.clear();
    return meshes;
  }

  get batchCount(): number {
    return this.groups.size;
  }

  dispose(): void {
    for (const list of this.groups.values()) {
      for (const geometry of list) geometry.dispose();
    }
    this.groups.clear();
  }
}

export function matrixAt(
  x: number,
  y: number,
  z: number,
  rotY = 0,
  scale: number | [number, number, number] = 1,
  rotX = 0,
  rotZ = 0,
): THREE.Matrix4 {
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion().setFromEuler(new THREE.Euler(rotX, rotY, rotZ));
  const scaleVector = Array.isArray(scale)
    ? new THREE.Vector3(scale[0], scale[1], scale[2])
    : new THREE.Vector3(scale, scale, scale);
  matrix.compose(new THREE.Vector3(x, y, z), quaternion, scaleVector);
  return matrix;
}

export function box(
  batch: GeometryBatch,
  material: THREE.Material,
  size: [number, number, number],
  x: number,
  y: number,
  z: number,
  rotY = 0,
  scale: number | [number, number, number] = 1,
  rotX = 0,
  rotZ = 0,
): void {
  const geometry = new THREE.BoxGeometry(size[0], size[1], size[2]);
  batch.add(geometry, material, matrixAt(x, y, z, rotY, scale, rotX, rotZ));
  geometry.dispose();
}

export function cylinder(
  batch: GeometryBatch,
  material: THREE.Material,
  radiusTop: number,
  radiusBottom: number,
  height: number,
  x: number,
  y: number,
  z: number,
  segments = 10,
  rotX = 0,
  rotY = 0,
  rotZ = 0,
): void {
  const geometry = new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments);
  batch.add(geometry, material, matrixAt(x, y, z, rotY, 1, rotX, rotZ));
  geometry.dispose();
}

export function sphere(
  batch: GeometryBatch,
  material: THREE.Material,
  radius: number,
  x: number,
  y: number,
  z: number,
  widthSegments = 10,
  heightSegments = 8,
  scale: [number, number, number] = [1, 1, 1],
): void {
  const geometry = new THREE.SphereGeometry(radius, widthSegments, heightSegments);
  batch.add(geometry, material, matrixAt(x, y, z, 0, scale));
  geometry.dispose();
}

export function torus(
  batch: GeometryBatch,
  material: THREE.Material,
  radius: number,
  tube: number,
  x: number,
  y: number,
  z: number,
  rotX = 0,
  rotY = 0,
  rotZ = 0,
  radialSegments = 6,
  tubularSegments = 14,
): void {
  const geometry = new THREE.TorusGeometry(radius, tube, radialSegments, tubularSegments);
  batch.add(geometry, material, matrixAt(x, y, z, rotY, 1, rotX, rotZ));
  geometry.dispose();
}

export function plane(
  batch: GeometryBatch,
  material: THREE.Material,
  width: number,
  height: number,
  x: number,
  y: number,
  z: number,
  rotX = 0,
  rotY = 0,
  rotZ = 0,
): void {
  const geometry = new THREE.PlaneGeometry(width, height);
  batch.add(geometry, material, matrixAt(x, y, z, rotY, 1, rotX, rotZ));
  geometry.dispose();
}
