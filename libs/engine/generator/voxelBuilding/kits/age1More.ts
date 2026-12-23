/**
 * The rest of the first camp (kit "age1"): the two other huts, the posts, the totem, the
 * circle of the school, the clay pit, the relay and the flat stone. Each has one strong object
 * that says what the place is; the ground is laid by the page.
 */
import type { Primitive, Vec3 } from "../../../asset/voxelEnv/types.ts";
import { log, rock, rod } from "./camp.ts";
import { box, cyl, type Rng } from "./hameauOutils.ts";
import { at, binding, mix, type Piece, quad, skin, pen } from "./age1.ts";
import { dryingRack, logBench, vegetables, woodStack } from "./yardThings.ts";

/** A sheaf of straw hanging (or lying) from its tie towards `dir`. */
function sheaf(tie: Vec3, dir: Vec3, spread: number, rng: Rng, flowers = false): Primitive[] {
  const out: Primitive[] = [];
  for (let i = 0; i < 22; i++) {
    const t = i * 2.4, r = spread * Math.sqrt((i + 1) / 22);
    const end: Vec3 = [tie[0] + dir[0] + Math.cos(t) * r, tie[1] + dir[1] + Math.sin(t) * r * 0.8, Math.max(0.02, tie[2] + dir[2] + (rng() - 0.5) * 0.08)];
    out.push(rod(tie, end, 0.017, 0.007, i % 3 ? "straw" : "strawB", 3));
    if (flowers && i % 4 === 0) out.push(rock("flower", end[0], end[1], end[2], 0.022, 0.022, 0.022, rng, 0.1, 0));
    out.push(rod(tie, [tie[0] - dir[0] * 0.3 + Math.cos(t) * r * 0.4, tie[1] - dir[1] * 0.3 + Math.sin(t) * r * 0.4, tie[2] - dir[2] * 0.3], 0.012, 0.006, "straw", 3));
  }
  out.push(cyl("rope", 0.055, 0.05, tie[0], tie[1], tie[2] - 0.025, 8));
  return out;
}

/** A wicker basket, its rim and its bands. */
function basket(x: number, y: number, r: number, h: number, inside = "dark"): Primitive[] {
  const out: Primitive[] = [cyl("wicker", r * 0.78, h, x, y, 0, 12, r), cyl(inside, r * 0.86, 0.02, x, y, h - 0.015, 12)];
  for (const [z, k] of [[h, 1.02], [h * 0.55, 0.93]]) for (let i = 0; i < 12; i++) out.push(rod([...at(i * 30, r * k, z).slice(0, 2).map((v, j) => v + [x, y][j]), z] as Vec3, [...at((i + 1) * 30, r * k, z).slice(0, 2).map((v, j) => v + [x, y][j]), z] as Vec3, 0.022, 0.022, "wickerDark", 4));
  return out;
}

/** A forked stake standing at (x, y). */
const stake = (x: number, y: number, h: number, r = 0.045): Primitive[] => [rod([x, y, 0], [x, y, h], r, r * 0.8, "polePale", 7), binding([x, y, 0], [x, y, h], 0.85, r * 1.2)];

/** A tall narrow cone of hides, painted, its long poles crossing high above. */
const tipi: Piece = (rng) => {
  const { Z, skin, quad, rod } = pen(0.78, 0.44);
  const out: Primitive[] = [], N = 16, STEP = 360 / N, H = 1.5, r = (z: number) => 0.84 * (1 - z / 1.75);
  const sag = Array.from({ length: N }, () => (rng() - 0.5) * 0.05);
  const P = (i: number, z: number, lift = 0) => at(90 + i * STEP, r(z) + lift + (z > 0 && z < H ? sag[(i + N) % N] * (1 - z / H) : 0), z);
  const rows: [number, string][] = [[0, "dirt"], [0.14, "tipi"], [0.42, "tipiPaint"], [0.56, "tipiBlack"], [0.62, "tipi"], [1.05, "tipiB"], [1.2, "tipiPaint"], [1.3, "tipiB"], [H, ""]];
  for (let i = 0; i < N; i++) {
    const door = i === 0 || i === N - 1;
    rows.slice(0, -1).forEach(([z, role], k) => {
      const z1 = rows[k + 1][0];
      if (!door || z >= 0.62) out.push(...quad(role, P(i, z), P(i + 1, z), P(i + 1, z1), P(i, z1)));
    });
    if (i % 2 && !door) out.push(skin("tipiPaint", P(i, 0.62, 0.012), P(i + 1, 0.62, 0.012), at(90 + (i + 0.5) * STEP, r(0.82) + 0.012, 0.82), 0.012));
  }
  out.push(...quad("dark", at(90 - STEP, 0.4, 0), at(90 + STEP, 0.4, 0), at(90 + STEP, 0.25, 0.64), at(90 - STEP, 0.25, 0.64)));
  for (const s of [-1, 1]) {
    out.push(skin("flap", at(90, r(0.66) + 0.04, 0.66), at(90 + s * 20, r(0.02) + 0.09, 0.02), at(90 + s * 34, r(0.02) + 0.04, 0.02), 0.03));
    out.push(rod(at(90 + s * STEP, r(0) + 0.04, 0), at(90 + s * 4, r(0.72) + 0.04, 0.72), 0.022, 0.018, "polePale", 6));
  }
  for (let i = 0; i < 9; i++) {
    const t = 10 + i * 40;
    out.push(rod(at(t, 0.88, 0), at(t + 180, 0.17 + rng() * 0.08, 2.02 + rng() * 0.14), 0.028, 0.015, "polePale", 6));
  }
  out.push(cyl("rope", 0.1, 0.08, 0, 0, Z(H) - 0.02, 12, 0.08));
  out.push(...dryingRack(0.66, -0.72), ...woodStack(-0.72, -0.66), ...logBench(-0.66, 0.74), ...vegetables(0.7, 0.68, rng));
  return out;
};

/** A curved tusk from its foot, bending in over the dome. */
function tusk(t: number, r: number, top: number, thick: number, { rod } = pen(0.8, 0.8)): Primitive[] {
  const pts = [at(t, r, 0), at(t, r * 0.99, top * 0.45), at(t, r * 0.8, top * 0.78), at(t + 4, r * 0.52, top * 0.97), at(t + 9, r * 0.3, top * 0.96)];
  return pts.slice(1).map((p, k) => rod(pts[k], p, thick * (1 - k * 0.2), thick * (0.8 - k * 0.2), k % 2 ? "ivory" : "ivoryB", 7));
}

/** A low dark dome of furred hides under mammoth tusks, a skull over its door. */
const mammoth: Piece = (rng) => {
  const { quad, rod, rock } = pen(0.8, 0.8);
  const out: Primitive[] = [], N = 18, STEP = 360 / N;
  const BELL: [number, number][] = [[0.88, 0], [0.82, 0.35], [0.66, 0.65], [0.4, 0.88], [0.1, 1.0]];
  for (let i = 0; i < N; i++) {
    const door = i === 0 || i === N - 1;
    for (let k = 0; k < 4; k++) {
      if (door && k < 2) continue;
      const [r0, z0] = BELL[k], [r1, z1] = BELL[k + 1];
      out.push(...quad(["fur", "furB", "fur", "furC"][(k + Math.floor(i / 3)) % 4], at(90 + i * STEP, r0, z0), at(90 + (i + 1) * STEP, r0, z0), at(90 + (i + 1) * STEP, r1, z1), at(90 + i * STEP, r1, z1)));
    }
  }
  out.push(...quad("dark", at(90 - STEP, 0.42, 0), at(90 + STEP, 0.42, 0), at(90 + STEP, 0.36, 0.68), at(90 - STEP, 0.36, 0.68)));
  for (let i = 0; i < 7; i++) out.push(...tusk(90 + 45 + i * 45 + rng() * 6, 0.9, 1.04, 0.062));
  // the two great tusks that arch over the door, and the skull between them
  for (const s of [-1, 1]) {
    const pts: Vec3[] = [[s * 0.34, 0.86, 0], [s * 0.45, 0.93, 0.4], [s * 0.36, 0.95, 0.72], [s * 0.14, 0.94, 0.9]];
    out.push(...pts.slice(1).map((p, k) => rod(pts[k], p, 0.08 - k * 0.022, 0.06 - k * 0.022, "ivory", 8)));
  }
  out.push(rock("ivoryB", 0, 0.82, 0.86, 0.16, 0.12, 0.14, rng, 0.14), rock("dark", -0.06, 0.93, 0.89, 0.035, 0.02, 0.03, rng, 0.05, 0), rock("dark", 0.06, 0.93, 0.89, 0.035, 0.02, 0.03, rng, 0.05, 0));
  for (let i = 0; i < 14; i++) {
    const t = i * (360 / 14);
    if (Math.abs(((t - 90 + 540) % 360) - 180) > 30) out.push(rock("stone", at(t, 0.91, 0)[0], at(t, 0.91, 0)[1], 0.03, 0.07, 0.065, 0.05, rng, 0.12));
  }
  out.push(...dryingRack(0.66, -0.74), ...woodStack(-0.72, -0.68), ...logBench(-0.68, 0.76), ...vegetables(0.7, 0.72, rng));
  return out;
};

/** The gatherer's place: a great stump with the axe planted in it, split logs, a basket of fruit. */
const gatherer: Piece = (rng) => {
  const out: Primitive[] = [cyl("bark", 0.32, 0.38, -0.2, 0.05, 0, 14, 0.28), cyl("cut", 0.27, 0.012, -0.2, 0.05, 0.38, 14), cyl("ring", 0.16, 0.016, -0.2, 0.05, 0.38, 12), cyl("cut", 0.09, 0.02, -0.2, 0.05, 0.38, 10)];
  out.push(rod([-0.2, 0.05, 0.46], [0.11, 0.16, 0.96], 0.035, 0.03, "polePale", 7), box("flint", 0.27, 0.09, 0.19, -0.22, 0.04, 0.37), box("iron", 0.06, 0.11, 0.21, -0.35, 0.04, 0.36), binding([-0.2, 0.05, 0.46], [0.11, 0.16, 0.96], 0.1, 0.05));
  for (let i = 0; i < 9; i++) {
    const row = i < 4 ? 0 : i < 7 ? 1 : 2, k = i - [0, 4, 7][row], x = 0.3 + k * 0.15 + row * 0.075, z = 0.075 + row * 0.13;
    out.push(rod([x, -0.72, z], [x, -0.14 - row * 0.05, z], 0.075, 0.07, "bark", 8), rod([x, -0.15 - row * 0.05, z], [x, -0.13 - row * 0.05, z], 0.062, 0.062, "cut", 8));
  }
  for (const s of [-1, 1]) out.push(...stake(-0.45 + s * 0.4, -0.65, 0.75));
  out.push(rod([-0.9, -0.65, 0.66], [0, -0.65, 0.66], 0.025, 0.025, "pole", 6), skin("flap", [-0.72, -0.63, 0.66], [-0.32, -0.63, 0.66], [-0.5, -0.56, 0.14], 0.03));
  out.push(...basket(0.55, 0.5, 0.18, 0.21, "bark"));
  for (let i = 0; i < 14; i++) out.push(rock(i % 3 ? "fruit" : "leaf", 0.55 + (rng() - 0.5) * 0.22, 0.5 + (rng() - 0.5) * 0.22, 0.22 + rng() * 0.04, 0.042, 0.042, 0.038, rng, 0.08));
  out.push(...log([-0.75, 0.6, 0.06], [-0.3, 0.75, 0.06], 0.065, "bark", "cut"));
  return out;
};

/** The stone picker: a great heap of blue-grey stones held by stakes and a rope, a basket, a lever. */
const stonePicker: Piece = (rng) => {
  const out: Primitive[] = [];
  const layers: [number, number, number][] = [[13, 0.55, 0.11], [9, 0.38, 0.27], [6, 0.22, 0.43], [2, 0.08, 0.57]];
  for (const [n, r, z] of layers) {
    for (let i = 0; i < n; i++) {
      const [x, y] = at(i * (360 / n) + z * 200, r, 0), s = 0.14 + rng() * 0.04;
      out.push(rock(i % 3 ? "stone" : "stoneDark", x - 0.18, y - 0.12, z, s, s * 0.95, s * 0.82, rng, 0.14));
    }
  }
  out.push(rock("stone", -0.22, -0.16, 0.3, 0.26, 0.26, 0.2, rng, 0.14));
  const posts: [number, number, number][] = [[-0.9, 0.2, 0.6], [-0.2, 0.62, 0.62], [0.5, 0.15, 0.55]];
  for (const [x, y, h] of posts) out.push(...stake(x, y, h));
  for (let k = 0; k < 2; k++) out.push(rod([posts[k][0], posts[k][1], 0.45], [posts[k + 1][0], posts[k + 1][1], 0.45], 0.022, 0.022, "rope", 5));
  out.push(...stake(0.6, -0.55, 0.9, 0.055), rod([0.25, -0.62, 0.95], [0.95, -0.5, 0.72], 0.032, 0.026, "polePale", 6), rod([0.3, -0.61, 0.92], [0.3, -0.6, 0.45], 0.012, 0.012, "rope", 4));
  out.push(...basket(0.55, 0.55, 0.19, 0.27), ...[0, 1, 2].map((i) => rock("stone", 0.49 + i * 0.06, 0.55 + (i % 2) * 0.05, 0.28, 0.07, 0.065, 0.055, rng, 0.14)));
  for (let i = 0; i < 8; i++) out.push(rock("stone", -0.75 + rng() * 1.3, 0.72 + rng() * 0.18, 0.02, 0.055, 0.05, 0.035, rng, 0.2, 0));
  return out;
};

/** The fibre picker: an A-frame rack loaded with golden sheaves, baskets, a sheaf on the ground. */
const fibrePicker: Piece = (rng) => {
  const out: Primitive[] = [];
  for (const x of [-0.78, 0.78]) {
    for (const y of [-0.62, 0.08]) out.push(rod([x, y, 0], [x * 0.96, -0.27 + (y > -0.3 ? -0.08 : 0.08), 1.2], 0.045, 0.032, "polePale", 7));
    out.push(cyl("rope", 0.07, 0.09, x * 0.96, -0.27, 1.02, 8));
  }
  out.push(rod([-0.95, -0.27, 1.08], [0.95, -0.27, 1.08], 0.038, 0.038, "pole", 7));
  for (const [i, x] of [-0.5, -0.12, 0.27, 0.6].entries()) out.push(...sheaf([x, -0.24, 0.98], [0, 0.14, i < 2 ? -0.66 : -0.55], i < 2 ? 0.19 : 0.14, rng));
  out.push(...sheaf([-0.2, 0.55, 0.11], [0.55, 0.14, -0.02], 0.17, rng));
  out.push(...basket(0.62, 0.42, 0.16, 0.22, "straw"), ...basket(-0.68, 0.45, 0.13, 0.17, "straw"));
  return out;
};

export const POSTS: Record<string, Piece> = { tipi, mammoth, gatherer, stonePicker, fibrePicker };
export { basket, sheaf, stake };
