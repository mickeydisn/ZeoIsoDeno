/**
 * The far version of a leafy model: the same masses of leaves at the same
 * places, sizes and colours, each drawn by a few crossed cards cut out as a
 * mass of small leaves (the sheet of leaves.ts): a few dozen triangles, so the
 * silhouette does not change when the camera moves away.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { LEAF_UV, PLAIN_UV } from "./leaves.ts";

/** Most masses drawn: small neighbours are joined beyond this. */
const MOST = 12;
/** Up to this many masses, each one gets tufts round it. */
const FEW = 3;
/** A card against the half width of its mass (the leaves of the sheet stop a little inside it). */
const SPREAD = 1.12;
/** The cards' colour against the model's: the mean light of the near sprigs. */
const LIGHT = 1;
/** The standing cards are in the shade of the lying ones, as the near crown under its top. */
const SHADE = 0.8;
/** The lying card catches the sun: it sits high in the mass, over the standing ones. */
const SUNNY = 1.35;

type P = [number, number, number];
interface Mass {
  lo: P;
  hi: P;
  color: P;
  n: number;
}

const join = (a: Mass, b: Mass): Mass => ({
  lo: a.lo.map((x, k) => Math.min(x, b.lo[k])) as P,
  hi: a.hi.map((x, k) => Math.max(x, b.hi[k])) as P,
  color: a.color.map((x, k) => (x * a.n + b.color[k] * b.n) / (a.n + b.n)) as P,
  n: a.n + b.n,
});

const apart = (a: Mass, b: Mass): number => Math.hypot(...a.lo.map((x, k) => (x + a.hi[k] - b.lo[k] - b.hi[k]) / 2));

/** The masses of leaves of a geometry (triangles sharing a corner), and whether leaves are most of it. */
function massesOf(src: THREE.BufferGeometry): { masses: Mass[]; leafy: boolean; trunk: P | null; top: number } {
  const P = src.getAttribute("position"), C = src.getAttribute("color");
  const at = (i: number): P => [P.getX(i), P.getY(i), P.getZ(i)];
  const parent = new Map<string, string>();
  const find = (k: string): string => {
    let p = parent.get(k) ?? k;
    while (p !== (parent.get(p) ?? p)) p = parent.get(p)!;
    return p;
  };
  const key = (i: number) => at(i).map((x) => x.toFixed(3)).join();
  const green: number[] = [], bark = [0, 0, 0, 0];
  let top = 0;
  for (let i = 0; i < P.count; i += 3) {
    for (let k = 0; k < 3; k++) top = Math.max(top, P.getY(i + k));
    // leaves are turquoise or green, bark is red-brown or pale (the test of leafyTree)
    if (C.getY(i) <= C.getX(i) * 1.12) {
      bark[0] += C.getX(i), bark[1] += C.getY(i), bark[2] += C.getZ(i), bark[3]++;
      continue;
    }
    green.push(i);
    const a = find(key(i));
    parent.set(a, a);
    for (const k of [1, 2]) parent.set(find(key(i + k)), a);
  }
  const by = new Map<string, Mass>();
  for (const i of green) {
    const k = find(key(i));
    const one: Mass = { lo: at(i), hi: at(i), color: [C.getX(i), C.getY(i), C.getZ(i)], n: 1 };
    for (const j of [1, 2]) at(i + j).forEach((x, q) => (one.lo[q] = Math.min(one.lo[q], x), one.hi[q] = Math.max(one.hi[q], x)));
    const had = by.get(k);
    by.set(k, had ? join(had, one) : one);
  }
  const masses = [...by.values()].sort((a, b) => b.n - a.n);
  while (masses.length > MOST) {
    const small = masses.pop()!;
    let near = 0;
    for (let i = 1; i < masses.length; i++) if (apart(masses[i], small) < apart(masses[near], small)) near = i;
    masses[near] = join(masses[near], small);
  }
  return {
    masses,
    // a gnarled oak is mostly wood: a few green masses are enough
    leafy: green.length * 3 > P.count * 0.15,
    trunk: bark[3] ? [bark[0] / bark[3], bark[1] / bark[3], bark[2] / bark[3]] : null,
    top,
  };
}

/** The far shape of a plant; null when it has hardly any green (only for plants: the models' rocks are green too, before their colour filter). */
export function farLeaves(g: THREE.BufferGeometry): THREE.BufferGeometry | null {
  const src = g.index ? g.toNonIndexed() : g;
  const { masses, leafy, trunk, top } = massesOf(src);
  if (!leafy || !masses.length) return null;
  const pos: number[] = [], nor: number[] = [], col: number[] = [], uv: number[] = [], crown: number[] = [];
  for (const m of masses) {
    const mid = m.lo.map((x, k) => (x + m.hi[k]) / 2) as P, half = m.lo.map((x, k) => Math.max(0.03, (m.hi[k] - x) / 2) * SPREAD);
    const color = m.color.map((x) => x * LIGHT);
    /** One card at `at`, of half sides `u` and `v`, `size` times the mass. */
    const card = (u: P, v: P, at: P, size: number, shade = 1) => {
      const corner = (s: number, t: number) => {
        const p = at.map((x, k) => x + (s * u[k] + t * v[k]) * size);
        // lit from above like a ball: never from under, so no dark band shows where two cards cross
        const n = [(p[0] - at[0]) / half[0] * 0.45, 0.8 + 0.2 * (p[1] - at[1]) / half[1], (p[2] - at[2]) / half[2] * 0.45 + 0.2];
        const l = Math.hypot(...n);
        pos.push(...p), nor.push(n[0] / l, n[1] / l, n[2] / l), col.push(...color.map((x) => x * shade)), crown.push(1);
        uv.push(LEAF_UV.u + LEAF_UV.du * s, LEAF_UV.v + LEAF_UV.dv * t);
      };
      corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, -1), corner(1, 1), corner(-1, 1);
    };
    const [hx, hy, hz] = half, d = Math.SQRT1_2;
    // one card lying (seen from above), two standing across each other, cornerwise so that the camera
    // never sees one edge on (a line)
    card([hx, 0, 0], [0, 0, hz], [mid[0], mid[1] + hy * 0.55, mid[2]], 0.85, SUNNY), card([hx * d, 0, hz * d], [0, hy, 0], mid, 1, SHADE), card([hx * d, 0, -hz * d], [0, hy, 0], mid, 1, SHADE);
    // a crown of few masses: four smaller tufts round it, so its edge is not a circle
    if (masses.length <= FEW) {
      for (const [x, y, z] of [[0.55, 0.25, 0.4], [-0.5, 0.05, 0.55], [-0.45, 0.4, -0.5], [0.5, -0.1, -0.55]]) {
        card([hx, 0, 0], [0, hy * 0.5, hz * 0.85], [mid[0] + x * hx, mid[1] + y * hy, mid[2] + z * hz], 0.6);
      }
    }
  }
  // a tree keeps a trunk of three sides, up to the lowest mass
  const low = Math.min(...masses.map((m) => (m.lo[1] + m.hi[1]) / 2));
  if (trunk && low > top * 0.15) {
    const w = Math.max(0.03, top * 0.035);
    for (let i = 0; i < 3; i++) {
      const at = (j: number, y: number) => {
        const a = (j % 3) * (Math.PI * 2 / 3);
        pos.push(w * Math.cos(a), y, -w * Math.sin(a)), nor.push(Math.cos(a), 0, -Math.sin(a)), col.push(...trunk), crown.push(0.5), uv.push(...PLAIN_UV);
      };
      at(i, 0), at(i + 1, 0), at(i, low), at(i + 1, 0), at(i + 1, low), at(i, low);
    }
  }
  const out = new THREE.BufferGeometry();
  const set = (name: string, a: number[], n: number) => out.setAttribute(name, new THREE.Float32BufferAttribute(a, n));
  set("position", pos, 3), set("normal", nor, 3), set("color", col, 3), set("uv", uv, 2), set("aCrown", crown, 1);
  out.computeBoundingSphere();
  return out;
}

/**
 * The far shape of a spiky plant (grass, fern, agave, palm), which a ball of leaves would not look like:
 * its own triangles, one in `k` so that at most `most` are left. Same silhouette, same colours.
 */
export function thinned(g: THREE.BufferGeometry, most: number): THREE.BufferGeometry {
  const src = g.index ? g.toNonIndexed() : g;
  const count = src.getAttribute("position").count / 3, k = Math.max(1, Math.ceil(count / most));
  const out = new THREE.BufferGeometry();
  for (const name of ["position", "normal", "color"]) {
    const a = src.getAttribute(name), kept: number[] = [];
    for (let t = 0; t < count; t += k) for (let i = t * 3; i < t * 3 + 3; i++) kept.push(a.getX(i), a.getY(i), a.getZ(i));
    out.setAttribute(name, new THREE.Float32BufferAttribute(kept, 3));
  }
  out.computeBoundingSphere();
  return out;
}
