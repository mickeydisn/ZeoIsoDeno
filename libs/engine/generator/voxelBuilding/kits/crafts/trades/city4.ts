/**
 * What the houses two tiles wide of the workshops of age 4 are built of (slimHouse.ts draws their roofs), as the works of
 * the city (kits/crafts/crafts4.ts): dark clinker on a foot of basalt, bands of ochre stone, arched windows of small panes, a
 * gable with its round window, a roof of weathered copper under a strip of glass. A trade gives the rest.
 */
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { door, moved, win } from "../crafts4Tools.ts";
import { box, type Rng } from "../../drawing/hameauOutils.ts";
import { bar, plate, roundel } from "../../houses/slimParts.ts";
import { fringe, ribs, type RoofTile, rows } from "../../houses/slimRoofs.ts";
import type { AtelierTrade } from "./walls.ts";
import { arch, FLOOR, marquee } from "./industry.ts";

const EAVE_Z = 1.56, RISE = 0.78;
export type How = "door" | "window" | "blank";

/** What tells a works of age 4 from another. */
export interface City4 {
  kind: string;
  /** The trade's colours; `tint_<kind>` is its band over the door and its marquee. */
  palette: Record<string, string>;
  /** In the arched bay (x -0.3..0.3, y -0.6..-0.5, z 0..0.7) and before it (y to -0.66). */
  goods(rng: Rng): Primitive[];
  /** The work things of the stall (x -0.42..0.42, y -0.7..-0.54, z under 0.7). */
  works(rng: Rng): Primitive[];
  /** The trade's things on a wall along N, in front of y = -0.53: below (z under 0.85) and on the storey (z 0.9..1.4). */
  wallThings(how: How, rng: Rng): Primitive[];
  upperThings(how: How, rng: Rng): Primitive[];
  /** The colour behind the storey's windows: lit, or what grows. */
  glow?: string;
  /** The covering of the roof in place of the copper, and its base. */
  cover?(t: RoofTile): Primitive[];
  base?: string;
  /** Its things on the gable, about y (in front), z from EAVE_Z to the peak; boxes and hulls only. */
  gableThings?(y: number, z: number): Primitive[];
  feature(rng: Rng): Primitive[];
  tip(): Primitive[];
}

/** The copper of the hall: courses in three greens, a band of glass under the ridge with its iron bars. */
const copper = (t: RoofTile): Primitive[] => [
  ...rows(t, "verdD", [0.2, 0.42], 0.035, 0.02), ...rows(t, "verdC", [0.24], 0.16, 0.012), ...rows(t, "skyG", [0.6], 0.34, 0.03), ...rows(t, "verdD", [0.58, 0.94], 0.035, 0.045),
  ...ribs(t, "bar", 4, 0.022, 0.035), ...fringe(t, ["verdD"], 6, 0.03),
];

/** The wall behind all: clinker up to `top` from `from`, along N. */
const clinker = (from: number, top: number): Primitive => box("clinker", 1, 0.1, top - from, 0, -0.45, from);
/** A small arched window at (x, z). */
const casement = (x: number, z: number, fill: string, w = 0.24, h = 0.42): Primitive[] => moved(win(x, z, w, h, fill), 0, -0.5);

export function city4(c: City4): AtelierTrade {
  const tint = `tint_${c.kind}`;
  const ground = (how: How | "bay", inside: Primitive[] = []): Primitive[] => {
    const out: Primitive[] = [
      clinker(0, FLOOR), box("basalt", 1.02, 0.14, 0.15, 0, -0.46, 0),
      box("ochreS", 1.03, 0.15, 0.09, 0, -0.46, FLOOR - 0.06), box(tint, 1.04, 0.17, 0.035, 0, -0.46, FLOOR + 0.03),
      ...[-0.45, 0.45].flatMap((x) => [box("clinkerB", 0.12, 0.09, FLOOR - 0.2, x, -0.52, 0.14), ...[0.24, 0.52].map((z) => box("ochreS", 0.14, 0.11, 0.07, x, -0.52, z))]),
    ];
    if (how === "door") out.push(...moved(door(0, 0.4, 0.7), 0, -0.5));
    else if (how === "window") out.push(...casement(0, 0.24, "lit4", 0.42, 0.52));
    else if (how === "bay") out.push(...arch(0, 0, 0.68, 0.76, "ochreS"), ...inside);
    return out;
  };
  return {
    kind: c.kind,
    group: "works4",
    palette: c.palette,
    goods: c.goods,
    works: c.works,
    own: {
      end: "gable",
      look: {
        base: c.base ?? "verd",
        cover: c.cover ?? copper,
        trim: { band: "timberD", gutter: "verdD", ridge: "verdD", thick: 0.05 },
        gable: { role: "clinker", y: -0.47 },
      },
      wall: (how, rng) => [...ground(how), ...c.wallThings(how, rng)],
      upper: (how, rng) => [
        clinker(FLOOR, EAVE_Z), box("ochreS", 1.02, 0.14, 0.07, 0, -0.46, EAVE_Z - 0.17),
        ...[-0.45, 0.45].map((x) => box("clinkerB", 0.12, 0.09, EAVE_Z - FLOOR - 0.2, x, -0.52, FLOOR + 0.04)),
        ...(how === "blank" ? [] : casement(0, FLOOR + 0.11, c.glow ?? "lit4", 0.28, 0.4)),
        ...c.upperThings(how, rng),
      ],
      open: (rng) => ground("bay", c.goods(rng)),
      stall: (rng) => [...ground("bay"), box("basaltB", 0.94, 0.3, 0.02, 0, -0.62, 0), ...c.works(rng), ...marquee(tint)],
      corner: () => [
        box("clinkerB", 0.18, 0.18, EAVE_Z, -0.5, -0.5, 0), box("basalt", 0.23, 0.23, 0.16, -0.5, -0.5, 0),
        ...[0.34, 0.66, FLOOR - 0.03, 1.2, EAVE_Z - 0.17].map((z) => box("ochreS", 0.22, 0.22, 0.08, -0.5, -0.5, z)),
      ],
      // the gable over the front: its copper edges, a band of stone, the round window
      front: (tail) => {
        const y = -0.56, z = EAVE_Z, peak = z + RISE;
        return [
          plate("clinker", 0.14, [[-1.06, z], [0, peak], [1.06, z]], y),
          box("ochreS", 2.14, 0.2, 0.08, 0, y, z - 0.04),
          bar("verdD", 0.22, [-1.1, z + 0.02], [0, peak + 0.03], 0.09, y), bar("verdD", 0.23, [0, peak + 0.03], [1.1, z + 0.02], 0.09, y),
          roundel("ochreS", 0.05, 0, z + 0.37, 0.22, y - 0.09, 14), roundel(c.glow ?? "lit4", 0.07, 0, z + 0.37, 0.165, y - 0.09, 14),
          box("bar", 0.33, 0.02, 0.022, 0, y - 0.135, z + 0.359), box("bar", 0.022, 0.02, 0.33, 0, y - 0.137, z + 0.205),
          ...(c.gableThings?.(y - 0.11, z) ?? []),
          ...(tail ? [] : [box("ochreSB", 2.18, 0.24, 0.05, 0, y, z - 0.1)]),
        ];
      },
      feature: c.feature,
      tip: c.tip,
    },
  };
}
