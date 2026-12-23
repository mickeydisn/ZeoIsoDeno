/**
 * The soft things of the trades seen from above: hoods, capes, the straw hat. Folds are cut in the shape and painted in
 * a shade a vertex (dark hollows, lit ridges, worn hem), so wool and straw never read as smooth toys.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

/** A sheet of `around` by `down` squares; `at` gives the point and its shade for u, v in 0..1. */
function sheet(around: number, down: number, at: (u: number, v: number) => [number, number, number, number]): THREE.BufferGeometry {
  const position: number[] = [], uv: number[] = [], shade: number[] = [], index: number[] = [];
  for (let j = 0; j <= down; j++) {
    for (let i = 0; i <= around; i++) {
      const [x, y, z, k] = at(i / around, j / down);
      position.push(x, y, z);
      uv.push(i / around * 3, j / down * 1.5);
      shade.push(k);
    }
  }
  const row = around + 1;
  for (let j = 0; j < down; j++) {
    for (let i = 0; i < around; i++) {
      const a = j * row + i, b = a + row;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new THREE.Float32BufferAttribute(shade, 1));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * A hood round the head (centre of the skull at 0): open on the face, a peak over the brow, its long point falling
 * down the back, creased along its length.
 */
export function hoodShape(): THREE.BufferGeometry {
  return sheet(36, 14, (u, v) => {
    // from the point behind (v = 0) to the rim round the face (v = 1), the axis lies front to back
    const a = u * Math.PI * 2, t = 0.04 + v * 2.2, side = Math.sin(a), up = Math.cos(a);
    const fold = Math.sin(a * 6 + v * 4) * Math.sin(v * Math.PI);
    const r = 0.195 * (1 + 0.09 * fold);
    const tail = 1 - smooth(0, 0.45, v);
    const x = Math.sin(t) * side * r * 1.04, peak = smooth(0.8, 1, v) * smooth(0.5, 1, up);
    const y = Math.sin(t) * up * r * 1.06 - tail * 0.13 + peak * 0.012;
    const z = -Math.cos(t) * r * 1.1 - tail * 0.17 + peak * 0.06;
    // under the chin the hood opens down to the shoulders
    const low = Math.max(-0.15, y);
    const hem = v > 0.93 ? 0.62 : 1;
    return [x, low, z, hem * (0.98 + 0.3 * fold + 0.1 * up)];
  });
}

/** A cape from the neck (0 at the top of the shoulders), open in front, pleated, its hem torn and uneven. */
export function capeShape(long: number): THREE.BufferGeometry {
  return sheet(48, 9, (u, v) => {
    // open in front: less at the shoulders than at the hem
    const gap = 0.45 + 0.55 * v, a = gap + u * (Math.PI * 2 - gap * 2);
    const pleat = Math.sin(a * 9 + 0.6 * Math.sin(a * 4)) * smooth(0.1, 0.7, v);
    const out = smooth(0, 0.28, v), wide = 0.1 + 0.25 * out + 0.04 * v, deep = 0.09 + 0.13 * out + 0.09 * v;
    const ragged = v > 0.99 ? 0.05 * Math.sin(a * 13) + 0.035 * Math.sin(a * 29) : 0;
    const x = Math.sin(a) * wide * (1 + 0.1 * pleat), z = Math.cos(a) * deep * (1 + 0.14 * pleat) - 0.03;
    const y = -0.1 * out - (long - 0.1) * smooth(0.2, 1, v) + ragged;
    const hem = v > 0.85 ? 0.68 : 1;
    return [x, y, z, hem * (0.96 + 0.32 * pleat)];
  });
}

/** A brim drooping and uneven; a straw one is woven in rings, its edge frayed. */
export function brimShape(radius: number, woven = true): THREE.BufferGeometry {
  return sheet(56, 10, (u, v) => {
    const a = u * Math.PI * 2, ring = woven ? Math.round(v * 10) % 2 : 0.5, ray = woven ? Math.sin(a * 28) : Math.sin(a * 5);
    const fray = v > 0.99 ? 0.018 * ray + 0.01 * Math.sin(a * 11) : 0;
    const r = 0.1 + (radius - 0.1) * v + fray;
    // drooping a little, then the edge turned up
    const y = 0.06 - 0.028 * Math.sin(v * Math.PI * 0.8) + 0.008 * v + 0.006 * Math.sin(a * 3) * v;
    return [Math.sin(a) * r, y + 0.004 * ring, Math.cos(a) * r, (ring ? 1.08 : 0.8) * (1 + 0.07 * ray) * (v > 0.95 ? 0.75 : 1)];
  });
}

/** A shoulder pad of cloth or leather: a low creased dome, a seam along its top and above its torn edge. */
export function padShape(radius: number): THREE.BufferGeometry {
  return sheet(32, 8, (u, v) => {
    const a = u * Math.PI * 2, t = v * 1.6, crease = Math.sin(a * 5 + v * 3) * v;
    const seam = Math.abs(v - 0.72) < 0.07 || (v < 0.72 && Math.abs(Math.sin(a)) < 0.12);
    const r = radius * (1 + 0.1 * crease + (v > 0.99 ? 0.07 * Math.sin(a * 11) : 0));
    const x = Math.sin(t) * Math.sin(a) * r * 1.08, z = Math.sin(t) * Math.cos(a) * r;
    const y = Math.cos(t) * r * 0.62 + 0.008 * Math.sin(a * 7) * v;
    return [x, y, z, seam ? 0.55 : (v > 0.95 ? 0.7 : 1) + 0.28 * crease];
  });
}
