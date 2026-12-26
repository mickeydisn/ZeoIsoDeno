/**
 * The "harvest" kit: the parts of the harvest camp of age 1 (the growing building grow_harvest). One base for all the
 * kinds (trampled ground of its own colour, posts and a rail on the outer sides, a lean-to here and there) and, for
 * each `kind`, its own things, taken from the single posts (kits/age1More.ts).
 *
 * A tile alone is a whole work place. Side by side, the ground runs on, the things of the edges line up and the
 * middle stays a work area: what is not an outer side reaches the edge of the tile.
 */
import { modelPrims } from "../../../asset/voxelEnv/generate.ts";
import { hashName, pick, subRng } from "../../../asset/voxelEnv/params.ts";
import type { Primitive, Vec3 } from "../../../asset/voxelEnv/types.ts";
import type { ParamTree, TileShape } from "../types.ts";
import type { BuildingArchetype, KitContext } from "./kit.ts";
import { log, rock, rod } from "./camp.ts";
import { box, cyl, type Rng, turned } from "./hameauOutils.ts";
import { basket, sheaf } from "./age1More.ts";
import { lookOf } from "./craft.ts";
import { dryingRack, woodStack } from "./yardThings.ts";

type Kind = "yard" | "worker" | "camp" | "gatherer" | "stonepicker" | "fibrepicker" | "rootpicker" | "hunter" | "trapper" | "flaxpicker" | "nursery";

const HALF = 0.5;

/** The things of one kind: `edge` stands along the north side (x from -0.5 to 0.5), `heart` in the middle. */
interface Things {
  ground: string;
  speck: string;
  roof: [string, string];
  edge: (rng: Rng) => Primitive[];
  /** Where the edge is tall: what stands on the other outer sides, so the place stays open to the eye. */
  low?: (rng: Rng) => Primitive[];
  heart: (rng: Rng) => Primitive[];
}

const moved = (prims: Primitive[], x: number, y: number): Primitive[] =>
  prims.map((p) => {
    const [px, py, pz] = p.pos ?? [0, 0, 0];
    return { ...p, pos: [px + x, py + y, pz] as Vec3 };
  });

/** Split logs in a stack lying along x, their pale ends shown. */
function logStack(x: number, y: number, len: number, rows: number): Primitive[] {
  const out: Primitive[] = [], r = 0.058;
  for (let row = 0; row < rows; row++) {
    for (let i = 0; i < 3 - row; i++) {
      const py = y + (i - (2 - row) / 2) * 2 * r, z = r + row * r * 1.7;
      out.push(...log([x - len / 2, py, z], [x + len / 2, py, z], r, "bark", "cut"));
    }
  }
  return out;
}

/** A chopping block with its axe. */
const block = (x: number, y: number): Primitive[] => [
  cyl("bark", 0.15, 0.2, x, y, 0, 10, 0.135), cyl("cut", 0.125, 0.012, x, y, 0.2, 10), cyl("ring", 0.07, 0.016, x, y, 0.2, 10),
  rod([x, y, 0.25], [x + 0.2, y + 0.07, 0.55], 0.022, 0.018, "polePale", 6), box("flint", 0.17, 0.06, 0.11, x - 0.015, y, 0.2), box("iron", 0.04, 0.07, 0.12, x - 0.1, y - 0.005, 0.2),
];

/** A squared block of stone. */
const cutStone = (x: number, y: number, z: number, s: number, rz: number, role = "block"): Primitive[] => [
  box(role, s, s * 0.8, s * 0.62, x, y, z, rz), box("blockHi", s * 0.82, s * 0.62, 0.014, x, y, z + s * 0.62, rz),
];

/** A frame of two forked posts and a bar, from x0 to x1. */
const frame = (x0: number, x1: number, y: number, h: number): Primitive[] => [
  rod([x0, y, 0], [x0, y, h + 0.04], 0.028, 0.022, "pole", 6), rod([x1, y, 0], [x1, y, h + 0.04], 0.028, 0.022, "pole", 6),
  rod([x0 - 0.04, y, h], [x1 + 0.04, y, h], 0.018, 0.018, "polePale", 5),
];

/** A hide laced inside a square frame, standing, facing north and south. */
function stretched(x: number, y: number, w: number, h: number, role: string): Primitive[] {
  const a = x - w / 2, b = x + w / 2, out: Primitive[] = [];
  for (const px of [a, b]) out.push(rod([px, y, 0], [px, y, h + 0.1], 0.022, 0.018, "polePale", 6));
  for (const z of [0.1, h + 0.05]) out.push(rod([a - 0.04, y, z], [b + 0.04, y, z], 0.018, 0.018, "polePale", 5));
  out.push(box(role, w * 0.7, 0.026, (h - 0.05) * 0.78, x, y, 0.18), box(role, w * 0.86, 0.022, 0.05, x, y, 0.17), box(role, w * 0.86, 0.022, 0.05, x, y, h * 0.93));
  out.push(box("hideSpot", w * 0.22, 0.032, h * 0.3, x + w * 0.05, y, 0.1 + h * 0.3));
  return out;
}

/** Spears standing against a rail. */
const spears = (x: number, y: number): Primitive[] => {
  const out: Primitive[] = [];
  for (let i = 0; i < 3; i++) {
    const px = x + i * 0.09;
    out.push(rod([px, y + 0.06, 0], [px, y - 0.03, 0.78], 0.012, 0.01, "polePale", 5), rod([px, y - 0.03, 0.78], [px, y - 0.046, 0.92], 0.034, 0.002, "flint", 4));
  }
  return out;
};

/** A wicker trap: a long basket of hoops and rods, its mouth open. */
function trap(x: number, y: number, a: number): Primitive[] {
  const out: Primitive[] = [];
  const hoop = (px: number, r: number) => {
    for (let i = 0; i < 8; i++) {
      const p = (i / 8) * Math.PI * 2, q = ((i + 1) / 8) * Math.PI * 2;
      out.push(rod([px, Math.cos(p) * r, r + Math.sin(p) * r], [px, Math.cos(q) * r, r + Math.sin(q) * r], 0.012, 0.012, "wickerDark", 4));
    }
  };
  [[-0.16, 0.11], [-0.02, 0.1], [0.11, 0.07]].forEach(([px, r]) => hoop(px, r));
  for (let i = 0; i < 7; i++) {
    const p = (i / 7) * Math.PI * 2;
    out.push(rod([-0.16, Math.cos(p) * 0.11, 0.11 + Math.sin(p) * 0.11], [0.2, 0, 0.07], 0.009, 0.009, "wicker", 4));
  }
  return moved(turned(out, a), x, y);
}

/** A root: an orange taper lying, a tuft of leaves at its head. */
const root = (x: number, y: number, z: number, a: number, rng: Rng): Primitive[] => [
  rod([x, y, z], [x + Math.cos(a) * 0.15, y + Math.sin(a) * 0.15, z], 0.04, 0.008, rng() < 0.35 ? "rootB" : "root", 6),
  rock("leaf", x - Math.cos(a) * 0.02, y - Math.sin(a) * 0.02, z + 0.015, 0.035, 0.035, 0.03, rng, 0.3, 0),
];

/** A basket heaped with roots. */
const rootBasket = (x: number, y: number, rng: Rng): Primitive[] => [
  ...basket(x, y, 0.16, 0.18, "dirt"),
  ...Array.from({ length: 7 }, (_, i) => root(x - 0.05 + (rng() - 0.5) * 0.1, y + (rng() - 0.5) * 0.14, 0.2 + i * 0.008, rng() * 6.28, rng)).flat(),
];

/** A raised bed of dug earth with its row of leaves. */
function bed(x: number, y: number, len: number, rng: Rng): Primitive[] {
  const out: Primitive[] = [box("dirt", len, 0.17, 0.06, x, y, 0)];
  const n = Math.max(2, Math.round(len / 0.19));
  for (let i = 0; i < n; i++) {
    const px = x - len / 2 + (len * (i + 0.5)) / n;
    out.push(cyl("root", 0.032, 0.045, px, y, 0.05, 6), rock("leaf", px, y, 0.15, 0.07, 0.07, 0.065, rng, 0.35, 0), rock("leafB", px + 0.03, y + 0.02, 0.19, 0.04, 0.04, 0.04, rng, 0.35, 0));
  }
  return out;
}

/** A bundle of flax lying or hanging from `at` along `dir`: pale stems tied, the blue flowers at the far end. */
function flax([x, y, z]: Vec3, [dx, dy, dz]: Vec3, rng: Rng): Primitive[] {
  const out: Primitive[] = [];
  for (let i = 0; i < 5; i++) {
    const ox = (i - 2) * 0.022, oy = (rng() - 0.5) * 0.03, end: Vec3 = [x + dx + ox * 2.6, y + dy + oy * 2, Math.max(0.02, z + dz + (rng() - 0.5) * 0.05)];
    out.push(rod([x + ox * 0.4, y + oy * 0.4, z], end, 0.017, 0.022, i % 2 ? "linen" : "linenB", 5), rock("bloom", end[0], end[1], end[2], 0.04, 0.04, 0.038, rng, 0.2, 0));
  }
  out.push(rock("rope", x + dx * 0.25, y + dy * 0.25, z + dz * 0.25, 0.045, 0.035, 0.025, rng, 0.1, 0));
  return out;
}

/** Flax still standing: a clump of thin stems with their blue flowers. */
const flaxClump = (x: number, y: number, rng: Rng): Primitive[] =>
  Array.from({ length: 6 }, () => {
    const px = x + (rng() - 0.5) * 0.14, py = y + (rng() - 0.5) * 0.1, h = 0.18 + rng() * 0.1;
    return [rod([px, py, 0], [px, py, h], 0.008, 0.006, "stem", 4), rock("bloom", px, py, h, 0.028, 0.028, 0.022, rng, 0.2, 0)];
  }).flat();

/** A young tree: a thin stem, a small crown, in a little mound of earth. */
export const sapling = (x: number, y: number, z: number, h: number, rng: Rng): Primitive[] => [
  cyl("dirt", 0.05, 0.022, x, y, z, 7, 0.035), rod([x, y, z], [x, y, z + h], 0.012, 0.008, "bark", 4),
  rock(rng() < 0.5 ? "leaf" : "leafB", x, y, z + h, 0.06, 0.06, 0.075, rng, 0.3, 0), rock("leafB", x + 0.025, y, z + h - 0.05, 0.035, 0.035, 0.03, rng, 0.3, 0),
];

/** A bed of dug earth with its row of saplings. */
export const nurseryRow = (x: number, y: number, len: number, rng: Rng): Primitive[] => {
  const n = Math.max(2, Math.round(len / 0.19));
  return [box("dirt", len, 0.15, 0.05, x, y, 0), ...Array.from({ length: n }, (_, i) => sapling(x - len / 2 + (len * (i + 0.5)) / n, y, 0.04, 0.12 + rng() * 0.11, rng)).flat()];
};

/** A cold frame: a low box of planks, seedlings in it, its lid propped open at the back. */
export const coldFrame = (x: number, y: number, rng: Rng): Primitive[] => [
  box("polePale", 0.34, 0.035, 0.1, x, y - 0.11, 0), box("polePale", 0.34, 0.035, 0.08, x, y + 0.11, 0),
  box("polePale", 0.035, 0.22, 0.09, x - 0.155, y, 0), box("polePale", 0.035, 0.22, 0.09, x + 0.155, y, 0), box("dirt", 0.3, 0.2, 0.04, x, y, 0),
  ...Array.from({ length: 8 }, (_, i) => rock("leafB", x - 0.1 + (i % 4) * 0.067, y - 0.045 + Math.floor(i / 4) * 0.09, 0.055, 0.024, 0.024, 0.022, rng, 0.25, 0)),
  { shape: "box", role: "pane", size: [0.34, 0.22, 0.018], pos: [x, y - 0.15, 0.2], rot: [1.05, 0, 0] },
  rod([x - 0.17, y - 0.11, 0.09], [x - 0.17, y - 0.2, 0.29], 0.012, 0.012, "cut", 4), rod([x + 0.17, y - 0.11, 0.09], [x + 0.17, y - 0.2, 0.29], 0.012, 0.012, "cut", 4),
];

/** A watering can: its body, the long spout with its rose, the handle over it. */
export const wateringCan = (x: number, y: number): Primitive[] => [
  cyl("can", 0.075, 0.13, x, y, 0, 9, 0.065), cyl("iron", 0.068, 0.012, x, y, 0.13, 9),
  rod([x + 0.05, y, 0.04], [x + 0.19, y, 0.17], 0.018, 0.012, "can", 5), cyl("iron", 0.028, 0.025, x + 0.19, y, 0.165, 7),
  rod([x - 0.06, y, 0.12], [x - 0.04, y, 0.21], 0.01, 0.01, "iron", 4), rod([x - 0.04, y, 0.21], [x + 0.04, y, 0.21], 0.01, 0.01, "iron", 4), rod([x + 0.04, y, 0.21], [x + 0.05, y, 0.13], 0.01, 0.01, "iron", 4),
];

const THINGS: Record<Exclude<Kind, "camp" | "yard" | "worker">, Things> = {
  gatherer: {
    ground: "sawdust", speck: "cut", roof: ["thatch", "thatchB"],
    edge: (rng) => [...logStack(-0.14 + rng() * 0.08, -0.29, 0.5, 3), ...logStack(0.33, -0.3, 0.24, 2)],
    heart: (rng) => [...block(-0.1, -0.02), ...log([0.08, 0.2, 0.05], [0.32, 0.06 + rng() * 0.1, 0.05], 0.05, "bark", "cut"), ...log([-0.3, 0.22, 0.045], [-0.04, 0.27, 0.045], 0.045, "bark", "cut")],
  },
  stonepicker: {
    ground: "gravel", speck: "stoneDark", roof: ["hide", "hideB"],
    edge: (rng) => [
      ...cutStone(-0.32, -0.32, 0, 0.24, 0.05), ...cutStone(-0.06, -0.33, 0, 0.23, -0.06), ...cutStone(-0.2, -0.32, 0.15, 0.22, 0.1, "blockB"),
      ...[[0.2, -0.3, 0.1], [0.36, -0.32, 0.085], [0.28, -0.27, 0.075]].map(([x, y, r], i) => rock(i % 2 ? "stone" : "stoneHi", x, y, i === 2 ? 0.17 : r * 0.7, r, r, r * 0.85, rng)),
    ],
    heart: (rng) => [
      ...Array.from({ length: 8 }, (_, i) => rock(["stone", "stoneHi", "stoneDark"][i % 3], -0.02 + (rng() - 0.5) * 0.3, (rng() - 0.5) * 0.26, i < 5 ? 0.06 : 0.15, 0.09, 0.085, 0.07, rng)),
      ...cutStone(0.26, 0.18, 0, 0.19, 0.5),
      rod([-0.32, 0.24, 0.03], [-0.08, 0.3, 0.03], 0.016, 0.016, "polePale", 5), rock("flint", -0.33, 0.235, 0.05, 0.06, 0.045, 0.045, rng, 0.1, 0),
    ],
  },
  fibrepicker: {
    ground: "litter", speck: "straw", roof: ["straw", "strawB"],
    low: (rng) => [...sheaf([-0.36, -0.32, 0.07], [0.3, 0.02, 0], 0.09, rng), ...basket(0.26, -0.32, 0.1, 0.13, "straw")],
    edge: (rng) => [
      ...frame(-0.42, 0.42, -0.3, 0.58),
      ...[-0.27, -0.02, 0.24].flatMap((x) => sheaf([x, -0.29, 0.52], [0, 0.03, -0.36], 0.11, rng)),
    ],
    heart: (rng) => [
      ...sheaf([-0.2, 0.02, 0.07], [0.42, 0.04, 0], 0.12, rng), ...sheaf([-0.12, 0.2, 0.07], [0.4, -0.04, 0], 0.1, rng),
      ...basket(0.27, -0.08, 0.13, 0.17, "straw"),
    ],
  },
  rootpicker: {
    ground: "soil", speck: "dirt", roof: ["thatch", "thatchB"],
    edge: (rng) => [...bed(0, -0.33, 0.78, rng), ...bed(0, -0.12, 0.66, rng)],
    heart: (rng) => [
      ...rootBasket(0.15, 0.13, rng), ...rootBasket(-0.2, 0.2, rng),
      ...root(-0.04, -0.02, 0.04, 0.4, rng), ...root(0.3, -0.08, 0.04, 2.4, rng),
      rod([-0.34, -0.02, 0], [-0.24, -0.08, 0.5], 0.016, 0.014, "polePale", 5),
    ],
  },
  hunter: {
    ground: "trodden", speck: "bone", roof: ["hide", "hideC"],
    low: (rng) => [...log([-0.36, -0.33, 0.045], [0, -0.33, 0.045], 0.045, "bark", "cut"), rock("meat", 0.22, -0.31, 0.06, 0.1, 0.07, 0.06, rng, 0.12), rod([0.27, -0.31, 0.06], [0.4, -0.31, 0.06], 0.016, 0.022, "bone", 5)],
    edge: (rng) => [
      ...frame(-0.4, 0.2, -0.3, 0.6),
      ...[-0.29, -0.1, 0.09].flatMap((x, i) => [
        rod([x, -0.3, 0.6], [x, -0.3, 0.52], 0.007, 0.007, "rope", 4),
        rock("meat", x, -0.3, 0.4 - (i % 2) * 0.03, 0.075, 0.05, 0.13, rng, 0.1),
        rock("fat", x + 0.012, -0.275, 0.44 - (i % 2) * 0.03, 0.03, 0.028, 0.05, rng, 0.1, 0),
      ]),
      ...spears(0.27, -0.34),
    ],
    heart: (rng) => [
      cyl("ash", 0.15, 0.014, -0.05, 0.05, 0, 10),
      ...Array.from({ length: 7 }, (_, i) => rock("stone", -0.05 + 0.15 * Math.cos(i * 0.9), 0.05 + 0.15 * Math.sin(i * 0.9), 0.025, 0.038, 0.038, 0.03, rng)),
      cyl("fire", 0.06, 0.17, -0.05, 0.05, 0.01, 5, 0.004), cyl("flame", 0.032, 0.11, -0.025, 0.07, 0.01, 4, 0.003),
      rock("meat", 0.25, 0.2, 0.05, 0.11, 0.07, 0.055, rng, 0.12), rod([0.3, 0.2, 0.05], [0.42, 0.2, 0.05], 0.018, 0.024, "bone", 5),
    ],
  },
  trapper: {
    ground: "trodden", speck: "fur", roof: ["fur", "furB"],
    low: (rng) => [...trap(-0.18, -0.32, 0.1), rock("pelt", 0.24, -0.32, 0.03, 0.15, 0.09, 0.03, rng, 0.3)],
    edge: () => [...stretched(-0.22, -0.3, 0.44, 0.55, "pelt"), ...stretched(0.27, -0.3, 0.38, 0.46, "peltB")],
    heart: (rng) => [
      ...trap(-0.14, 0.02, 0.5), ...trap(0.2, 0.2, -0.7),
      rock("pelt", 0.2, -0.04, 0.02, 0.17, 0.12, 0.02, rng, 0.3), rock("fur", -0.25, 0.26, 0.05, 0.13, 0.1, 0.07, rng, 0.25), rock("peltB", -0.22, 0.25, 0.11, 0.09, 0.07, 0.04, rng, 0.2),
    ],
  },
  flaxpicker: {
    ground: "retting", speck: "bloom", roof: ["straw", "strawB"],
    low: (rng) => [...flaxClump(-0.3, -0.33, rng), ...flaxClump(-0.05, -0.31, rng), ...flax([0.14, -0.3, 0.06], [0.26, 0.02, 0], rng)],
    edge: (rng) => [
      ...frame(-0.42, 0.42, -0.3, 0.58), ...frame(-0.42, 0.42, -0.3, 0.3),
      ...[-0.29, -0.09, 0.11, 0.3].flatMap((x) => flax([x, -0.28, 0.57], [0, 0.04, -0.3], rng)),
    ],
    heart: (rng) => [
      ...flax([-0.3, 0.02, 0.05], [0.34, 0.03, 0], rng), ...flax([-0.26, 0.17, 0.05], [0.32, -0.04, 0], rng), ...flax([-0.24, 0.09, 0.11], [0.3, 0, 0], rng),
      ...basket(0.25, -0.08, 0.12, 0.15, "straw"), ...Array.from({ length: 6 }, () => rock("bloom", 0.25 + (rng() - 0.5) * 0.13, -0.08 + (rng() - 0.5) * 0.13, 0.17, 0.035, 0.035, 0.028, rng, 0.2, 0)),
    ],
  },
  nursery: {
    ground: "mulch", speck: "leafB", roof: ["thatch", "thatchB"],
    low: (rng) => [...nurseryRow(-0.04, -0.33, 0.66, rng)],
    edge: (rng) => [...nurseryRow(0, -0.34, 0.8, rng), ...nurseryRow(-0.08, -0.15, 0.6, rng)],
    heart: (rng) => [...coldFrame(-0.14, 0.06, rng), ...wateringCan(0.2, 0.2), ...sapling(0.26, -0.08, 0, 0.2, rng), ...sapling(0.12, -0.16, 0, 0.15, rng)],
  },
};

/** The trampled ground of the part, to the very edge where the part goes on. */
function ground(t: Things, out: readonly boolean[], rng: Rng): Primitive[] {
  const [n, e, s, w] = out.map((o) => o ? HALF - 0.07 : HALF);
  const prims: Primitive[] = [box(t.ground, e + w, n + s, 0.016, (e - w) / 2, (s - n) / 2, 0)];
  for (let i = 0; i < 16; i++) prims.push(rock(t.speck, -w + 0.04 + rng() * (e + w - 0.08), -n + 0.04 + rng() * (n + s - 0.08), 0.016, 0.022, 0.016, 0.008, rng, 0.2, 0));
  return prims;
}

/** A lean-to against the north side: two tall posts at the back, a narrow roof sloping down behind them. */
function leanTo([a, b]: [string, string], x0: number, x1: number, rng: Rng): Primitive[] {
  const out: Primitive[] = [], n = Math.max(2, Math.round((x1 - x0) / 0.17)), w = (x1 - x0) / n;
  for (const x of [x0 + 0.04, x1 - 0.04]) out.push(rod([x, -0.2, 0], [x, -0.2, 0.74], 0.028, 0.024, "pole", 6), rod([x, -0.46, 0], [x, -0.46, 0.64], 0.028, 0.024, "pole", 6));
  out.push(rod([x0, -0.2, 0.72], [x1, -0.2, 0.72], 0.022, 0.022, "polePale", 5), rod([x0, -0.46, 0.62], [x1, -0.46, 0.62], 0.022, 0.022, "polePale", 5));
  // flat enough to show its top from every side: the pictures have no underside
  const tilt = Math.atan2(0.1, 0.26);
  for (let i = 0; i < n; i++) {
    out.push({ shape: "box", role: i % 2 ? b : a, size: [w * 1.04, 0.4, 0.035], pos: [x0 + w * (i + 0.5), -0.33, 0.66 + rng() * 0.02], rot: [tilt, 0, 0] });
  }
  return out;
}

/** The camp itself, before anything is grown: a tent of hides, its door on `door`, the fire and a bundle beside it. */
function camp(rng: Rng, door: number): Primitive[] {
  // drawn with the door north, then turned
  const out: Primitive[] = [], ridge = 0.86, w = 0.36;
  const side = (s: number, y0: number, y1: number, role: string): Primitive => ({
    shape: "box", role, size: [Math.hypot(w, ridge), y1 - y0, 0.04], pos: [s * w / 2, (y0 + y1) / 2, ridge / 2 - 0.02], rot: [0, s * Math.atan2(ridge, w), 0],
  });
  for (const s of [-1, 1]) {
    out.push(side(s, -0.2, 0.06, "hide"), side(s, 0.06, 0.28, "hideB"), side(s, 0.28, 0.44, "hideC"));
    for (const y of [-0.22, 0.45]) out.push(rod([s * (w + 0.03), y, 0], [-s * 0.08, y, ridge + 0.18], 0.022, 0.015, "polePale", 6));
  }
  out.push(rod([0, -0.26, ridge], [0, 0.49, ridge], 0.026, 0.026, "pole", 6));
  // the dark inside, seen from the door
  out.push({ shape: "hull", role: "dark", planes: [[0, -1, 0, 0.12], [0, 1, 0, -0.08], [0, 0, -1, 0], [ridge, 0, w, ridge * w * 0.92], [-ridge, 0, w, ridge * w * 0.92]].map(([a, b, c, d]) => {
    const l = Math.hypot(a, b, c);
    return [a / l, b / l, c / l, d / l] as [number, number, number, number];
  }) });
  out.push(...basket(-0.4, -0.32, 0.09, 0.13, "straw"), ...logStack(0.36, -0.36, 0.2, 2));
  for (let i = 0; i < 6; i++) out.push(rock("stone", 0.4 + 0.07 * Math.cos(i), 0.3 + 0.07 * Math.sin(i), 0.02, 0.03, 0.03, 0.025, rng));
  return turned(out, door * Math.PI / 2);
}

/** A Voxel Environment model at (x, y), `k` times its size. */
function plant(ctx: KitContext, name: string, x: number, y: number, k: number, rng: Rng): Primitive[] {
  const conf = ctx.envModels[name];
  if (!conf) return [];
  return modelPrims(conf, Math.floor(rng() * 100000)).map((p) => {
    const [px, py, pz] = p.pos ?? [0, 0, 0], [sx, sy, sz] = p.scale ?? [1, 1, 1];
    return { ...p, role: `env.${name}.${p.role}`, pos: [x + px * k, y + py * k, pz * k] as Vec3, scale: [sx * k, sy * k, sz * k] as Vec3 };
  });
}

const stump = (x: number, y: number, rng: Rng): Primitive[] => [
  cyl("bark", 0.085, 0.1, x, y, 0, 9, 0.07), cyl("cut", 0.066, 0.012, x, y, 0.1, 9), cyl("ring", 0.035, 0.015, x, y, 0.1, 9),
  rock("bark", x + 0.09, y + rng() * 0.04, 0.01, 0.05, 0.025, 0.02, rng, 0.2, 0),
];

/** Prints of the way people go, from side to side. */
function track(rng: Rng): Primitive[] {
  const a = rng() * Math.PI;
  return turned(Array.from({ length: 6 }, (_, i) => rock("trodden", -0.42 + i * 0.17, (i % 2 ? 0.05 : -0.05) + (rng() - 0.5) * 0.04, 0.004, 0.06, 0.04, 0.008, rng, 0.25, 0)), a);
}

/** The variant of a yard piece, from its seed (generate.ts, `tileSeed`, for the sheets' seed 1). */
const variantOf = (seed: number, piece: string) => {
  const v = (seed - 7919 - (hashName(piece) % 100000)) / 104729;
  return Number.isInteger(v) && v >= 0 ? v % 3 : Math.abs(seed) % 3;
};

const campFire = (x: number, y: number, rng: Rng): Primitive[] => [
  cyl("ash", 0.11, 0.012, x, y, 0, 10), cyl("fire", 0.045, 0.13, x, y, 0.01, 5, 0.003), cyl("flame", 0.025, 0.08, x + 0.02, y + 0.01, 0.01, 4, 0.002),
  ...Array.from({ length: 7 }, (_, i) => rock("stone", x + 0.11 * Math.cos(i * 0.9), y + 0.11 * Math.sin(i * 0.9), 0.02, 0.03, 0.03, 0.025, rng)),
];

/** A mat of straw on the ground, things laid on it to dry. */
const dryingMat = (x: number, y: number, rng: Rng): Primitive[] => [
  box("thatch", 0.32, 0.24, 0.022, x, y, 0, 0.25),
  ...Array.from({ length: 6 }, (_, i) => rock(i % 2 ? "root" : "meat", x - 0.09 + (i % 3) * 0.09, y - 0.05 + Math.floor(i / 3) * 0.1, 0.035, 0.028, 0.028, 0.018, rng, 0.2, 0)),
];

const tuft = (ctx: KitContext, x: number, y: number, rng: Rng) => plant(ctx, rng() < 0.5 ? "fougere" : "bush_triangle", x, y, 0.5 + rng() * 0.15, rng);

/**
 * The inside of the court: a small tree (the building config makes it the rare one), low things, or the way alone.
 */
function middle(v: number, ctx: KitContext, rng: Rng): Primitive[] {
  if (v === 0) return [...plant(ctx, "oak", -0.16, -0.14, 0.72, rng), ...stump(0.24, -0.2, rng), ...tuft(ctx, 0.2, 0.22, rng)];
  if (v === 1) return [...stump(0.24, 0.12, rng), ...plant(ctx, "bush", -0.22, -0.2, 0.6, rng), ...campFire(-0.06, 0, rng), ...log([-0.24, 0.26, 0.045], [0.12, 0.26, 0.045], 0.045, "bark", "cut"), ...dryingMat(0.24, -0.18, rng)];
  return [];
}

/**
 * The open ground of the camp. A small tree on one variant of the edge, corner and inside pieces; the rest is low
 * (stumps, logs, a fire, bushes, a drying mat) or nothing but the way people go.
 */
function yardGround(rng: Rng, ctx: KitContext, out: readonly boolean[], shape: TileShape): Primitive[] {
  const prims: Primitive[] = track(rng);
  const outer = [0, 1, 2, 3].filter((s) => out[s]);
  if (!outer.length && !shape.notches.length) return [...prims, ...middle(variantOf(ctx.seed, "inside"), ctx, rng)];
  const piece = outer.length === 4 ? "single" : outer.length === 2 ? "corner" : outer.length === 1 ? "wall" : "inner-corner";
  const v = variantOf(ctx.seed, piece);
  // by the outer side, so the middle of the court stays clear
  const side = outer.length ? outer[Math.floor(rng() * outer.length)] : 0;
  const things = v === 0 && outer.length
    ? [...plant(ctx, ["small", "oak", "broadleaf"][Math.floor(rng() * 3)], -0.2, -0.24, 0.7, rng), ...tuft(ctx, 0.2, -0.3, rng)]
    : v === 1
    ? [...stump(0.22, -0.24, rng), ...tuft(ctx, -0.22, -0.3, rng), ...tuft(ctx, -0.05, -0.34, rng), rock("stoneDark", 0.02, -0.26, 0.03, 0.06, 0.05, 0.045, rng)]
    : [];
  return [...prims, ...turned(things, side * Math.PI / 2)];
}

/** A tile of decoration (layer `worker`): the baskets, the drying rack or the log pile. In the middle of its tile. */
function decor(v: number, rng: Rng): Primitive[] {
  const out: Primitive[] = [box("trodden", 0.78, 0.78, 0.016, 0, 0, 0)];
  if (v === 0) {
    out.push(...basket(-0.18, -0.14, 0.15, 0.2, "straw"), ...basket(0.2, -0.02, 0.12, 0.16, "bark"), ...basket(-0.08, 0.22, 0.1, 0.13, "straw"));
    for (const [x, y, z] of [[-0.18, -0.14, 0.21], [0.2, -0.02, 0.17]]) for (let i = 0; i < 7; i++) out.push(rock(i % 3 ? "fruit" : "leaf", x + (rng() - 0.5) * 0.15, y + (rng() - 0.5) * 0.15, z + rng() * 0.02, 0.038, 0.038, 0.034, rng, 0.08));
  } else if (v === 1) {
    out.push(...dryingRack(0, -0.1, ["hideC", "pelt", "hide"]), ...basket(0.22, 0.2, 0.09, 0.12, "straw"), rock("stone", -0.22, 0.22, 0.04, 0.09, 0.075, 0.06, rng));
  } else {
    out.push(...woodStack(-0.14, -0.08), ...woodStack(0.14, -0.08), cyl("bark", 0.09, 0.11, 0.06, 0.24, 0, 8, 0.08), cyl("cut", 0.085, 0.015, 0.06, 0.24, 0.11, 8));
    out.push(rod([0.07, 0.24, 0.13], [-0.1, 0.3, 0.36], 0.016, 0.014, "polePale", 5), box("flint", 0.1, 0.05, 0.08, 0.06, 0.24, 0.11));
  }
  return turned(out, Math.floor(rng() * 4) * Math.PI / 2);
}

/** Where a camp's sleeper lies (the depot's kits): a small tent over a sleeping hide, a stool, a tool and a basket. */
export function sleeper(rng: Rng): Primitive[] {
  const hide = ["hideC", "pelt", "hide", "peltB"][Math.floor(rng() * 4)];
  const out: Primitive[] = [box("trodden", 0.78, 0.78, 0.016, 0, 0, 0)];
  const w = 0.17, h = 0.4;
  const tent: Primitive[] = [];
  for (const s of [-1, 1]) {
    tent.push({ shape: "box", role: hide, size: [Math.hypot(w, h), 0.4, 0.035], pos: [s * w / 2, 0, h / 2 - 0.02], rot: [0, s * Math.atan2(h, w), 0] });
    for (const y of [-0.21, 0.21]) tent.push(rod([s * (w + 0.02), y, 0], [-s * 0.05, y, h + 0.1], 0.016, 0.012, "polePale", 5));
  }
  tent.push(rod([0, -0.23, h], [0, 0.23, h], 0.018, 0.018, "pole", 5));
  out.push(...moved(tent, -0.16, -0.1));
  // the sleeping hide, rolled at its head
  out.push(box("fur", 0.18, 0.36, 0.025, 0.14, -0.12, 0.016), rod([0.05, -0.29, 0.07], [0.23, -0.29, 0.07], 0.045, 0.045, "hideC", 7));
  // the stool, the basket, the tool
  out.push(cyl("bark", 0.07, 0.11, 0.2, 0.2, 0, 8, 0.065), cyl("cut", 0.072, 0.02, 0.2, 0.2, 0.11, 8));
  out.push(...basket(-0.2, 0.24, 0.085, 0.12, "straw"));
  out.push(rod([0.01, 0.3, 0.02], [-0.02, 0.19, 0.42], 0.014, 0.012, "polePale", 5), box("flint", 0.11, 0.045, 0.07, -0.02, 0.19, 0.37));
  return turned(out, Math.floor(rng() * 4) * Math.PI / 2);
}

function generate(params: ParamTree, shape: TileShape, ctx: KitContext): Primitive[] {
  const rng = subRng(ctx.seed, "harvest");
  const kind = String(params.kind ?? "camp") as Kind;
  const sides = shape.sides;
  const out = sides.map((s) => s === "out" || s === "door");
  if (kind === "yard") return yardGround(rng, ctx, out, shape);
  if (kind === "worker") return decor(lookOf(ctx.seed), rng);
  if (kind === "camp" || !THINGS[kind]) {
    const door = Math.max(0, sides.indexOf("door"));
    return [...ground({ ground: "trodden", speck: "stoneDark" } as Things, out, rng), ...camp(rng, door)];
  }
  const t = THINGS[kind];
  const outer = [0, 1, 2, 3].filter((s) => out[s]);
  const prims = ground(t, out, rng);
  const q = (s: number) => s * Math.PI / 2;
  // alone: a lean-to and its things on the north side; a corner and a wall: one now and then
  const chance = outer.length === 4 ? 1 : outer.length === 2 ? 0.4 : outer.length === 1 ? 0.12 : 0;
  const roofed = rng() < chance ? outer[Math.floor(rng() * outer.length)] : -1;
  const roofSide = outer.length === 4 ? 0 : roofed;

  if (outer.length === 4) {
    prims.push(...t.edge(rng), ...moved(t.heart(rng), 0, 0.14), ...leanTo(t.roof, -0.42, 0.42, rng));
    return prims;
  }
  // an edge here and there, so a large part never reads as a pen: a corner keeps one side, a wall one time in two
  const busy = outer.length === 1 ? (rng() < 0.5 ? outer[0] : -1) : outer[Math.floor(rng() * outer.length)];
  for (const s of outer) {
    // the tall things (racks, frames) only now and then
    const things = t.low && (s !== busy || rng() < 0.5) ? t.low : t.edge;
    if (s === busy || (outer.length === 3 && rng() < 0.4)) prims.push(...turned(things(rng), q(s)));
  }
  if (roofSide >= 0) prims.push(...turned(leanTo(t.roof, -0.46, 0.46, rng), q(roofSide)));
  // the middle, away from the outer sides
  const away = outer.reduce<[number, number]>((a, s) => [a[0] - [0, 1, 0, -1][s] * 0.12, a[1] - [-1, 0, 1, 0][s] * 0.12], [0, 0]);
  if (outer.length < 3 && (outer.length === 2 || rng() < 0.65)) prims.push(...moved(turned(t.heart(rng), q(Math.floor(rng() * 4))), away[0], away[1]));
  return prims;
}

export const harvest: BuildingArchetype = {
  id: "harvest",
  label: "Harvest camp (age 1): a work place of one kind, or the camp's tent",
  defaults: { kind: "camp", items: "", shade: { faceJitter: 0.05, heightAO: 0.16 } },
  palette: {
    bark: "#6b4f36", cut: "#c9a46a", ring: "#a9804e", pole: "#5e4630", polePale: "#8a6a48", rope: "#c9ad7c", flint: "#5d6166", iron: "#6f757c", dark: "#1d1510",
    wicker: "#9a7544", wickerDark: "#735431", straw: "#c2a04c", strawB: "#a6873c", thatch: "#a48a4e", thatchB: "#8b7340", flower: "#d8cf8a",
    hide: "#a37a52", hideB: "#8a6240", hideC: "#b8926a", hideSpot: "#8a6240", pelt: "#c6b190", peltB: "#a98a68", fur: "#6e5440", furB: "#5b4534",
    stone: "#8a857a", stoneHi: "#aaa596", stoneDark: "#6d685e", block: "#9d998e", blockB: "#85817a", blockHi: "#bdb9ac",
    meat: "#9c3f2c", fat: "#d9b9a0", bone: "#e6dcc3", ash: "#3a3430", fire: "#ff8a2a", flame: "#ffd76a",
    root: "#c4702c", rootB: "#a4512f", leaf: "#5d7a34", leafB: "#77913f", dirt: "#4f3826",
    sawdust: "#b79a6c", retting: "#8b93a3", mulch: "#6c7f46", linen: "#cdbd8a", linenB: "#b4a672", bloom: "#6f86d8", stem: "#77913f", pane: "#b9d6d6", can: "#7d93a0", gravel: "#9a958a", litter: "#a8935c", soil: "#76553a", trodden: "#866e4a",
  },
  materials: {
    bark: "bark", pole: "bark", polePale: "wood", cut: "wood", ring: "wood", rope: "twine", wicker: "wood", wickerDark: "wood", flint: "rock", iron: "metal",
    hide: "hide", hideB: "hide", hideC: "hide", hideSpot: "hide", pelt: "hide", peltB: "hide", fur: "hide", furB: "hide", bone: "bone",
    stone: "rock", stoneHi: "rock", stoneDark: "rock", block: "rock", blockB: "rock", blockHi: "rock", ash: "rock", fire: "fire", flame: "fire",
    dirt: "soil", sawdust: "soil", gravel: "soil", litter: "soil", soil: "soil", trodden: "soil", retting: "soil", mulch: "soil", can: "metal", linen: "twine", linenB: "twine",
  },
  generate,
};
