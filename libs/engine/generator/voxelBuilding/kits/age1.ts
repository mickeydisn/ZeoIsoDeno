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

/** The bell of the hut: the radius of the skins at each height. */
const BELL: [number, number][] = [[0, 0.93], [0.3, 0.83], [0.58, 0.67], [0.88, 0.42], [1.2, 0.12]];
const bell = (z: number) => {
  const i = Math.max(1, BELL.findIndex(([h]) => h >= z));
  const [z0, r0] = BELL[i - 1], [z1, r1] = BELL[i];
  return r0 + (r1 - r0) * Math.min(1, (z - z0) / (z1 - z0));
};
/** A four-sided piece of hide, as two triangles. */
const quad = (role: string, a: Vec3, b: Vec3, c: Vec3, d: Vec3, t = 0.03): Primitive[] => [skin(role, a, b, c, t), skin(role, a, c, d, t)];
/** Degrees away from the door (south). */
const fromDoor = (deg: number) => Math.abs(((deg - 90 + 540) % 360) - 180);

/** A wide low bell of sewn hides: a stretched lower ring, a torn cape over it, thin poles on the seams, an open dark door. */
const hut: Piece = (rng) => {
  const out: Primitive[] = [];
  const N = 16, STEP = 360 / N, angle = (i: number) => 90 + (i % N) * STEP;
  const hem = Array.from({ length: N }, () => 0.54 + rng() * 0.1);
  const on = (deg: number, z: number, lift = 0) => at(deg, bell(z) + lift, z);
  for (let i = 0; i < N; i++) {
    const t0 = angle(i), t1 = angle(i + 1), mid = t0 + STEP / 2, door = fromDoor(mid) < STEP;
    // the lower ring of big hides, dirty at the foot (two sectors left open for the door)
    if (!door) {
      const tone = ["hide", "hideB"][Math.floor(i / 2) % 2];
      out.push(...quad("dirt", on(t0, 0), on(t1, 0), on(t1, 0.14), on(t0, 0.14)));
      out.push(...quad(tone, on(t0, 0.14), on(t1, 0.14), on(t1, 0.4), on(t0, 0.4)));
      out.push(...quad(tone, on(t0, 0.4), on(t1, 0.4), on(t1, 0.66), on(t0, 0.66)));
      // the faded red band, a zigzag low on the hides
      const up = i % 2 ? 0.42 : 0.31, down = i % 2 ? 0.31 : 0.42;
      out.push(...quad("paint", on(t0, up - 0.15, 0.022), on(t1, down - 0.15, 0.022), on(t1, down, 0.022), on(t0, up, 0.022), 0.02));
    }
    // the cape over it, its torn hem hanging in points
    const z0 = door || fromDoor(t0) <= STEP ? Math.max(0.66, hem[i]) : hem[i], z1 = door || fromDoor(t1) <= STEP ? Math.max(0.66, hem[(i + 1) % N]) : hem[(i + 1) % N];
    const tone = ["hideC", "hideC", "hide", "hideC", "hideB", "hideC"][(i * 5 + 2) % 6], crown = ["hide", "hideC", "hideC", "hideB"][Math.floor(i / 2) % 4];
    const a = on(t0, z0, 0.075), b = on(t1, z1, 0.075), c = on(t1, 0.86, 0.04), d = on(t0, 0.86, 0.04);
    out.push(...quad(tone, a, b, c, d), ...quad(crown, d, c, on(t1, 1.2, 0.03), on(t0, 1.2, 0.03)));
    if (!door) {
      const low = Math.min(z0, z1) - 0.05 - rng() * 0.12, tip = t0 + STEP * (0.3 + rng() * 0.4);
      out.push(skin(tone, a, on(tip, low, 0.095), b));
      // the shade under the hem: it shows the cape hangs over
      out.push(rod(on(t0, z0 - 0.025, 0.075), on(tip, low - 0.02, 0.06), 0.016, 0.016, "shade", 4), rod(on(tip, low - 0.02, 0.06), on(t1, z1 - 0.025, 0.075), 0.016, 0.016, "shade", 4));
    }
    // the sewn seams
    if (i % 2) out.push(rod(on(t0, z0, 0.09), on(t0, 0.86, 0.066), 0.009, 0.009, "seam", 4), rod(on(t0, 0.86, 0.066), on(t0, 1.19, 0.05), 0.009, 0.009, "seam", 4));
    if (!door) out.push(rod(on(t0, 0.02, 0.012), on(t0, 0.4, 0.015), 0.008, 0.008, "seam", 4));
  }
  out.push(cyl("shade", 0.16, 0.04, 0, 0, 1.19, 12));
  // eight thin poles lying on the skins up to the hem, tied, a small stone at each foot
  for (let i = 0; i < 8; i++) {
    const t = 90 + 33.75 + i * 45;
    if (fromDoor(t) < 35) continue;
    const p = [on(t, 0, 0.05), on(t, 0.42, 0.16), on(t, 0.62, 0.15), on(t, 0.93, 0.075)];
    out.push(rod(p[0], p[1], 0.032, 0.029, "pole", 6), rod(p[1], p[2], 0.029, 0.027, "pole", 6), rod(p[2], p[3], 0.027, 0.018, "pole", 6));
    out.push(binding(p[0], p[1], 0.7, 0.042), binding(p[2], p[3], 0.25, 0.038));
    const [x, y] = at(t + 6, 0.92, 0);
    out.push(rock("stone", x, y, 0.035, 0.065, 0.06, 0.05, rng, 0.18));
  }
  // the short bundle on top
  for (let i = 0; i < 6; i++) {
    const t = i * 60 + 15;
    out.push(rod(at(t, 0.15, 1.1), at(t + 180, 0.14, 1.48), 0.026, 0.017, "pole", 5));
  }
  out.push(cyl("rope", 0.095, 0.07, 0, 0, 1.23, 10));
  // the dark inside: its floor and its back wall
  const L = on(90 - STEP, 0), R = on(90 + STEP, 0), l: Vec3 = [0.2, 0.36, 0], r: Vec3 = [-0.2, 0.36, 0];
  out.push(...quad("dark", [L[0], L[1], 0.012], [R[0], R[1], 0.012], r, l, 0.012));
  out.push(...quad("dark", l, r, [r[0], r[1], 0.7], [l[0], l[1], 0.7]));
  for (const [f, k] of [[L, l], [R, r]]) out.push(...quad("dark", f, k, [k[0], k[1], 0.66], [f[0] * 0.78, f[1] * 0.78, 0.66]));
  // two forked posts, a pale rolled hide against the wall, two red-brown flaps drawn aside
  for (const s of [-1, 1]) {
    const x = s * 0.33, y = 0.85, top: Vec3 = [x, y - 0.03, 0.68];
    out.push(rod([x, y + 0.02, 0], top, 0.034, 0.028, "pole", 6), rod(top, [x - 0.05, y - 0.03, 0.8], 0.022, 0.014, "pole", 5), rod(top, [x + 0.05, y - 0.03, 0.8], 0.022, 0.014, "pole", 5), binding([x, y + 0.02, 0], top, 0.6, 0.042));
    out.push(skin("flap", [x - s * 0.02, y - 0.03, 0.64], [x + s * 0.2, y - 0.02, 0.02], [x - s * 0.06, y + 0.04, 0.02], 0.035));
  }
  const a: Vec3 = [-0.4, 0.82, 0.7], b: Vec3 = [0.4, 0.82, 0.7];
  out.push(rod(a, b, 0.055, 0.055, "roll", 10), ...[0.14, 0.5, 0.86].map((t) => binding(a, b, t, 0.063)));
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
    out.push(...log(at(t, 0.27, 0.02), at(t + 180, 0.025, 0.3 + rng() * 0.05), 0.028, i % 2 ? "char" : "pole", "charEnd"));
  }
  for (const s of [-1, 1]) {
    const foot: Vec3 = [s * 0.43, -0.08, 0], top: Vec3 = [s * 0.42, -0.08, 0.5];
    out.push(rod(foot, top, 0.018, 0.015, "pole", 5), rod(top, [top[0] - 0.04, -0.08, 0.58], 0.011, 0.007, "pole", 4), rod(top, [top[0] + 0.04, -0.08, 0.58], 0.011, 0.007, "pole", 4));
  }
  out.push(rod([-0.48, -0.08, 0.52], [0.48, -0.08, 0.52], 0.01, 0.01, "pole", 5));
  // the flame: the page draws living flames where this stands, as tall as this shape
  out.push({ shape: "frustum", r0: 0.03, r1: 0.004, h: 0.42, sides: 7, role: "fire", pos: [0, 0, 0.04] });
  return out;
};

/** Logs stacked cut ends to the front, a red hide over the back half between four posts; `fill` gives 0 to 5 rows. */
const woodpile: Piece = (rng, fill) => {
  const out: Primitive[] = [];
  const rows = Math.round(fill * 5), R = 0.066;
  for (const y of [-0.24, 0.22]) out.push(rod([-0.42, y, 0.035], [0.42, y, 0.035], 0.03, 0.03, "pole", 6));
  for (let row = 0; row < rows; row++) {
    const n = row % 2 ? 5 : 6;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * R * 2.02, z = 0.11 + row * R * 1.74, r = R * (0.92 + rng() * 0.1);
      // each row set a little back, so that every cut end shows from above
      const y = 0.43 - row * 0.055 + (rng() - 0.5) * 0.03;
      out.push(rod([x, -0.38, z], [x, y, z], r, r, "bark", 8));
      const end = (role: string, k: number, d: number) => out.push(rod([x, y, z], [x, y + d, z], r * k, r * k, role, 9));
      end("cut", 0.86, 0.006), end("ring", 0.52, 0.009), end("cut", 0.3, 0.012);
    }
  }
  for (const x of [-0.44, 0.44]) {
    for (const [y, h] of [[-0.42, 0.84], [-0.1, 0.77]]) {
      const top: Vec3 = [x, y, h];
      out.push(rod([x, y, 0], top, 0.028, 0.023, "pole", 6), rod(top, [x - 0.04, y, h + 0.09], 0.016, 0.01, "pole", 4), rod(top, [x + 0.04, y, h + 0.09], 0.016, 0.01, "pole", 4), binding([x, y, 0], top, 0.93, 0.038));
    }
  }
  // the hide, sagging between the posts, its front hem torn
  const P = (u: number, v: number): Vec3 => [-0.47 + u * 0.94, -0.46 + v * 0.34, 0.85 - v * 0.08 - 0.09 * Math.sin(u * Math.PI) * (0.4 + 0.6 * Math.sin(v * Math.PI * 0.8 + 0.3))];
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 2; j++) out.push(...quad("awning", P(i / 4, j / 2), P((i + 1) / 4, j / 2), P((i + 1) / 4, (j + 1) / 2), P(i / 4, (j + 1) / 2), 0.02));
    const a = P(i / 4, 1), b = P((i + 1) / 4, 1);
    out.push(skin("awning", a, [(a[0] + b[0]) / 2 + (rng() - 0.5) * 0.1, -0.06 + rng() * 0.09, Math.min(a[2], b[2]) - 0.05 - rng() * 0.08], b, 0.02));
  }
  return out;
};

export const AGE1_PIECES: Record<string, Piece> = { hut, campfire, woodpile };

export const age1: BuildingArchetype = {
  id: "age1",
  label: "Age 1: the first camp, after its paintings",
  defaults: { piece: "hut", fill: 100, shade: { faceJitter: 0.07, heightAO: 0.2 } },
  palette: {
    hide: "#a88c6c", hideB: "#8f7356", hideC: "#bca27e", dirt: "#80664b", paint: "#9a4632", seam: "#6b533c", flap: "#8c5240", roll: "#d0bc98",
    dark: "#17100b", pole: "#80603f", rope: "#c0a677", stone: "#8b919b", stoneDark: "#757b86", ash: "#4a423b", ember: "#e8701c", fire: "#ff8a2a",
    char: "#5a4330", charEnd: "#9a4a20", bark: "#765638", cut: "#dcb677", ring: "#a8804c", awning: "#7e4c40", shade: "#4e3a2a",
  },
  materials: {
    hide: "hide", hideB: "hide", hideC: "hide", dirt: "hide", paint: "hide", seam: "twine", flap: "hide", roll: "hide", awning: "hide", shade: "plain",
    dark: "plain", pole: "stripped", rope: "twine", stone: "boulder", stoneDark: "boulder", ash: "soil", ember: "plain", fire: "fire",
    char: "bark", charEnd: "wood", bark: "bark", cut: "wood", ring: "wood",
  },
  generate(params: ParamTree, _shape: TileShape, ctx: KitContext): Primitive[] {
    const make = AGE1_PIECES[String(params.piece)] ?? hut;
    const fill = clamp01(pick(params.fill, subRng(ctx.seed, "fill"), 100) / 100);
    const prims = shadeHollows(make(subRng(ctx.seed, String(params.piece)), fill), 0.45);
    return variantOfSeed(ctx.seed) === 1 ? mirrored(prims, "x") : prims;
  },
};
