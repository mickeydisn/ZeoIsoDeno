/**
 * The forecourts of the composed buildings of the dungeons: for each, the paving of its plaza (walked over) and two
 * decors (they stop a walker), each drawn one tile at a time about its middle, so that a run of them reads as one
 * piece. Their colours are those of DUNGEON_PALETTE. Pure.
 */
import { RICH_FORECOURT } from "./dungeonsRichThings.ts";
import type { DungeonId } from "../../building/grow/dungeons/dungeonGraph.ts";
import { box, cyl, type Primitive, rock, rod, type Rng } from "./homesTools.ts";

type P = Primitive[];
type Draw = (rng: Rng) => P;

export interface Forecourt {
  /** The joint about a slab, the slab, the mark in its middle (roles), and how wide the mark is. */
  joint: string;
  slab: string;
  mark: string;
  wide: number;
  decor: [Draw, Draw];
}

/** A raised bed over nearly the whole tile; its top is at 0.18. */
const bed = (edge: string, top: string): P => [box(edge, 0.96, 0.96, 0.14, 0, 0, 0), box(top, 0.78, 0.78, 0.04, 0, 0, 0.14)];
const jig = (rng: Rng, a = 0.2) => (rng() - 0.5) * 2 * a;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

export const FORECOURTS: Record<DungeonId, Forecourt> = {
  barrows: {
    joint: "granite", slab: "lichenC", mark: "lichen", wide: 0.4,
    decor: [
      (rng) => [...bed("granite", "peat"), ...[-0.22, 0.22].flatMap((x) => [rod([x, jig(rng), 0.18], [x + jig(rng, 0.05), 0, 0.72], 0.035, 0.025, "wood", 5), rock("bone", x, 0, 0.78, 0.11, 0.11, 0.1, rng, 0.1, 0)]), rock("boneB", jig(rng), jig(rng), 0.2, 0.14, 0.08, 0.05, rng, 0.3, 0)],
      (rng) => [...bed("turfB", "turf"), rock("lichen", jig(rng, 0.1), jig(rng, 0.1), 0.45, 0.17, 0.13, 0.36, rng, 0.25, 0), rock("lichenB", -0.25, 0.22, 0.25, 0.13, 0.12, 0.12, rng, 0.3, 0), rock("turfC", 0.25, -0.2, 0.22, 0.12, 0.12, 0.09, rng, 0.3, 1)],
    ],
  },
  camp: {
    joint: "track", slab: "creamB", mark: "clay", wide: 0.45,
    decor: [
      (rng) => [box("stakeB", 0.96, 0.96, 0.05, 0, 0, 0), box("stake", 0.44, 0.44, 0.4, -0.18, 0.12, 0.05, jig(rng)), box("stakeC", 0.3, 0.3, 0.28, -0.18, 0.12, 0.45, jig(rng, 0.6)), cyl("clay", 0.17, 0.36, 0.24, -0.2, 0.05, 9, 0.1), cyl("rust", 0.16, 0.42, 0.26, 0.26, 0.05, 9)],
      () => [box("pitB", 0.96, 0.96, 0.05, 0, 0, 0), ...[-0.4, 0.4].map((x) => rod([x, 0, 0], [x, 0, 0.85], 0.05, 0.04, "stake", 5)), rod([-0.48, 0, 0.8], [0.48, 0, 0.8], 0.035, 0.035, "stakeB", 5), box("red", 0.3, 0.05, 0.42, -0.18, 0, 0.36), box("indigo", 0.26, 0.05, 0.34, 0.18, 0, 0.44)],
    ],
  },
  necropolis: {
    joint: "lapis", slab: "limeC", mark: "gold", wide: 0.28,
    decor: [
      () => [box("limeB", 0.96, 0.96, 0.22, 0, 0, 0), box("water", 0.72, 0.72, 0.03, 0, 0, 0.22), cyl("limeC", 0.1, 0.22, 0, 0, 0.22, 8), cyl("waterB", 0.16, 0.04, 0, 0, 0.44, 10)],
      (rng) => [...bed("limeD", "weed"), rod([0, 0, 0.18], [jig(rng, 0.1), jig(rng, 0.1), 0.85], 0.06, 0.04, "wood", 6), ...range(5).map((i) => rod([0, 0, 0.82], [Math.cos(i * 1.256) * 0.42, Math.sin(i * 1.256) * 0.42, 0.7], 0.07, 0.008, "palm", 4))],
    ],
  },
  cathedral: RICH_FORECOURT,
  foundry: {
    joint: "soot", slab: "steel", mark: "hazard", wide: 0.3,
    decor: [
      (rng) => [...bed("soot", "sootB"), cyl("oxB", 0.25, 0.09, jig(rng, 0.1), jig(rng, 0.1), 0.18, 12), cyl("soot", 0.09, 0.11, 0, 0, 0.19, 8), rock("ox", -0.2, 0.2, 0.3, 0.2, 0.17, 0.16, rng, 0.45, 0), rod([-0.35, -0.3, 0.2], [0.35, 0.15, 0.55], 0.05, 0.05, "steelB", 6)],
      () => [box("quarry", 0.96, 0.96, 0.18, 0, 0, 0), box("molten", 0.96, 0.4, 0.03, 0, 0, 0.18), box("moltenB", 0.96, 0.14, 0.04, 0, 0, 0.19), ...[-1, 1].map((s) => box("steelB", 0.96, 0.07, 0.1, 0, s * 0.25, 0.18))],
    ],
  },
  junction: {
    joint: "alloyB", slab: "slab6", mark: "copper", wide: 0.24,
    decor: [
      () => [box("alloyD", 0.96, 0.96, 0.08, 0, 0, 0), ...[-0.25, 0.05].map((y) => rod([-0.48, y, 0.24], [0.48, y, 0.24], 0.11, 0.11, "copper", 8)), rod([-0.48, 0.33, 0.45], [0.48, 0.33, 0.45], 0.09, 0.09, "alloyC", 8), ...[-0.25, 0.25].map((x) => box("alloyB", 0.1, 0.78, 0.4, x, 0.04, 0.02))],
      (rng) => [...bed("cementD", "alloyD"), ...range(3).map((i) => { const x = -0.22 + i * 0.22, y = jig(rng); return rod([x, y, 0.16], [x + jig(rng, 0.12), y, 0.45 + rng() * 0.35], 0.09, 0.008, i === 1 ? "violetB" : "violet", 5); })],
    ],
  },
  launchsite: {
    joint: "navy", slab: "white", mark: "orange7", wide: 0.22,
    decor: [
      () => [box("pad", 0.96, 0.96, 0.08, 0, 0, 0), ...[-0.35, 0.35].map((x) => rod([x, 0, 0.08], [x, 0.1, 0.45], 0.035, 0.035, "whiteD", 4)), box("navyB", 0.92, 0.7, 0.05, 0, 0, 0.45, 0, 0.42), box("cyan", 0.92, 0.04, 0.06, 0, 0, 0.455, 0, 0.42)],
      () => [box("burnt", 0.96, 0.96, 0.08, 0, 0, 0), rod([-0.46, 0, 0.36], [0.46, 0, 0.36], 0.27, 0.27, "whiteB", 10), ...[-0.26, 0.26].map((x) => rod([x - 0.04, 0, 0.36], [x + 0.04, 0, 0.36], 0.29, 0.29, "orange7", 10)), box("cyan", 0.16, 0.16, 0.06, 0, 0, 0.63)],
    ],
  },
};
