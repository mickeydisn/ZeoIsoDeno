/**
 * The "age1" kit: the first camp, redrawn after its paintings. Big masses, dark and worn colours,
 * no ground of its own (the page lays trampled earth under every building). Door to the south.
 */
import type { Primitive, Vec3 } from "../../../asset/voxelEnv/types.ts";
import { pick, subRng } from "../../../asset/voxelEnv/params.ts";
import type { ParamTree, TileShape } from "../types.ts";
import type { BuildingArchetype, KitContext } from "./kit.ts";
import { log, rock, rod } from "./camp.ts";
import { clamp01, cyl, mirrored, type Rng } from "./hameauOutils.ts";
import { shadeHollows } from "./rustique.ts";
import { variantOfSeed } from "./hameau.ts";

type Piece = (rng: Rng, fill: number) => Primitive[];

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: Vec3): Vec3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** A thin triangle of hide between three points. */
export function skin(role: string, a: Vec3, b: Vec3, c: Vec3, t = 0.025): Primitive {
  const g: Vec3 = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
  const n = unit(cross(sub(b, a), sub(c, a)));
  const planes: [number, number, number, number][] = [[...n, t / 2], [-n[0], -n[1], -n[2], t / 2]];
  for (const [p, q, r] of [[a, b, c], [b, c, a], [c, a, b]]) {
    let e = unit(cross(sub(q, p), n));
    if (dot(e, sub(r, p)) > 0) e = [-e[0], -e[1], -e[2]];
    planes.push([...e, dot(e, sub(p, g))]);
  }
  return { shape: "hull", role, pos: g, planes };
}

const at = (deg: number, r: number, z: number): Vec3 => [r * Math.cos(deg * Math.PI / 180), r * Math.sin(deg * Math.PI / 180), z];
const mix = (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** A rope binding wound round a pole, at `t` of the way from a to b. */
const binding = (a: Vec3, b: Vec3, t: number, r: number): Primitive => rod(mix(a, b, t - 0.025), mix(a, b, t + 0.025), r, r, "rope", 8);

/** Nine poles from the ground to a sheaf on top, over two uneven layers of sewn hides; a deep dark door. */
const hut: Piece = (rng) => {
  const out: Primitive[] = [];
  const POLES = 9, STEP = 360 / POLES, APEX = 1.5;
  const angle = (i: number) => 90 + STEP / 2 + i * STEP;
  const tones = ["hide", "hideB", "hideC"];
  for (let i = 0; i < POLES; i++) {
    const t0 = angle(i), t1 = angle(i + 1), door = i === POLES - 1;
    // lower layer: wide skins down to the ground
    if (!door) {
      const b0 = at(t0, 0.77, 0.01), b1 = at(t1, 0.77, 0.01), h0 = at(t0, 0.46, 0.66), h1 = at(t1, 0.46, 0.66);
      const role = tones[(i + 1) % 3];
      out.push(skin(role, b0, b1, h1), skin(role, b0, h1, h0));
      // the painted zigzag band
      const p = (deg: number, z: number) => at(deg, 0.785 - z * 0.47, z);
      const mid = (t0 + t1) / 2;
      out.push(skin("paint", p(t0, 0.22), p(mid, 0.4), p(mid, 0.27), 0.04), skin("paint", p(mid, 0.4), p(t1, 0.22), p(mid, 0.27), 0.04));
    }
    // upper layer: a cape of skins, its ragged edge hanging over the lower one
    const low = door ? 0.88 : 0.48;
    const r = (z: number) => 0.57 - (z - 0.46) * 0.57;
    const b0 = at(t0, r(low), low + rng() * 0.06), b1 = at(t1, r(low), low + rng() * 0.06);
    const m = at((t0 + t1) / 2, r(low - 0.1) + 0.035, low - (door ? 0.02 : 0.15) - rng() * 0.05);
    const h0 = at(t0, 0.07, 1.34), h1 = at(t1, 0.07, 1.34), role = tones[i % 3];
    out.push(skin(role, b0, m, h0, 0.035), skin(role, m, b1, h1, 0.035), skin(role, m, h1, h0, 0.035));
  }
  // the poles, over the skins, crossing in a sheaf above the smoke hole
  for (let i = 0; i < POLES; i++) {
    const t = angle(i) + (rng() - 0.5) * 4;
    const foot = at(t, 0.93, 0), tip = mix(foot, at(t, 0, APEX), 1.27 + rng() * 0.09);
    out.push(rod(foot, tip, 0.062, 0.03, i % 2 ? "pole" : "poleDark", 7), binding(foot, tip, 0.24, 0.072), binding(foot, tip, 0.6, 0.062));
  }
  out.push(cyl("rope", 0.13, 0.09, 0, 0, APEX - 0.1, 10), cyl("ropeDark", 0.12, 0.05, 0, 0, APEX - 0.01, 10));
  // the dark inside, and the earth of the threshold
  out.push({ shape: "frustum", r0: 0.5, r1: 0.26, h: 0.78, sides: 12, role: "dark", pos: [0, 0, 0] });
  // two forked posts, the hide rolled between them, the flaps tied open
  const posts = [90 - STEP * 0.42, 90 + STEP * 0.42].map((t) => at(t, 0.9, 0));
  for (const [k, p] of posts.entries()) {
    const top: Vec3 = [p[0], p[1], 0.8];
    out.push(rod(p, top, 0.06, 0.05, "poleDark", 7), rod(top, [p[0] - 0.08, p[1], 0.98], 0.04, 0.025, "poleDark", 6), rod(top, [p[0] + 0.08, p[1], 0.98], 0.04, 0.025, "poleDark", 6), binding(p, top, 0.45, 0.07));
    const s = k ? -1 : 1;
    out.push(skin("paint", [p[0], p[1] - 0.09, 0.72], [p[0] * 0.95, p[1] - 0.06, 0.02], [p[0] + s * 0.17, p[1] - 0.12, 0.02], 0.045));
  }
  const [a, b] = posts.map((p): Vec3 => [p[0], p[1] + 0.02, 0.84]);
  const ends = (t: number) => mix(a, b, t);
  out.push(rod(ends(-0.14), ends(1.14), 0.085, 0.085, "hideC", 10), ...[0.12, 0.5, 0.88].map((t) => binding(ends(-0.14), ends(1.14), t, 0.095)));
  // the stones that hold the skins down
  for (let i = 0; i < 17; i++) {
    const t = i * (360 / 17) + rng() * 8;
    if (Math.abs(((t - 90 + 540) % 360) - 180) < STEP * 0.62) continue;
    const s = 0.085 + rng() * 0.05, [x, y] = at(t, 0.87, 0);
    out.push(rock(i % 3 ? "stone" : "stoneDark", x, y, s * 0.55, s, s * 0.9, s * 0.75, rng, 0.2));
  }
  return out;
};

/** A ring of big stones, charred logs leaning together, a spit on two forked sticks. */
const campfire: Piece = (rng) => {
  const out: Primitive[] = [cyl("ash", 0.3, 0.02, 0, 0, 0, 16)];
  for (let i = 0; i < 11; i++) {
    const [x, y] = at(i * (360 / 11) + rng() * 8, 0.37, 0), s = 0.085 + rng() * 0.03;
    out.push(rock(i % 3 ? "stone" : "stoneDark", x, y, s * 0.6, s * 1.15, s, s * 0.85, rng, 0.18));
  }
  out.push(cyl("ember", 0.17, 0.035, 0, 0, 0.01, 12));
  for (let i = 0; i < 6; i++) {
    const t = i * 60 + 20 + rng() * 14;
    out.push(...log(at(t, 0.29, 0.04), at(t + 180, 0.035, 0.34 + rng() * 0.05), 0.042, i % 2 ? "char" : "poleDark", "charEnd"));
  }
  for (const s of [-1, 1]) {
    const foot: Vec3 = [s * 0.43, -0.04, 0], top: Vec3 = [s * 0.41, -0.04, 0.47];
    out.push(rod(foot, top, 0.028, 0.022, "pole", 6), rod(top, [top[0] - 0.05, -0.04, 0.56], 0.018, 0.012, "pole", 5), rod(top, [top[0] + 0.05, -0.04, 0.56], 0.018, 0.012, "pole", 5));
  }
  out.push(rod([-0.48, -0.04, 0.49], [0.48, -0.04, 0.49], 0.017, 0.017, "poleDark", 6));
  // the flame: the page draws living flames where this stands
  out.push({ shape: "frustum", r0: 0.14, r1: 0.004, h: 0.34, sides: 7, role: "fire", pos: [0, 0, 0.05] });
  return out;
};

/** Thick logs stacked cut ends to the front under a red hide on four forked stakes; `fill` gives 0 to 4 rows. */
const woodpile: Piece = (rng, fill) => {
  const out: Primitive[] = [];
  const rows = Math.round(fill * 4), R = 0.085;
  for (const y of [-0.24, 0.24]) out.push(rod([-0.4, y, R * 0.5], [0.4, y, R * 0.5], 0.04, 0.04, "poleDark", 6));
  for (let row = 0; row < rows; row++) {
    const n = row % 2 ? 3 : 4;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * R * 2.02, z = R * 1.8 + row * R * 1.72, shift = (rng() - 0.5) * 0.07;
      out.push(...log([x, -0.38 + shift, z], [x, 0.38 + shift, z], R * (0.9 + rng() * 0.14), (i + row) % 3 ? "pole" : "poleDark", "cut"));
    }
  }
  for (const x of [-0.41, 0.41]) {
    for (const [y, h] of [[-0.4, 0.98], [0.32, 0.8]]) {
      const foot: Vec3 = [x, y, 0], top: Vec3 = [x, y, h];
      out.push(rod(foot, top, 0.045, 0.035, "poleDark", 7), binding(foot, top, 0.85, 0.056));
    }
  }
  // the hide over the back of the pile, sagging in its middle
  const a: Vec3 = [-0.44, -0.43, 0.93], b: Vec3 = [0.44, -0.43, 0.93], c: Vec3 = [0.44, 0.02, 0.84], d: Vec3 = [-0.44, 0.02, 0.84], m: Vec3 = [0, -0.2, 0.83];
  out.push(skin("paint", a, b, m), skin("paint", b, c, m), skin("paint", c, d, m), skin("paint", d, a, m));
  return out;
};

export const AGE1_PIECES: Record<string, Piece> = { hut, campfire, woodpile };

export const age1: BuildingArchetype = {
  id: "age1",
  label: "Age 1: the first camp, after its paintings",
  defaults: { piece: "hut", fill: 100, shade: { faceJitter: 0.07, heightAO: 0.2 } },
  palette: {
    hide: "#a08567", hideB: "#8b6d52", hideC: "#b49a7a", paint: "#7a3324", dark: "#0d0907",
    pole: "#6a5238", poleDark: "#54402c", rope: "#9a8059", ropeDark: "#4a3a28", cut: "#c9a46e",
    stone: "#6d6a63", stoneDark: "#514f4a", ash: "#24201d", ember: "#d9540f", fire: "#ff8a2a", char: "#241c17", charEnd: "#6e3418",
  },
  materials: {
    hide: "hide", hideB: "hide", hideC: "hide", paint: "hide", dark: "plain", pole: "bark", poleDark: "bark", rope: "twine", ropeDark: "twine",
    cut: "wood", stone: "boulder", stoneDark: "boulder", ash: "soil", ember: "plain", fire: "fire", char: "bark", charEnd: "wood",
  },
  generate(params: ParamTree, _shape: TileShape, ctx: KitContext): Primitive[] {
    const make = AGE1_PIECES[String(params.piece)] ?? hut;
    const fill = clamp01(pick(params.fill, subRng(ctx.seed, "fill"), 100) / 100);
    const prims = shadeHollows(make(subRng(ctx.seed, String(params.piece)), fill));
    return variantOfSeed(ctx.seed) === 1 ? mirrored(prims, "x") : prims;
  },
};
