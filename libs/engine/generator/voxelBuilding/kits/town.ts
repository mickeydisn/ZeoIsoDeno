/**
 * The "town" kit: the small things of a settlement, at the level of the player's buildings.
 * `piece`: well, stall, fence, gate, scarecrow, quay, nets, crane. x east, y south, z up, origin at the middle
 * of the footprint; everything stays inside it. Colours and materials are those of the "bourg" kit.
 */
import { subRng } from "../../../asset/voxelEnv/params.ts";
import type { Primitive } from "../../../asset/voxelEnv/types.ts";
import type { ParamTree, TileShape } from "../types.ts";
import type { BuildingArchetype, KitContext } from "./kit.ts";
import { bourg, tileRoof } from "./bourg.ts";
import { rock, rod } from "./camp.ts";
import { crate } from "./ageTools.ts";
import { barrel, beam, box, cyl, post, sack, type Rng } from "./hameauOutils.ts";

type Piece = (rng: Rng) => Primitive[];

/** A round kerb of dressed stones, two posts, a shingle roof, a windlass, its rope and a bucket. 1 x 1. */
const well: Piece = (rng) => {
  const out: Primitive[] = [cyl("river", 0.24, 0.05, 0, 0, 0.1, 12)];
  for (let k = 0; k < 3; k++) for (let i = 0; i < 11; i++) {
    const a = (i + k / 2) / 11 * Math.PI * 2;
    out.push(rock(["stone", "stoneDark", "stoneTop"][(i + k * 2) % 3], Math.cos(a) * 0.29, Math.sin(a) * 0.29, 0.05 + k * 0.095, 0.085, 0.085, 0.052, rng, 0.14, 0));
  }
  for (const x of [-0.34, 0.34]) out.push(post(x, 0, 0.92, 0.035, "log"));
  out.push(rod([-0.34, 0, 0.66], [0.34, 0, 0.66], 0.035, 0.035, "logB"), box("iron", 0.02, 0.1, 0.02, 0.39, 0.04, 0.66));
  out.push(beam("rope", [0.02, 0.03, 0.65], [0.02, 0.03, 0.38], 0.014), cyl("plank", 0.06, 0.1, 0.02, 0.03, 0.29, 8, 0.075), cyl("iron", 0.078, 0.014, 0.02, 0.03, 0.36, 8));
  out.push(...tileRoof(0, -0.05, 0.9, 0.82, 0.42, 0.2, 3, 3, "log").map((p) => p.role === "tileRidge" ? { ...p, role: "log" } : { ...p, role: p.role.startsWith("tile") ? (p.role === "tileB" ? "plankB" : "plank") : p.role }));
  return out;
};

/** A market stall: a plank counter with goods, four poles and a striped cloth roof. 2 x 1. */
const stall: Piece = (rng) => {
  const out: Primitive[] = [];
  for (const x of [-0.82, 0.82]) out.push(post(x, -0.3, 0.95, 0.03, "log"), post(x, 0.28, 0.72, 0.03, "log"));
  for (let i = 0; i < 8; i++) out.push(box(i % 2 ? "plaster" : "herbB", 0.225, 0.74, 0.03, -0.79 + i * 0.226, -0.01, 0.82, 0, 0.36));
  out.push(box("plankB", 1.6, 0.36, 0.06, 0, 0.14, 0.34), box("woodDark", 1.56, 0.04, 0.3, 0, 0.3, 0.04));
  for (let i = 0; i < 18; i++) out.push(rock(["cabbage", "bread", "fruit", "flour"][Math.floor(i / 5)], -0.68 + i * 0.08, 0.1 + rng() * 0.12, 0.44, 0.05, 0.05, 0.045, rng, 0.2, 0));
  out.push(...barrel(-0.68, -0.2, 0.3, 0.12), sack("flourB", 0.55, -0.2, 0, 0.17, rng), sack("flour", 0.75, -0.14, 0, 0.14, rng));
  return out;
};

/** One tile of fence along x: two leaning posts, two split rails. 1 x 1, on the middle line. */
const fence: Piece = (rng) => {
  const out: Primitive[] = [];
  for (const x of [-0.43, 0]) out.push(rod([x, 0, 0], [x + (rng() - 0.5) * 0.04, (rng() - 0.5) * 0.04, 0.42 + rng() * 0.06], 0.033, 0.028, "log", 5));
  for (const z of [0.18, 0.33]) out.push(rod([-0.48, 0, z + (rng() - 0.5) * 0.03], [0.48, 0, z + (rng() - 0.5) * 0.03], 0.02, 0.018, "logB", 5));
  return out;
};

/** A field gate, half open, between two thick posts. 1 x 1. */
const gate: Piece = () => {
  const out: Primitive[] = [post(-0.44, 0, 0.6, 0.05, "log"), post(0.44, 0, 0.6, 0.05, "log")];
  const end: [number, number] = [-0.44 + 0.78 * Math.cos(0.6), 0.78 * Math.sin(0.6) - 0.02];
  for (const z of [0.14, 0.27, 0.4]) out.push(beam("plank", [-0.42, 0, z], [end[0], end[1], z], 0.035));
  out.push(beam("plankB", [-0.42, 0, 0.14], [end[0], end[1], 0.4], 0.03), beam("plankB", [end[0], end[1], 0.08], [end[0], end[1], 0.46], 0.045));
  return out;
};

/** A scarecrow: a cross of sticks, a torn coat, a sack head and a straw hat. 1 x 1. */
const scarecrow: Piece = (rng) => [
  post(0, 0, 0.66, 0.025, "log"), beam("log", [-0.3, 0, 0.55], [0.3, 0, 0.55], 0.03),
  box("shutter", 0.22, 0.13, 0.26, 0, 0, 0.36), box("shutter", 0.18, 0.08, 0.09, -0.19, 0, 0.51), box("shutter", 0.18, 0.08, 0.09, 0.19, 0, 0.51),
  ...[-0.3, 0.3, -0.06, 0.06].map((x) => box("wheatEar", 0.04, 0.04, 0.1, x, 0, Math.abs(x) > 0.2 ? 0.45 : 0.28)),
  sack("flourB", 0, 0, 0.62, 0.14, rng), cyl("wheat", 0.17, 0.02, 0, 0, 0.75, 10), cyl("wheatB", 0.09, 0.09, 0, 0, 0.76, 8, 0.04),
];

/** A stretch of quay on piles: the deck at 0.24, worn boards across, mooring posts, a coil of rope. 2 x 2. */
const quay: Piece = (rng) => {
  const out: Primitive[] = [];
  for (const x of [-0.86, 0, 0.86]) for (const y of [-0.86, 0, 0.86]) out.push(cyl("logB", 0.075, 0.24, x, y, 0, 7));
  for (const y of [-0.7, 0.7]) out.push(box("woodDark", 1.98, 0.1, 0.07, 0, y, 0.16));
  for (let i = 0; i < 12; i++) out.push(box(["plank", "plankB", "plankPale"][Math.floor(rng() * 3)], 0.15, 1.96 - rng() * 0.04, 0.05, -0.907 + i * 0.165, 0, 0.23 + rng() * 0.008));
  for (const x of [-0.9, 0.9]) out.push(cyl("log", 0.07, 0.46, x, 0.88, 0, 7), cyl("rope", 0.082, 0.04, x, 0.88, 0.36, 8));
  out.push(cyl("rope", 0.13, 0.04, -0.55, 0.55, 0.28, 10), cyl("woodDark", 0.06, 0.045, -0.55, 0.55, 0.28, 8));
  return out;
};

/** A net drying on two poles, baskets of fish under it. 2 x 1. */
const nets: Piece = (rng) => {
  const out: Primitive[] = [post(-0.8, -0.1, 0.8, 0.035, "log"), post(0.8, -0.1, 0.8, 0.035, "log"), beam("logB", [-0.86, -0.1, 0.76], [0.86, -0.1, 0.76], 0.035)];
  const sag = (x: number) => 0.3 + 0.1 * (x / 0.75) ** 2;
  for (let i = 0; i <= 14; i++) {
    const x = -0.75 + i * 0.107;
    out.push(beam("rope", [x, -0.1, 0.75], [x + 0.03, 0.06, sag(x)], 0.01));
    if (i < 14) for (const t of [0.35, 0.7, 1]) out.push(beam("rope", [x, -0.1 + 0.16 * t, 0.75 - (0.75 - sag(x)) * t], [x + 0.107, -0.1 + 0.16 * t, 0.75 - (0.75 - sag(x + 0.107)) * t], 0.009));
    if (i % 2 === 0) out.push(rock("bread", x, 0.07, sag(x), 0.022, 0.022, 0.022, rng, 0.1, 0));
  }
  for (const [x, y] of [[-0.5, 0.25], [0.45, 0.22]]) {
    out.push(cyl("wheatB", 0.12, 0.15, x, y, 0, 9, 0.16), cyl("rope", 0.165, 0.025, x, y, 0.13, 9));
    for (let i = 0; i < 4; i++) out.push(rock("steel", x + (rng() - 0.5) * 0.16, y + (rng() - 0.5) * 0.12, 0.16, 0.08, 0.028, 0.022, rng, 0.1, 0));
  }
  return out;
};

/** A quay crane: a mast on a stone foot, a jib to the south, a rope and a crate hung from it. 2 x 2. */
const crane: Piece = (rng) => {
  const out: Primitive[] = [cyl("stoneDark", 0.32, 0.14, 0, -0.35, 0, 10, 0.27), post(0, -0.35, 1.5, 0.075, "log")];
  out.push(beam("logB", [0, -0.6, 0.9], [0, 0.75, 1.72], 0.09), beam("log", [0, -0.35, 0.75], [0, 0.22, 1.38], 0.05), beam("rope", [0, -0.35, 1.5], [0, 0.72, 1.7], 0.015));
  out.push(beam("rope", [0, 0.72, 1.7], [0, 0.72, 0.82], 0.016), box("plankB", 0.26, 0.26, 0.2, 0, 0.72, 0.56), box("woodDark", 0.28, 0.05, 0.21, 0, 0.72, 0.555));
  for (const x of [-0.14, 0.14]) out.push(beam("rope", [0, 0.72, 0.9], [x, 0.72, 0.75], 0.01));
  out.push(cyl("plank", 0.16, 0.14, 0, -0.5, 0.45, 10), box("plankB", 0.24, 0.24, 0.2, 0.55, -0.6, 0, 0.3), sack("flourB", -0.55, -0.55, 0, 0.18, rng));
  return out;
};

/** A plank crate with dark edges and two iron straps, its boards showing on the sides. */
const boxed = (x: number, y: number, z: number, s: number): Primitive[] => {
  const out: Primitive[] = [...crate(x, y, z, s), box("iron", s * 1.05, s * 0.09, s * 0.82, x, y - s * 0.24, z), box("iron", s * 1.05, s * 0.09, s * 0.82, x, y + s * 0.24, z)];
  for (const u of [-1, 1]) for (const v of [-1, 1]) out.push(box("woodDark", s * 0.12, s * 0.12, s * 0.82, x + u * s * 0.47, y + v * s * 0.47, z));
  return out;
};

/** The three loads a ship puts down: crates, sacks, barrels. About 0.35 of a tile. */
const load_crate: Piece = () => [...boxed(0, 0, 0, 0.32), ...boxed(0.04, -0.02, 0.26, 0.2)];
const load_sacks: Piece = (rng) => [sack("flourB", -0.09, 0, 0, 0.14, rng), sack("bread", 0.09, 0.05, 0, 0.13, rng), sack("flourB", 0.01, -0.03, 0.12, 0.12, rng)];
const load_cask: Piece = () => [...barrel(-0.09, 0, 0.32, 0.11), ...barrel(0.11, 0.05, 0.26, 0.09)];

const PIECES: Record<string, Piece> = { well, stall, fence, gate, scarecrow, quay, nets, crane, load_crate, load_sacks, load_cask };
export const TOWN_PIECES = Object.keys(PIECES);

export const town: BuildingArchetype = {
  id: "town",
  label: "Settlement: well, stall, fence, gate, scarecrow, quay, drying net, crane",
  defaults: { piece: "well", shade: { faceJitter: 0.05, heightAO: 0.16 } },
  palette: bourg.palette,
  materials: bourg.materials,
  generate(params: ParamTree, _shape: TileShape, ctx: KitContext): Primitive[] {
    return (PIECES[String(params.piece).replace("bourgade_", "")] ?? well)(subRng(ctx.seed, "town"));
  },
};
