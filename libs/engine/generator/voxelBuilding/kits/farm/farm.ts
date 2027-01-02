/**
 * The "farm2" kit: the parts of the farm of age 2 (the growing building grow_farm2), in the style of the age 2 workshops
 * (craftHouse.ts). The parameter `kind` names the part:
 * kitchen, smokehouse, henhouse, stable, nursery: cells of a timber house with their own roof tint; `sign` is the open corner.
 * goat, sheep: fenced pens. field: cultivated ground. grove: the bare ground of a tree plantation. `sign` adds the part's big object.
 * garden, reaper, worker, base: single tiles. yard and path are those of the workshops.
 */
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import { isOuter } from "../../model/edges.ts";
import { turnPrim } from "../../model/parts.ts";
import type { ParamTree, TileShape } from "../../types.ts";
import { rock, rod } from "../camp/camp.ts";
import { craft2, lookOf } from "../crafts/craft.ts";
import { bigLog, crate, houseCell, mug, openingFrame, pad, stool, vat, wellCanopy } from "../crafts/craftHouse.ts";
import { fence, goat, hay, hen, horse, scarecrow, sheep, stook, trough } from "./farmThings.ts";
import { beam, stack } from "../forged/forgedParts.ts";
import { barrel, box, cyl, grown, moved, sack, turned, type Rng } from "../drawing/hameauOutils.ts";
import { coldFrame, wateringCan } from "../harvest/harvest.ts";
import type { BuildingArchetype, KitContext } from "../kit.ts";

// ---------- shared small things ----------

const fish = (x: number, y: number, z: number, role = "fish"): Primitive[] => [
  box(role, 0.09, 0.04, 0.2, x, y, z), box("fishDark", 0.13, 0.03, 0.05, x, y, z - 0.04), box("rope", 0.015, 0.015, 0.07, x, y, z + 0.2),
];
const ham = (x: number, y: number, z: number): Primitive[] => [
  cyl("meat", 0.045, 0.18, x, y, z, 7, 0.085), cyl("fat", 0.05, 0.03, x, y, z + 0.17, 7), box("rope", 0.015, 0.015, 0.09, x, y, z + 0.19),
];
const fire = (x: number, y: number, z: number, s = 1): Primitive[] => [cyl("fire", 0.09 * s, 0.2 * s, x, y, z, 6, 0.01), cyl("flame", 0.05 * s, 0.17 * s, x + 0.02, y - 0.02, z, 5, 0.005)];
const cauldron = (x: number, y: number, z: number, s = 1): Primitive[] => [
  cyl("wIron", 0.13 * s, 0.2 * s, x, y, z, 12, 0.2 * s), cyl("wIronHi", 0.22 * s, 0.035, x, y, z + 0.2 * s, 12), cyl("stew", 0.19 * s, 0.012, x, y, z + 0.2 * s + 0.035, 12),
];
const pumpkin = (x: number, y: number, rng: Rng, s = 1): Primitive[] => [rock("pumpkin", x, y, 0.06 * s, 0.09 * s, 0.09 * s, 0.065 * s, rng, 0.1, 1), box("leaf", 0.025, 0.025, 0.05, x, y, 0.11 * s)];
const cabbage = (x: number, y: number, rng: Rng): Primitive[] => [rock("leafPale", x, y, 0.06, 0.075, 0.075, 0.055, rng, 0.18, 0), rock("leaf", x, y, 0.035, 0.1, 0.1, 0.025, rng, 0.3, 0)];
const carrot = (x: number, y: number, rng: Rng): Primitive[] => [box("pumpkin", 0.035, 0.035, 0.03, x, y, 0.03), rock("leaf", x, y, 0.11, 0.035, 0.035, 0.065, rng, 0.3, 0)];
const bloom = (x: number, y: number, role: string): Primitive[] => [box("stalk", 0.015, 0.015, 0.14, x, y, 0), box(role, 0.06, 0.06, 0.045, x, y, 0.13), box("flame", 0.022, 0.022, 0.02, x, y, 0.17)];

/** A row of `n` clay pots with their seedlings, round (x, y). */
const pots = (x: number, y: number, z: number, n: number, rng: Rng, k = 1): Primitive[] =>
  Array.from({ length: n }, (_, i) => x + (i - (n - 1) / 2) * (0.68 / Math.max(n - 1, 1)) * (n > 5 ? 1.25 : 1)).flatMap((px) => [
    cyl("clay", 0.032 * k, 0.07 * k, px, y, z, 7, 0.046 * k), rock(rng() < 0.5 ? "leaf" : "leafPale", px, y, z + 0.11 * k, 0.04 * k, 0.04 * k, (0.04 + rng() * 0.03) * k, rng, 0.3, 0),
  ]);

// ---------- the houses ----------

export interface House {
  /** In the wide opening (along N, in front of y = -0.46). */
  opening(rng: Rng): Primitive[];
  extra(rng: Rng): Primitive[];
  /** The open corner's big object, at (-, -), and the emblem over the roofs. */
  works(rng: Rng): Primitive[];
  emblem(): Primitive[];
}

/** An emblem stands in the middle of the block, on the roofs. */
const above = (prims: Primitive[]): Primitive[] => moved(prims, 0.5, 0.5);
const mast = (h: number): Primitive => box("post", 0.11, 0.11, h - 0.9, 0, 0, 0.9);

export const FARM2_HOUSES: Record<string, House> = {
  // the tree nursery's house: the potting shed, seedlings on shelves, the cold frames
  nursery: {
    opening: (rng) => [
      box("wSawn", 0.76, 0.2, 0.05, 0, -0.52, 0.28), ...[-0.34, 0.34].map((x) => box("wTimber", 0.05, 0.16, 0.28, x, -0.52, 0)),
      ...pots(0, -0.53, 0.33, 4, rng), box("wSawn", 0.8, 0.12, 0.035, 0, -0.5, 0.56), ...pots(0, -0.5, 0.595, 5, rng),
      rod([-0.26, -0.6, 0], [-0.3, -0.5, 0.56], 0.015, 0.015, "wSawn", 5), box("wIron", 0.09, 0.03, 0.11, -0.26, -0.61, 0.01),
      cyl("clay", 0.07, 0.12, 0.2, -0.62, 0, 8, 0.1), cyl("tilled", 0.085, 0.012, 0.2, -0.62, 0.12, 8),
    ],
    extra: (rng) => [...coldFrame(-0.18, -0.68, rng), ...wateringCan(0.18, -0.66)],
    works: (rng) => {
      const out: Primitive[] = [box("mulch", 1.04, 1.0, 0.025, -0.16, -0.14, 0)];
      // the lean-to seedling frame: stepped shelves under a thatched pent roof
      for (const x of [-0.66, 0.34]) out.push(box("woodDark", 0.08, 0.08, 1.2, x, 0.3, 0), box("woodDark", 0.08, 0.08, 0.86, x, -0.2, 0));
      for (let i = 0; i < 4; i++) out.push(box(i % 2 ? "roof_nursery" : "thatch", 0.29, 0.72, 0.06, -0.58 + i * 0.28, 0.05, 1.03, 0, 0.58));
      for (const [y, z] of [[-0.12, 0.24], [0.08, 0.48], [0.26, 0.72]]) out.push(box("wSawn", 1.04, 0.19, 0.045, -0.16, y, z), ...pots(-0.16, y, z + 0.045, 6, rng, 1.35));
      // the young tree in its great tub
      out.push(cyl("wTimber", 0.2, 0.3, -0.3, -0.5, 0, 10, 0.25), cyl("wIron", 0.235, 0.035, -0.3, -0.5, 0.1, 10), cyl("tilled", 0.22, 0.02, -0.3, -0.5, 0.3, 10));
      out.push(rod([-0.3, -0.5, 0.3], [-0.3, -0.5, 0.92], 0.045, 0.03, "woodDark", 5), rock("leaf", -0.3, -0.5, 1.12, 0.29, 0.29, 0.28, rng, 0.22, 1), rock("leafPale", -0.24, -0.57, 1.34, 0.17, 0.17, 0.14, rng, 0.25));
      out.push(...wateringCan(0.14, -0.52), cyl("clay", 0.08, 0.13, 0.34, -0.36, 0, 8, 0.11), cyl("clay", 0.08, 0.13, 0.34, -0.36, 0.1, 8, 0.11));
      return out;
    },
    // a sapling painted on a board, on its mast
    emblem: () => [mast(2.15), box("wSawn", 0.62, 0.07, 0.56, 0, 0, 1.75), box("woodDark", 0.68, 0.1, 0.05, 0, 0, 2.31), ...[-0.05, 0.05].flatMap((d) => [box("woodDark", 0.05, 0.02, 0.2, 0, d, 1.8), box("leaf", 0.36, 0.02, 0.18, 0, d, 1.97), box("leafPale", 0.2, 0.022, 0.12, 0, d, 2.13), box("clay", 0.18, 0.025, 0.06, 0, d, 1.78)])],
  },
  kitchen: {
    opening: () => [box("wStoneB", 0.6, 0.12, 0.3, 0, -0.44, 0), ...cauldron(0, -0.5, 0.3, 0.9), box("wPit", 0.22, 0.02, 0.16, 0, -0.51, 0.04), ...fire(0, -0.54, 0.02, 0.8), ...[-0.28, 0.28].flatMap((x) => ham(x, -0.52, 0.42))],
    extra: () => [box("wSawn", 0.62, 0.26, 0.05, 0, -0.66, 0.26), ...[-0.26, 0.26].map((x) => box("wTimber", 0.06, 0.22, 0.26, x, -0.66, 0)), cyl("bread", 0.09, 0.07, -0.16, -0.66, 0.31, 8, 0.05), cyl("bread", 0.09, 0.07, 0.04, -0.66, 0.31, 8, 0.05), ...mug(0.22, -0.66, 0.31)],
    works: (rng) => [
      // the great open hearth, the pot on its crane
      box("wStoneB", 1.0, 0.9, 0.22, -0.16, -0.16, 0), box("stonePale", 0.82, 0.72, 0.06, -0.16, -0.16, 0.22), box("wPit", 0.56, 0.5, 0.012, -0.16, -0.16, 0.28),
      ...[-0.3, -0.05].flatMap((x) => fire(x, -0.2, 0.28, 2.2)),
      ...[-0.68, 0.36].flatMap((x) => beam([x, -0.16, 0], [x, -0.16, 1.55], 0.075, "wTimber", false)), ...beam([-0.74, -0.16, 1.52], [0.42, -0.16, 1.52], 0.06, "wTimber", false),
      rod([-0.16, -0.16, 1.52], [-0.16, -0.16, 1.14], 0.025, 0.025, "wIron", 5), ...cauldron(-0.16, -0.16, 0.66, 1.9),
      box("wSawn", 0.3, 0.56, 0.07, 0.34, 0.24, 0.3), box("wTimber", 0.24, 0.5, 0.3, 0.34, 0.24, 0),
      cyl("bread", 0.12, 0.09, 0.34, 0.1, 0.37, 8, 0.07), cyl("bread", 0.12, 0.09, 0.34, 0.36, 0.37, 8, 0.07), ...pumpkin(-0.56, 0.28, rng, 1.8), ...pumpkin(-0.34, 0.4, rng, 1.3),
    ],
    emblem: () => stack(0, 0, 0.8, 1.6, 0.22, "kilnBrick", 5, "smoke"),
  },
  smokehouse: {
    opening: () => [box("sootWood", 0.86, 0.1, 0.72, 0, -0.44, 0), rod([-0.44, -0.54, 0.64], [0.44, -0.54, 0.64], 0.022, 0.022, "wTimber", 5), ...[-0.27, 0.02, 0.29].flatMap((x, i) => i === 1 ? ham(x, -0.54, 0.34) : fish(x, -0.54, 0.36))],
    extra: () => [...[-0.36, 0.36].map((x) => box("woodDark", 0.06, 0.06, 0.8, x, -0.64, 0)), box("wTimber", 0.82, 0.05, 0.05, 0, -0.64, 0.78), ...[-0.22, 0.02, 0.26].flatMap((x) => fish(x, -0.64, 0.48))],
    works: () => {
      // the rack of fish and meat over its smoking fire, under the blackened hood
      const out: Primitive[] = [];
      for (const [x, y] of [[-0.66, -0.66], [0.34, -0.66], [-0.66, 0.34], [0.34, 0.34]]) out.push(box("sootWood", 0.09, 0.09, 1.3, x, y, 0));
      out.push(box("soot", 1.14, 1.14, 0.09, -0.16, -0.16, 1.28), box("sootWood", 0.82, 0.82, 0.18, -0.16, -0.16, 1.37), box("soot", 0.48, 0.48, 0.22, -0.16, -0.16, 1.55));
      for (const [y, z] of [[-0.62, 1.12], [-0.3, 0.82]]) {
        out.push(rod([-0.68, y, z], [0.36, y, z], 0.028, 0.028, "wTimber", 6));
        [-0.5, -0.24, 0.02, 0.24].forEach((x, i) => out.push(...moved((i + (z > 1 ? 0 : 1)) % 2 ? ham(0, 0, z - 0.3) : fish(0, 0, z - 0.29), x, y)));
      }
      out.push(cyl("wStoneB", 0.26, 0.09, -0.16, 0, 0, 10), ...fire(-0.16, 0, 0.09, 1.5), ...[0, 1, 2].map((i) => cyl("smoke", 0.12 + i * 0.04, 0.12, -0.16, 0.05 * i, 0.38 + i * 0.18, 7, 0.07 + i * 0.04)));
      return out;
    },
    emblem: () => [...stack(0, 0, 0.8, 1.45, 0.3, "soot", 13, "smokeB"), box("post", 0.8, 0.06, 0.06, -0.5, 0, 1.95), ...moved(fish(0, 0, 0), -0.66, 0, 1.6), ...moved(fish(0, 0, 0), -0.38, 0, 1.6)],
  },
  henhouse: {
    opening: (rng) => [box("base", 0.86, 0.1, 0.34, 0, -0.44, 0), ...[-0.22, 0.22].flatMap((x) => [box("wPit", 0.26, 0.04, 0.24, x, -0.48, 0.4), box("hay", 0.28, 0.1, 0.06, x, -0.52, 0.34)]), ...hen(-0.22, -0.55, -Math.PI / 2, "henWhite", 0.4), rod([0.26, -0.72, 0], [0.26, -0.48, 0.34], 0.05, 0.05, "wSawn", 4), ...hen(0.02 + rng() * 0.05, -0.66, rng() * 6, "henRed")],
    extra: (rng) => [...hen(-0.2, -0.66, rng() * 6, "henRed"), ...hen(0.18, -0.68, rng() * 6, "henWhite"), ...hay(0.34, -0.62, 0.13, 0.16, rng)],
    works: (rng) => {
      // the nest boxes on their rack, hens in them and round them
      const out: Primitive[] = [box("woodDark", 1.02, 0.34, 0.1, -0.16, 0.2, 0.22), ...[-0.64, 0.32].map((x) => box("woodDark", 0.07, 0.3, 1.0, x, 0.2, 0))];
      for (const z of [0.32, 0.72]) {
        out.push(box("wSawn", 1.02, 0.36, 0.05, -0.16, 0.2, z - 0.05));
        for (const x of [-0.47, -0.16, 0.15]) out.push(box("hay", 0.25, 0.26, 0.08, x, 0.17, z), box("woodDark", 0.03, 0.36, 0.32, x + 0.155, 0.2, z));
      }
      out.push(box("roof_henhouse", 1.14, 0.5, 0.06, -0.16, 0.2, 1.06));
      for (const [x, z, c] of [[-0.47, 0.4, "henWhite"], [0.15, 0.8, "henRed"], [-0.16, 0.4, "henRed"]] as const) out.push(...moved(hen(0, 0, -Math.PI / 2, c), x, 0.06, z));
      for (const [x, y, c] of [[-0.45, -0.42, "henWhite"], [0.05, -0.55, "henRed"], [0.3, -0.24, "henWhite"]] as const) out.push(...hen(x, y, rng() * 6, c));
      out.push(cyl("wicker", 0.12, 0.1, -0.16, -0.24, 0, 10, 0.16), ...[[-0.05, 0], [0.05, 0.03], [0, -0.05]].map(([x, y]) => rock("egg", -0.16 + x, -0.24 + y, 0.13, 0.045, 0.045, 0.06, rng, 0.05)));
      return out;
    },
    // a weathercock, large on its mast
    emblem: () => [mast(2.2), box("post", 0.6, 0.05, 0.05, 0, 0, 2.08), ...moved(turned(grown(hen(0, 0, 0, "henRed"), 2.8), -Math.PI * 0.25), 0, 0, 2.2)],
  },
  stable: {
    opening: (rng) => [box("base", 0.86, 0.1, 0.34, 0, -0.44, 0), box("wTimber", 0.84, 0.06, 0.06, 0, -0.5, 0.36), ...moved(turned(horse(0, 0, 0).slice(5), -Math.PI / 2), 0.02, -0.16, -0.16), ...hay(-0.3, -0.62, 0.13, 0.18, rng)],
    extra: (rng) => [...trough(-0.12, -0.66, 0.5, "water"), ...hay(0.3, -0.64, 0.15, 0.22, rng)],
    works: (rng) => [
      box("straw", 1.0, 1.0, 0.025, -0.16, -0.16, 0),
      // the horse at its trough, the hay and the cart
      ...horse(-0.2, -0.34, Math.PI), ...trough(-0.56, -0.62, 0.36, "water"),
      ...hay(-0.46, 0.22, 0.26, 0.42, rng), ...hay(-0.14, 0.34, 0.2, 0.28, rng),
      box("plank", 0.34, 0.56, 0.06, 0.28, 0.02, 0.28), ...[0.12, 0.44].map((x) => box("wTimber", 0.035, 0.56, 0.14, x, 0.02, 0.33)), ...hay(0.28, 0.02, 0.17, 0.2, rng).map((p) => ({ ...p, pos: [p.pos![0], p.pos![1], p.pos![2] + 0.34] as [number, number, number] })),
      ...[0.07, 0.49].flatMap((x) => [rod([x - 0.03, 0.06, 0.24], [x + 0.03, 0.06, 0.24], 0.24, 0.24, "woodDark", 12), rod([x - 0.04, 0.06, 0.24], [x + 0.04, 0.06, 0.24], 0.06, 0.06, "wOchre", 8)]),
      ...[0.18, 0.38].map((x) => rod([x, -0.24, 0.3], [x, -0.62, 0.06], 0.024, 0.024, "wTimber", 5)),
    ],
    // a horse, standing on its mast
    emblem: () => [mast(2.1), box("woodDark", 0.6, 0.18, 0.07, 0, 0, 2.05), ...moved(turned(horse(0, 0, 0), -Math.PI * 0.25), 0, 0, 2.12)],
  },
};

// ---------- the open parts: pens and cultivated ground ----------

/** Outward normal of each side: N, E, S, W. */
const OUT: [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const EDGE = 0.455;

interface Plot {
  ground: string;
  /** What bounds an outer side, drawn along N from (-0.455, -0.455) to (0.455, -0.455); `gate`: the middle stays open. */
  edge(gate: boolean): Primitive[];
  /** The three looks of a tile. */
  looks: [(rng: Rng, s: TileShape) => Primitive[], (rng: Rng, s: TileShape) => Primitive[], (rng: Rng, s: TileShape) => Primitive[]];
  /** The signed cell's object, the whole tile. */
  works(rng: Rng): Primitive[];
}

const penEdge = (gate: boolean): Primitive[] =>
  gate ? [...fence(-EDGE, -EDGE, -0.18, -EDGE), ...fence(0.18, -EDGE, EDGE, -EDGE)] : fence(-EDGE, -EDGE, EDGE, -EDGE);
const stoneEdge = (gate: boolean): Primitive[] =>
  [-0.38, -0.22, ...(gate ? [] : [-0.06, 0.1]), 0.26, 0.4].map((x, i) => box(i % 2 ? "stoneMid" : "stonePale", 0.13, 0.075, 0.06, x, -EDGE, 0.01));

/** A low rope on short stakes. */
const ropeEdge = (gate: boolean): Primitive[] => [
  ...(gate ? [-EDGE, -0.22, 0.22, EDGE] : [-EDGE, -0.15, 0.15, EDGE]).map((x) => box("fencePost", 0.04, 0.04, 0.13, x, -EDGE, 0)),
  ...(gate ? [[-EDGE, -0.22], [0.22, EDGE]] : [[-EDGE, EDGE]]).map(([a, b]) => rod([a, -EDGE, 0.11], [b, -EDGE, 0.11], 0.01, 0.01, "rope", 4)),
];

/** Planting holes, each with the earth dug out of it beside. */
const holes = (rng: Rng, at: [number, number][]): Primitive[] => [
  ...at.flatMap(([x, y]) => [cyl("groveMound", 0.14, 0.015, x, y, 0.02, 10, 0.12), cyl("grovePit", 0.075, 0.006, x, y, 0.035, 9), rock("groveMound", x + 0.14, y - 0.06, 0.025, 0.065, 0.055, 0.03, rng, 0.25, 0)]),
  ...Array.from({ length: 5 }, () => box("groveMound", 0.035, 0.03, 0.012, rng() * 0.8 - 0.4, rng() * 0.8 - 0.4, 0.02, rng() * 3)),
];

/** Grass tufts and straw on a pen's ground. */
const litter = (rng: Rng): Primitive[] => Array.from({ length: 9 }, (_, i) => box(i % 3 ? "tuft" : "hayPale", 0.07, 0.035, 0.025, rng() * 0.8 - 0.4, rng() * 0.8 - 0.4, 0.02, rng() * 3));

/** The goats' shelter: a small plank lean-to under thatch. */
const shelter = (x: number, y: number, roof: string): Primitive[] => [
  ...[[-0.25, -0.18, 0.52], [0.25, -0.18, 0.52], [-0.25, 0.14, 0.4], [0.25, 0.14, 0.4]].map(([a, b, h]) => box("woodDark", 0.055, 0.055, h, x + a, y + b, 0)),
  box("wTimberB", 0.5, 0.04, 0.4, x, y - 0.18, 0),
  ...[0, 1, 2, 3].map((i) => box(i % 2 ? roof : "hayPale", 0.155, 0.48, 0.05, x - 0.22 + i * 0.147, y - 0.02, 0.45, 0, -0.35)),
];

/** Ploughed furrows along x, to the edge where the field goes on: the game grows its wheat on them. */
function furrows(shape: TileShape, rng: Rng, clods = 6): Primitive[] {
  const [, e, , w] = shape.sides.map((k) => (isOuter(k) ? 0.4 : 0.5));
  return [
    ...[-0.375, -0.125, 0.125, 0.375].map((y) => box("furrow", e + w, 0.11, 0.022, (e - w) / 2, y, 0.02)),
    ...Array.from({ length: clods }, () => box("furrow", 0.04, 0.03, 0.014, rng() * 0.8 - 0.4, rng() * 0.8 - 0.4, 0.02, rng() * 3)),
  ];
}

const PLOTS: Record<string, Plot> = {
  goat: {
    ground: "penEarth",
    edge: penEdge,
    looks: [
      (r) => [...litter(r), ...hay(-0.18, -0.16, 0.11, 0.13, r), ...goat(0.14, 0.2, r() * 6)],
      (r) => [...litter(r), rock("stoneMid", -0.14, -0.12, 0.07, 0.2, 0.17, 0.12, r), ...goat(-0.14, -0.12, r() * 6, "goatPale", 0.16), ...goat(0.2, 0.18, r() * 6)],
      (r) => [...litter(r), ...goat(-0.18, -0.16, r() * 6, "goatBrown"), ...goat(0.16, 0.14, r() * 6, "goatPale"), ...hay(0.2, -0.22, 0.13, 0.18, r)],
    ],
    works: (r) => [...litter(r), ...shelter(-0.14, -0.16, "thatch"), rock("stonePale", 0.2, 0.18, 0.08, 0.2, 0.18, 0.14, r), ...goat(0.2, 0.18, 0.7, "goatPale", 0.19), ...goat(-0.22, 0.2, 2.6, "goatBrown"), ...goat(0.26, -0.2, -0.6), ...trough(-0.06, 0.34, 0.3, "hay")],
  },
  sheep: {
    ground: "grass",
    edge: penEdge,
    looks: [
      (r) => [...litter(r), ...sheep(-0.16, -0.14, r() * 6, r), ...sheep(0.18, 0.14, r() * 6, r)],
      (r) => [...litter(r), ...sheep(-0.18, 0.16, r() * 6, r), ...sheep(0.2, -0.2, r() * 6, r), ...trough(-0.1, -0.24, 0.3, "water")],
      (r) => [...litter(r), ...sheep(0.02, 0.06, r() * 6, r), ...sheep(-0.24, -0.24, r() * 6, r), ...sheep(0.24, 0.26, r() * 6, r)],
    ],
    works: (r) => [
      ...litter(r),
      // the hay rack and the shorn fleeces, the flock round them
      ...[-0.34, 0.14].flatMap((x) => [rod([x, -0.34, 0], [x, -0.12, 0.6], 0.03, 0.03, "woodDark", 5), rod([x, 0.02, 0], [x, -0.2, 0.6], 0.03, 0.03, "woodDark", 5)]),
      ...hay(-0.2, -0.16, 0.2, 0.3, r).map((p) => ({ ...p, pos: [p.pos![0], p.pos![1], p.pos![2] + 0.32] as [number, number, number] })), ...hay(0.0, -0.16, 0.18, 0.26, r).map((p) => ({ ...p, pos: [p.pos![0], p.pos![1], p.pos![2] + 0.32] as [number, number, number] })),
      box("wTimber", 0.56, 0.05, 0.05, -0.1, -0.16, 0.34),
      ...sheep(-0.2, 0.2, 0.4, r), ...sheep(0.24, 0.16, 2.2, r), ...sheep(0.28, -0.26, -1.9, r),
      rock("wool", -0.36, 0.36, 0.06, 0.1, 0.09, 0.07, r), rock("wool", -0.22, 0.38, 0.05, 0.08, 0.08, 0.06, r),
      box("woodDark", 0.035, 0.035, 0.75, 0.36, 0.36, 0), box("woodDark", 0.13, 0.035, 0.035, 0.31, 0.36, 0.73), box("woodDark", 0.035, 0.035, 0.09, 0.25, 0.36, 0.67),
    ],
  },
  field: {
    ground: "ploughed",
    edge: stoneEdge,
    looks: [(r, s) => furrows(s, r), (r, s) => furrows(s, r, 2), (r, s) => [...furrows(s, r), rock("stonePale", r() * 0.6 - 0.3, 0, 0.03, 0.035, 0.03, 0.022, r)]],
    works: (r) => [...furrows({ layer: "H", sides: ["out", "out", "out", "out"], notches: [] }, r), ...scarecrow(-0.06, -0.08, r)],
  },
  // a tree plantation's ground: the game plants real trees on it, so nothing stands in it
  grove: {
    ground: "groveEarth",
    edge: ropeEdge,
    looks: [
      (r) => holes(r, [[-0.24, -0.24], [0.24, 0.24]]),
      (r) => holes(r, [[-0.24, 0.24], [0.24, -0.24]]),
      (r) => holes(r, [[0, 0]]),
    ],
    works: (r) => [
      ...holes(r, [[0.2, 0.2]]),
      // the marker post at the outer corner, its little board
      box("woodDark", 0.07, 0.07, 0.42, -0.4, -0.4, 0), box("wSawn", 0.2, 0.04, 0.13, -0.4, -0.45, 0.27, 0), box("leafPale", 0.07, 0.045, 0.07, -0.4, -0.455, 0.3),
    ],
  },
};

/** The ground of a plot: to the tile's edge where it goes on, pulled in where it ends, bounded on the outer sides. */
function plot(p: Plot, shape: TileShape, sign: boolean, v: number, rng: Rng): Primitive[] {
  const [n, e, s, w] = shape.sides.map((k) => (isOuter(k) ? 0.48 : 0.5));
  const out: Primitive[] = [box(p.ground, w + e, n + s, 0.02, (e - w) / 2, (s - n) / 2, 0)];
  // the grove and the field keep a way in on one of the sides its middle look shows
  const way = (p === PLOTS.grove || p === PLOTS.field) && v === 1 ? [0, 3, 1, 2].find((i) => isOuter(shape.sides[i])) : -1;
  shape.sides.forEach((k, i) => {
    if (isOuter(k)) out.push(...p.edge(k === "door" || i === way).map((q) => turnPrim(q, i)));
  });
  // an inner corner: the edges of the two neighbours meet on a post
  for (const c of shape.notches) out.push(box("fencePost", 0.07, 0.07, 0.22, (OUT[c][0] + OUT[(c + 1) % 4][0]) * EDGE, (OUT[c][1] + OUT[(c + 1) % 4][1]) * EDGE, 0));
  return [...out, ...(sign ? p.works(rng) : p.looks[v](rng, shape))];
}

// ---------- the single tiles ----------

const earth = (role: string): Primitive => box(role, 0.96, 0.96, 0.02, 0, 0, 0);

function garden(v: number, rng: Rng): Primitive[] {
  const out: Primitive[] = [earth("grass")];
  const row = (y: number, plant: (x: number) => Primitive[]) => out.push(box("tilled", 0.82, 0.16, 0.035, 0, y, 0), ...[-0.3, -0.1, 0.1, 0.3].flatMap(plant));
  row(-0.29, (x) => cabbage(x, -0.29, rng));
  row(-0.04, (x) => (v === 1 ? pumpkin(x, -0.04, rng) : carrot(x, -0.04, rng)));
  row(0.21, (x) => (v === 2 ? cabbage(x, 0.21, rng) : [box("woodDark", 0.02, 0.02, 0.34, x, 0.21, 0), rock("leaf", x, 0.21, 0.19, 0.06, 0.06, 0.14, rng, 0.3, 0), box("comb", 0.04, 0.04, 0.04, x + 0.04, 0.17, 0.2)]));
  for (let i = 0; i < 9; i++) out.push(...bloom(-0.4 + i * 0.1, 0.39 + (i % 2) * 0.04, ["clothRed", "clothOchre", "egg", "clothBlue"][(i + v) % 4]));
  return out;
}

/** A scythe leaning: its snath, its grip and the long blade. */
const scythe = (x: number, y: number): Primitive[] => [
  rod([x, y, 0], [x + 0.12, y, 0.8], 0.022, 0.022, "wSawn", 5), box("woodDark", 0.09, 0.03, 0.03, x + 0.11, y, 0.5),
  rod([x + 0.12, y, 0.8], [x - 0.14, y, 0.78], 0.035, 0.02, "wIronHi", 4), rod([x - 0.14, y, 0.78], [x - 0.3, y, 0.66], 0.022, 0.003, "wIronHi", 4),
];

function reaper(v: number, rng: Rng): Primitive[] {
  const out: Primitive[] = [earth("stubble")];
  for (let i = 0; i < 26; i++) out.push(box("stalk", 0.022, 0.022, 0.05, -0.42 + (i % 6) * 0.165 + rng() * 0.04, -0.4 + Math.floor(i / 6) * 0.19 + rng() * 0.04, 0.02));
  out.push(box("woodDark", 0.055, 0.055, 0.62, 0.28, -0.22, 0), box("woodDark", 0.3, 0.035, 0.035, 0.24, -0.22, 0.6), ...scythe(0.1, -0.19));
  out.push(...stook(-0.24, -0.16, 1.2), ...stook(v === 1 ? 0.05 : -0.04, -0.28), ...stook(-0.3, 0.14, v === 2 ? 1.1 : 0.9));
  out.push(cyl("wicker", 0.11, 0.13, 0.22, 0.22, 0.02, 10, 0.15), ...heapEars(0.22, 0.22, rng), rod([-0.16, 0.3, 0.05], [0.04, 0.22, 0.05], 0.02, 0.02, "wSawn", 5), box("wIron", 0.1, 0.05, 0.035, 0.06, 0.21, 0.04));
  return out;
}
const heapEars = (x: number, y: number, rng: Rng): Primitive[] => Array.from({ length: 6 }, () => box("ear", 0.04, 0.1, 0.035, x + (rng() - 0.5) * 0.15, y + (rng() - 0.5) * 0.15, 0.15, rng() * 3));

/** Decoration (layer `worker`): a thing of the farm, no house; six of them. */
function worker(n: number): Primitive[] {
  const rng: Rng = () => 0.4;
  const out: Primitive[] = [pad(n % 2 ? "plankB" : "stoneMid", 0.46)];
  switch (n) {
    case 0: // the milk churns and the milking stool
      for (const [x, y] of [[-0.18, -0.1], [0.08, -0.18]]) out.push(cyl("wIronHi", 0.11, 0.27, x, y, 0.02, 10), cyl("wIronHi", 0.11, 0.07, x, y, 0.29, 10, 0.06), cyl("wIron", 0.07, 0.05, x, y, 0.36, 10));
      out.push(...stool(0.2, 0.2), cyl("wTimber", 0.08, 0.1, -0.12, 0.22, 0.02, 9, 0.1), cyl("egg", 0.085, 0.008, -0.12, 0.22, 0.12, 9));
      break;
    case 1: // the sheaves waiting to be threshed, the flail
      out.push(...stook(-0.17, -0.08, 1.35), ...stook(0.17, -0.14, 1.15), rod([-0.26, 0.26, 0.05], [0.14, 0.2, 0.05], 0.022, 0.022, "wSawn", 5), rod([0.16, 0.2, 0.05], [0.3, 0.3, 0.05], 0.035, 0.035, "woodDark", 6));
      break;
    case 2: // the eggs and the flour on a table
      out.push(box("wSawn", 0.56, 0.34, 0.045, 0, 0, 0.24), ...[-0.2, 0.2].map((x) => box("wTimber", 0.05, 0.28, 0.24, x, 0, 0)), cyl("wicker", 0.11, 0.09, -0.13, 0, 0.285, 10, 0.14));
      for (const [x, y] of [[-0.17, 0], [-0.09, 0.04], [-0.11, -0.05]]) out.push(rock("egg", x, y, 0.385, 0.038, 0.038, 0.048, rng, 0.05));
      out.push(sack("linen", 0.14, 0, 0.285, 0.18, rng), ...stool(-0.05, -0.32), ...crate(0.26, 0.26, 0.02, 0.18, 0.3));
      break;
    case 3: // the vegetable handcart
      out.push(box("plank", 0.56, 0.36, 0.06, 0, 0, 0.22), ...[-0.18, 0.18].map((y) => box("wTimber", 0.56, 0.035, 0.12, 0, y, 0.27)));
      for (const y of [-0.23, 0.23]) out.push(rod([0, y - 0.025, 0.19], [0, y + 0.025, 0.19], 0.19, 0.19, "woodDark", 12));
      for (const y of [-0.13, 0.13]) out.push(rod([0.28, y, 0.25], [0.52, y, 0.05], 0.022, 0.022, "wTimber", 5));
      out.push(...moved([...pumpkin(-0.12, -0.04, rng, 1.2), ...cabbage(0.08, 0.05, rng), ...pumpkin(0.14, -0.09, rng)], 0, 0, 0.29));
      break;
    case 4: // the watering can, the hoe and the spade, a basket
      for (const x of [-0.28, 0.06]) out.push(box("woodDark", 0.05, 0.05, 0.56, x, -0.22, 0));
      out.push(box("wTimber", 0.44, 0.045, 0.045, -0.11, -0.22, 0.52), rod([-0.18, -0.12, 0], [-0.2, -0.22, 0.68], 0.018, 0.018, "wSawn", 5), box("wIron", 0.12, 0.05, 0.06, -0.18, -0.1, 0.02), rod([-0.02, -0.12, 0], [0, -0.22, 0.68], 0.018, 0.018, "wSawn", 5), box("wIronHi", 0.1, 0.02, 0.14, -0.02, -0.11, 0.02));
      out.push(...wateringCan(0.14, 0.14), cyl("wicker", 0.1, 0.13, -0.2, 0.22, 0.02, 10, 0.14), ...pumpkin(-0.2, 0.22, rng).map((p) => ({ ...p, pos: [p.pos![0], p.pos![1], p.pos![2] + 0.1] as [number, number, number] })));
      break;
    default: // the chopping block and the split wood for the hearth
      out.push(cyl("wTimber", 0.15, 0.2, -0.12, -0.04, 0.02, 10, 0.13), cyl("wEnd", 0.125, 0.012, -0.12, -0.04, 0.22, 10), rod([-0.1, -0.04, 0.24], [0.14, 0.02, 0.56], 0.022, 0.02, "wSawn", 5), box("wIron", 0.1, 0.05, 0.11, -0.12, -0.04, 0.22));
      out.push(...bigLog(0.22, -0.3, 0.02, 0.09, 0.07), ...bigLog(0.08, -0.34, -0.04, 0.09, 0.07), ...bigLog(0.15, -0.32, -0.02, 0.21, 0.07), ...barrel(0.2, 0.24, 0.3, 0.12), ...vat(-0.24, 0.26, 0.1, 0.14, "water"));
  }
  return out;
}

/** The farm's heart: the well, its stone trough, and the farm's sign with its wheat sheaf. */
function heart(): Primitive[] {
  const out = moved(wellCanopy(), 0.04, -0.1);
  out.push(...trough(-0.1, 0.56, 0.6, "water"));
  const x = 0.56, y = 0.48;
  out.push(box("woodDark", 0.08, 0.08, 1.8, x, y, 0), box("wSawn", 0.56, 0.06, 0.52, x, y, 1.28), box("woodDark", 0.62, 0.09, 0.05, x, y, 1.8), box("woodDark", 0.62, 0.09, 0.05, x, y, 1.24));
  // the sheaf painted on both faces of the board
  for (const d of [-0.045, 0.045]) out.push(box("clothRed", 0.07, 0.02, 0.19, x, y + d, 1.34), box("ear", 0.26, 0.02, 0.1, x, y + d, 1.62), box("ear", 0.09, 0.022, 0.22, x, y + d, 1.53), box("rope", 0.14, 0.025, 0.04, x, y + d, 1.46));
  out.push(...stook(-0.56, 0.44, 1.2), ...stook(-0.56, -0.46), ...hay(0.54, -0.46, 0.14, 0.2, () => 0.5));
  return out;
}

function generate(params: ParamTree, shape: TileShape, ctx: KitContext): Primitive[] {
  const kind = String(params.kind);
  if (kind === "yard" || kind === "path") return craft2.generate(params, shape, ctx);
  let s = ctx.seed | 0;
  const rng: Rng = () => ((s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x297a2d39) | 0) >>> 0) / 0x100000000;
  const v = lookOf(ctx.seed);
  if (kind === "base") return heart();
  if (kind === "worker") return worker(v + (shape.sides.includes("door") ? 3 : 0));
  if (kind === "garden") return garden(v, rng);
  if (kind === "reaper") return reaper(v, rng);
  const sign = params.sign === true;
  const open = PLOTS[kind];
  if (open) return plot(open, shape, sign, v, rng);
  const house = FARM2_HOUSES[kind] ?? FARM2_HOUSES.kitchen;
  return houseCell(params, shape, ctx, v, {
    kind,
    opening: () => [...openingFrame(kind), ...house.opening(rng)],
    extra: () => house.extra(rng),
    sign: () => [...grown(house.works(rng), 0.8), ...above(house.emblem())],
  });
}

/** Walls and roof of each house. */
const WALLS = { kitchen: "#d4b98c", smokehouse: "#6b5040", henhouse: "#c99a66", stable: "#a67c52", nursery: "#bfae7e" };
const ROOFS = { kitchen: "#c4532c", smokehouse: "#3d3532", henhouse: "#d8a32c", stable: "#4f7040", nursery: "#3f7f80" };

export const farm2: BuildingArchetype = {
  id: "farm2",
  label: "Growing farm of age 2: a tile of the farm (kind)",
  defaults: { ...craft2.defaults },
  palette: {
    ...craft2.palette,
    goatCoat: "#d9d2c3", goatPale: "#efe9dc", goatBrown: "#8d6444", goatDark: "#4a3a2c", horn: "#b9a67c", wool: "#efe8d6", sheepFace: "#3d332d",
    henWhite: "#f2ecdd", henRed: "#a4532b", comb: "#c8362c", beak: "#e8a534", egg: "#f6eedc", horseCoat: "#7a4a2c", horseDark: "#3a2619",
    hay: "#d3ab45", hayPale: "#e3c673", stalk: "#c0a04a", ear: "#e9bb3f", tilled: "#73512f", penEarth: "#a58a5c", grass: "#7f9a4a", stubble: "#c2a564", mulch: "#5f4a33", groveEarth: "#5b3b28", ploughed: "#a9834f", furrow: "#8a6338", groveMound: "#82583a", grovePit: "#2e1f16", thatch: "#b99a52",
    leaf: "#4f7a32", leafPale: "#8cb04c", pumpkin: "#e07c25", fish: "#c9b48c", fishDark: "#7d6a4e", meat: "#9c3f2c", fat: "#e0c3a8", bread: "#c98b3e", stew: "#a85a2c",
    soot: "#2b2624", sootWood: "#4a3a30", fire: "#ff8a2a", flame: "#ffd76a", fencePost: "#7a5a3a", fenceRail: "#a27e54",
    // the roles of the harvest camp's nursery things
    dirt: "#4f3826", leafB: "#8cb04c", bark: "#6b4f36", polePale: "#a2805a", cut: "#c9a46a", pane: "#b9d6d6", can: "#7d93a0", iron: "#6f757c",
    ...Object.fromEntries(Object.entries(WALLS).map(([k, c]) => [`wall_${k}`, c])),
    ...Object.fromEntries(Object.entries(ROOFS).map(([k, c]) => [`roof_${k}`, c])),
  },
  materials: { ...craft2.materials },
  generate,
};
