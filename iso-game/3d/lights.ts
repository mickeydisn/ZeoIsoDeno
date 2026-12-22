/// <reference lib="dom" />
/**
 * Pools of warm light on the ground round the buildings that light the night:
 * one instanced mesh of soft discs, added over the ground (no real light, so a
 * town of hundreds costs one draw call). Unseen by day.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

/** A lit place: its middle on the ground and how far the light goes (tiles). */
export interface LightPool {
  x: number;
  y: number;
  z: number;
  radius: number;
}

/** A soft round spot, drawn once. */
function spot(): THREE.Texture {
  const n = 64, data = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const d = Math.hypot(i - n / 2 + 0.5, j - n / 2 + 0.5) / (n / 2), a = Math.max(0, 1 - d) ** 2;
      data.set([255 * a, 190 * a, 110 * a, 255], (j * n + i) * 4);
    }
  }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

export class LightPools {
  readonly group = new THREE.Group();
  on = true;
  private mesh: THREE.InstancedMesh | null = null;
  private geometry = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  private material = new THREE.MeshBasicMaterial({ map: spot(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });

  /** The lit places of the town (kept until the next call). */
  set(pools: LightPool[]): void {
    if (this.mesh) {
      this.group.remove(this.mesh);
      this.mesh.dispose();
      this.mesh = null;
    }
    if (!pools.length) return;
    const mesh = new THREE.InstancedMesh(this.geometry, this.material, pools.length), m = new THREE.Matrix4();
    pools.forEach((p, i) => mesh.setMatrixAt(i, m.makeScale(p.radius, 1, p.radius).setPosition(p.x, p.y + 0.06, p.z)));
    mesh.frustumCulled = false;
    this.group.add(this.mesh = mesh);
  }

  /** `night` 0 (day) to 1. */
  update(night: number): void {
    this.material.opacity = 0.55 * night;
    this.group.visible = this.on && night > 0.05;
  }
}
