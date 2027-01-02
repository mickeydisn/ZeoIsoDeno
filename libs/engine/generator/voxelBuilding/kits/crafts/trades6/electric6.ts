/**
 * What the houses two tiles wide of the workshops of age 6 are built of (slimHouse.ts draws their roofs), as the works of
 * the electric city (kits/crafts/age6/crafts6.ts): walls of ivory enamel with ribs of copper, ribbons of turquoise glass, a low shell
 * of a roof whose ends are all glass, the current on its ridge. A trade gives the rest.
 */
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { portal, ribbon } from "../../quarters/electricTools.ts";
import { box, cyl, type Rng } from "../../drawing/hameauOutils.ts";
import { bar, plate } from "../../houses/slimParts.ts";
import { ribs, type RoofTile, rows } from "../../houses/slimRoofs.ts";
import type { AtelierTrade } from "../trades/walls.ts";

const EAVE_Z = 1.61, FLOOR = 0.88;
export type How = "door" | "window" | "blank";

/** What tells a works of age 6 from another. */
export interface Electric6 {
  kind: string;
  /** The trade's colours; `tint_<kind>` is its enamel: bands, awning, stripes of the shell. */
  palette: Record<string, string>;
  /** In the wide lit bay (x -0.34..0.34, y -0.62..-0.52, z 0..0.7). */
  goods(rng: Rng): Primitive[];
  /** The work things of the stall (x -0.42..0.42, y -0.7..-0.54, z under 0.7). */
  works(rng: Rng): Primitive[];
  /** The trade's things on a wall along N, in front of y = -0.53: below (z under 0.85) and on the storey (z 0.95..1.45). */
  wallThings(how: How, rng: Rng): Primitive[];
  upperThings(how: How, rng: Rng): Primitive[];
  /** The covering of the shell in place of the enamel, and its base. */
  cover?(t: RoofTile): Primitive[];
  base?: string;
  /** Its things on the glass end, about y (in front), z from EAVE_Z up; boxes and hulls only. */
  gableThings?(y: number, z: number): Primitive[];
  feature(rng: Rng): Primitive[];
  tip(): Primitive[];
}

/** The outline of the shell across the house (two tiles): x and height over the eave. */
const ARC: readonly (readonly [number, number])[] = [[-1.06, 0], [-0.88, 0.22], [-0.66, 0.4], [-0.38, 0.62], [0, 0.71], [0.38, 0.62], [0.66, 0.4], [0.88, 0.22], [1.06, 0]];

export function electric6(c: Electric6): AtelierTrade {
  const tint = `tint_${c.kind}`;
  const enamel = (t: RoofTile): Primitive[] => [...rows(t, tint, [0.05, 0.34], 0.14, 0.02), ...rows(t, "cop6", [0.62], 0.05, 0.03), ...rows(t, "glass6C", [0.74], 0.22, 0.02), ...ribs(t, "cop6", 2, 0.05, 0.04)];
  const shell = (from: number, top: number): Primitive => box("shell6", 1, 0.1, top - from, 0, -0.45, from);
  const ground = (how: How | "bay", inside: Primitive[] = []): Primitive[] => {
    const out: Primitive[] = [shell(0, FLOOR), box("slab6D", 1.02, 0.14, 0.12, 0, -0.46, 0), box(tint, 1.03, 0.15, 0.1, 0, -0.46, FLOOR - 0.07), box("shell6C", 1.04, 0.17, 0.045, 0, -0.46, FLOOR + 0.03)];
    for (const x of [-0.45, 0.45]) out.push(box("cop6", 0.085, 0.09, FLOOR - 0.12, x, -0.52, 0.11));
    if (how === "door") out.push(...portal(0, -0.5, 0.42, 0.68));
    else if (how === "window") out.push(box("glass6B", 0.72, 0.04, 0.46, 0, -0.51, 0.24), box("shell6C", 0.8, 0.1, 0.05, 0, -0.52, 0.2), box("shell6C", 0.8, 0.1, 0.05, 0, -0.52, 0.7), ...ribbon(-0.36, 0.36, -0.53, 0.25, 0.45, 0.18, 0.55, 3));
    else if (how === "bay") out.push(box("pane6", 0.74, 0.04, 0.72, 0, -0.5, 0), ...[-0.38, 0.38].map((x) => box("cop6", 0.05, 0.11, 0.74, x, -0.53, 0)), box("glow6", 0.74, 0.04, 0.03, 0, -0.53, 0.71), ...inside);
    return out;
  };
  return {
    kind: c.kind,
    group: "vault6",
    palette: c.palette,
    goods: c.goods,
    works: c.works,
    own: {
      end: "gable",
      look: { base: c.base ?? "shell6C", cover: c.cover ?? enamel },
      wall: (how, rng) => [...ground(how), ...c.wallThings(how, rng)],
      upper: (how, rng) => [
        shell(FLOOR, EAVE_Z), box("shell6C", 1.04, 0.17, 0.09, 0, -0.46, EAVE_Z - 0.09), box("cop6", 1.05, 0.19, 0.03, 0, -0.46, EAVE_Z),
        ...(how === "blank" ? [] : [box("glass6", 0.92, 0.04, 0.38, 0, -0.51, 1.04), box("shell6C", 0.94, 0.09, 0.04, 0, -0.52, 1), box("shell6C", 0.94, 0.09, 0.04, 0, -0.52, 1.42), ...ribbon(-0.46, 0.46, -0.53, 1.04, 0.38, 0.23, 0.4, how === "door" ? 5 : 1)]),
        ...c.upperThings(how, rng),
      ],
      open: (rng) => ground("bay", c.goods(rng)),
      stall: (rng) => [
        ...ground("bay"), box("slab6C", 0.94, 0.3, 0.02, 0, -0.62, 0), ...c.works(rng),
        // a flat awning of enamel on two thin posts, a line of light under its lip
        box(tint, 0.96, 0.34, 0.05, 0, -0.66, 0.8, 0, 0.14), box("glow6", 0.94, 0.02, 0.025, 0, -0.83, 0.755), ...[-0.44, 0.44].map((x) => box("chr6", 0.03, 0.03, 0.77, x, -0.78, 0)),
      ],
      corner: () => [
        cyl("shell6B", 0.13, EAVE_Z, -0.47, -0.47, 0, 12), cyl("slab6D", 0.15, 0.12, -0.47, -0.47, 0, 12), cyl(tint, 0.145, 0.1, -0.47, -0.47, FLOOR - 0.07, 12),
        cyl("shell6C", 0.15, 0.09, -0.47, -0.47, EAVE_Z - 0.09, 12), cyl("glow6", 0.08, 0.08, -0.47, -0.47, EAVE_Z, 8, 0.03),
      ],
      // the glass end of the shell: its panes, the rim of ivory on the curve, bars of chrome
      front: (tail) => {
        const y = -0.63, z = EAVE_Z, at = ([x, h]: readonly [number, number]) => [x, z + h] as const;
        return [
          plate("glass6", 0.05, ARC.map(at), y),
          ...ARC.slice(1).map((p, i) => bar(tint, 0.16 + (i % 2) * 0.006, at(ARC[i]), at(p), 0.09, y)),
          ...[-0.66, -0.3, 0.3, 0.66].map((x) => box("chr6", 0.03, 0.04, Math.abs(x) > 0.5 ? 0.38 : 0.64, x, y - 0.035, z)),
          box("shell6C", 2.18, 0.18, 0.09, 0, y, z - 0.07), box("cop6", 2.2, 0.2, 0.03, 0, y, z + 0.02),
          ...(c.gableThings?.(y - 0.075, z) ?? []),
          ...(tail ? [] : [box("glow6", 2.14, 0.19, 0.022, 0, y, z - 0.095)]),
        ];
      },
      feature: c.feature,
      tip: c.tip,
    },
  };
}
