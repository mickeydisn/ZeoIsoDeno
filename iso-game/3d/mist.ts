/// <reference lib="dom" />
/**
 * Light mist over the mountains: a few soft sprites (a white disc fading to
 * nothing) floating a little over the high ground of a chunk, drifting slowly
 * and breathing in and out. Each chunk owns its puffs (`mistGroup`), so they
 * come and go with it; `animateMist` moves them every frame.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

/** A white disc, opaque in its middle, transparent at its edge. */
function puffTexture(): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "rgba(255,255,255,1)");
  r.addColorStop(0.45, "rgba(255,255,255,0.55)");
  r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

let texture: THREE.Texture | null = null;
const COLOR = 0xe8eef4;

interface Puff {
  base: THREE.Vector3;
  phase: number;
  opacity: number;
}

/** Puffs at `points` (x, ground height, z), each `size` units wide. */
export function mistGroup(points: THREE.Vector3[], size: number, seed: number): THREE.Group {
  texture ??= puffTexture();
  const group = new THREE.Group();
  points.forEach((p, i) => {
    const phase = ((seed * 9301 + i * 49297) % 233280) / 233280 * Math.PI * 2;
    const opacity = 0.16 + 0.08 * Math.sin(phase * 3);
    const mat = new THREE.SpriteMaterial({ map: texture, color: COLOR, transparent: true, opacity, depthWrite: false, fog: true });
    const s = new THREE.Sprite(mat);
    const w = size * (0.8 + 0.5 * Math.abs(Math.sin(phase * 5)));
    s.scale.set(w, w * 0.35, 1);
    s.position.copy(p);
    s.userData.puff = { base: p.clone(), phase, opacity } satisfies Puff;
    group.add(s);
  });
  return group;
}

/** Each frame: the puffs drift around their place and fade a little in and out. */
export function animateMist(group: THREE.Group, t: number): void {
  for (const o of group.children) {
    const s = o as THREE.Sprite, p = s.userData.puff as Puff;
    const w = s.scale.x;
    s.position.set(
      p.base.x + Math.sin(t * 0.06 + p.phase) * w * 0.25,
      p.base.y + Math.sin(t * 0.11 + p.phase * 2) * w * 0.03,
      p.base.z + Math.cos(t * 0.05 + p.phase) * w * 0.2,
    );
    (s.material as THREE.SpriteMaterial).opacity = p.opacity * (0.7 + 0.3 * Math.sin(t * 0.2 + p.phase));
  }
}

/** Frees a group's materials (the texture is shared and kept). */
export function disposeMist(group: THREE.Group): void {
  for (const o of group.children) ((o as THREE.Sprite).material as THREE.Material).dispose();
}
