/**
 * The hut kit: one round hut on its tile, for the first age. Hides sewn in
 * panels over bent branches (`dome`), or a cone of hides on long poles
 * (`tipi`); a dark doorway on the door side between two tusks, stones or bones
 * holding the hides down. It may be a little wider than its tile.
 */
import { alignZ } from "../../../../asset/voxelEnv/primitives.ts";
import { pick, pickInt, subRng } from "../../../../asset/voxelEnv/params.ts";
import type { HullPrim, Primitive, Vec3 } from "../../../../asset/voxelEnv/types.ts";
import type { ParamTree, TileShape } from "../../types.ts";
import type { BuildingArchetype, KitContext } from "../kit.ts";

type Plane = [number, number, number, number];

export const HUT_DEFAULTS: ParamTree = {
  kind: "dome",
  radius: 0.66,
  height: 0.82,
  hides: 11,
  sag: 0.05,
  doorW: 0.36,
  doorH: 0.5,
  stones: 16,
  tusks: 2,
  poles: 6,
  paint: 0,
  stitches: 5,
  shade: { faceJitter: 0.05, heightAO: 0.18 },
};

/** A bent stick through `a`, `b`, `c` (a quadratic curve), its radius going from r0 to r1. */
export function bentStick(a: Vec3, b: Vec3, c: Vec3, r0: number, r1: number, role: string, segments = 5): Primitive[] {
  const at = (t: number): Vec3 => [0, 1, 2].map((i) => (1 - t) ** 2 * a[i] + 2 * t * (1 - t) * b[i] + t * t * c[i]) as Vec3;
  const out: Primitive[] = [];
  for (let k = 0; k < segments; k++) {
    const p = at(k / segments), q = at((k + 1) / segments);
    const d: Vec3 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    const r = (t: number) => r0 + (r1 - r0) * t;
    out.push({ shape: "frustum", r0: r(k / segments), r1: r((k + 1) / segments), h: Math.hypot(...d) * 1.04, sides: 6, role, pos: p, rot: alignZ(d) });
  }
  return out;
}

/** The angle of the door: the side with a door, else S. x E, y S: side 0 (N) is towards -y. */
const doorAngle = (shape: TileShape): number => [-Math.PI / 2, 0, Math.PI / 2, Math.PI][Math.max(0, shape.sides.indexOf("door"))];

export const hut: BuildingArchetype = {
  id: "hut",
  label: "Hut: a round hut of hides, a dome or a tipi, with tusks and stones",
  defaults: HUT_DEFAULTS,
  palette: {
    hide: "#a37a52", hideB: "#8a6240", hideC: "#b8926a", dark: "#1d1510", bone: "#e6dcc3",
    stone: "#8a857a", pole: "#5e4630", paint: "#9c3f26", thread: "#d9c8a4",
  },
  materials: { hide: "hide", hideB: "hide", hideC: "hide", paint: "hide", dark: "plain", bone: "bone", stone: "rock", pole: "bark", thread: "plain" },
  generate(params: ParamTree, shape: TileShape, ctx: KitContext): Primitive[] {
    const out: Primitive[] = [];
    const rng = subRng(ctx.seed, "hut");
    const tipi = params.kind === "tipi";
    const R = Math.max(0.1, pick(params.radius, rng, 0.66)), H = Math.max(0.1, pick(params.height, rng, 0.82));
    const sag = Math.max(0, pick(params.sag, rng, 0.05));
    const doorW = pick(params.doorW, rng, 0.36), doorH = Math.min(pick(params.doorH, rng, 0.5), H * 0.8);
    const theta = doorAngle(shape), half = Math.asin(Math.min(0.9, doorW / 2 / R));
    const paint = Math.max(0, pick(params.paint, rng, 0));

    /** The planes over a panel facing angle `m`, the skin moved out by `k`. */
    const skin = (m: number, k: number): Plane[] => {
      const c = Math.cos(m), s = Math.sin(m);
      if (tipi) return [[c, s, R / H, R * k]];
      return [0.08, 0.34, 0.6, 0.86, 1.12, 1.4].map((f) => {
        const cf = Math.cos(f), sf = Math.sin(f);
        return [c * cf, s * cf, sf, Math.hypot(R * cf, H * sf) * k] as Plane;
      });
    };
    /** The panel between the angles a and b, from z0 to z1. */
    const panel = (a: number, b: number, z0: number, z1: number, k: number, role: string): HullPrim => ({
      shape: "hull",
      role,
      // two facets across a panel: the hut is round, not a dice
      planes: [...skin(a + (b - a) * 0.25, k), ...skin(a + (b - a) * 0.75, k), [Math.sin(a), -Math.cos(a), 0, 0], [-Math.sin(b), Math.cos(b), 0, 0], [0, 0, -1, -z0], [0, 0, 1, z1]],
    });
    const roles = ["hide", "hideB", "hideC"];
    const role = () => roles[Math.floor(rng() * roles.length)];

    // the doorway: dark inside, a hide over it
    out.push(panel(theta - half, theta + half, 0, doorH, tipi ? 0.93 : 0.88, "dark"));
    out.push(panel(theta - half, theta + half, doorH, H, 1.02, role()));
    // the hides, from one side of the door round to the other; each one hangs a little differently
    const n = Math.max(3, pickInt(params.hides, rng, 11)), span = Math.PI * 2 - 2 * half;
    for (let i = 0; i < n; i++) {
      const a = theta + half + (span * i) / n, b = a + span / n;
      const cut = H * (0.36 + 0.22 * rng()), k = 1 - sag / 2 + sag * rng();
      out.push(panel(a, b, 0, cut, k, role()));
      out.push(panel(a, b, cut - 0.02, H, k + 0.025, role()));
      if (paint > 0) out.push(panel(a, b, cut + 0.05, cut + 0.05 + paint, k + 0.033, "paint"));
    }
    const at = (a: number, r: number, z: number): Vec3 => [r * Math.cos(a), r * Math.sin(a), z];

    // stitches over the seams between two hides
    const stitches = pickInt(params.stitches, rng, 5);
    for (let i = 1; i < n && stitches > 0; i++) {
      const a = theta + half + (span * i) / n, wide = 1.03 / Math.cos(span / n / 2);
      for (let j = 0; j < stitches; j++) {
        const t = 0.12 + (0.62 * (j + 0.5)) / stitches, f = t * (Math.PI / 2);
        const r = tipi ? R * (1 - t) * wide : R * Math.cos(f) * wide * 1.015, z = tipi ? H * t : H * Math.sin(f) * 1.03;
        const tilt = tipi ? Math.atan2(R, H) : f;
        out.push({ shape: "box", size: [0.012, 0.055, 0.013], role: "thread", pos: at(a, r - 0.004, z), rot: [j % 2 ? 0.45 : -0.45, -tilt, a] });
      }
    }

    // poles: out of the smoke hole (dome) or all along the cone (tipi)
    const poles = pickInt(params.poles, rng, 6);
    for (let i = 0; i < poles; i++) {
      const a = theta + half + 0.12 + ((span - 0.24) * (i + 0.5)) / poles + (rng() - 0.5) * 0.15;
      const from = tipi ? at(a, R * 1.0, 0) : at(a, R * 0.3, H * 0.86);
      const to = tipi ? at(a + Math.PI, R * (0.14 + 0.08 * rng()), H * (1.16 + 0.1 * rng())) : at(a + Math.PI, R * (0.1 + 0.12 * rng()), H * (1.12 + 0.1 * rng()));
      const d: Vec3 = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
      out.push({ shape: "frustum", r0: 0.018, r1: 0.011, h: Math.hypot(...d), sides: 5, role: "pole", pos: from, rot: alignZ(d) });
    }

    // tusks: the first two frame the door, the others lean on the hides all round
    const tusks = pickInt(params.tusks, rng, 2);
    for (let i = 0; i < Math.min(2, tusks); i++) {
      const s = i ? 1 : -1, a = theta + s * (half + 0.1);
      out.push(...bentStick(at(a, R * 1.06, 0), at(theta + s * (half + 0.16), R * 1.16, doorH * 0.85), at(theta + s * 0.03, R * (tipi ? 0.72 : 0.98), doorH + 0.14), 0.034, 0.01, "bone", 6));
    }
    for (let i = 2; i < tusks; i++) {
      const a = theta + half + 0.3 + ((span - 0.6) * (i - 1.5)) / (tusks - 2), top = H * (0.7 + 0.15 * rng());
      out.push(...bentStick(at(a, R * 1.08, 0), at(a + 0.12, R * 1.12, top * 0.7), at(a + 0.3, R * (tipi ? 0.35 : 0.68), top), 0.03, 0.009, "bone", 5));
    }

    // stones on the foot of the hides
    const stones = pickInt(params.stones, rng, 16);
    for (let i = 0; i < stones; i++) {
      const a = theta + half + 0.16 + ((span - 0.32) * i) / Math.max(1, stones - 1), k = 0.045 + 0.03 * rng();
      out.push({ shape: "blob", detail: 0, role: "stone", jitter: 0.18, seed: ctx.seed + i, pos: at(a, R * 1.05, k * 0.45), rot: [0, 0, rng() * 6], scale: [k * 1.25, k, k * 0.8] });
    }
    return out;
  },
};
