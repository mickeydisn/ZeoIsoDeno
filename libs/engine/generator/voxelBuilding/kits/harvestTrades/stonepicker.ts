/**
 * The quarry's house (kind stonepicker): cut blocks and a sledge in its stall, stacked blocks in the bay,
 * a stone hammer hung on the wall, a big pick on the mast.
 */
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import { rock, rod } from "../camp.ts";
import { box } from "../hameauOutils.ts";
import { awning } from "../slimHouse.ts";
import { bar, plate } from "../slimParts.ts";
import { ragged, surfaceZ } from "../slimRoofs.ts";
import { dryStone, floor, type HarvestTrade, logWall, mast, tilted } from "./common.ts";

/** A point of the sign's plane (u to the right, z up), in world space. */
const at = (u: number, z: number): [number, number, number] => [u * Math.SQRT1_2, -u * Math.SQRT1_2, z];

/** A squared block of cut stone with its pale top. */
const cutStone = (x: number, y: number, z: number, s: number, rz: number, role = "block"): Primitive[] => [
  box(role, s, s * 0.8, s * 0.62, x, y, z, rz), box("blockHi", s * 0.82, s * 0.62, 0.014, x, y, z + s * 0.62, rz),
];

export const STONEPICKER: HarvestTrade = {
  kind: "stonepicker",
  palette: {
    roof_stonepicker: "#6e6558", hideSB: "#5f5649",
    block: "#b9b2a4", blockB: "#a39c8e", blockHi: "#d6d0c3", gravel: "#9b948a",
    pole: "#8a6b47", flint: "#4d4a48",
    moss: "#7f8a4e", slabRough: "#8f8d86", slabRoughB: "#75736d", slabRoughC: "#a8a59b", field: "#a5987f", fieldPale: "#c4b89c", fieldDark: "#4f4a45",
  },
  stripe: "hideSB",
  wall: logWall,
  goods: (rng) => {
    const out: Primitive[] = [];
    // cut blocks stacked in courses, the bay full
    for (let row = 0; row < 4; row++) {
      const n = 3 - (row % 2);
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * 0.24, z = row * 0.15;
        out.push(...cutStone(x, -0.5 - rng() * 0.03, z, 0.24, (rng() - 0.5) * 0.08, row % 2 ? "blockB" : "block"));
      }
    }
    return out;
  },
  mark: () => [
    // a stone hammer hung by its handle from a peg on the wall
    rod([0.2, -0.55, 0.92], [0.4, -0.55, 0.92], 0.012, 0.012, "pole", 4),
    rod([0.3, -0.55, 0.92], [0.3, -0.55, 0.8], 0.012, 0.01, "pole", 4),
    box("flint", 0.1, 0.05, 0.06, 0.3, -0.55, 0.79),
  ],
  works: () => {
    const out: Primitive[] = [floor("gravel")];
    // two blocks, a third set on them
    out.push(...cutStone(-0.29, -0.54, 0, 0.23, 0.05), ...cutStone(-0.04, -0.52, 0, 0.21, -0.06, "blockB"), ...cutStone(-0.17, -0.52, 0.15, 0.2, 0.1));
    // the sledge: two runners, planks, one block on it
    for (const x of [0.17, 0.35]) out.push(box("pole", 0.04, 0.28, 0.03, x, -0.55, 0.02));
    for (const y of [-0.65, -0.55, -0.45]) out.push(box("polePale", 0.26, 0.05, 0.025, 0.26, y, 0.05));
    out.push(...cutStone(0.26, -0.55, 0.075, 0.2, 0));
    // the stone hammer lying on the gravel
    out.push(rod([-0.3, -0.66, 0.04], [-0.06, -0.66, 0.06], 0.018, 0.016, "pole", 5), box("flint", 0.09, 0.08, 0.07, -0.04, -0.66, 0.02));
    return out;
  },
  emblem: () => [
    ...mast(),
    // a big pick on its mast: the handle, the curved head crossing it
    rod(at(-0.3, 1.95), at(0.26, 2.42), 0.035, 0.03, "pole", 6),
    rod(at(-0.18, 2.47), at(0.11, 2.49), 0.065, 0.065, "iron", 6),
    rod(at(-0.18, 2.47), at(-0.41, 2.28), 0.065, 0.012, "ironHi", 6),
    rod(at(0.11, 2.49), at(0.37, 2.33), 0.065, 0.012, "iron", 6),
  ],
  own: {
    // a hut of stones laid dry, thick at the foot; rough slabs on its slopes, a pick driven into the block at its point
    look: {
      base: "fieldDark",
      cover: (t) => [...ragged(t, ["slabRough", "slabRoughB", "slabRoughC"], -0.04, 0.3, 0.075, 4, 0.05), ...ragged(t, ["slabRoughC", "slabRough", "slabRoughB", "slabRough"], 0.3, 0.62, 0.05, 4, 0.05), ...ragged(t, ["slabRoughB", "slabRoughC", "slabRough"], 0.66, 1, 0.03, 4, 0.04),
        // moss where the damp stays
        ...[[-0.36, 0.1], [0.12, -0.38], [0.3, 0.2]].map(([x, y], i) => rock("moss", x, y, surfaceZ(t, x, y) + 0.05, 0.12, 0.1, 0.035, () => 0.2 + i * 0.3, 0.3, 0))],
      trim: { band: "field", gutter: "slabRoughC", ridge: "slabRoughC", thick: 0.085 },
    },
    wall: (how) => [
      ...dryStone(FIELD, "fieldDark", 0.12, 0, how === "door" ? [-0.27, 0.27, 0.7] : undefined),
      ...(how === "door" ? [box("wPit", 0.5, 0.04, 0.72, 0, -0.55, 0), box("logA", 0.38, 0.04, 0.68, 0, -0.575, 0), ...[-0.1, 0.02, 0.13].map((x) => box("bark", 0.016, 0.02, 0.66, x, -0.6, 0)), box("bark", 0.38, 0.03, 0.05, 0, -0.605, 0.16), box("bark", 0.38, 0.03, 0.05, 0, -0.605, 0.5), ...[-0.29, 0.29].map((x) => box("fieldPale", 0.15, 0.2, 0.72, x, -0.56, 0)), box("slabRoughC", 0.82, 0.24, 0.16, 0, -0.56, 0.7), box("slabRough", 0.6, 0.18, 0.04, 0, -0.68, 0)]
        : how === "window" ? [box("fieldPale", 0.4, 0.12, 0.09, 0, -0.52, 0.72), box("fieldPale", 0.4, 0.14, 0.07, 0, -0.55, 0.34), box("wPit", 0.22, 0.06, 0.32, 0, -0.56, 0.41)] : []),
    ],
    open: (rng) => [
      ...dolmen(), ...cutStone(-0.2, -0.5, 0, 0.26, 0.06), ...cutStone(0.11, -0.48, 0, 0.24, -0.08, "blockB"), ...cutStone(-0.08, -0.47, 0.165, 0.22, 0.12),
      rod([0.33, -0.6, 0], [0.26, -0.44, 0.62], 0.02, 0.018, "polePale", 5), box("iron", 0.16, 0.07, 0.08, 0.26, -0.45, 0.56), rock("slabRough", 0.28, -0.6, 0.05, 0.08, 0.07, 0.06, rng, 0.2, 0),
    ],
    stall: (rng, _p) => [...dolmen(), ...STONEPICKER.works(rng), ...awning(["slabRough", "slabRoughC"])],
    // great quoins, set one way then the other
    corner: () => [0, 1, 2, 3].map((i) => {
      const o = 0.5 + 0.12 * (1 - i * 0.25) - 0.13, a = i % 2 ? 0.4 : 0.28, b = i % 2 ? 0.28 : 0.4;
      return box(i % 2 ? "fieldPale" : "slabRoughC", a, b, 0.24, -o + (a - 0.28) / 2 - 0.02, -o + (b - 0.28) / 2 - 0.02, i * 0.25);
    }),
    // what came out of the ground, heaped against the side
    feature: (rng) => [
      ...[[-0.66, -0.12, 0.15, 0.2], [-0.68, 0.22, 0.14, 0.19], [-0.62, 0.06, 0.38, 0.18], [-0.78, 0.06, 0.1, 0.15], [-0.6, 0.38, 0.1, 0.13], [-0.6, 0.2, 0.55, 0.13], [-0.74, -0.32, 0.08, 0.1], [-0.6, -0.04, 0.6, 0.1]].map(([x, y, z, r], i) => rock(["field", "slabRoughC", "fieldPale", "slabRough"][i % 4], x, y, z, r, r, r * 0.85, rng, 0.2, 0)),
      ...cutStone(-0.8, -0.42, 0, 0.2, 0.4), rod([-0.78, 0.44, 0], [-0.55, 0.36, 0.8], 0.025, 0.02, "pole", 6),
    ],
    tip: () => {
      // the pick upright, its two horns, one foot in the block
      const at = tilted(-0.2, -0.13, 0.2, 0.9), P = (...uv: [number, number][]) => uv.map(([u, v]) => at(u, v));
      return [
        rock("slabRoughB", 0, 0, -0.03, 0.31, 0.31, 0.13, () => 0.3, 0.12, 1), { shape: "hull", role: "block", planes: [[1, 0.1, 0.12, 0.27], [-1, 0.1, 0.1, 0.27], [0.08, 1, 0.1, 0.26], [0.1, -1, 0.15, 0.27], [0.15, 0.1, 1, 0.36], [0, 0, -1, 0.1], [1, 1, 0.8, 0.4], [-1, 1, 1, 0.38], [1, -1, 0, 0.48], [-1, -1, 0, 0.48]] } as Primitive,
        ...[[-0.12, -0.22, 0.12], [0.1, -0.2, 0.2]].map(([x, y, z]) => box("blockHi", 0.1, 0.06, 0.05, x, y, z, 0.2)),
        bar("polePale", 0.09, at(0, 0.0), at(0, 0.94), 0.09), plate("iron", 0.15, P([-0.1, 0.72], [-0.1, 0.92], [0.1, 0.92], [0.1, 0.72])),
        plate("iron", 0.1, P([-0.34, 0.68], [-0.3, 0.8], [-0.08, 0.9], [-0.08, 0.75])), plate("ironHi", 0.08, P([-0.52, 0.46], [-0.33, 0.79], [-0.27, 0.69])),
        plate("iron", 0.1, P([0.08, 0.9], [0.3, 0.8], [0.34, 0.68], [0.08, 0.75])), plate("ironHi", 0.08, P([0.27, 0.69], [0.33, 0.79], [0.52, 0.46])),
      ];
    },
  },
};

const FIELD = ["field", "fieldPale", "slabRough", "slabRoughB", "field"];
/** A wide opening between two standing stones, a long one across. */
const dolmen = (): Primitive[] => [
  ...dryStone(FIELD, "fieldDark", 0.12, 0.72), box("wPit", 0.86, 0.03, 0.72, 0, -0.3, 0), ...[-0.42, 0.42].flatMap((x) => [box("wPit", 0.03, 0.2, 0.7, x * 0.94, -0.36, 0), box("fieldPale", 0.16, 0.18, 0.4, x, -0.5, 0), box("field", 0.15, 0.16, 0.3, x, -0.49, 0.4)]),
  box("slabRoughC", 1, 0.2, 0.13, 0, -0.5, 0.68),
];
