/**
 * The "age1" kit: the first camp, redrawn after its paintings. Big masses, dark and worn colours,
 * no ground of its own (the page lays trampled earth under every building). Door to the south.
 */
import type { Primitive, Vec3 } from "../../../../asset/voxelEnv/types.ts";
import { pick, subRng } from "../../../../asset/voxelEnv/params.ts";
import type { ParamTree, TileShape } from "../../types.ts";
import type { BuildingArchetype, KitContext } from "../kit.ts";
import { log, rock, rod } from "./camp.ts";
import { dryingRack, logBench, vegetables, woodStack } from "../drawing/yardThings.ts";
import { clamp01, cyl, grown, mirrored, type Rng } from "../drawing/hameauOutils.ts";
import { shadeHollows } from "../drawing/rustique.ts";
import { variantOfSeed } from "../village/hameau.ts";
import { FORGED_MATERIALS, FORGED_PALETTE } from "../industry/worksPalette.ts";
import { POSTS } from "./age1More.ts";
import { AGE1_REST } from "./age1Rest.ts";

export type Piece = (rng: Rng, fill: number) => Primitive[];

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: Vec3): Vec3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/**
 * A thin triangle of hide whose outer face lies exactly on its three points: neighbours share
 * those points, so the light runs smoothly from one to the next.
 */
export function skin(role: string, a: Vec3, b: Vec3, c: Vec3, t = 0.025): Primitive {
  const g: Vec3 = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
  let n = unit(cross(sub(b, a), sub(c, a)));
  if (dot(n, [g[0], g[1], 1]) < 0) n = [-n[0], -n[1], -n[2]];
  const planes: [number, number, number, number][] = [[...n, 0], [-n[0], -n[1], -n[2], t]];
  for (const [p, q, r] of [[a, b, c], [b, c, a], [c, a, b]]) {
    let e = unit(cross(sub(q, p), n));
    if (dot(e, sub(r, p)) > 0) e = [-e[0], -e[1], -e[2]];
    planes.push([...e, dot(e, sub(p, g))]);
  }
  return { shape: "hull", role, pos: g, planes };
}

export const at = (deg: number, r: number, z: number): Vec3 => [r * Math.cos(deg * Math.PI / 180), r * Math.sin(deg * Math.PI / 180), z];
export const mix = (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** A rope binding wound round a pole, at `t` of the way from a to b. */
export const binding = (a: Vec3, b: Vec3, t: number, r: number): Primitive => rod(mix(a, b, t - 0.025), mix(a, b, t + 0.025), r, r, "rope", 8);

/** The bell of the hut: the radius of the skins at each height. */
const BELL: [number, number][] = [[0, 0.9], [0.3, 0.8], [0.58, 0.65], [0.9, 0.42], [1.16, 0.19]];
const bell = (z: number) => {
  const i = Math.max(1, BELL.findIndex(([h]) => h >= z));
  const [z0, r0] = BELL[i - 1], [z1, r1] = BELL[i];
  return r0 + (r1 - r0) * Math.min(1, (z - z0) / (z1 - z0));
};
/** A four-sided piece of hide, as two triangles. */
export const quad = (role: string, a: Vec3, b: Vec3, c: Vec3, d: Vec3, t = 0.03): Primitive[] => [skin(role, a, b, c, t), skin(role, a, c, d, t)];
/** A point on the skins, `lift` out of them. */
const on = (deg: number, z: number, lift = 0) => at(deg, bell(z) + lift, z);
/** Degrees away from the door (south). */
const fromDoor = (deg: number) => Math.abs(((deg - 90 + 540) % 360) - 180);
/** A line of stitches along the points: short dashes with gaps. */
export const stitches = (pts: Vec3[]): Primitive[] =>
  pts.slice(1).flatMap((b, i) => [0.2, 0.62].map((t) => rod(mix(pts[i], b, t), mix(pts[i], b, t + 0.2), 0.006, 0.006, "seam", 3)));

/**
 * The pen of a dwelling: the strokes of a drawing made narrower (`k`) and, above the door, lower (`squeeze`),
 * so the door keeps a person's size under a smaller roof (kits/drawing/scaleTable.ts).
 */
export function pen(k: number, squeeze: number) {
  const Z = (z: number) => z <= 0.66 ? z : 0.66 + (z - 0.66) * squeeze;
  const M = (p: Vec3): Vec3 => [p[0] * k, p[1] * k, Z(p[2])];
  return {
    Z,
    skin: (role: string, a: Vec3, b: Vec3, c: Vec3, t?: number) => skin(role, M(a), M(b), M(c), t),
    quad: (role: string, a: Vec3, b: Vec3, c: Vec3, d: Vec3, t?: number) => quad(role, M(a), M(b), M(c), M(d), t),
    rod: (a: Vec3, b: Vec3, r0: number, r1: number, role: string, sides?: number) => rod(M(a), M(b), r0, r1, role, sides),
    stitches: (pts: Vec3[]) => stitches(pts.map(M)),
    binding: (a: Vec3, b: Vec3, t: number, r: number) => binding(M(a), M(b), t, r),
    rock: (role: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, rng: Rng, jitter?: number, detail?: number) =>
      rock(role, x * k, y * k, Z(z), sx, sy, sz, rng, jitter, detail),
    cyl: (role: string, r: number, h: number, x: number, y: number, z: number, sides?: number, r1 = r) => cyl(role, r * k, h, x * k, y * k, Z(z), sides, r1 * k),
  };
}

/** A wide low bell of sewn hides: a lower row with its red band, a torn cape over it, poles on the seams, an open top and door. */
const hut: Piece = (rng) => {
  const out: Primitive[] = [];
  const { Z, skin, quad, rod, stitches, binding, rock, cyl } = pen(0.76, 0.4);
  const N = 24, STEP = 360 / N, angle = (i: number) => 90 + i * STEP;
  const wrap = (i: number, n: number) => ((i % n) + n) % n;
  // the sag of the cloth, the same for the two skins that share a point
  const ZS = [0, 0.14, 0.3, 0.44, 0.62, 0.84, 1.02, 1.16];
  const sag = Array.from({ length: N }, () => ZS.map((z) => z === 0 || z > 1.1 ? 0 : (rng() - 0.5) * 0.045));
  const low = (i: number, k: number) => at(angle(i), bell(ZS[k]) + sag[wrap(i, N)][k], ZS[k]);
  // the torn hem of the cape: two points per skin, a little ragged
  const hem = Array.from({ length: N * 2 }, (_, i) => fromDoor(90 + i * STEP / 2) <= 24 ? 0.68 + rng() * 0.025 : 0.54 + rng() * 0.09 - (i % 2) * 0.025);
  const edge = (j: number) => at(90 + j * STEP / 2, bell(hem[wrap(j, N * 2)]) + 0.075, hem[wrap(j, N * 2)]);
  const up = (i: number, k: number, lift: number) => at(angle(i), bell(ZS[k]) + lift + sag[wrap(i, N)][k] * 0.6, ZS[k]);
  for (let i = 0; i < N; i++) {
    const door = fromDoor(angle(i) + STEP / 2) < 22;
    // the lower row: big hides by threes, dirt at the foot, the faded red band
    if (!door) {
      const tone = ["hide", "hideB", "hideD"][Math.floor(i / 3) % 3];
      ["dirt", tone, "paint", tone].forEach((role, k) => out.push(...quad(role, low(i, k), low(i + 1, k), low(i + 1, k + 1), low(i, k + 1))));
      if (i % 6 === 3) out.push(...stitches([0, 1, 2, 3, 4].map((k) => at(angle(i), bell(ZS[k]) + sag[i][k] + 0.012, ZS[k]))));
      // small zigzag teeth over the band
      out.push(skin("paint", up(i, 3, 0.012), up(i + 1, 3, 0.012), at(angle(i) + STEP / 2, bell(0.52) + 0.012, 0.52), 0.015));
    }
    // the cape, in three rows, its hem hanging ragged over the lower one
    const tone = ["hideC", "hideC", "hide", "hideC", "hideE", "hideC", "hideE", "hideC"][Math.floor(i / 3)];
    const a = edge(i * 2), m = edge(i * 2 + 1), b = edge(i * 2 + 2), c = up(i, 5, 0.04), d = up(i + 1, 5, 0.04);
    out.push(skin(tone, a, m, c), skin(tone, m, d, c), skin(tone, m, b, d));
    out.push(...quad(tone, c, d, up(i + 1, 6, 0.035), up(i, 6, 0.035)), ...quad(tone, up(i, 6, 0.035), up(i + 1, 6, 0.035), up(i + 1, 7, 0.02), up(i, 7, 0.02)));
    out.push(rod(at(90 + i * STEP, bell(hem[i * 2]) + 0.04, hem[i * 2] - 0.025), at(90 + (i + 0.5) * STEP, bell(hem[i * 2 + 1]) + 0.04, hem[i * 2 + 1] - 0.025), 0.011, 0.011, "shade", 4));
    if (i % 8 === 1) out.push(...stitches([edge(i * 2), up(i, 5, 0.05), up(i, 6, 0.045), up(i, 7, 0.03)]));
  }
  // the open top: its dark hole and its ring of rope
  out.push({ shape: "frustum", r0: 0.2, r1: 0.2, h: 0.012, sides: 16, role: "dark", pos: [0, 0, Z(1.14)] });
  for (let i = 0; i < 12; i++) out.push(rod(at(i * 30, 0.215, 1.165), at((i + 1) * 30, 0.215, 1.165), 0.028, 0.028, "rope", 5));
  // eight poles from the ground to under the hem, lying on the skins, tied, a small stone at each foot
  for (let i = 0; i < 8; i++) {
    const t = 90 + 33.75 + i * 45;
    if (fromDoor(t) < 38) continue;
    const p = [on(t, 0, 0.055), on(t, 0.3, 0.05), on(t, 0.58, 0.11), on(t, 0.9, 0.065), on(t, 1.12, 0.05)];
    p.slice(1).forEach((q, k) => out.push(rod(p[k], q, 0.031 - k * 0.004, 0.027 - k * 0.004, "pole", 7)));
    out.push(binding(p[0], p[1], 0.8, 0.04), binding(p[1], p[2], 0.9, 0.037));
    const [x, y] = at(t + 6, 0.91, 0);
    out.push(rock("stone", x, y, 0.03, 0.062, 0.058, 0.045, rng, 0.1));
  }
  // the poles of the frame come out of the top and cross, standing high
  for (let i = 0; i < 8; i++) {
    const t = i * 45 + 20 + rng() * 8;
    out.push(rod(at(t, 0.17, 1.08), at(t + 180, 0.2 + rng() * 0.05, 1.56 + rng() * 0.12), 0.027, 0.017, "pole", 6));
  }
  out.push(cyl("rope", 0.075, 0.07, 0, 0, 1.31, 10));
  // the dark inside: its floor and its back wall
  const L = at(90 - 22.5, 0.88, 0), R = at(90 + 22.5, 0.88, 0), l: Vec3 = [0.2, 0.36, 0], r: Vec3 = [-0.2, 0.36, 0];
  out.push(...quad("dark", [L[0], L[1], 0.012], [R[0], R[1], 0.012], r, l, 0.012));
  out.push(...quad("dark", l, r, [r[0], r[1], 0.7], [l[0], l[1], 0.7]));
  for (const [f, k] of [[L, l], [R, r]]) out.push(...quad("dark", f, k, [k[0], k[1], 0.66], [f[0] * 0.76, f[1] * 0.76, 0.66]));
  // two forked posts, a pale rolled hide against the wall, two red-brown flaps drawn aside
  for (const s of [-1, 1]) {
    const x = s * 0.32, y = 0.88, top: Vec3 = [x, y - 0.04, 0.68];
    out.push(rod([x, y + 0.02, 0], top, 0.034, 0.028, "pole", 7), rod(top, [x - 0.05, y - 0.04, 0.82], 0.022, 0.014, "pole", 5), rod(top, [x + 0.05, y - 0.04, 0.82], 0.022, 0.014, "pole", 5), binding([x, y + 0.02, 0], top, 0.5, 0.043));
    // the flap: folds gathered at the tie, spreading on the ground
    const tie: Vec3 = [x - s * 0.01, y + 0.03, 0.36], foot = [0, 0.07, 0.14, 0.2].map((d, k): Vec3 => [x + s * d - s * 0.07, y + 0.05 + (k % 2) * 0.035, 0.015]);
    const head: Vec3 = [x - s * 0.09, y - 0.02, 0.66];
    out.push(skin("flap", head, [x, y, 0.66], tie, 0.02), ...foot.slice(1).map((f, k) => skin(k % 2 ? "flapDark" : "flap", tie, foot[k], f, 0.02)));
    out.push(binding([tie[0] - 0.05, tie[1], tie[2]], [tie[0] + 0.05, tie[1], tie[2]], 0.5, 0.03));
  }
  const a: Vec3 = [-0.4, 0.85, 0.71], b: Vec3 = [0.4, 0.85, 0.71];
  out.push(rod(a, b, 0.055, 0.055, "roll", 12), ...[0.14, 0.5, 0.86].map((t) => binding(a, b, t, 0.062)));
  // the yard in the corners the smaller hut leaves free
  out.push(...woodStack(-0.72, -0.66), ...dryingRack(0.62, -0.78), ...logBench(-0.64, 0.72), ...vegetables(0.7, 0.68, rng));
  return out;
};

/** A regular ring of blue-grey stones, a tent of small logs, a thin roasting stick: the flame is the subject. */
const campfire: Piece = (rng) => {
  const out: Primitive[] = [cyl("ash", 0.31, 0.015, 0, 0, 0, 16)];
  for (let i = 0; i < 14; i++) {
    const [x, y] = at(i * (360 / 14), 0.39, 0), s = 0.074 + rng() * 0.01;
    out.push(rock(i % 3 ? "stone" : "stoneDark", x, y, s * 0.6, s * 1.1, s, s * 0.85, rng, 0.12));
  }
  out.push(cyl("ember", 0.15, 0.03, 0, 0, 0.01, 12));
  for (let i = 0; i < 7; i++) {
    const t = i * (360 / 7) + 12 + rng() * 10;
    out.push(...log(at(t, 0.27, 0.02), at(t + 180, 0.025, 0.3 + rng() * 0.05), 0.028, i % 2 ? "bark" : "pole", "charEnd"));
  }
  for (const s of [-1, 1]) {
    const foot: Vec3 = [s * 0.43, -0.08, 0], top: Vec3 = [s * 0.42, -0.08, 0.5];
    out.push(rod(foot, top, 0.018, 0.015, "pole", 5), rod(top, [top[0] - 0.04, -0.08, 0.58], 0.011, 0.007, "pole", 4), rod(top, [top[0] + 0.04, -0.08, 0.58], 0.011, 0.007, "pole", 4));
  }
  out.push(rod([-0.48, -0.08, 0.52], [0.48, -0.08, 0.52], 0.01, 0.01, "pole", 5));
  // the flame: the page draws living flames where this stands, as tall as this shape
  out.push({ shape: "frustum", r0: 0.03, r1: 0.004, h: 0.9, sides: 7, role: "fire", pos: [0, 0, 0.04] });
  // drawn large, then shrunk: the roasting stick is at a sitting person's hand, not over their head
  return grown(out, 0.65);
};

/** Logs stacked cut ends to the front, a red hide over the back half between four posts; `fill` gives 0 to 5 rows. */
const woodpile: Piece = (rng, fill) => {
  const out: Primitive[] = [];
  const rows = Math.round(fill * 5), R = 0.066;
  for (const y of [-0.24, 0.22]) out.push(rod([-0.42, y, 0.035], [0.42, y, 0.035], 0.03, 0.03, "pole", 6));
  for (let row = 0; row < rows; row++) {
    const n = row % 2 ? 5 : 6;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * R * 2.02 + (rng() - 0.5) * 0.012, z = 0.11 + row * R * 1.74 + (rng() - 0.5) * 0.012, r = R * (0.8 + rng() * 0.26);
      // each row set a little back, so that every cut end shows from above
      const y = 0.395 - row * 0.055 + (rng() - 0.5) * 0.08, back = -0.36 - rng() * 0.08;
      out.push(rod([x, back, z], [x, y, z], r, r * (0.9 + rng() * 0.1), "bark", 10));
      const end = (role: string, k: number, d: number) => out.push(rod([x, y, z], [x, y + d, z], r * k, r * k, role, 9));
      end("cut", 0.86, 0.006), end("ring", 0.52, 0.009), end("cut", 0.3, 0.012);
    }
  }
  for (const x of [-0.435, 0.435]) {
    for (const [y, h] of [[-0.42, 0.84], [-0.1, 0.77]]) {
      const top: Vec3 = [x, y, h];
      out.push(rod([x, y, 0], top, 0.038, 0.03, "polePale", 7), rod(top, [x - 0.05, y, h + 0.11], 0.022, 0.014, "polePale", 5), rod(top, [x + 0.05, y, h + 0.11], 0.022, 0.014, "polePale", 5), binding([x, y, 0], top, 0.93, 0.038));
    }
  }
  // the hide, sagging between the posts, its front hem torn
  const P = (u: number, v: number): Vec3 => [-0.47 + u * 0.94, -0.46 + v * 0.34, 0.85 - v * 0.08 - 0.14 * Math.sin(u * Math.PI) * (0.4 + 0.6 * Math.sin(v * Math.PI * 0.8 + 0.3))];
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 2; j++) out.push(...quad("awning", P(i / 4, j / 2), P((i + 1) / 4, j / 2), P((i + 1) / 4, (j + 1) / 2), P(i / 4, (j + 1) / 2), 0.02));
    // a torn edge: three small uneven tongues under each quarter
    for (let k = 0; k < 3; k++) {
      const a = P((i + k / 3) / 4, 1), b = P((i + (k + 1) / 3) / 4, 1);
      out.push(skin("awning", a, [a[0] + rng() * 0.08, 0.04 - 0.16 + rng() * 0.12, Math.min(a[2], b[2]) - 0.02 - rng() * rng() * 0.12], b, 0.02));
    }
  }
  return out;
};

export const AGE1_PIECES: Record<string, Piece> = { hut, campfire, woodpile };

export const age1: BuildingArchetype = {
  id: "age1",
  label: "Age 1: the first camp, after its paintings",
  defaults: { piece: "hut", fill: 100, shade: { faceJitter: 0.015, heightAO: 0.2 } },
  palette: {
    tipi: "#c0a47c", tipiB: "#a58862", tipiPaint: "#9c5a2c", tipiBlack: "#4a382a", fur: "#6a4a32", furB: "#553a28", furC: "#7a5a3e", ivory: "#e6dcc0", ivoryB: "#cfc2a2",
    straw: "#c4a552", strawB: "#a88a3e", flower: "#6f8fc0", wicker: "#9a7442", wickerDark: "#6c4e2c", flint: "#9aa4ae", fruit: "#a8382c", leaf: "#5f7a34",
    wood: "#8a6038", plank: "#8a6a48", plankB: "#735638", paintCream: "#e4d6b4", paintRed: "#9a3c28", paintBlack: "#33261e", paintBlue: "#45687e", paintOchre: "#b98a34", paintGreen: "#4e7a3a",
    clay: "#a2583a", clayB: "#8a4830", clayFloor: "#8e4c34", clayDeep: "#5e3022", iron: "#6a6c70", sack: "#a89268", sackB: "#8c6a48",
    hide: "#a58a6a", hideB: "#937759", hideC: "#b49b79", hideD: "#b09673", hideE: "#a48866", flapDark: "#6c3f31", dirt: "#80664b", paint: "#8e3a27", seam: "#6b533c", flap: "#93503c", roll: "#d0bc98",
    dark: "#17100b", pole: "#80603f", polePale: "#b08e62", rope: "#c0a677", stone: "#aab0ba", stoneDark: "#939aa6", ash: "#4a423b", ember: "#e8701c", fire: "#ff8a2a",
    char: "#5a4330", charEnd: "#9a4a20", bark: "#94704a", cut: "#e8c58c", ring: "#b08a55", awning: "#7e4c40", shade: "#4e3a2a",
    ...FORGED_PALETTE,
  },
  materials: {
    tipi: "hide", tipiB: "hide", tipiPaint: "hide", tipiBlack: "hide", fur: "hide", furB: "hide", furC: "hide", ivory: "bone", ivoryB: "bone",
    straw: "straw", strawB: "straw", flower: "plain", wicker: "wicker", wickerDark: "wicker", flint: "rock", fruit: "plain", leaf: "leaf",
    wood: "wood", plank: "wood", plankB: "wood", paintCream: "paint", paintRed: "paint", paintBlack: "paint", paintBlue: "paint", paintOchre: "paint", paintGreen: "paint",
    clay: "soil", clayB: "soil", clayFloor: "soil", clayDeep: "soil", iron: "plain", sack: "hide", sackB: "hide",
    hide: "hide", hideB: "hide", hideC: "hide", hideD: "hide", hideE: "hide", flapDark: "hide", dirt: "hide", paint: "hide", seam: "twine", flap: "hide", roll: "hide", awning: "hide", shade: "plain",
    dark: "plain", pole: "stripped", polePale: "stripped", rope: "twine", stone: "boulder", stoneDark: "boulder", ash: "soil", ember: "plain", fire: "fire",
    char: "bark", charEnd: "wood", bark: "bark", cut: "wood", ring: "wood",
    ...FORGED_MATERIALS,
  },
  generate(params: ParamTree, _shape: TileShape, ctx: KitContext): Primitive[] {
    const make = AGE1_PIECES[String(params.piece)] ?? POSTS[String(params.piece)] ?? AGE1_REST[String(params.piece)] ?? hut;
    const fill = clamp01(pick(params.fill, subRng(ctx.seed, "fill"), 100) / 100);
    // the sewn skins (hulls) keep one tone: the hollows shading would break them into facets
    const made = make(subRng(ctx.seed, String(params.piece)), fill), skins = made.filter((q) => q.shape === "hull");
    const prims = [...shadeHollows(made.filter((q) => q.shape !== "hull"), 0.45), ...skins];
    return variantOfSeed(ctx.seed) === 1 ? mirrored(prims, "x") : prims;
  },
};
