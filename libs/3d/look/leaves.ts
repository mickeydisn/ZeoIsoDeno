/// <reference lib="dom" />
/**
 * Airy trees: the solid crowns of the Voxel Environment models are dressed with
 * hundreds of small sprigs of leaves (cards cut out by a texture drawn here, no
 * file to load), each one lit as the round mass it sits on, over a small dark
 * core. The trunk and the branches stay as the model made them.
 *
 * Vertex attributes added: `uv` (in the sprig sheet; its plain cell for what is
 * not a sprig), `aCrown` (1 leaves, 0.5 bark, 0 anything else) and `aLeaf` (the
 * sprig's own phase for the wind, how far the corner is from its stem).
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

/** The sheet: 4 square cells: a sprig of leaves, one of needles, plain, a mass of small leaves. */
const CELLS = 4, PIXELS = 256;
const PLAIN = [2.5 / CELLS, 0.5];

const rand = (seed: number) => () => {
  seed = Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x9e3779b9 | 0;
  return ((seed ^ (seed >>> 13)) >>> 0) / 0x100000000;
};

function drawLeaf(c: CanvasRenderingContext2D, x: number, y: number, a: number, len: number, wide: number, light: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  const g = Math.round(255 * light);
  c.fillStyle = `rgb(${g},${g},${g})`;
  c.beginPath();
  c.moveTo(0, 0);
  c.bezierCurveTo(len * 0.25, -wide, len * 0.7, -wide * 0.8, len, 0);
  c.bezierCurveTo(len * 0.7, wide * 0.8, len * 0.25, wide, 0, 0);
  c.fill();
  // one half in the shade of the fold, a light rib
  c.fillStyle = "rgba(0,0,0,0.16)";
  c.beginPath();
  c.moveTo(0, 0);
  c.bezierCurveTo(len * 0.25, wide, len * 0.7, wide * 0.8, len, 0);
  c.fill();
  c.strokeStyle = "rgba(255,255,255,0.35)";
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(len * 0.92, 0);
  c.stroke();
  c.restore();
}

let sheet: THREE.CanvasTexture | null = null;

/** The sprigs, drawn once. Grey: the tree's colour multiplies them. */
export function sprigSheet(): THREE.CanvasTexture {
  if (sheet) return sheet;
  const S = PIXELS, cv = document.createElement("canvas");
  cv.width = S * CELLS, cv.height = S;
  const c = cv.getContext("2d")!, r = rand(7);
  // leaves on three twigs that fan out from the middle of the card
  c.save();
  c.beginPath(), c.rect(0, 0, S, S), c.clip();
  for (let ring = 0; ring < 3; ring++) {
    const n = [11, 9, 6][ring], far = [0.27, 0.16, 0.05][ring] * S;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + ring * 0.5 + (r() - 0.5) * 0.5;
      drawLeaf(c, S / 2 + Math.cos(a) * far, S / 2 + Math.sin(a) * far, a + (r() - 0.5) * 0.9, S * (0.17 + 0.05 * r()), S * (0.055 + 0.015 * r()), 0.56 + ring * 0.13 + 0.14 * r());
    }
  }
  c.restore();
  // needles: a twig and its two combs
  c.save();
  c.beginPath(), c.rect(S, 0, S, S), c.clip();
  c.translate(S * 1.5, S / 2);
  c.lineCap = "round";
  for (let t = 0; t < 5; t++) {
    const a = (t / 5) * Math.PI * 2 + 0.3;
    for (let k = 0; k < 13; k++) {
      const d = S * (0.05 + 0.029 * k), l = S * 0.115 * (1 - k / 18);
      for (const s of [-1, 1]) {
        const g = Math.round(255 * (0.55 + 0.4 * r()));
        c.strokeStyle = `rgb(${g},${g},${g})`;
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(Math.cos(a) * d, Math.sin(a) * d);
        c.lineTo(Math.cos(a) * d + Math.cos(a + s * 0.75) * l, Math.sin(a) * d + Math.sin(a + s * 0.75) * l);
        c.stroke();
      }
    }
  }
  c.restore();
  c.fillStyle = "#fff";
  c.fillRect(S * 2, 0, S, S);
  // a mass of small leaves, for the trees seen from far
  c.save();
  c.beginPath(), c.rect(S * 3, 0, S, S), c.clip();
  c.fillStyle = "#6a6a6a";
  c.beginPath(), c.arc(S * 3.5, S / 2, S * 0.37, 0, Math.PI * 2), c.fill();
  for (let i = 0; i < 430; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * S * 0.45;
    drawLeaf(c, S * 3.5 + Math.cos(a) * d, S / 2 + Math.sin(a) * d, r() * 6.28, S * (0.07 + 0.03 * r()), S * 0.024, 0.45 + 0.5 * r());
  }
  c.restore();
  // the clear pixels take a leaf's grey, so no dark rim shows round the leaves
  const img = c.getImageData(0, 0, S * CELLS, S);
  for (let i = 0; i < img.data.length; i += 4) if (img.data[i + 3] < 8) img.data[i] = img.data[i + 1] = img.data[i + 2] = 170, img.data[i + 3] = 1;
  c.putImageData(img, 0, 0);
  sheet = new THREE.CanvasTexture(cv);
  sheet.anisotropy = 4;
  return sheet;
}

/** The shadow of the trees, cut out like their leaves. */
export function sprigDepth(): THREE.MeshDepthMaterial {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: sprigSheet(), alphaTest: 0.45, side: THREE.DoubleSide });
  (m as unknown as { defaultAttributeValues: Record<string, number[]> }).defaultAttributeValues = LEAF_DEFAULTS;
  return m;
}

export interface SprigOptions {
  needles: boolean;
  /** Side of a card and surface each one covers, in the model's units. */
  size: number;
  area: number;
}

/** A tree's geometry dressed with sprigs (see the top of the file). */
export function leafyTree(g: THREE.BufferGeometry, seed: number, o: SprigOptions): THREE.BufferGeometry {
  const src = g.index ? g.toNonIndexed() : g;
  const P = src.getAttribute("position"), N = src.getAttribute("normal"), C = src.getAttribute("color");
  const pos: number[] = [], nor: number[] = [], col: number[] = [], uv: number[] = [], crown: number[] = [], leaf: number[] = [];
  const put = (p: number[], n: number[], c: number[], t: number[], k: number, l: number[]) => {
    pos.push(...p), nor.push(...n), col.push(...c), uv.push(...t), crown.push(k), leaf.push(...l);
  };
  const v = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, i: number) => [a.getX(i), a.getY(i), a.getZ(i)];
  // the triangles of each mass of leaves: those that share a corner
  const parent = new Map<string, string>();
  const find = (k: string): string => {
    let p = parent.get(k) ?? k;
    while (p !== (parent.get(p) ?? p)) p = parent.get(p)!;
    return p;
  };
  const key = (i: number) => v(P, i).map((x) => x.toFixed(3)).join();
  const green: number[] = [];
  for (let i = 0; i < P.count; i += 3) {
    // the models' leaves are turquoise or green (recoloured later), their bark is red-brown or pale
    if (C.getY(i) <= C.getX(i) * 1.12) {
      for (let k = 0; k < 3; k++) put(v(P, i + k), v(N, i + k), v(C, i + k), PLAIN, 0.5, [0, 0]);
      continue;
    }
    green.push(i);
    const a = find(key(i));
    parent.set(a, a);
    for (const k of [1, 2]) parent.set(find(key(i + k)), a);
  }
  const masses = new Map<string, number[]>();
  for (const i of green) {
    const k = find(key(i));
    masses.set(k, [...(masses.get(k) ?? []), i]);
  }
  const r = rand(seed * 31 + 5), cell = o.needles ? 1 : 0;
  for (const tris of masses.values()) {
    const mid = [0, 0, 0];
    for (const i of tris) for (let k = 0; k < 3; k++) v(P, i + k).forEach((x, q) => (mid[q] += x / (tris.length * 3)));
    for (const i of tris) {
      const [a, b, c] = [v(P, i), v(P, i + 1), v(P, i + 2)], base = v(C, i);
      // the core: the same mass, smaller and dark, seen between the sprigs
      for (const p of [a, b, c]) {
        const d = p.map((x, q) => x - mid[q]), l = Math.hypot(...d) || 1;
        put(d.map((x, q) => mid[q] + x * (o.needles ? 0.72 : 0.62)), d.map((x) => x / l), base.map((x) => x * 0.5), PLAIN, 1, [0, 0]);
      }
      const e = [0, 1, 2].map((q) => b[q] - a[q]), f = [0, 1, 2].map((q) => c[q] - a[q]);
      const area = 0.5 * Math.hypot(e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]);
      const n = Math.floor(area / o.area + r());
      for (let k = 0; k < n; k++) {
        let s = r(), t = r();
        if (s + t > 1) s = 1 - s, t = 1 - t;
        // on the crown's skin, some deeper, some sticking out
        const depth = 0.74 + 0.36 * r(), at = [0, 1, 2].map((q) => mid[q] + (a[q] + e[q] * s + f[q] * t - mid[q]) * depth);
        const d = at.map((x, q) => x - mid[q]), l = Math.hypot(...d) || 1;
        // lit like a ball, a little from above
        const nn = [d[0] / l, d[1] / l * 0.85 + 0.25, d[2] / l], nl = Math.hypot(...nn);
        const normal = nn.map((x) => x / nl);
        // the card faces outwards, tilted at random
        const face = [d[0] / l + (r() - 0.5) * 1.3, d[1] / l + (r() - 0.5) * 1.3, d[2] / l + (r() - 0.5) * 1.3];
        const fl = Math.hypot(...face) || 1, w = face.map((x) => x / fl);
        const h0 = Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
        let ux = [h0[1] * w[2] - h0[2] * w[1], h0[2] * w[0] - h0[0] * w[2], h0[0] * w[1] - h0[1] * w[0]];
        const ul = Math.hypot(...ux) || 1;
        ux = ux.map((x) => x / ul);
        const uy = [w[1] * ux[2] - w[2] * ux[1], w[2] * ux[0] - w[0] * ux[2], w[0] * ux[1] - w[1] * ux[0]];
        const turn = r() * 6.28, ct = Math.cos(turn), st = Math.sin(turn), half = o.size * (0.42 + 0.26 * r());
        // darker deep in the crown and under it, each sprig a little different
        const lit = (0.55 + 0.45 * Math.min(1, (depth - 0.74) / 0.3)) * (0.82 + 0.36 * r()) * (0.8 + 0.2 * Math.max(-0.5, normal[1]));
        const tint = base.map((x) => x * lit * 1.35), phase = r() * 6.28;
        const corner = (x: number, y: number) => {
          const p = x * ct - y * st, q = x * st + y * ct;
          put(at.map((z, j) => z + (ux[j] * p + uy[j] * q) * half), normal, tint, [(cell + 0.5 + x * 0.49) / CELLS, 0.5 + y * 0.49], 1, [phase, 1]);
        };
        corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, -1), corner(1, 1), corner(-1, 1);
      }
    }
  }
  const out = new THREE.BufferGeometry();
  const set = (name: string, a: number[], n: number) => out.setAttribute(name, new THREE.Float32BufferAttribute(a, n));
  set("position", pos, 3), set("normal", nor, 3), set("color", col, 3), set("uv", uv, 2), set("aCrown", crown, 1), set("aLeaf", leaf, 2);
  out.computeBoundingSphere();
  return out;
}

/** What a shape with no sprigs reads: the plain cell, no crown, no flutter. */
export const LEAF_DEFAULTS: Record<string, number[]> = { uv: PLAIN, aCrown: [0], aLeaf: [0, 0] };
/** The plain cell of the sheet, for hand-made shapes. */
export const PLAIN_UV = PLAIN;
/** The middle of the mass of leaves, and its half side. */
export const LEAF_UV = { u: 3.5 / CELLS, v: 0.5, du: 0.49 / CELLS, dv: 0.49 };
