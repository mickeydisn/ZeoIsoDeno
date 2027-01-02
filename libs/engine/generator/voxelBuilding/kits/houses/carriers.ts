/**
 * The posts of those who carry, as houses two tiles wide (slimHouse.ts, their 8 tiles in blockCells.ts), in the spirit of
 * the trading post (tradePosts.ts): a gable end with its hoist, stalls under striped awnings, goods in every bay and a
 * giant emblem over the roof.
 *   orecart  the loading quay of the mines (age 3): cut stone, props of oak, blue slate and copper, ore, a winch, wagonnets
 *   haycart  the cart shed of the harvest camp (age 3): timber frame, golden thatch, bales, baskets, a great hay cart
 *   relay    the porters' relay of the storage of age 2: boards, grey slate and gold paint, crates, bales, back baskets
 * One archetype (`carriers`), the post by `params.kind`; all albums. Pure.
 */
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import { turnPrim } from "../../model/parts.ts";
import { albumCell, SLIM_CELL_COUNT, slimShape } from "./blockCells.ts";
import { rod } from "../camp/camp.ts";
import { craft2, lookOf } from "../crafts/craft.ts";
import type { BuildingArchetype } from "../kit.ts";
import { beam, box, cyl, type Rng } from "../drawing/hameauOutils.ts";
import { wheel } from "../forged/forgedParts.ts";
import { rock } from "../camp/camp.ts";
import { bar, plate, roundel } from "./slimParts.ts";
import { awning, GROUP_PALETTE, slimCell, type SlimTrade } from "./slimHouse.ts";
import { ragged, fringe, type RoofGroup } from "./slimRoofs.ts";
import { cask, crate, roll, sackOf, sized, tiles } from "../stores/trades/goods.ts";

export type CarrierKind = "orecart" | "haycart" | "relay";

// ---------- shared small things ----------

/** A wheel of a cart seen from the front: dark rim, pale spokes, hub. */
const cartWheel = (x: number, y: number, z: number, r: number): Primitive[] => [...wheel(x, y, z + r, r - 0.025, "cwRim", "cwSpoke", { thick: 0.03, spokes: 8 }), rod([x, y - 0.05, z + r], [x, y + 0.04, z + r], 0.04, 0.04, "cwIron", 8)];

/** A striped flag on its mast, over a ridge: seen from afar. */
const pennant = (x: number, y: number, h: number, a: string, b: string): Primitive[] => [
  box("cwPost", 0.05, 0.05, h, x, y, 0), rock("cwGold", x, y, h + 0.04, 0.045, 0.045, 0.045, () => 0.5, 0, 0),
  plate(a, 0.035, [[0, h - 0.02], [0.4, h - 0.1], [0, h - 0.18]].map(([u, v]) => [u + x + 0.02, v] as const), y), plate(b, 0.035, [[0, h - 0.18], [0.32, h - 0.23], [0, h - 0.3]].map(([u, v]) => [u + x + 0.02, v] as const), y),
];

/** A lantern on a bracket, out of a wall along N. */
const lamp = (x: number, z: number): Primitive[] => [box("cwPost", 0.035, 0.14, 0.035, x, -0.56, z), box("cwIron", 0.1, 0.1, 0.025, x, -0.62, z - 0.03), box("cwLit", 0.075, 0.075, 0.1, x, -0.62, z - 0.13), box("cwIron", 0.09, 0.09, 0.02, x, -0.62, z - 0.15)];

/** A back basket full: the porter's hotte, its two straps. */
const hotte = (x: number, y: number, z: number, k: number, load: string): Primitive[] => [
  { shape: "lathe", sides: 8, role: "cwWicker", pos: [x, y, z], profile: [[0.07 * k, 0], [0.14 * k, 0.3 * k]] },
  cyl("cwWickerD", 0.15 * k, 0.035 * k, x, y, z + 0.27 * k, 8), cyl("cwWickerD", 0.105 * k, 0.028 * k, x, y, z + 0.11 * k, 8),
  ...[[0, 0], [0.06, 0.03], [-0.06, -0.02], [0.01, -0.06]].map(([a, b], i) => rock(load, x + a * k, y + b * k, z + (0.33 + (i ? 0 : 0.05)) * k, 0.07 * k, 0.07 * k, 0.06 * k, () => (i * 0.31 + 0.2) % 1, 0.15, 0)),
];

/** A basket of fruit or roots. */
const basket = (x: number, y: number, z: number, fruit: string): Primitive[] => [
  cyl("cwWicker", 0.085, 0.13, x, y, z, 10, 0.115), cyl("cwWickerD", 0.12, 0.026, x, y, z + 0.11, 10),
  ...[0, 1, 2, 3, 4].map((i) => rock(fruit, x + (i ? Math.cos(i * 1.57) * 0.06 : 0), y + (i ? Math.sin(i * 1.57) * 0.06 : 0), z + (i ? 0.15 : 0.19), 0.045, 0.045, 0.042, () => 0.5, 0, 0)),
];

/** A tied bale in its sacking, a band of cloth. */
const bale = (x: number, y: number, z: number, w: number, d: number, h: number, band: string): Primitive[] => [
  box("cwJute", w, d, h, x, y, z), box(band, w * 0.3, d + 0.014, h + 0.012, x, y, z - 0.004), ...[-0.33, 0.33].map((k) => box("cwRope", 0.022, d + 0.026, h + 0.024, x + k * w, y, z - 0.008)),
];

/** A sheaf of corn standing: its waist tied, its ears spread. */
const sheafUp = (x: number, y: number, z: number, k = 1): Primitive[] => [
  cyl("cwStraw", 0.085 * k, 0.17 * k, x, y, z, 8, 0.045 * k), cyl("cwTie", 0.052 * k, 0.035 * k, x, y, z + 0.16 * k, 8), cyl("cwStrawB", 0.045 * k, 0.15 * k, x, y, z + 0.19 * k, 8, 0.11 * k),
  ...[0, 1, 2, 3, 4].map((i) => rock("cwEar", x + (i ? Math.cos(i * 1.57) * 0.065 * k : 0), y + (i ? Math.sin(i * 1.57) * 0.065 * k : 0), z + (0.36 + (i ? 0 : 0.03)) * k, 0.038 * k, 0.038 * k, 0.055 * k, () => 0.5, 0, 0)),
];
/** A roll of hay lying along y, its end rolled. */
const hayRoll = (x: number, y: number, z: number, r: number, l: number): Primitive[] => [rod([x, y - l / 2, z + r], [x, y + l / 2, z + r], r, r, "cwStraw", 10), rod([x, y - l / 2 - 0.008, z + r], [x, y - l / 2, z + r], r * 0.62, r * 0.62, "cwStrawB", 10), rod([x, y - l / 2 - 0.012, z + r], [x, y - l / 2, z + r], r * 0.25, r * 0.25, "cwTie", 8), ...[-0.22, 0.22].map((k) => rod([x, y + k * l - 0.012, z + r], [x, y + k * l + 0.012, z + r], r + 0.006, r + 0.006, "cwTie", 10))];

/** Lumps of ore heaped. */
const ore = (x: number, y: number, z: number, roles: readonly string[], rx: number, n: number, size: number, rng: Rng): Primitive[] =>
  Array.from({ length: n }, (_, i) => {
    const r = Math.sqrt((i + 0.5) / n), a = i * 2.399, k = size * (0.85 + 0.4 * rng());
    return rock(roles[i % roles.length], x + Math.cos(a) * r * rx, y + Math.sin(a) * r * rx * 0.7, z + (1 - r * r) * size * 1.3 + k * 0.4, k * 1.1, k, k * 0.85, rng, 0.2, 0);
  });
const COPPER = ["cwCu", "cwCuHi", "cwCuD"], IRON = ["cwFe", "cwFeHi", "cwFeD"];

/** A mine wagonet on its rails, seen from the side, heaped. */
function wagonet(x: number, y: number, z: number, roles: readonly string[], rng: Rng): Primitive[] {
  const tub: Primitive = { shape: "hull", role: "cwTub", pos: [x, y, z + 0.08], planes: [[0, 0, 1, 0.2], [0, 0, -1, 0], [1, 0, -0.45, 0.15], [-1, 0, -0.45, 0.15], [0, 1, -0.25, 0.085], [0, -1, -0.25, 0.085]] };
  return [
    ...[-0.075, 0.075].map((d) => box("cwIron", 0.62, 0.02, 0.02, x, y + d, z)),
    tub, box("cwRust", 0.5, 0.29, 0.035, x, y, z + 0.27), box("cwPit", 0.42, 0.22, 0.01, x, y, z + 0.306),
    ...[-0.13, 0.13].flatMap((a) => [roundel("cwIron", 0.04, x + a, z + 0.075, 0.075, y - 0.13), roundel("cwCuHi", 0.045, x + a, z + 0.075, 0.025, y - 0.135)]),
    ...ore(x, y, z + 0.25, roles, 0.17, 11, 0.065, rng),
  ];
}

/** A two-wheeled hand cart seen from the side, its shafts to the left; `load`: from the floor of its bed. */
function handCart(x: number, y: number, load: (z: number) => Primitive[]): Primitive[] {
  const z = 0.24;
  return [
    box("cwPlank", 0.54, 0.24, 0.035, x, y, z - 0.035), box("cwPlankD", 0.56, 0.03, 0.1, x, y - 0.12, z), box("cwPlankD", 0.56, 0.03, 0.1, x, y + 0.12, z),
    beam("cwPlankD", [x - 0.27, y - 0.09, z - 0.02], [x - 0.47, y - 0.09, 0.09], 0.035),
    ...cartWheel(x + 0.05, y - 0.16, 0.01, 0.17), ...load(z),
  ];
}

// ---------- the mines: the loading quay ----------

const STONE = ["cwStoneA", "cwStoneB", "cwStoneC"];
/** Courses of cut stone along N up to `h`, their face at y. */
const ashlar = (h: number, y = -0.46): Primitive[] => {
  const rows = Math.max(1, Math.round(h / 0.14)), rh = h / rows, out: Primitive[] = [box("cwStoneC", 1, 0.07, h, 0, y + 0.03, 0)];
  for (let r = 0; r < rows; r++) for (let i = 0; i < 4; i++) {
    const a = Math.max(-0.5, -0.5 + (i - (r % 2) / 2) * 0.29), b = Math.min(0.5, -0.5 + (i + 1 - (r % 2) / 2) * 0.29);
    if (b - a > 0.05) out.push(box(STONE[(r * 2 + i) % 3], b - a - 0.016, 0.035, rh - 0.016, (a + b) / 2, y - 0.01, r * rh));
  }
  return out;
};
/** A frame of props: two oak posts, their braces, the cap beam with iron straps. */
const props = (h: number, y = -0.5): Primitive[] => [
  ...[-0.45, 0.45].flatMap((x) => [box("cwOak", 0.1, 0.1, h - 0.08, x, y, 0), box("cwStoneB", 0.17, 0.17, 0.08, x, y, 0)]),
  box("cwOakL", 1, 0.13, 0.1, 0, y, h - 0.1),
  ...[-1, 1].flatMap((s) => [beam("cwOakL", [s * 0.43, y - 0.015, h - 0.36], [s * 0.22, y - 0.015, h - 0.1], 0.065), box("cwIron", 0.03, 0.145, 0.11, s * 0.3, y, h - 0.105)]),
];

function quayOpen(h: number, i: number, rng: Rng): Primitive[] {
  const out: Primitive[] = [box("cwPit", 1, 0.03, h, 0, -0.26, 0), box("cwStoneC", 0.9, 0.3, 0.07, 0, -0.42, 0), ...props(h)];
  if (i % 3 === 0) out.push(...wagonet(0, -0.56, 0.06, COPPER, rng), ...[-0.2, 0.05, 0.24].flatMap((x, k) => ore(x, -0.36, 0.5 + k * 0.01, IRON, 0.1, 5, 0.06, rng)), box("cwPlank", 0.86, 0.22, 0.045, 0, -0.38, 0.47), ...lamp(0.2, h - 0.14));
  else if (i % 3 === 1) {
    // the winch: its drum, its crank, the bucket on its rope
    out.push(...[-0.26, 0.26].map((x) => box("cwOak", 0.07, 0.12, 0.5, x, -0.5, 0.07)), rod([-0.26, -0.5, 0.52], [0.26, -0.5, 0.52], 0.085, 0.085, "cwPlank", 10), ...[-0.16, -0.05, 0.06].map((x) => rod([x, -0.5, 0.52], [x + 0.06, -0.5, 0.52], 0.096, 0.096, "cwRope", 10)),
      ...wheel(0.36, -0.57, 0.52, 0.13, "cwIron", "cwIron", { thick: 0.022, spokes: 4 }), box("cwRope", 0.022, 0.022, 0.2, -0.05, -0.6, 0.26), cyl("cwPlank", 0.09, 0.16, -0.05, -0.6, 0.09, 10, 0.115), cyl("cwIron", 0.12, 0.025, -0.05, -0.6, 0.21, 10), ...ore(-0.05, -0.6, 0.21, COPPER, 0.07, 6, 0.045, rng));
  } else {
    // two bins of ore on the quay
    out.push(box("cwStoneA", 0.9, 0.32, 0.22, 0, -0.45, 0), box("cwPlank", 0.94, 0.36, 0.045, 0, -0.45, 0.22), box("cwOak", 0.045, 0.34, 0.14, 0, -0.45, 0.26), ...ore(-0.22, -0.45, 0.26, COPPER, 0.17, 14, 0.075, rng), ...ore(0.22, -0.45, 0.26, IRON, 0.17, 14, 0.075, rng), ...lamp(-0.2, h - 0.14),
      beam("cwPlank", [0.16, -0.56, h - 0.38], [0.36, -0.56, h - 0.16], 0.035), plate("cwSteel", 0.04, [[0.06, h - 0.42], [0.2, h - 0.34], [0.24, h - 0.42], [0.16, h - 0.5]], -0.57));
  }
  return out;
}

// ---------- the harvest camp: the cart shed ----------

/** A wall of timber framing on its stone foot, its cream fill and crosses. */
const colombage = (h: number): Primitive[] => [
  box("cwCream", 1, 0.07, h, 0, -0.43, 0), box("cwStoneB", 1, 0.1, 0.16, 0, -0.45, 0),
  ...[-0.47, 0, 0.47].map((x) => box("cwTimber", 0.07, 0.11, h, x, -0.45, 0)), ...[0.16, h * 0.55, h - 0.08].map((z) => box("cwTimber", 1, 0.11, 0.065, 0, -0.455, z)),
  ...[-1, 1].map((s) => bar("cwTimber", 0.03, [s * 0.43, h * 0.57], [s * 0.05, h - 0.09], 0.055, -0.5)),
];
const shedPosts = (h: number): Primitive[] => [...[-0.46, 0.46].flatMap((x) => [box("cwTimber", 0.11, 0.13, h, x, -0.48, 0), box("cwStoneB", 0.18, 0.2, 0.1, x, -0.48, 0)]), box("cwTimber", 1, 0.15, 0.11, 0, -0.48, h - 0.11), ...[-1, 1].map((s) => bar("cwTimberB", 0.09, [s * 0.44, h - 0.36], [s * 0.2, h - 0.1], 0.07, -0.49))];

function shedOpen(h: number, i: number): Primitive[] {
  const out: Primitive[] = [box("cwPit", 1, 0.03, h, 0, -0.24, 0), box("cwEarth", 0.96, 0.4, 0.03, 0, -0.46, 0), ...shedPosts(h), box("cwPlank", 0.86, 0.24, 0.045, 0, -0.39, h - 0.5), ...[-0.24, 0.02, 0.27].flatMap((x, k) => k === i % 3 ? sackOf(x, -0.39, h - 0.455, 0.62, "cwJute") : sheafUp(x, -0.39, h - 0.455, 0.78))];
  if (i % 3 === 0) {
    out.push(...handCart(0.02, -0.52, (z) => [...hayRoll(-0.14, -0.52, z, 0.1, 0.24), ...hayRoll(0.08, -0.52, z, 0.1, 0.24), ...hayRoll(-0.03, -0.52, z + 0.16, 0.095, 0.22), ...sackOf(0.24, -0.52, z, 0.6, "cwJute")]), ...basket(0.35, -0.64, 0.02, "cwApple"));
  } else if (i % 3 === 1) {
    out.push(...[-0.2, 0.05].flatMap((x) => hayRoll(x, -0.45, 0.02, 0.13, 0.3)), ...hayRoll(-0.075, -0.45, 0.23, 0.13, 0.28), ...sheafUp(0.3, -0.52, 0.02, 1.1), ...basket(-0.28, -0.63, 0.02, "cwRoot"),
      beam("cwPlank", [0.14, -0.56, 0.02], [0.3, -0.5, h - 0.4], 0.03), ...[-0.045, 0, 0.045].map((d) => box("cwIron", 0.014, 0.014, 0.13, 0.3 + d, -0.5, h - 0.4)), box("cwIron", 0.11, 0.018, 0.018, 0.3, -0.5, h - 0.4));
  } else {
    out.push(...basket(-0.26, -0.56, 0.02, "cwApple"), ...basket(0.0, -0.58, 0.02, "cwLeaf"), ...basket(0.26, -0.56, 0.02, "cwRoot"), ...crate(-0.14, -0.4, 0.02, 0.26, 0.2, 0.3, "cwPlank", "cwPlankD"), ...crate(0.16, -0.4, 0.02, 0.26, 0.2, 0.24, "cwPlank", "cwPlankD"), ...basket(-0.14, -0.42, 0.32, "cwRoot"), ...basket(0.16, -0.42, 0.26, "cwApple"));
  }
  return out;
}

// ---------- the storage: the porters' relay ----------

const BOARDS = ["cwOakA", "cwOakB", "cwOakC"];
const upright = (h: number, y = -0.45): Primitive[] => Array.from({ length: 7 }, (_, i) => box(BOARDS[i % 3], 0.136, 0.06, h, -0.43 + i * 0.1433, y, 0));
const bayPosts = (h: number): Primitive[] => [...[-0.46, 0.46].map((x) => box("cwOakD", 0.1, 0.13, h, x, -0.47, 0)), box("cwOakD", 1, 0.14, 0.09, 0, -0.47, h - 0.09), box("cwGold", 1.0, 0.04, 0.035, 0, -0.55, h - 0.065), ...[-1, 1].map((s) => bar("cwOakC", 0.08, [s * 0.44, h - 0.3], [s * 0.24, h - 0.08], 0.06, -0.49))];

function relayOpen(h: number, i: number): Primitive[] {
  const out: Primitive[] = [box("cwPit", 1, 0.03, h, 0, -0.26, 0), box("cwStoneB", 0.96, 0.34, 0.035, 0, -0.45, 0), ...bayPosts(h), box("cwOakB", 0.86, 0.26, 0.045, 0, -0.4, 0.55)];
  const top = i % 2
    ? [-0.25, 0, 0.25].flatMap((x, k) => roll(x, -0.42, 0.595, 0.1, 0.24, ["cwRed", "cwBlue", "cwLinen"][k], "cwLinen"))
    : [...crate(-0.2, -0.42, 0.595, 0.3, 0.22, 0.2, "cwCrate", "cwCrateB"), ...bale(0.18, -0.42, 0.595, 0.3, 0.2, 0.16, "cwBlue")];
  const low = [
    () => [...hotte(-0.24, -0.55, 0.03, 1.15, "cwGrain"), ...hotte(0.06, -0.52, 0.03, 1.15, "cwClay"), ...sackOf(0.32, -0.54, 0.03, 0.8, "cwJute")],
    () => [...crate(-0.2, -0.47, 0.03, 0.34, 0.28, 0.3, "cwCrate", "cwCrateB"), ...crate(0.18, -0.47, 0.03, 0.32, 0.28, 0.24, "cwCrate", "cwCrateB"), ...crate(0.14, -0.47, 0.28, 0.22, 0.2, 0.18, "cwCrate", "cwCrateB"), ...cask(0.34, -0.66, 0.03, 0.09, 0.22, "cwCask")],
    () => [...bale(-0.19, -0.49, 0.03, 0.36, 0.26, 0.2, "cwRed"), ...bale(0.2, -0.49, 0.03, 0.34, 0.26, 0.2, "cwBlue"), ...bale(0.0, -0.49, 0.23, 0.36, 0.24, 0.18, "cwLinen")],
  ][i % 3]();
  return [...out, ...top, ...low];
}

// ---------- what is the same about the three ----------

/** A stall along N, in the way of the trading post: the counter, what lies on it, the striped awning. */
const counter = (h: number, a: string, b: string, goods: Primitive[]): Primitive[] => [
  box("cwPit", 0.82, 0.02, 0.42, 0, -0.48, 0.36), box("cwOakD", 0.88, 0.2, 0.34, 0, -0.55, 0), ...[-0.29, 0, 0.29].map((x) => box("cwGoldD", 0.23, 0.02, 0.22, x, -0.655, 0.06)), box("cwOakC", 0.94, 0.26, 0.045, 0, -0.56, 0.34),
  ...goods, ...awning([a, b]).map((p) => ({ ...p, pos: [p.pos![0], p.pos![1], p.pos![2] + Math.min(0.12, h - 1)] as [number, number, number] })),
];
/** A trade's stall in its straight walls, and the same on the side of its closing end: a house alone shows one too. */
function stalls(h: number, a: string, b: string, wall: () => Primitive[], goods: () => Primitive[]): Pick<SlimTrade, "stall" | "top"> {
  return {
    stall: () => [...wall(), ...counter(h, a, b, goods())],
    top: (cell) => cell === 3 ? counter(h, a, b, goods()).map((p) => turnPrim(p, 1)) : [],
  };
}

/** A gable's front: the hoist beam, what hangs from it, the dark hatch and its shutters; two boxes of goods under the eave. */
function gableFront(z: number, tail: boolean, o: { wood: string; shutter: string; trim: string; hung: Primitive[]; inside: Primitive[]; sign: Primitive[] }): Primitive[] {
  const y = -0.53, out: Primitive[] = [
    box(o.wood, 2.14, 0.14, 0.1, 0, -0.5, z - 0.08), box(o.trim, 2.14, 0.035, 0.03, 0, -0.575, z - 0.045),
    box(o.trim, 0.56, 0.06, 0.52, 0, y, z + 0.02), box("cwPit", 0.44, 0.065, 0.44, 0, y - 0.004, z + 0.05), ...o.inside.map((p) => p),
    ...[-1, 1].map((s) => box(o.shutter, 0.2, 0.05, 0.46, s * 0.39, y - 0.02, z + 0.04)), ...[-1, 1].map((s) => bar(o.trim, 0.03, [s * 0.3, z + 0.06], [s * 0.48, z + 0.48], 0.035, y - 0.055)),
    ...[-0.74, 0.74].map((x) => box(o.wood, 0.06, 0.07, 0.3, x, -0.5, z + 0.02)),
  ];
  if (!tail) out.push(box(o.wood, 0.1, 0.46, 0.09, 0, -0.7, z + 0.62), box("cwRope", 0.024, 0.024, 0.5, 0, -0.86, z + 0.14), ...o.hung);
  else out.push(...o.sign);
  return out;
}

// ---------- the three trades ----------

const Z = (group: RoofGroup) => (group === "relay2" ? 1.38 : 1.5);
const H3 = Z("carry3") - 0.14, H2 = Z("relay2") - 0.14;

/** A tip: a turret on the ridge that bears the emblem. */
const turret = (wall: string, trim: string, roofRole: string): Primitive[] => [
  box(wall, 0.42, 0.42, 0.42, 0, 0, -0.32), box(trim, 0.5, 0.5, 0.07, 0, 0, 0.08), ...[-1, 1].map((s) => box("cwPit", 0.14, 0.02, 0.16, s * 0.09, -0.215, -0.14)), box(roofRole, 0.46, 0.46, 0.035, 0, 0, 0.15),
];

const ORECART: SlimTrade = {
  kind: "orecart", roof: "carry3", end: "gable", awning: ["cwRust", "cwLinen"], works: () => [], emblem: () => [], corner: () => [box("cwStoneA", 0.2, 0.2, H3, -0.45, -0.45, 0), box("cwStoneB", 0.26, 0.26, 0.14, -0.45, -0.45, 0), box("cwStoneB", 0.24, 0.24, 0.07, -0.45, -0.45, H3 * 0.55)],
  look: {
    base: "cwSlateD",
    cover: (t) => tiles(t, 6, 8, (u, k) => k === 0 ? "cwCuRoof" : k === 7 ? "cwSlateD" : ["cwSlateA", "cwSlateB", "cwSlateC", "cwSlateA"][(u * 3 + k * 5 + ((u * k) % 3)) % 4]),
    trim: { band: "cwOak", gutter: "cwCuRoof", ridge: "cwCuRoofD", thick: 0.055 },
    gable: { role: "cwOakB", y: -0.48 },
  },
  open: (rng) => quayOpen(H3, Math.floor(rng() * 3), rng),
  wall: (how, rng) => how === "door" ? [
    ...ashlar(H3), ...props(H3, -0.52), box("cwPit", 0.62, 0.02, 0.86, 0, -0.485, 0), ...[-1, 1].flatMap((s) => [box("cwPlankD", 0.28, 0.04, 0.82, s * 0.16, -0.5, 0.01), box("cwIron", 0.28, 0.02, 0.05, s * 0.16, -0.53, 0.18), box("cwIron", 0.28, 0.02, 0.05, s * 0.16, -0.53, 0.62)]),
    roundel("cwCuHi", 0.04, 0, 0.99, 0.09, -0.56), bar("cwIron", 0.02, [-0.06, 0.93], [0.06, 1.06], 0.025, -0.59), bar("cwIron", 0.02, [0.06, 0.93], [-0.06, 1.06], 0.025, -0.59), ...lamp(-0.34, 0.9), box("cwStoneB", 0.6, 0.18, 0.05, 0, -0.62, 0),
  ] : how === "window" ? quayOpen(H3, 1 + Math.floor(rng() * 2), rng) : [
    ...ashlar(H3), ...props(H3, -0.5), box("cwOak", 0.36, 0.05, 0.32, 0, -0.5, 0.56), box("cwLit", 0.28, 0.03, 0.24, 0, -0.52, 0.6), box("cwOak", 0.025, 0.02, 0.24, 0, -0.54, 0.6), ...ore(-0.14, -0.6, 0, COPPER, 0.17, 10, 0.07, rng), ...cask(0.24, -0.6, 0, 0.11, 0.3, "cwPlank", "cwIron"),
  ],
  ...stalls(H3, "cwRust", "cwLinen", () => [...ashlar(H3), ...props(H3, -0.5)], () => [...ore(-0.24, -0.58, 0.38, COPPER, 0.13, 9, 0.06, () => 0.5), ...ore(0.08, -0.58, 0.38, IRON, 0.12, 8, 0.055, () => 0.4), box("cwIron", 0.11, 0.11, 0.13, 0.33, -0.57, 0.385), box("cwLit", 0.08, 0.08, 0.1, 0.33, -0.58, 0.4)]),
  front: (tail) => gableFront(H3 + 0.14, tail, {
    wood: "cwOak", shutter: "cwRustD", trim: "cwCuRoof",
    inside: [box("cwPlank", 0.4, 0.04, 0.05, 0, -0.57, H3 + 0.19), ...[-0.12, 0.02, 0.13].map((x, i) => roundel(["cwCu", "cwFe", "cwCuHi"][i], 0.05, x, H3 + 0.29, 0.075, -0.57)), ...[-0.06, 0.08].map((x, i) => roundel(["cwFeHi", "cwCu"][i], 0.05, x, H3 + 0.4, 0.07, -0.565))],
    hung: [box("cwPlank", 0.24, 0.2, 0.2, 0, -0.86, H3 - 0.06), box("cwIron", 0.26, 0.22, 0.04, 0, -0.86, H3 + 0.02), ...[-0.06, 0.06].map((x) => box("cwCu", 0.11, 0.11, 0.09, x, -0.86, H3 + 0.13))],
    sign: [plate("cwRustD", 0.06, [[-0.2, H3 + 0.9], [0.2, H3 + 0.9], [0.16, H3 + 0.62], [-0.16, H3 + 0.62]], -0.56), roundel("cwCuHi", 0.04, 0, H3 + 0.76, 0.09, -0.61)],
  }),
  // wagonets waiting on their rails at the corner
  feature: (rng) => [box("cwEarth", 0.22, 0.22, 0.02, -0.52, -0.52, 0), box("cwOak", 0.09, 0.09, 1.15, -0.55, -0.55, 0), beam("cwOakL", [-0.55, -0.55, 1.12], [-0.3, -0.62, 1.22], 0.075), box("cwRope", 0.022, 0.022, 0.4, -0.32, -0.615, 0.8), cyl("cwPlank", 0.07, 0.13, -0.32, -0.615, 0.67, 10, 0.09), ...ore(-0.32, -0.615, 0.76, COPPER, 0.05, 6, 0.035, rng), ...ore(-0.55, -0.4, 0, IRON, 0.08, 8, 0.055, rng)],
  tipAt: [0.5, 0.24],
  // the headframe: the great winding wheel between its two props, the ore bucket under it
  tip: () => {
    const out: Primitive[] = [...turret("cwStoneA", "cwOak", "cwPlank")];
    for (const y of [-0.17, 0.17]) for (const s of [-1, 1]) out.push(beam("cwOak", [s * 0.36, y, 0.14], [s * 0.04, y, 1.0], 0.085));
    out.push(box("cwOakL", 0.4, 0.46, 0.06, 0, 0, 0.56), ...wheel(0, 0, 1.0, 0.46, "cwRust", "cwOakL", { thick: 0.055, spokes: 8 }), rod([0, -0.23, 1.0], [0, 0.23, 1.0], 0.05, 0.05, "cwIron", 8));
    out.push(box("cwRope", 0.026, 0.026, 0.54, 0.46, 0, 0.46), cyl("cwPlank", 0.13, 0.22, 0.46, 0, 0.25, 10, 0.17), cyl("cwIron", 0.175, 0.035, 0.46, 0, 0.42, 10), ...ore(0.46, 0, 0.43, COPPER, 0.11, 8, 0.075, () => 0.5));
    return sized(out, 0.86, -0.25);
  },
};

const HAYCART: SlimTrade = {
  kind: "haycart", roof: "carry3", end: "gable", awning: ["cwLeaf", "cwLinen"], works: () => [], emblem: () => [], corner: () => [box("cwTimber", 0.17, 0.17, H3, -0.46, -0.46, 0), box("cwStoneB", 0.25, 0.25, 0.14, -0.46, -0.46, 0)],
  look: {
    base: "cwThatchD",
    cover: (t) => [...ragged(t, ["cwThatchD"], -0.03, 0.24, 0.05), ...ragged(t, ["cwThatch", "cwThatchL"], 0.3, 0.58, 0.035), ...ragged(t, ["cwThatchL", "cwThatch"], 0.66, 1, 0.03), ...fringe(t, ["cwThatchD", "cwThatchL"])],
    trim: { band: "cwTimber", gutter: "cwTimberB", ridge: "cwTile", thick: 0.085 },
    gable: { role: "cwCream", y: -0.47 },
  },
  open: (rng) => shedOpen(H3, Math.floor(rng() * 3)),
  wall: (how, rng) => how === "door" ? [
    ...colombage(H3), box("cwPit", 0.64, 0.02, 0.92, 0, -0.485, 0), ...[-1, 1].flatMap((s) => [box("cwGreen", 0.3, 0.04, 0.88, s * 0.17, -0.5, 0.01), bar("cwGreenD", 0.02, [s * 0.17 - 0.13, 0.08], [s * 0.17 + 0.13, 0.8], 0.05, -0.53), ...[0.06, 0.8].map((z) => box("cwGreenD", 0.3, 0.02, 0.06, s * 0.17, -0.525, z))]),
    box("cwTimber", 0.76, 0.14, 0.09, 0, -0.52, 0.92), ...sheafUp(-0.4, -0.62, 0, 1.15), ...basket(0.4, -0.64, 0, "cwRoot"),
  ] : how === "window" ? shedOpen(H3, 1 + Math.floor(rng() * 2)) : [
    ...colombage(H3), box("cwTimber", 0.36, 0.05, 0.3, -0.22, -0.5, 0.6), box("cwLit", 0.28, 0.03, 0.22, -0.22, -0.52, 0.64), box("cwTimber", 0.025, 0.02, 0.22, -0.22, -0.54, 0.64), ...cartWheel(0.22, -0.57, 0.02, 0.26), ...sheafUp(-0.3, -0.6, 0, 1.0),
  ],
  ...stalls(H3, "cwLeaf", "cwLinen", () => colombage(H3), () => [...basket(-0.3, -0.57, 0.385, "cwApple"), ...basket(-0.03, -0.57, 0.385, "cwRoot"), ...sheafUp(0.28, -0.56, 0.385, 0.8)]),
  front: (tail) => gableFront(H3 + 0.14, tail, {
    wood: "cwTimber", shutter: "cwGreen", trim: "cwTimberB",
    inside: [box("cwStraw", 0.4, 0.04, 0.2, 0, -0.57, H3 + 0.19), ...[-0.13, 0.02, 0.14].map((x, i) => plate("cwStrawB", 0.05, [[x - 0.08, H3 + 0.39], [x, H3 + 0.47 - (i % 2) * 0.04], [x + 0.08, H3 + 0.39]], -0.57)), box("cwStrawB", 0.26, 0.035, 0.09, 0.02, -0.565, H3 + 0.39), box("cwTie", 0.03, 0.04, 0.29, -0.08, -0.58, H3 + 0.19)],
    hung: [box("cwStraw", 0.3, 0.22, 0.2, 0, -0.86, H3 - 0.04), ...[-0.08, 0.08].map((x) => box("cwTie", 0.025, 0.23, 0.215, x, -0.86, H3 - 0.047))],
    sign: [roundel("cwTimberB", 0.06, 0, H3 + 0.78, 0.19, -0.56), roundel("cwCream", 0.04, 0, H3 + 0.78, 0.15, -0.59), ...[-0.5, 0, 0.5].map((a) => bar("cwEar", 0.03, [0, H3 + 0.66], [Math.sin(a) * 0.12, H3 + 0.9 - Math.abs(a) * 0.05], 0.045, -0.62)), bar("cwTie", 0.03, [-0.05, H3 + 0.72], [0.05, H3 + 0.72], 0.045, -0.63)],
  }),
  feature: () => [box("cwEarth", 0.2, 0.2, 0.02, -0.54, -0.54, 0), ...sheafUp(-0.55, -0.55, 0, 1.4)],
  tipAt: [0.5, 0.24],
  // the great cart, loaded high with hay, on the roof
  tip: () => {
    const z = 0.14, out: Primitive[] = [...turret("cwTimberB", "cwTimber", "cwPlank")];
    out.push(box("cwPlankD", 0.92, 0.52, 0.07, 0, 0, z + 0.2), ...[-1, 1].flatMap((s) => [box("cwGreen", 0.96, 0.05, 0.15, 0, s * 0.26, z + 0.27), box("cwPlank", 0.98, 0.055, 0.035, 0, s * 0.265, z + 0.42), ...cartWheel(s * 0.05, s * 0.34, z - 0.04, 0.3)]));
    out.push(beam("cwPlankD", [-0.46, -0.12, z + 0.23], [-0.72, -0.12, z + 0.08], 0.04), beam("cwPlankD", [-0.46, 0.12, z + 0.23], [-0.72, 0.12, z + 0.08], 0.04));
    for (const x of [-0.28, 0.02, 0.32]) out.push(...hayRoll(x, 0, z + 0.3, 0.16, 0.5));
    for (const x of [-0.13, 0.17]) out.push(...hayRoll(x, 0, z + 0.55, 0.155, 0.46));
    out.push(...sheafUp(0.02, 0, z + 0.8, 1.25));
    return sized(out, 0.84, -0.25);
  },
};

const RELAY: SlimTrade = {
  kind: "relay", roof: "relay2", end: "gable", awning: ["cwRed", "cwLinen"], works: () => [], emblem: () => [], corner: () => [box("cwOakD", 0.17, 0.17, H2, -0.46, -0.46, 0), box("cwStoneB", 0.25, 0.25, 0.12, -0.46, -0.46, 0), box("cwGold", 0.19, 0.19, 0.04, -0.46, -0.46, H2 - 0.2)],
  look: {
    base: "cwRoofD",
    cover: (t) => tiles(t, 6, 8, (u, k) => k === 0 ? "cwRoofD" : ["cwRoofA", "cwRoofB", "cwRoofC", "cwRoofA"][(u * 3 + k * 5 + ((u * k) % 3)) % 4]),
    trim: { band: "cwOakD", gutter: "cwGold", ridge: "cwGoldD", thick: 0.055 },
    gable: { role: "cwOakB", y: -0.48 },
  },
  open: (rng) => relayOpen(H2, Math.floor(rng() * 3)),
  wall: (how, rng) => how === "door" ? [
    ...upright(H2), ...bayPosts(H2), box("cwPit", 0.6, 0.02, 0.84, 0, -0.485, 0), ...[-1, 1].flatMap((s) => [box("cwGold", 0.28, 0.04, 0.82, s * 0.16, -0.5, 0.01), bar("cwGoldD", 0.02, [s * 0.16 - 0.12, 0.07], [s * 0.16 + 0.12, 0.76], 0.05, -0.53), ...[0.05, 0.76].map((z) => box("cwGoldD", 0.28, 0.02, 0.06, s * 0.16, -0.525, z))]),
    ...hotte(-0.39, -0.64, 0, 1.2, "cwGrain"), ...sackOf(0.39, -0.63, 0, 0.8, "cwJute"), box("cwStoneB", 0.6, 0.18, 0.05, 0, -0.62, 0),
  ] : how === "window" ? relayOpen(H2, 1 + Math.floor(rng() * 2)) : [
    ...upright(H2), ...bayPosts(H2),
    // the porters' yokes and baskets hung on the boards
    box("cwOakD", 0.78, 0.07, 0.05, 0, -0.5, 0.9), ...[-0.22, 0.2].flatMap((x) => [...hotte(x, -0.53, 0.46, 0.95, "cwJute"), box("cwRope", 0.02, 0.02, 0.1, x, -0.54, 0.8)]), ...bale(0, -0.57, 0, 0.42, 0.2, 0.18, "cwBlue"),
  ],
  ...stalls(H2, "cwRed", "cwLinen", () => [...upright(H2), ...bayPosts(H2)], () => [...bale(-0.27, -0.57, 0.385, 0.24, 0.17, 0.13, "cwBlue"), ...crate(0.02, -0.57, 0.385, 0.2, 0.16, 0.15, "cwCrate", "cwCrateB"), box("cwGold", 0.025, 0.025, 0.19, 0.3, -0.57, 0.385), box("cwGold", 0.26, 0.025, 0.025, 0.3, -0.57, 0.55), ...[-0.11, 0.11].map((d) => cyl("cwGoldD", 0.055, 0.02, 0.3 + d, -0.57, 0.46, 9))]),
  front: (tail) => gableFront(H2 + 0.14, tail, {
    wood: "cwOakD", shutter: "cwGold", trim: "cwGoldD",
    inside: [box("cwCrate", 0.18, 0.04, 0.18, -0.09, -0.57, H2 + 0.19), box("cwCrateB", 0.19, 0.045, 0.035, -0.09, -0.57, H2 + 0.26), box("cwJute", 0.17, 0.04, 0.24, 0.11, -0.57, H2 + 0.19), box("cwRed", 0.05, 0.045, 0.25, 0.11, -0.57, H2 + 0.19), box("cwBlue", 0.24, 0.035, 0.08, -0.05, -0.565, H2 + 0.38), box("cwLinen", 0.06, 0.04, 0.085, -0.05, -0.57, H2 + 0.378)],
    hung: [box("cwJute", 0.26, 0.22, 0.2, 0, -0.86, H2 - 0.04), box("cwRed", 0.08, 0.23, 0.215, 0, -0.86, H2 - 0.047), box("cwRope", 0.29, 0.02, 0.02, 0, -0.86, H2 + 0.15)],
    sign: [roundel("cwRed", 0.06, 0, H2 + 0.76, 0.17, -0.56), plate("cwGold", 0.04, [[-0.07, H2 + 0.82], [0.07, H2 + 0.82], [0.045, H2 + 0.66], [-0.045, H2 + 0.66]], -0.61), bar("cwGold", 0.03, [-0.11, H2 + 0.84], [0.11, H2 + 0.84], 0.03, -0.62)],
  }),
  // the platform scales at the corner
  feature: () => [
    box("cwStoneB", 0.24, 0.24, 0.05, -0.54, -0.54, 0), box("cwIron", 0.18, 0.18, 0.03, -0.54, -0.54, 0.05), ...bale(-0.54, -0.54, 0.08, 0.16, 0.14, 0.14, "cwRed"),
    box("cwOakD", 0.06, 0.06, 0.9, -0.58, -0.32, 0), beam("cwGold", [-0.58, -0.46, 0.92], [-0.58, -0.18, 0.86], 0.035), ...[-0.46, -0.18].flatMap((y, i) => [box("cwRope", 0.014, 0.014, 0.18, -0.58, y, 0.72 - i * 0.05), cyl("cwGoldD", 0.085, 0.025, -0.58, y, 0.7 - i * 0.05, 9)]),
  ],
  tipAt: [0.5, 0.24],
  // the giant back basket, overflowing with what the porters carry, its flag
  tip: () => {
    const out: Primitive[] = [...turret("cwOakB", "cwOakD", "cwOakC")];
    out.push({ shape: "lathe", sides: 10, role: "cwWicker", pos: [0, 0, 0.18], profile: [[0.17, 0], [0.36, 0.66]] });
    for (const [z, r] of [[0.19, 0.18], [0.46, 0.26], [0.8, 0.375]]) out.push(cyl("cwWickerD", r, 0.055, 0, 0, z, 10));
    for (const a of [0.3, 1.9, 3.5, 5.1]) out.push(rod([Math.cos(a) * 0.19, Math.sin(a) * 0.19, 0.2], [Math.cos(a) * 0.38, Math.sin(a) * 0.38, 0.84], 0.022, 0.022, "cwWickerD", 5));
    out.push(...crate(-0.14, 0.02, 0.82, 0.34, 0.32, 0.3, "cwCrate", "cwCrateB"), ...bale(0.16, -0.05, 0.84, 0.28, 0.28, 0.24, "cwBlue"), ...crate(-0.05, 0.02, 1.12, 0.24, 0.22, 0.2, "cwCrate", "cwCrateB"), rod([-0.04, -0.2, 1.14], [0.3, 0.16, 1.2], 0.09, 0.09, "cwRed", 10), rod([-0.052, -0.213, 1.139], [-0.04, -0.2, 1.14], 0.06, 0.06, "cwLinen", 10), ...sackOf(0.14, 0.1, 0.98, 0.7, "cwJute"));
    out.push(...pennant(0.05, 0.12, 1.75, "cwRed", "cwLinen"));
    return sized(out, 0.86, -0.25);
  },
};

export const CARRIER_TRADES: Readonly<Record<CarrierKind, SlimTrade>> = { orecart: ORECART, haycart: HAYCART, relay: RELAY };

const PALETTE: Record<string, string> = {
  cwPit: "#2b211b", cwRope: "#c9ab74", cwIron: "#3c4248", cwSteel: "#c6d0d8", cwGold: "#e6b23e", cwGoldD: "#a8741f", cwLit: "#ffd978", cwPost: "#6e5035", cwRim: "#6b4223", cwSpoke: "#c58e50",
  cwStoneA: "#b9b4a8", cwStoneB: "#a39e93", cwStoneC: "#cbc5b6", cwEarth: "#a98255",
  cwOak: "#5f3d22", cwOakL: "#8d5c34", cwOakA: "#b07a46", cwOakB: "#9c6838", cwOakC: "#c28c55", cwOakD: "#5f3d22", cwPlank: "#c8924f", cwPlankD: "#8a5a32",
  cwRust: "#c2562f", cwRustD: "#97401f", cwTub: "#4a5058", cwCu: "#c8763a", cwCuHi: "#eda05a", cwCuD: "#8f4f26", cwFe: "#6f87a0", cwFeHi: "#9ab4ca", cwFeD: "#4b5d72",
  cwSlateA: "#56697d", cwSlateB: "#4a5b6e", cwSlateC: "#687d91", cwSlateD: "#323e4b", cwCuRoof: "#c8763a", cwCuRoofD: "#8f4f26",
  cwRoofA: "#6f7f86", cwRoofB: "#5f6e76", cwRoofC: "#83939a", cwRoofD: "#3f4b52",
  cwCream: "#ecdcb4", cwTimber: "#4a3222", cwTimberB: "#7a5233", cwGreen: "#3f7355", cwGreenD: "#2e5a42", cwTile: "#b3532f",
  cwThatch: "#d9a93c", cwThatchL: "#ecc457", cwThatchD: "#a87b26", cwStraw: "#e8bd4a", cwStrawB: "#f4d575", cwTie: "#9a5a24", cwEar: "#f7cf4a",
  cwApple: "#c8432f", cwRoot: "#e07b28", cwLeaf: "#5f9a3c", cwWicker: "#c99650", cwWickerD: "#8f6430", cwGrain: "#f2c640", cwClay: "#c0683c",
  cwJute: "#d9c193", cwRed: "#c8432f", cwBlue: "#4a7196", cwLinen: "#f2e6c8", cwCrate: "#cf9a58", cwCrateB: "#8f5f30", cwCask: "#a06a3a",
};

export const carrierHouses: BuildingArchetype = {
  id: "carriers",
  label: "Posts of those who carry, two tiles wide: a tile of the house (kind)",
  defaults: { ...craft2.defaults, kind: "orecart", album: false, cell: -1 },
  palette: { ...craft2.palette, ...GROUP_PALETTE, ...PALETTE },
  materials: { ...craft2.materials },
  generate: (params, shape, ctx) => {
    const trade = CARRIER_TRADES[params.kind as CarrierKind] ?? ORECART, v = lookOf(ctx.seed);
    if (!params.album) return slimCell(trade, params.sign === true ? 0 : 4, shape, ctx.seed, v, params);
    return albumCell(params, shape, ctx, (i) => i < SLIM_CELL_COUNT ? slimCell(trade, i, slimShape(i, shape.layer), ctx.seed, v, params) : []);
  },
};
