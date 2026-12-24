/// <reference lib="dom" />
/**
 * Pools of warm light on the ground round the buildings that light the night:
 * one mesh of soft discs laid over the ground's relief, added to it (no real light,
 * so a town of hundreds costs one draw call). Unseen by day.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { overGround } from "../../libs/3d/look/glowPool.ts";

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

/**
 * The discs of light in one geometry, each vertex on the ground under it: a flat disc was cut along a
 * curved edge where the land stands higher than the lamp. `ground` gives the height of a place (none
 * where it is not loaded: the lamp's own). About a vertex every two tiles.
 */
export function draped(pools: LightPool[], ground: (x: number, z: number) => number | undefined): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], index: number[] = [];
  for (const p of pools) {
    const n = Math.min(24, Math.max(4, Math.ceil(p.radius))), first = pos.length / 3;
    for (let j = 0; j <= n; j++) {
      for (let i = 0; i <= n; i++) {
        const x = p.x + p.radius * (2 * i / n - 1), z = p.z + p.radius * (2 * j / n - 1);
        pos.push(x, (ground(x, z) ?? p.y) + 0.06, z);
        uv.push(i / n, j / n);
      }
    }
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const a = first + j * (n + 1) + i, b = a + n + 1;
        index.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

export class LightPools {
  readonly group = new THREE.Group();
  on = true;
  private mesh: THREE.Mesh | null = null;
  private material = new THREE.MeshBasicMaterial({ map: spot(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });

  constructor() {
    // a little nearer the eye, so that no small bump of the ground shows through
    this.material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>\n${overGround(0.8)}`);
    };
  }

  /** The lit places of the town (kept until the next call), laid on `ground`. */
  set(pools: LightPool[], ground: (x: number, z: number) => number | undefined = () => undefined): void {
    if (this.mesh) {
      this.group.remove(this.mesh);
      this.mesh.geometry.dispose();
      this.mesh = null;
    }
    if (!pools.length) return;
    const mesh = new THREE.Mesh(draped(pools, ground), this.material);
    mesh.frustumCulled = false;
    this.group.add(this.mesh = mesh);
  }

  /** `night` 0 (day) to 1. */
  update(night: number): void {
    this.material.opacity = 0.55 * night;
    this.group.visible = this.on && night > 0.05;
  }
}
